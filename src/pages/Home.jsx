/** Home: full-screen photo, shortcuts, favourites, the menu explorer and how table ordering works. */
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { PiQrCode, PiForkKnife, PiReceipt, PiCalendarCheck, PiHeart, PiPrinter, PiWarningCircle, PiUsersThree, PiBookOpenText, PiArrowRight, PiCaretLeft, PiCaretRight } from "react-icons/pi";
import { Link, navigate } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { localize } from "../lib/place.js";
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

const HERO_SLIDES = [
  {
    src: "/photos/hero.jpg",
    srcSet: "/photos/hero-768.jpg 768w, /photos/hero.jpg 1344w",
    alt: "Curries in copper bowls, rice, breads and paneer tikka laid out on a table",
    title: "Cooked when you order, here in Jodhpur.",
    sub: "Curries, tandoor, dosas and sweets in Sardarpura, Jodhpur.",
    cta: ["/menu", "See the menu"],
  },
  {
    src: "/photos/shahi-paneer.jpg",
    alt: "Creamy shahi paneer curry served hot in a bowl",
    title: "Rich curries & smoky tandoor favourites.",
    sub: "Slow-simmered dal makhani, shahi paneer and crisp kebabs made fresh.",
    cta: ["/cuisine/main-course", "Explore main course"],
  },
  {
    src: "/photos/dum-biryani.jpg",
    alt: "Fragrant vegetable dum biryani garnished with herbs",
    title: "Order at your table, or book with zero hassle.",
    sub: "Scan your table QR or pick a table online before you arrive.",
    cta: ["/order", "Order food"],
  },
  {
    src: "/photos/butter-dosa.jpg",
    alt: "Golden crispy butter masala dosa served with sambar and chutneys",
    title: "Golden dosas & budget plates under ₹200.",
    sub: "Hot South Indian tiffin, street chaat and chilled lassi all day.",
    cta: ["/under-200", "See under ₹200"],
  },
];

export default function Home() {
  const { menu, settings, loading, error, retry } = useApp();
  const special = menu.find(i => i.id === settings.special && i.available !== false);
  const favourites = useMemo(() => menu.filter(i => i.popular && i.available !== false), [menu]);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setSlide(s => (s + 1) % HERO_SLIDES.length), 5500);
    return () => clearInterval(id);
  }, [paused]);

  const current = HERO_SLIDES[slide];
  const step = dir => setSlide(s => (s + dir + HERO_SLIDES.length) % HERO_SLIDES.length);

  return (
    <>
      <section
        className="hero hero-carousel"
        aria-roledescription="carousel"
        aria-label="Featured dishes"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="hero-media">
          {HERO_SLIDES.map((s, i) => (
            <img
              key={s.src}
              src={s.src}
              srcSet={s.srcSet}
              sizes="100vw"
              alt={s.alt}
              className={i === slide ? "hero-slide active" : "hero-slide"}
              fetchPriority={i === 0 ? "high" : "low"}
              loading={i === 0 ? "eager" : "lazy"}
              aria-hidden={i !== slide}
              width="1344"
              height="756"
            />
          ))}
        </div>
        <div className="wrap hero-content" key={slide}>
          <OpenBadge />
          <h1>{localize(current.title, settings)}</h1>
          <p>{slide === 0 ? localize("Curries, tandoor, dosas and sweets in Sardarpura, Jodhpur.", settings) : localize(current.sub, settings)}</p>
          <div className="actions">
            <Link to={current.cta[0]} className="btn marigold"><PiBookOpenText aria-hidden="true" /> {current.cta[1]}</Link>
            <Link to="/contact" className="btn light"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
          </div>
        </div>
        <div className="hero-controls" aria-label="Carousel controls">
          <button type="button" className="hero-arrow" onClick={() => step(-1)} aria-label="Previous slide"><PiCaretLeft aria-hidden="true" /></button>
          <div className="hero-dots" role="tablist" aria-label="Choose slide">
            {HERO_SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                role="tab"
                aria-selected={i === slide}
                aria-label={`Show slide ${i + 1}: ${localize(s.title, settings)}`}
                className={i === slide ? "on" : ""}
                onClick={() => setSlide(i)}
              />
            ))}
          </div>
          <button type="button" className="hero-arrow" onClick={() => step(1)} aria-label="Next slide"><PiCaretRight aria-hidden="true" /></button>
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

      <ReserveBar />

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

      <Glimpse />

      <Reviews />

      <FindUs title="Come by, or call ahead" />
    </>
  );
}

const GLIMPSE = [
  ["thali", "A full thali"], ["courtyard", "Our courtyard"], ["chai", "Masala chai"],
  ["jharokha", "A carved window"], ["naan", "Naan from the tandoor"], ["spices", "Whole spices"],
];
const dayIST = n => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + n * 86400_000));

/** Start a table request from the home page; the contact page opens with these filled in. */
function ReserveBar() {
  const go = e => {
    e.preventDefault();
    navigate(`/contact?${new URLSearchParams(new FormData(e.currentTarget))}`);
  };
  return (
    <form className="wrap reserve-bar" onSubmit={go} aria-labelledby="reserve-title">
      <h2 id="reserve-title">Reserve a table</h2>
      <label><span>Date</span><input type="date" name="date" min={dayIST(0)} defaultValue={dayIST(0)} required /></label>
      <label><span>Time</span><input type="time" name="time" defaultValue="19:30" required /></label>
      <label><span>Guests</span><input type="number" name="guests" min="1" max="50" defaultValue="2" required /></label>
      <button className="btn marigold"><PiCalendarCheck aria-hidden="true" /> Continue</button>
    </form>
  );
}

function Glimpse() {
  return (
    <section className="pad wrap" aria-labelledby="glimpse-title">
      <h2 id="glimpse-title">A look inside</h2>
      <ul className="glimpse">
        {GLIMPSE.map(([file, alt]) => <li key={file}><img src={`/photos/gallery/thumbs/${file}.jpg`} alt={alt} loading="lazy" /></li>)}
      </ul>
      <p><Link to="/gallery" className="btn ghost">Open the gallery <PiArrowRight aria-hidden="true" /></Link></p>
    </section>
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
            <Link to={`/dish/${shown.id}`} className="explorer-photo">
              <img key={shown.id} src={shown.image || placeholderFor(shown.category)} alt={shown.name} onError={fallback} />
              <span className="glass"><b>{shown.name}</b> See the full dish</span>
            </Link>
          )}
        </div>
        <p><Link to={`/cuisine/${cat}`} className="btn ghost">All {labelFor(cat).toLowerCase()} <PiArrowRight aria-hidden="true" /></Link></p>
      </div>
    </section>
  );
}
