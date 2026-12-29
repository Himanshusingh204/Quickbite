/** Branded 404 page: friendly dead-end recovery with dish search and clear navigation back to the menu. */
import { useState } from "react";
import { PiHouse, PiBookOpenText, PiCalendarCheck, PiFlame, PiMagnifyingGlass } from "react-icons/pi";
import { Link, navigate } from "../lib/router.jsx";
import { t } from "../lib/i18n.js";

export default function NotFound() {
  const [query, setQuery] = useState("");
  const search = e => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/menu?q=${encodeURIComponent(q)}` : "/menu");
  };

  return (
    <section className="not-found wrap pad" aria-labelledby="nf-title">
      <div className="nf-card">
        <img className="nf-mark" src="/brand/mark.png" alt="" width="76" height="76" />
        <p className="nf-code" aria-hidden="true">404</p>
        <h1 id="nf-title">{t("Page not found")}</h1>
        <p className="nf-lead">{t("This plate left the kitchen. Try searching our menu or jump back to a popular spot below.")}</p>

        <form className="nf-search" onSubmit={search} role="search">
          <label htmlFor="nf-q" className="sr-only">{t("Search a dish or ingredient")}</label>
          <PiMagnifyingGlass aria-hidden="true" />
          <input
            id="nf-q"
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t("Search a dish or ingredient")}
          />
          <button type="submit" className="btn marigold">{t("Search")}</button>
        </form>

        <div className="nf-actions">
          <Link className="btn" to="/menu"><PiBookOpenText aria-hidden="true" /> {t("Browse the menu")}</Link>
          <Link className="btn ghost" to="/popular"><PiFlame aria-hidden="true" /> {t("Popular dishes")}</Link>
          <Link className="btn ghost" to="/contact"><PiCalendarCheck aria-hidden="true" /> {t("Book a table")}</Link>
          <Link className="btn ghost" to="/"><PiHouse aria-hidden="true" /> {t("Home")}</Link>
        </div>
      </div>
    </section>
  );
}
