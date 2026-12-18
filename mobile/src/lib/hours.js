const IST = {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

export function istMinutes(date = new Date()) {
  try {
    return toMinutes(new Intl.DateTimeFormat("en-GB", IST).format(date));
  } catch {
    // Fallback if Hermes Intl lacks Asia/Kolkata on older runtimes
    const utcMins = date.getUTCHours() * 60 + date.getUTCMinutes();
    return (utcMins + 330) % 1440;
  }
}

export function isOpenNow(open, close, date = new Date()) {
  if (!open || !close) return false;
  const o = toMinutes(open);
  const c = toMinutes(close);
  const now = istMinutes(date);
  if (Number.isNaN(o) || Number.isNaN(c) || o === c) return false;
  return c > o ? now >= o && now < c : now >= o || now < c;
}

export function to12h(hhmm) {
  const mins = toMinutes(hhmm);
  if (Number.isNaN(mins)) return hhmm || "";
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${
    h24 < 12 ? "AM" : "PM"
  }`;
}
