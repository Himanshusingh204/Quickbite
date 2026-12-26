/** Downloads rows as a CSV file that opens in Excel. Cells that look like formulas are neutralised. */
/** Saves text or bytes as a file. */
export function save(file, data, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function downloadCSV(name, rows) {
  if (!rows?.length) return;
  const cell = v => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const keys = Object.keys(rows[0]);
  const text = [keys, ...rows.map(r => keys.map(k => r[k]))].map(r => r.map(cell).join(",")).join("\r\n");
  save(`${name}.csv`, "\ufeff" + text, "text/csv");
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
