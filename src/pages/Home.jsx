/** Home: full-screen photo, shortcuts, favourites, the menu explorer and how table ordering works. */
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { PiQrCode, PiForkKnife, PiReceipt, PiCalendarCheck, PiHeart, PiPrinter, PiWarningCircle, PiUsersThree, PiBookOpenText, PiArrowRight } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { fallback } from "../components/MenuCard.jsx";
import { OpenBadge } from "../components/OpenBadge.jsx";
import { Showcase } from "../components/Showcase.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { categories, labelFor, placeholderFor, thumb } from "../constants.js";

const QUICK = [
  ["/how-to-order", PiQrCode, "Order by QR"],
  ["/contact", PiCalendarCheck, "Book a table"],
  ["/menu?saved=1", PiHeart, "Your saved dishes"],
  ["/allergens", PiWarningCircle, "Allergen guide"],
  ["/group-dining", PiUsersThree, "Group dining"],
  ["/print-menu", PiPrinter, "Printable menu"],
];
const PICKS = [
  ["/popular", "/photos/dum-biryani.jpg", "Popular dishes", "What guests ask for most"],
  ["/under-200", "/photos/butter-dosa.jpg", "Under ₹200", "Easy on the wallet"],
  ["/sweets-and-drinks", "/photos/kesar-rasmalai.jpg", "Sweets and drinks", "Cold sips and desserts"],
  ["/visit", "/photos/gallery/courtyard.jpg", "Visit us", "Hours, map and how to pay"],
];
const STEPS = [
  [PiQrCode, "Scan the code", "Point your camera at the card on your table. No app to install."],
  [PiForkKnife, "Pick and send", "Add dishes, leave a note and send your order to the kitchen."],
  [PiReceipt, "Eat, then pay", "Follow your order on your phone and pay at the counter."],
];

export default function Home() {
  const { menu, settings, loading, error, retry } = useApp();
  const special = menu.find(i => i.id === settings.special && i.available !== false);
  const favourites = useMemo(() => menu.filter(i => i.popular && i.available !== false), [menu]);

  return (
    <>
      <section className="hero">
        <div className="hero-media"><img src="/photos/hero.jpg" srcSet="/photos/hero-768.jpg 768w, /photos/hero.jpg 1344w" sizes="100vw" alt="Curries in copper bowls, rice, breads and paneer tikka laid out on a table" fetchPriority="high" width="1344" height="756" /></div>
        <div className="wrap hero-content">
          <OpenBadge />
          <h1>Cooked when you order, in the blue city.</h1>
          <p>Curries, tandoor, dosas and sweets in {settings.address.split(",")[0]}, Jodhpur.</p>
          <div className="actions">
            <Link to="/menu" className="btn marigold"><PiBookOpenText aria-hidden="true" /> See the menu</Link>
            <Link to="/contact" className="btn light"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
          </div>
        </div>
        {special && (
          <Link to={`/dish/${special.id}`} className="hero-special glass">
            <img src={special.image} alt="" onError={fallback} />
            <span><small>Today's special</small><b>{special.name}</b>₹{special.price}</span>
          </Link>
        )}
      </section>

      <nav className="shortcuts" aria-label="Shortcuts">
        <ul className="wrap">
          {QUICK.map(([to, Icon, title]) => <li key={to}><Link to={to}><Icon aria-hidden="true" />{title}</Link></li>)}
        </ul>
      </nav>

      {!loading && <Showcase items={favourites} />}
      {error && <div className="wrap notice bad" role="alert">{error} <button className="btn small" onClick={retry}>Try again</button></div>}

      <Explorer menu={menu} />

      <section className="pad wrap" aria-labelledby="picks-title">
        <h2 id="picks-title">Find what you feel like</h2>
        <ul className="home-tiles">
          {PICKS.map(([to, img, title, text]) => (
            <li key={to} className="reveal">
              <Link to={to}><img src={img} alt="" loading="lazy" /><span><b>{title} <PiArrowRight aria-hidden="true" /></b>{text}</span></Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="band order-band" aria-labelledby="steps-title">
        <img className="band-bg" src="/photos/about.jpg" alt="" loading="lazy" />
        <div className="wrap">
          <h2 id="steps-title">Order from your table</h2>
          <ol>
            {STEPS.map(([Icon, title, text]) => (
              <li key={title} className="glass-dark reveal"><Icon size={40} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
          <p><Link to="/how-to-order" className="btn marigold"><PiQrCode aria-hidden="true" /> How QR ordering works</Link></p>
        </div>
      </section>

      <Reviews />

      <FindUs title="Come by, or call ahead" />
    </>
  );
}

/** Reviews from guests whose table order was paid. The section is absent until there is one. */
function Reviews() {
  const [list, setList] = useState([]);
  useEffect(() => { api("/reviews").then(setList).catch(() => {}); }, []);
  if (!list.length) return null;
  return (
    <section className="pad wrap" aria-labelledby="reviews-title">
      <h2 id="reviews-title">From people who ate here</h2>
      <div className="reviews">
        {list.map(r => (
          <blockquote key={r.id} className="reveal">
            <p className="stars-shown" aria-label={`${r.rating} of 5 stars`}>{"★".repeat(r.rating)}</p>
            <p>{r.review}</p>
            <footer>Table order, {new Date(r.day).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}</footer>
          </blockquote>
        ))}
      </div>
    </section>
  );
}

/** Pick a cuisine, then point at a dish to see it large. */
function Explorer({ menu }) {
  const [cat, setCat] = useState("main-course");
  const [active, setActive] = useState(null);
  const dishes = menu.filter(d => d.category === cat && d.available !== false).slice(0, 6);
  const shown = dishes.find(d => d.id === active) || dishes[0];

  return (
    <section className="explorer pad" aria-labelledby="explore-title">
      <div className="wrap">
        <h2 id="explore-title">Explore the menu</h2>
        <div className="chips" role="group" aria-label="Cuisine">
          {categories.slice(1).map(c => <button key={c} aria-pressed={cat === c} onClick={() => { setCat(c); setActive(null); }}>{labelFor(c)}</button>)}
        </div>
        <div className="explorer-grid">
          <ul>
            {!dishes.length && !menu.length && [0, 1, 2, 3].map(i => <li key={i} className="skeleton skeleton-row" aria-hidden="true" />)}
            {dishes.map(d => (
              <li key={d.id} className={shown?.id === d.id ? "on" : ""}>
                <Link to={`/dish/${d.id}`} onMouseEnter={() => setActive(d.id)} onFocus={() => setActive(d.id)}>
                  <img src={thumb(d.image) || placeholderFor(d.category)} alt="" loading="lazy" onError={fallback} />
                  <span><b>{d.name}</b><small>{d.description}</small></span>
                  <strong>₹{d.price}</strong>
                </Link>
              </li>
            ))}
          </ul>
          {shown && (
            <Link to={`/dish/${shown.id}`} className="explorer-photo" tabIndex={-1} aria-hidden="true">
              <img key={shown.id} src={shown.image || placeholderFor(shown.category)} alt="" onError={fallback} />
              <span className="glass"><b>{shown.name}</b> See the full dish</span>
            </Link>
          )}
        </div>
        <p><Link to={`/cuisine/${cat}`} className="btn ghost">All {labelFor(cat).toLowerCase()} <PiArrowRight aria-hidden="true" /></Link></p>
      </div>
    </section>
  );
}
