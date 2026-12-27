/** About: the story told in photographs, what we hold to, and a visit card. Only facts the site can stand behind. */
import { PiCookingPot, PiLeaf, PiTag, PiArrowRight } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

const VALUES = [
  [PiCookingPot, "Cooked to order", "Your plate starts when your order does."],
  [PiLeaf, "Clearly marked", "Every dish shows whether it is vegetarian, how hot it is and what goes in it."],
  [PiTag, "Plain prices", "The price on the menu is in rupees, next to the dish."],
];
const STORY = [
  ["The tawa and the steamer", "South Indian plates come off a hot griddle and out of the steamer: dosas, idlis and vadas with sambar and chutneys.", "/photos/idli-platter.jpg", "south-indian", "See South Indian dishes"],
  ["The pot and the flame", "Curries are built from onion, tomato and whole spices, and dal is given the time it needs.", "/photos/shahi-paneer.jpg", "main-course", "See the main course"],
  ["The wok and the counter", "For quick cravings there are noodles, momos, rolls and chaat.", "/photos/veg-momos.jpg", "fast-food", "See fast food"],
];

export default function About() {
  const { settings, menu } = useApp();
  const veg = menu.filter(d => d.veg !== false).length;
  return (
    <>
      <PageHead image="/photos/gallery/courtyard.jpg" title="A neighbourhood kitchen in Sardarpura"><p>{settings.tagline}</p></PageHead>

      <section className="pad wrap about-intro">
        <p className="statement reveal">We cook the food you order when you order it, in the blue city we call home.</p>
        {menu.length > 0 && (
          <dl className="counts reveal">
            <div><dt>Dishes on the menu</dt><dd>{menu.length}</dd></div>
            <div><dt>Vegetarian</dt><dd>{veg}</dd></div>
            <div><dt>Cuisines</dt><dd>{new Set(menu.map(d => d.category)).size}</dd></div>
          </dl>
        )}
      </section>

      {STORY.map(([title, text, img, cat, label], i) => (
        <section key={title} className={`story-row${i % 2 ? " flip" : ""}${i === 1 ? " dark" : ""}`}>
          <div className="story-photo"><img src={img} alt="" loading="lazy" /></div>
          <div className="story-text reveal"><h2>{title}</h2><p>{text}</p><Link to={`/cuisine/${cat}`} className={`btn${i === 1 ? " marigold" : ""}`}>{label} <PiArrowRight aria-hidden="true" /></Link></div>
        </section>
      ))}

      <section className="pad wrap" aria-labelledby="hold">
        <h2 id="hold">What we hold to</h2>
        <ul className="values">
          {VALUES.map(([Icon, title, text]) => <li key={title} className="reveal"><Icon size={42} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></li>)}
        </ul>
      </section>

      <FindUs title="Come and sit down" />
    </>
  );
}
