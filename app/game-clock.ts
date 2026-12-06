/** One real second advances one game minute: a full day takes 24 real minutes. */
export const REAL_MS_PER_GAME_MINUTE = 1000;
const MINUTES_PER_DAY = 24 * 60;

export type GameClockSnapshot = {
  /** Fractional local hour in [0, 24). */
  hour: number;
  /** Fractional minute of the current day in [0, 1440). */
  minutes: number;
  time: string;
  /** One-based game date; advancing through midnight increments it. */
  day: number;
  nightFactor: number;
  paused: boolean;
};

function finite(value: number, name: string) {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
  return value;
}

function wrapHour(hour: number) {
  const wrapped = finite(hour, 'hour') % 24;
  return wrapped < 0 ? wrapped + 24 : wrapped === 0 ? 0 : wrapped;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Night lights fade in from 18:00–19:00 and out from 05:30–07:00. */
export function dayNightAt(hour: number): number {
  const h = wrapHour(hour);
  if (h < 5.5 || h >= 19) return 1;
  if (h < 7) return 1 - smoothstep((h - 5.5) / 1.5);
  if (h < 18) return 0;
  return smoothstep(h - 18);
}

// Correct only machine-rounding noise at exact minute/midnight boundaries.
// Real times just before a minute must still display the previous minute.
function stableMinute(value: number) {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= Number.EPSILON * Math.max(1, Math.abs(value)) * 4 ? nearest : value;
}

/** Uses absolute timestamps, not capped frame deltas, so low FPS cannot slow time.
 * All timestamps must use the same millisecond clock (normally performance.now()). */
export function createGameClock({hour = 13, now, day = 1}: {hour?: number; now: number; day?: number}) {
  finite(now, 'now');
  if (!Number.isSafeInteger(day) || day < 1) throw new RangeError('day must be a positive integer');
  let totalMinutes = (day - 1) * MINUTES_PER_DAY + wrapHour(hour) * 60;
  let anchorMinutes = totalMinutes;
  let anchorNow = now;
  let lastNow = now;
  let paused = false;

  function snapshot(): GameClockSnapshot {
    const total = stableMinute(totalMinutes);
    const dayIndex = Math.floor(total / MINUTES_PER_DAY);
    const minutes = total - dayIndex * MINUTES_PER_DAY;
    const wholeMinute = Math.floor(minutes);
    const hour = minutes / 60;
    const time = `${String(Math.floor(wholeMinute / 60)).padStart(2, '0')}:${String(wholeMinute % 60).padStart(2, '0')}`;
    return {hour, minutes, time, day: dayIndex + 1, nightFactor: dayNightAt(hour), paused};
  }

  function advance(nowMs: number): GameClockSnapshot {
    // Ignore stale callbacks rather than running backwards or counting twice.
    lastNow = Math.max(lastNow, finite(nowMs, 'now'));
    if (!paused) totalMinutes = anchorMinutes + (lastNow - anchorNow) / REAL_MS_PER_GAME_MINUTE;
    return snapshot();
  }

  function rebase(nowMs: number): GameClockSnapshot {
    anchorNow = lastNow = finite(nowMs, 'now');
    anchorMinutes = totalMinutes;
    return snapshot();
  }

  function setPaused(nextPaused: boolean, nowMs: number): GameClockSnapshot {
    advance(nowMs);
    if (nextPaused !== paused) {
      paused = nextPaused;
      rebase(lastNow);
    }
    return snapshot();
  }

  /** Select a local time without resetting or advancing the current game date. */
  function setHour(nextHour: number, nowMs: number): GameClockSnapshot {
    const hour = wrapHour(nextHour);
    advance(nowMs);
    const dayIndex = Math.floor(stableMinute(totalMinutes) / MINUTES_PER_DAY);
    totalMinutes = dayIndex * MINUTES_PER_DAY + hour * 60;
    return rebase(lastNow);
  }

  function skipHours(hours:number, nowMs:number){
    advance(nowMs);
    totalMinutes+=finite(hours,'hours')*60;
    return rebase(lastNow);
  }
  return {advance, setPaused, setHour, skipHours, rebase, snapshot};
}
