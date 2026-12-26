/** Export a table as Excel, CSV or JSON, or print it (choose "Save as PDF" in the print window). */
import { downloadCSV, save } from "./csv.js";
import { printReport } from "./print.js";
import { useApp } from "../store/AppStore.jsx";

export function ExportBar({ name, rows }) {
  const { name: restaurant } = useApp().settings;
  if (!rows?.length) return null;
  const excel = async () => {
    const { xlsxBytes } = await import("./xlsx.js");
    save(`${name}.xlsx`, xlsxBytes(rows), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  };
  return (
    <div className="row-actions export-bar no-print">
      <span>Export</span>
      <button type="button" className="btn ghost small" onClick={excel}>Excel</button>
      <button type="button" className="btn ghost small" onClick={() => downloadCSV(name, rows)}>CSV</button>
      <button type="button" className="btn ghost small" onClick={() => save(`${name}.json`, JSON.stringify(rows, null, 2), "application/json")}>JSON</button>
      <button type="button" className="btn ghost small" onClick={() => printReport(name.replace(/-/g, " "), rows, restaurant)}>Print or PDF</button>
    </div>
  );
}
