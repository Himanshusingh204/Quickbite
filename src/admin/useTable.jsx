/** Sorting and paging for a dashboard table: put th() in the head, map `view` in the body, render `pager` below. */
import { useState } from "react";

export function useTable(rows, size = 25) {
  const [sort, setSort] = useState(null); // { key, down }
  const [page, setPage] = useState(0);
  const sorted = !sort ? rows : [...rows].sort((a, b) => {
    const x = a[sort.key] ?? "", y = b[sort.key] ?? "";
    const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en-IN", { numeric: true });
    return sort.down ? -order : order;
  });
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const at = Math.min(page, pages - 1); // a filter can shorten the list
  const th = (key, text) => (
    <th scope="col" aria-sort={sort?.key === key ? (sort.down ? "descending" : "ascending") : undefined}>
      <button type="button" className="th-sort" onClick={() => { setSort(s => ({ key, down: s?.key === key && !s.down })); setPage(0); }}>{text}</button>
    </th>
  );
  const pager = pages > 1 && (
    <div className="pager">
      <button type="button" className="btn ghost small" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
      <span>{at * size + 1}–{Math.min((at + 1) * size, sorted.length)} of {sorted.length}</span>
      <button type="button" className="btn ghost small" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>Next</button>
    </div>
  );
  return { view: sorted.slice(at * size, (at + 1) * size), th, pager };
}
