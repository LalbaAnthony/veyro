// Collection filters of the specifications, section 4.

// SRC-02: Hacker News stories that reached 250 points and were published within the last 72 hours.
export const HN_MIN_POINTS = 250;
export const HN_WINDOW_MS = 72 * 60 * 60 * 1000;

// SRC-03: DEV Community articles of the last 3 days (`top=3`) with at least 50 reactions.
export const FOREM_MIN_REACTIONS = 50;
