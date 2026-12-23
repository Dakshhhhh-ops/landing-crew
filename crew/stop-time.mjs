// The stop time of a shift (LC_SHIFT_HOURS, read by crew/shift.mjs), handed to each night as LC_STOP_AT.
// After it a night takes no new batch; the batch it is in finishes, and so does its report.
export const TIME_UP = 'stop time reached';

// null when unset: then the shift has no stop time and nothing changes
export function shiftHours(text = process.env.LC_SHIFT_HOURS) {
  if (!text) return null;
  if (!/^\d{1,3}(\.\d+)?$/.test(text) || Number(text) <= 0) throw new Error(`LC_SHIFT_HOURS must be a number of hours above 0, not "${text}"`);
  return Number(text);
}

// the stop time in ms, or null when unset
export function stopTime(text = process.env.LC_STOP_AT) {
  if (!text) return null;
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) throw new Error(`LC_STOP_AT must be a date and time, not "${text}"`);
  return ms;
}
