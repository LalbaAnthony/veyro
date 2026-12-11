import { describe, expect, it } from 'vitest';
import { stepForKey } from '../../../app/feed/keys';
import { createWheelStepper, WHEEL_GESTURE_GAP_MS } from '../../../app/feed/wheel';

function wheel(deltaY: number, timeStamp: number, deltaMode = 0) {
  return { deltaY, deltaMode, timeStamp };
}

describe('feed navigation (FEED-10)', () => {
  it('moves one article per wheel gesture, whatever its length (FEED-10)', () => {
    const step = createWheelStepper();

    // A trackpad gesture: small deltas every 16 ms, then the inertia.
    const steps = Array.from({ length: 60 }, (_, n) => step(wheel(n < 30 ? 8 : 2, 1000 + n * 16)));

    expect(steps.filter((value) => value !== 0)).toEqual([1]);
  });

  it('starts a new gesture after a pause, in either direction (FEED-10)', () => {
    const step = createWheelStepper();

    expect(step(wheel(120, 1000))).toBe(1);
    expect(step(wheel(120, 1100))).toBe(0);
    expect(step(wheel(-120, 1100 + WHEEL_GESTURE_GAP_MS))).toBe(-1);
  });

  it('ignores a gesture too short to mean a move, and counts lines in pixels (FEED-10)', () => {
    const step = createWheelStepper();

    expect(step(wheel(4, 1000))).toBe(0);
    expect(step(wheel(3, 1000 + WHEEL_GESTURE_GAP_MS, 1))).toBe(1);
  });

  it('moves with the arrow keys and Page Up and Page Down (FEED-10)', () => {
    expect(['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', 'Enter'].map(stepForKey)).toEqual([1, 1, -1, -1, 0]);
  });
});
