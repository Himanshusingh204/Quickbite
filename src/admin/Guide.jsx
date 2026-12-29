/** How to use: one topic list on the left, its steps as a clean searchable list on the right. */
import { useState } from "react";
import { GUIDE } from "./guide.js";

export function Guide() {
  const [at, setAt] = useState(1); // the dashboard section is what staff come for
  const [q, setQ] = useState("");
  const text = q.trim().toLowerCase();
  const rows = text ? GUIDE.flatMap(g => g[1]).filter(r => `${r[0]} ${r[2]} ${r[3]}`.toLowerCase().includes(text)) : GUIDE[at][1];
  return (
    <section className="howto">
      <nav aria-label="Guide topics">
        <input className="input" type="search" aria-label="Search the guide" placeholder="Search the guide…" value={q} onChange={e => setQ(e.target.value)} />
        {GUIDE.map(([title], i) => <button type="button" key={title} aria-current={!text && at === i ? "true" : undefined} onClick={() => { setAt(i); setQ(""); }}>{title}</button>)}
      </nav>
      <div className="howto-body">
        <h2>{text ? `Results for “${q.trim()}”` : GUIDE[at][0]}</h2>
        {rows.length === 0 && <p className="empty">Nothing found. Try another word.</p>}
        {rows.map(([name, path, does, expect]) => (
          <details key={name} open={Boolean(text) || undefined}>
            <summary><b>{name}</b><span>{does}</span></summary>
            {expect && <p>{expect}</p>}
            {path && <p><a href={path} target="_blank" rel="noreferrer">Open {name}</a></p>}
          </details>
        ))}
      </div>
    </section>
  );
}
