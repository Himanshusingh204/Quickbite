/** A designed menu card with photographs, made for A4 printing or saving as PDF. Always current with the dashboard. */
import { useEffect, useState } from "react";
import { PiPrinter, PiArrowLeft } from "react-icons/pi";
import { useApp } from "../store/AppStore.jsx";
import { Link } from "../lib/router.jsx";
import { categories, labelFor, placeholderFor, RESTAURANT_INFO } from "../constants.js";
import { fallback } from "../components/MenuCard.jsx";

export default function PrintMenu() {
  const { menu, settings, loading } = useApp();
  const [photos, setPhotos] = useState(true);
  const [ready, setReady] = useState(false);

  // Printing before the pictures arrive would leave holes, so wait for them
  useEffect(() => {
    if (loading) return;
    setReady(false);
    let live = true;
    const images = [...document.querySelectorAll(".menu-card-print img")];
    Promise.all(images.map(i => i.decode().catch(() => {}))).then(() => live && setReady(true));
    return () => { live = false; };
  }, [loading, photos, menu]);

  const groups = categories.slice(1).map(c => [c, menu.filter(d => d.category === c && d.available !== false)]).filter(g => g[1].length);

  return (
    <div className="print-page">
      <div className="print-tools no-print">
        <Link to="/menu" className="btn ghost small"><PiArrowLeft size={16} aria-hidden="true" /> Back</Link>
        <label className="check"><input type="checkbox" checked={photos} onChange={e => setPhotos(e.target.checked)} /> With photos</label>
        <button className="btn small" disabled={!ready} onClick={() => window.print()}><PiPrinter size={16} aria-hidden="true" /> {ready ? "Print or save as PDF" : "Loading photos…"}</button>
      </div>

      <div className="menu-card-print">
        <header>
          <img src="/photos/hero.jpg" alt="" />
          <div><h1>{settings.name}</h1><p>{settings.tagline}</p><p>{settings.address}</p></div>
        </header>
        {groups.map(([c, list], n) => (
          <section key={c} className={`course course-${n % 4}`}>
            <h2>{labelFor(c)}</h2>
            <ul>
              {list.map(d => (
                <li key={d.id}>
                  {photos && <img src={d.image || placeholderFor(d.category)} alt="" onError={fallback} />}
                  <div>
                    <p className="line"><span className={`veg-mark ${d.veg !== false ? "is-veg" : "is-nonveg"}`} role="img" aria-label={d.veg !== false ? "Vegetarian" : "Non-vegetarian"} /><b>{d.name}</b><i aria-hidden="true" /><strong>₹{d.price}</strong></p>
                    <p>{d.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <footer>
          <p>{settings.hours}. {RESTAURANT_INFO.phone}</p>
          <p>Please tell us about any allergy before you order. Prices may change.</p>
        </footer>
      </div>
    </div>
  );
}
