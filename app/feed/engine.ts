import { computed, ref, shallowRef, watch } from 'vue';
import { isArticleVisible, visibleSourceIds } from '../../shared/catalog/visibility';
import type { ArticleDto, FeedArticleDto, FeedRequest, FilterPreferences } from '../../shared/types/api';
import { appendToQueue, readQueuedArticles, removeFromQueue, replaceQueue } from '../storage/queue';
import { markArticleSeen, pruneSeen, readSeenPublishedSince } from '../storage/seen';
import { readSession, writeSession } from '../storage/session';
import { toSnapshot } from '../storage/snapshot';
import type { FeedEngine, FeedEnvironment, FeedLoadState, FeedPageResult, FeedTail } from '../types/feed';
import type { SessionRecord, VeyroDatabase } from '../types/storage';
import { requestFeedPage } from './api';
import {
  excludedArticleIds,
  FILL_LIMIT,
  OFFLINE_RETRY_MS,
  RECENT_WINDOW_MS,
  REFILL_THRESHOLD,
  SEEN_DELAY_MS,
} from './rules';

// The feed of a document (docs/architecture.md, "Feed lifecycle").
//
// The articles of the session are held in memory: those already displayed, the current one and those
// ahead. The `queue` store mirrors the current article and those ahead: an article passed without
// being seen leaves the reserve, a seen one leaves it through markArticleSeen. Memory changes first,
// and the storage transaction that records the change is created in the same task, so that IndexedDB
// applies the writes in the order of the changes. One page is loaded at a time.
export function createFeedEngine(environment: FeedEnvironment): FeedEngine {
  const articles = shallowRef<readonly FeedArticleDto[]>([]);
  const index = ref(0);
  const loadState = ref<FeedLoadState>('idle');
  const rateLimitedUntil = ref<number | null>(null);
  const exhausted = ref(false);
  const started = ref(false);
  // A new session is due: the cold start or the Refresh action could not start it yet (FEED-01).
  const sessionPending = ref(false);

  let session: SessionRecord | null = null;
  let databasePromise: Promise<VeyroDatabase> | null = null;
  const seenIds = new Set<string>();
  const tasks = new Set<Promise<void>>();
  let filling: Promise<void> | null = null;
  let active = false;
  let seenTimer: number | null = null;
  let retryTimer: number | null = null;
  const disposers: (() => void)[] = [];

  const noVisibleSource = computed(() => visibleSourceIds(environment.preferences.value).length === 0);
  const current = computed(() => articles.value[index.value] ?? null);
  const endState = computed<FeedTail>(() => {
    if (noVisibleSource.value) {
      return 'no-source';
    }
    if (loadState.value !== 'idle') {
      return loadState.value;
    }
    return started.value && exhausted.value && !sessionPending.value ? 'end' : 'loading';
  });
  const tail = computed<FeedTail | null>(() => (current.value === null ? endState.value : null));

  function database(): Promise<VeyroDatabase> {
    databasePromise ??= environment.openDatabase();
    return databasePromise;
  }

  // Background work: a failure is logged and shown as the error state (FEED-16).
  async function guarded(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      console.error('The feed failed to load or store articles.', error);
      loadState.value = 'error';
    }
  }

  function track(work: () => Promise<void>): Promise<void> {
    const task = guarded(work);
    tasks.add(task);
    void task.then(() => tasks.delete(task));
    return task;
  }

  // Unseen articles from the current one onwards.
  function unseenAhead(): number {
    return articles.value.slice(index.value).filter((article) => !seenIds.has(article.id)).length;
  }

  // Replaces the articles after the current one.
  function setAhead(ahead: readonly FeedArticleDto[]): void {
    articles.value = [...articles.value.slice(0, index.value + 1), ...ahead];
  }

  // The articles of a page that can join the session: unseen, not already in it, and visible under the
  // current preferences, which may have changed while the page was requested (FEED-06, FEED-07,
  // FEED-15). For phase 2 this is the only filtering of seen articles: the server excludes those of
  // the recent window only.
  function admissible(page: readonly FeedArticleDto[], kept: readonly FeedArticleDto[]): FeedArticleDto[] {
    const present = new Set(kept.map((article) => article.id));
    const preferences = environment.preferences.value;
    return page.filter((article) => {
      if (seenIds.has(article.id) || present.has(article.id) || !isArticleVisible(article, preferences)) {
        return false;
      }
      present.add(article.id);
      return true;
    });
  }

  async function request(db: VeyroDatabase, seed: string, asOf: string | null, cursor: string | null): Promise<FeedPageResult> {
    loadState.value = 'loading';
    // Before the first answer of the session, the reference time is the time of the client.
    const reference = asOf === null ? environment.now() : Date.parse(asOf);
    const recentlySeen = await readSeenPublishedSince(db, reference - RECENT_WINDOW_MS);
    const body: FeedRequest = {
      session: { seed, asOf },
      cursor,
      preferences: environment.preferences.value,
      exclude: excludedArticleIds(recentlySeen),
    };
    return requestFeedPage(environment.fetch, body);
  }

  function cancelRetry(): void {
    if (retryTimer !== null) {
      environment.scheduler.clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  // A request that brought no page. Without network or over the rate limit, loading resumes on its
  // own (FEED-13, NFR-01); after a server error, on Retry (FEED-16).
  function fail(result: FeedPageResult): void {
    cancelRetry();
    if (result.kind === 'offline') {
      loadState.value = 'offline';
      retryTimer = environment.scheduler.setTimeout(() => {
        retryTimer = null;
        resumeLoading();
      }, OFFLINE_RETRY_MS);
    } else if (result.kind === 'rate-limited') {
      const delayMs = result.retryAfterSeconds * 1000;
      rateLimitedUntil.value = environment.now() + delayMs;
      loadState.value = 'rate-limited';
      retryTimer = environment.scheduler.setTimeout(() => {
        retryTimer = null;
        rateLimitedUntil.value = null;
        loadState.value = 'idle';
        ensureFill();
      }, delayMs);
    } else {
      loadState.value = 'error';
    }
  }

  // A new session (FEED-01, FEED-03): new seed, the reserve and the articles in memory replaced by
  // the first page. The current article, when there is one, stays on screen ahead of it: an unreadable
  // cursor must not pull it from under the user. Returns whether the session started.
  async function beginSession(db: VeyroDatabase): Promise<boolean> {
    const seed = environment.randomSeed();
    const result = await request(db, seed, null, null);
    if (result.kind !== 'page') {
      fail(result);
      return false;
    }
    const { response } = result;
    const kept = current.value === null ? [] : [current.value];
    const page = admissible(response.articles, kept);
    const opened: SessionRecord = {
      seed,
      asOf: response.asOf,
      cursor: response.nextCursor,
      exhausted: response.nextCursor === null,
    };
    articles.value = [...kept, ...page];
    index.value = 0;
    session = opened;
    sessionPending.value = false;
    exhausted.value = opened.exhausted;
    loadState.value = 'idle';
    await replaceQueue(db, [...kept.filter((article) => !seenIds.has(article.id)), ...page]);
    await writeSession(db, opened);
    return true;
  }

  // The next page of the session. Seen articles of phase 2 are filtered here: a page entirely filtered
  // out only moves the cursor (FEED-11).
  async function loadNextPage(db: VeyroDatabase, from: SessionRecord): Promise<FeedPageResult['kind']> {
    const result = await request(db, from.seed, from.asOf, from.cursor);
    if (result.kind === 'invalid-cursor') {
      loadState.value = 'idle';
      return result.kind;
    }
    if (result.kind !== 'page') {
      fail(result);
      return result.kind;
    }
    const { response } = result;
    const page = admissible(response.articles, articles.value);
    const advanced: SessionRecord = { ...from, cursor: response.nextCursor, exhausted: response.nextCursor === null };
    articles.value = [...articles.value, ...page];
    session = advanced;
    exhausted.value = advanced.exhausted;
    loadState.value = 'idle';
    await appendToQueue(db, page);
    await writeSession(db, advanced);
    return result.kind;
  }

  // Fills the reserve page by page while a whole page fits under its capacity (FEED-11). An unreadable
  // cursor starts a new session, once per run: a server that keeps refusing its own cursors is in error.
  async function fill(): Promise<void> {
    const db = await database();
    let restarted = false;
    for (;;) {
      if (noVisibleSource.value) {
        return;
      }
      if (session === null || sessionPending.value) {
        if (!(await beginSession(db))) {
          return;
        }
        continue;
      }
      if (session.exhausted || unseenAhead() > FILL_LIMIT) {
        return;
      }
      const outcome = await loadNextPage(db, session);
      if (outcome === 'invalid-cursor') {
        if (restarted) {
          fail({ kind: 'server-error' });
          return;
        }
        restarted = true;
        sessionPending.value = true;
      } else if (outcome !== 'page') {
        return;
      }
    }
  }

  function ensureFill(): void {
    if (!started.value || filling !== null || loadState.value !== 'idle') {
      return;
    }
    filling = guarded(fill).then(() => {
      filling = null;
    });
  }

  function refillIfLow(): void {
    if (sessionPending.value || unseenAhead() < REFILL_THRESHOLD) {
      ensureFill();
    }
  }

  // The network is back, or its retry interval is over (FEED-13).
  function resumeLoading(): void {
    if (loadState.value === 'offline') {
      cancelRetry();
      loadState.value = 'idle';
      ensureFill();
    }
  }

  function clearSeenTimer(): void {
    if (seenTimer !== null) {
      environment.scheduler.clearTimeout(seenTimer);
      seenTimer = null;
    }
  }

  // FEED-08: 2 continuous seconds as the current article, the feed displayed and the app in the
  // foreground. Any change starts the count again from zero.
  function restartSeenTimer(): void {
    clearSeenTimer();
    const article = current.value;
    if (!active || article === null || seenIds.has(article.id) || !environment.isVisible()) {
      return;
    }
    seenTimer = environment.scheduler.setTimeout(() => {
      seenTimer = null;
      if (current.value === article) {
        void markSeen(article);
      }
    }, SEEN_DELAY_MS);
  }

  // Written to the seen articles and the history, out of the reserve; it stays in memory where it was
  // displayed, so that the user can go back to it (FEED-07, FEED-08). Seen on another screen, it no
  // longer comes ahead.
  function markSeen(article: ArticleDto): Promise<void> {
    seenIds.add(article.id);
    const ahead = articles.value.slice(index.value + 1);
    if (ahead.some((entry) => entry.id === article.id)) {
      setAhead(ahead.filter((entry) => entry.id !== article.id));
    }
    return track(async () => {
      await markArticleSeen(await database(), toSnapshot(article), environment.now());
      refillIfLow();
    });
  }

  // FEED-15: the articles ahead are filtered at once; the session goes on, and the following requests
  // carry the new preferences.
  function onPreferencesChange(preferences: FilterPreferences): void {
    const ahead = articles.value.slice(index.value + 1);
    const hidden = ahead.filter((article) => !isArticleVisible(article, preferences));
    if (hidden.length > 0) {
      setAhead(ahead.filter((article) => isArticleVisible(article, preferences)));
    }
    void track(async () => {
      const db = await database();
      for (const article of hidden) {
        await removeFromQueue(db, article.id);
      }
      refillIfLow();
    });
  }

  // FEED-02: the stored session and its reserve, minus the articles seen since and those the
  // preferences hide.
  async function resumeStoredSession(db: VeyroDatabase): Promise<void> {
    const stored = await readSession(db);
    if (stored !== null) {
      session = stored;
      exhausted.value = stored.exhausted;
    }
    const preferences = environment.preferences.value;
    const reserve = await readQueuedArticles(db);
    const shown = reserve.filter((article) => !seenIds.has(article.id) && isArticleVisible(article, preferences));
    articles.value = shown;
    for (const article of reserve.filter((record) => !shown.includes(record))) {
      await removeFromQueue(db, article.id);
    }
  }

  // Cold start (FEED-01, FEED-02): a new session when the network answers, the stored reserve
  // otherwise. Without a visible source no request is sent: the session starts once one is visible.
  // It runs as the fill, so that nothing else loads meanwhile.
  async function start(): Promise<void> {
    if (started.value) {
      return;
    }
    started.value = true;
    sessionPending.value = true;
    const run = guarded(async () => {
      const db = await database();
      await pruneSeen(db, environment.now());
      for (const record of await readSeenPublishedSince(db, 0)) {
        seenIds.add(record.id);
      }
      disposers.push(
        environment.onOnline(resumeLoading),
        environment.onVisibilityChange(restartSeenTimer),
        watch(environment.preferences, onPreferencesChange, { flush: 'sync' }),
        watch(current, restartSeenTimer, { flush: 'sync' }),
      );
      if (noVisibleSource.value || !(await beginSession(db))) {
        // Without network, the stored session goes on when the network returns (FEED-13).
        if (loadState.value === 'offline') {
          sessionPending.value = false;
        }
        await resumeStoredSession(db);
      }
    }).then(() => {
      filling = null;
    });
    filling = run;
    await run;
    ensureFill();
  }

  function next(): void {
    const leaving = current.value;
    if (leaving === null) {
      return;
    }
    index.value += 1;
    if (!seenIds.has(leaving.id)) {
      void track(async () => {
        await removeFromQueue(await database(), leaving.id);
      });
    }
    refillIfLow();
  }

  function previous(): void {
    if (index.value > 0) {
      index.value -= 1;
    }
  }

  // FEED-12. Over the rate limit, the session starts when the limit ends.
  async function refresh(): Promise<void> {
    if (filling !== null) {
      await filling;
    }
    sessionPending.value = true;
    if (loadState.value !== 'rate-limited') {
      cancelRetry();
      loadState.value = 'idle';
      ensureFill();
    }
    await idle();
  }

  // FEED-16. Without network it tries at once; over the rate limit, loading resumes when the limit
  // ends.
  async function retry(): Promise<void> {
    if (loadState.value === 'error' || loadState.value === 'offline') {
      cancelRetry();
      loadState.value = 'idle';
      ensureFill();
    }
    await idle();
  }

  function activate(): void {
    active = true;
    restartSeenTimer();
  }

  function deactivate(): void {
    active = false;
    clearSeenTimer();
  }

  async function idle(): Promise<void> {
    while (tasks.size > 0 || filling !== null) {
      await Promise.all([...tasks, ...(filling === null ? [] : [filling])]);
    }
  }

  function dispose(): void {
    clearSeenTimer();
    cancelRetry();
    for (const remove of disposers.splice(0)) {
      remove();
    }
  }

  return {
    articles: computed(() => articles.value),
    index: computed(() => index.value),
    current,
    tail,
    endState,
    loadState: computed(() => loadState.value),
    rateLimitedUntil: computed(() => rateLimitedUntil.value),
    noVisibleSource,
    start,
    next,
    previous,
    refresh,
    retry,
    markSeen,
    activate,
    deactivate,
    idle,
    dispose,
  };
}
