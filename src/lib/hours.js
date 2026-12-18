/**
 * hours.js — "open now" logic for the restaurant's daily hours, in India time.
 * Opening and closing are 24-hour "HH:MM" strings. A closing time earlier than the opening time means it closes after midnight.
 */
const IST = { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };

/** "HH:MM" → minutes since midnight */
export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

/** Minutes since midnight in India, for a given moment */
export function istMinutes(date = new Date()) {
  return toMinutes(new Intl.DateTimeFormat("en-GB", IST).format(date));
}

/** true when `date` (India time) falls inside [open, close) */
export function isOpenNow(open, close, date = new Date()) {
  const o = toMinutes(open), c = toMinutes(close), now = istMinutes(date);
  if (o === c) return false; // same opening and closing time: treat as not configured, do not claim "open"
  return c > o ? now >= o && now < c : now >= o || now < c;
}

/** "10:00" → "10:00 AM", "23:00" → "11:00 PM" */
export function to12h(hhmm) {
  const mins = toMinutes(hhmm);
  const h24 = Math.floor(mins / 60), m = mins % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
}
