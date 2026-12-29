/** About: an arched welcome, the story as three kitchen tiles, what we hold to, and a visit card. Only facts the site can stand behind. */
import { PiCookingPot, PiLeaf, PiTag, PiArrowRight } from "react-icons/pi";
import { FindUs } from "../components/FindUs.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { localize } from "../lib/place.js";

const VALUES = [
  [PiCookingPot, "Cooked to order", "Your plate starts when your order does."],
  [PiLeaf, "Clearly marked", "Every dish shows whether it is vegetarian, how hot it is and what goes in it."],
  [PiTag, "Plain prices", "The price on the menu is in rupees, next to the dish."],
];
const STORY = [
  ["The pot and the flame", "Curries are built from onion, tomato and whole spices, and dal is given the time it needs.", "/photos/shahi-paneer.jpg", "main-course", "See the main course"],
  ["The tawa and the steamer", "South Indian plates come off a hot griddle and out of the steamer: dosas, idlis and vadas with sambar and chutneys.", "/photos/idli-platter.jpg", "south-indian", "See South Indian dishes"],
  ["The wok and the counter", "For quick cravings there are noodles, momos, rolls and chaat.", "/photos/veg-momos.jpg", "fast-food", "See fast food"],
];

export default function About() {
  const { settings, menu } = useApp();
  const counts = [
    ["Dishes on the menu", menu.length],
    ["Vegetarian", menu.filter(d => d.veg !== false).length],
    ["Cuisines", new Set(menu.map(d => d.category)).size],
  ];
  return (
    <>
      <header className="wrap ab-hero">
        <div>
          <h1>{localize("A neighbourhood kitchen in Sardarpura", settings)}</h1>
          <p>{settings.tagline}</p>
          <Link to="/menu" className="btn">See the menu <PiArrowRight aria-hidden="true" /></Link>
        </div>
        <img className="arched" src="/photos/gallery/arch.jpg" alt="" width="960" height="1444" fetchPriority="high" />
      </header>

      <section className="wrap ab-say">
        <p className="reveal">{localize("We cook the food you order when you order it, in Jodhpur, the city we call home.", settings)}</p>
        {menu.length > 0 && (
          <dl className="reveal">
            {counts.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
          </dl>
        )}
      </section>

      <section className="wrap ab-kitchen" aria-labelledby="kitchen">
        <h2 id="kitchen">Three corners of the kitchen</h2>
        <div>
          {STORY.map(([title, text, img, cat, label]) => (
            <article key={title} className="reveal">
              <img src={img} alt="" loading="lazy" />
              <h3>{title}</h3>
              <p>{text}</p>
              <Link to={`/cuisine/${cat}`} className="text-link">{label}</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap ab-hold" aria-labelledby="hold">
        <img className="arched" src="/photos/gallery/spices.jpg" alt="" width="960" height="792" loading="lazy" />
        <div>
          <h2 id="hold">What we hold to</h2>
          <ul>
            {VALUES.map(([Icon, title, text]) => <li key={title} className="reveal"><Icon aria-hidden="true" /><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ul>
        </div>
      </section>

      <FindUs title="Come and sit down" />
    </>
  );
}
