/** Saves text or bytes as a file. */
export function save(file, data, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** "prep_mins" -> "Prep mins". parseCSV turns it back into "prep_mins". */
export const label = k => String(k).replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

// Columns that make sense added up; prices, rates and percentages do not
const SUMMED = /sales|amount|total|monthly|cash|digital|expenses|spent|profit|tax|cgst|sgst|discount|sold|round off/i;
const NOT_SUMMED = /price|rate|average|%/i;

/**
 * The totals line of a report: { key: sum } for the columns worth adding, or null.
 * A list with a Status column (the GST sheet) counts paid rows only.
 */
export function totals(rows) {
  if (!rows?.length || rows.length < 2) return null;
  const status = Object.keys(rows[0]).find(k => /^status$/i.test(k));
  const counted = status ? rows.filter(r => r[status] === "paid") : rows;
  const keys = Object.keys(rows[0]).filter(k => SUMMED.test(k) && !NOT_SUMMED.test(k) && rows.every(r => typeof r[k] === "number"));
  if (!keys.length) return null;
  return {
    sums: Object.fromEntries(keys.map(k => [k, Math.round(counted.reduce((s, r) => s + r[k], 0) * 100) / 100])),
    note: status ? "Totals count paid bills only." : "",
  };
}

export function toCSV(rows) {
  // Numbers go out as they are (a loss stays -100); text that looks like a formula is neutralised
  const cell = v => (typeof v === "number" ? String(v) : `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`);
  const keys = Object.keys(rows[0]);
  return [keys.map(k => cell(label(k))), ...rows.map(r => keys.map(k => cell(r[k])))].map(r => r.join(",")).join("\r\n");
}

export function downloadCSV(name, rows) {
  if (!rows?.length) return;
  save(`${name}.csv`, "\ufeff" + toCSV(rows), "text/csv");
}

/** CSV text to a list of objects keyed by the lower-cased header row. Handles quotes, commas and newlines inside quotes. */
export function parseCSV(text) {
  const rows = [[""]];
  let quoted = false;
  for (let i = 0, s = text.replace(/^\ufeff/, ""); i < s.length; i++) {
    const c = s[i], row = rows[rows.length - 1];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (s[i + 1] === '"') { row[row.length - 1] += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  const [head, ...body] = rows.filter(r => r.some(v => v.trim()));
  const keys = head?.map(k => k.trim().toLowerCase().replace(/\s+/g, "_")) || [];
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])));
}
