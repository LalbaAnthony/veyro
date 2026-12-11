import type { FeedStep, WheelSample } from '../types/feed';

// FEED-10: one mouse wheel or trackpad gesture moves exactly one article. A gesture is a run of wheel
// events less than WHEEL_GESTURE_GAP_MS apart, the inertia of a trackpad included; it moves once its
// distance reaches WHEEL_STEP_THRESHOLD_PX, then the rest of it is ignored.
export const WHEEL_GESTURE_GAP_MS = 200;
export const WHEEL_STEP_THRESHOLD_PX = 24;

// Sizes of a wheel line and page in pixels (WheelEvent.deltaMode 1 and 2).
const LINE_PX = 16;
const PAGE_PX = 800;

function deltaInPixels(sample: WheelSample): number {
  if (sample.deltaMode === 1) {
    return sample.deltaY * LINE_PX;
  }
  if (sample.deltaMode === 2) {
    return sample.deltaY * PAGE_PX;
  }
  return sample.deltaY;
}

export function createWheelStepper(): (sample: WheelSample) => FeedStep {
  let lastEventAt = Number.NEGATIVE_INFINITY;
  let distance = 0;
  let stepped = false;
  return (sample) => {
    if (sample.timeStamp - lastEventAt >= WHEEL_GESTURE_GAP_MS) {
      distance = 0;
      stepped = false;
    }
    lastEventAt = sample.timeStamp;
    if (stepped) {
      return 0;
    }
    distance += deltaInPixels(sample);
    if (Math.abs(distance) < WHEEL_STEP_THRESHOLD_PX) {
      return 0;
    }
    stepped = true;
    return distance > 0 ? 1 : -1;
  };
}
