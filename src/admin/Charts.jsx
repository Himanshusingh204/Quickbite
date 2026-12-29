/** Insights charts in plain HTML: one measure each, one colour, the value written or in a tooltip. */
const rupees = n => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const shortDay = day => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export function Panel({ title, note, empty, wide, children }) {
  return (
    <figure className={`an-panel${wide ? " wide" : ""}`}>
      <div className="an-head"><figcaption>{title}</figcaption>{note && <span>{note}</span>}</div>
      {empty ? <p className="empty">Nothing recorded in this period.</p> : children}
    </figure>
  );
}

/** points: [{ key, label, value, tip }]. A column chart with about six labels along the bottom. */
export function Columns({ points, format = String, label }) {
  const max = Math.max(...points.map(p => p.value), 1);
  const every = Math.ceil(points.length / 7);
  return (
    <div className="an-cols" role="img" aria-label={`${label}. Highest ${format(max)}.`}>
      <span className="an-max">{format(max)}</span>
      <ol>
        {points.map((p, i) => (
          <li key={p.key} data-tip={p.tip} tabIndex={0}>
            <i style={{ height: `${(p.value / max) * 100}%` }} />
            {i % every === 0 && <small>{p.label}</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export const dayColumns = daily => daily.map(d => ({ key: d.day, label: shortDay(d.day), value: d.sales, tip: `${shortDay(d.day)}: ${rupees(d.sales)}, ${d.orders} order${d.orders === 1 ? "" : "s"}` }));

/** rows: [[name, value]] with each share of the total. */
export function Ranked({ rows, format = rupees }) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  const sum = rows.reduce((s, r) => s + r[1], 0) || 1;
  return (
    <ul className="an-ranked">
      {rows.map(([name, value]) => (
        <li key={name}>
          <span>{name}</span><b>{format(value)}</b><em>{Math.round((value / sum) * 100)}%</em>
          <i style={{ width: `${(value / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}
