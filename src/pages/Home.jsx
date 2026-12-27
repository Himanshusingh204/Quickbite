/** Home: full-screen photo, an interactive menu explorer, a swipeable rail of favourites and full-width photo bands. */
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { PiQrCode, PiForkKnife, PiReceipt } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { fallback } from "../components/MenuCard.jsx";
import { OpenBadge } from "../components/OpenBadge.jsx";
import { Showcase } from "../components/Showcase.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { categories, labelFor, placeholderFor, thumb } from "../constants.js";

const DAY = [
  { time: "Morning", title: "Dosa on the tawa", text: "Crisp, buttered and folded as you order.", img: "/photos/butter-dosa.jpg", cat: "south-indian" },
  { time: "Midday", title: "Slow-cooked dal", text: "Black lentils, butter and cream, with tandoor bread.", img: "/photos/dal-makhani.jpg", cat: "main-course" },
  { time: "Evening", title: "The tandoor is lit", text: "Paneer off the skewer with mint chutney.", img: "/photos/paneer-tikka.jpg", cat: "snacks" },
  { time: "Night", title: "Cold and sweet", text: "Saffron rasmalai for the walk home.", img: "/photos/kesar-rasmalai.jpg", cat: "desserts" },
];
const DO = [
  ["/how-to-order", "/photos/gallery/thali.jpg", "Order by QR", "Scan your table card and send the order."],
  ["/contact", "/photos/gallery/courtyard.jpg", "Book a table", "Send a request and add it to your calendar."],
  ["/menu?saved=1", "/photos/gallery/chai.jpg", "Your saved dishes", "Tap the heart on a dish to keep it here."],
  ["/print-menu", "/photos/gallery/spices.jpg", "Printable menu", "The whole menu with photos, on paper."],
  ["/allergens", "/photos/gallery/chillies.jpg", "Allergen guide", "Check every dish before you order."],
  ["/group-dining", "/photos/gallery/samosa.jpg", "Group dining", "Birthdays, families and office lunches."],
];
const STEPS = [
  [PiQrCode, "Scan the code", "Point your camera at the card on your table. No app to install."],
  [PiForkKnife, "Pick and send", "Add dishes, leave a note and send your order to the kitchen."],
  [PiReceipt, "Eat, then pay", "Follow your order on your phone and pay at the counter."],
];
const CITY = [["jharokha", "Carved sandstone balconies"], ["chillies", "Red chillies drying"], ["thali", "A thali with breads and curries"], ["naan", "Bread from the tandoor"], ["arch", "A fort gateway"], ["samosa", "Fresh samosas"], ["vadapav", "Vada pav with chutneys"]];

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
            <Link to="/menu" className="btn marigold">See the menu</Link>
            <Link to="/contact" className="btn light">Book a table</Link>
          </div>
          <p><Link to="/how-to-order" className="hero-qr"><PiQrCode aria-hidden="true" /> At a table? Order by QR code</Link></p>
        </div>
        {special && (
          <Link to={`/dish/${special.id}`} className="hero-special glass">
            <img src={special.image} alt="" onError={fallback} />
            <span><small>Today's special</small><b>{special.name}</b>₹{special.price}</span>
          </Link>
        )}
      </section>

      {menu.length > 0 && (
        <div className="ticker" aria-hidden="true">
          <div>{[0, 1].map(n => <span key={n}>{favourites.map(d => <em key={d.id}>{d.name}</em>)}</span>)}</div>
        </div>
      )}

      <Explorer menu={menu} />

      <section className="band order-band" aria-labelledby="steps-title">
        <img className="band-bg" src="/photos/about.jpg" alt="" loading="lazy" />
        <div className="wrap">
          <h2 id="steps-title">Order from your table</h2>
          <ol>
            {STEPS.map(([Icon, title, text]) => (
              <li key={title} className="glass-dark reveal"><Icon size={40} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
          <p><Link to="/how-to-order" className="btn marigold">How QR ordering works</Link></p>
        </div>
      </section>

      <section className="day" aria-labelledby="day-title">
        <h2 id="day-title" className="wrap">A day in our kitchen</h2>
        <ul>
          {DAY.map(d => (
            <li key={d.time}>
              <Link to={`/menu?c=${d.cat}`}>
                <img src={thumb(d.img)} alt="" loading="lazy" />
                <span><small>{d.time}</small><b>{d.title}</b><em>{d.text}</em></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {!loading && <Showcase items={favourites} />}
      {error && <div className="wrap notice bad" role="alert">{error} <button className="btn small" onClick={retry}>Try again</button></div>}

      <section className="pad wrap" aria-labelledby="do-title">
        <h2 id="do-title">Do it from your phone</h2>
        <ul className="do-grid">
          {DO.map(([to, img, title, text]) => (
            <li key={title} className="reveal">
              <Link to={to}><img src={thumb(img)} alt="" loading="lazy" /><span><b>{title}</b>{text}</span></Link>
            </li>
          ))}
        </ul>
      </section>

      <Reviews />

      <section className="pad city" aria-labelledby="city-title">
        <div className="wrap section-head">
          <h2 id="city-title">From the blue city</h2>
          <Link to="/gallery" className="text-link">See the gallery</Link>
        </div>
        <div className="city-grid">
          {CITY.map(([n, alt]) => (
            <figure key={n} className="reveal">
              <img src={`/photos/gallery/thumbs/${n}.jpg`} alt={alt} loading="lazy" />
              <figcaption>{alt}</figcaption>
            </figure>
          ))}
        </div>
      </section>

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
        <p><Link to={`/cuisine/${cat}`} className="btn ghost">All {labelFor(cat).toLowerCase()}</Link></p>
      </div>
    </section>
  );
}
