import { GUIDE } from "./guide.js";

export function Guide() {
  return GUIDE.map(([title, rows]) => (
    <section key={title} className="guide">
      <h2>{title}</h2>
      <div>
        {rows.map(([name, path, does, expect]) => (
          <article key={name}>
            <h3>{path ? <a href={path} target="_blank" rel="noreferrer">{name}</a> : name}</h3>
            <p>{does}</p>
            {expect && <p className="expect">{expect}</p>}
          </article>
        ))}
      </div>
    </section>
  ));
}
