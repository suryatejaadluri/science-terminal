import { normalizeState, calculate } from './model.js';

const physicalKeys = ['powerKw', 'exhaustKms', 'efficiency'];
const differs = (a, b) => physicalKeys.some(key => a[key] !== b[key]);

// A drag is one experiment: keep its starting point, rather than the previous frame.
// Camera, selection and presentation changes never replace the physical baseline.
export function createComparison({ holdMs, fadeMs }) {
  let previous = null, gesture = null, gestureChanged = false, endedAt = 0;
  return {
    begin(state) {
      if (!gesture) { gesture = normalizeState(state); gestureChanged = false; }
    },
    record(before, after, now) {
      if (!differs(before, after)) return false;
      if (!gesture || !gestureChanged) {
        const snapshot = Object.freeze({ ...(gesture || normalizeState(before)) });
        previous = Object.freeze({ state: snapshot, metrics: Object.freeze(calculate(snapshot)) });
      }
      if (gesture) gestureChanged = true;
      endedAt = now;
      return true;
    },
    end(now) {
      if (gestureChanged) endedAt = now;
      gesture = null; gestureChanged = false;
    },
    snapshot(now) {
      if (!previous) return null;
      const elapsed = gestureChanged ? 0 : Math.max(0, now - endedAt);
      const opacity = elapsed <= holdMs ? 1 : Math.max(0, 1 - (elapsed - holdMs) / fadeMs);
      return opacity > 0 ? { ...previous, opacity } : null;
    },
  };
}
