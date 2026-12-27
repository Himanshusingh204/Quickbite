/** Builds a calendar file for a table request, in India time. */
export function downloadICS({ date, time, guests }, address) {
  const clean = v => String(v).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " ");
  const start = new Date(`${date}T${time}:00+05:30`);
  const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Jhatpat Bites//Table request//EN", "BEGIN:VEVENT",
    `UID:${stamp(start)}-${Math.random().toString(36).slice(2)}@foodmenu`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 90 * 60000))}`,
    `SUMMARY:Table for ${clean(guests)} at Jhatpat Bites (awaiting confirmation)`, `LOCATION:${clean(address)}`,
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  link.download = "table-request.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
