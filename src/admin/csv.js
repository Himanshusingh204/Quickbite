/** Downloads rows as a CSV file that opens in Excel. Cells that look like formulas are neutralised. */
export function downloadCSV(name, rows) {
  if (!rows?.length) return;
  const cell = v => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const keys = Object.keys(rows[0]);
  const text = [keys, ...rows.map(r => keys.map(k => r[k]))].map(r => r.map(cell).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" }));
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
