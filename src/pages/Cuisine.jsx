/** One page per cuisine: its own photograph, a short note and every dish in it. */
import { PiBookOpenText, PiQrCode, PiCalendarCheck } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { MenuCard } from "../components/MenuCard.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { categories, labelFor } from "../constants.js";

export const CUISINES = {
  "snacks": ["/photos/paneer-tikka.jpg", "Off the skewer and out of the fryer. Order a few and share them while the mains cook."],
  "main-course": ["/photos/dal-makhani.jpg", "Curries, dal and biryani. These are the plates to build a full meal around."],
  "south-indian": ["/photos/butter-dosa.jpg", "Dosas, idlis and vadas from the griddle and the steamer, with sambar and chutney."],
  "chinese": ["/photos/chili-paneer.jpg", "The Indian take on Chinese cooking: hot wok, garlic, chilli and soy."],
  "fast-food": ["/photos/veg-burger.jpg", "Burgers, pizza, momos, fries and chaat for a quick bite."],
  "desserts": ["/photos/kesar-rasmalai.jpg", "Something sweet to finish, warm or chilled."],
  "drinks": ["/photos/hazelnut-frappe.jpg", "Lassi, chaas, coffee and coolers to go beside the food."],
};

export default function Cuisine({ id }) {
  const { menu, loading } = useApp();
  const [image, intro] = CUISINES[id] || [];
  const list = menu.filter(d => d.category === id);
  if (!image) return <div className="wrap pad center"><h1>Cuisine not found</h1><Link className="btn" to="/menu">Back to the menu</Link></div>;
  return (
    <>
      <PageHead image={image} title={labelFor(id)}><p>{intro}</p></PageHead>
      <div className="wrap pad">
        <nav className="cuisine-links" aria-label="Other cuisines">
          {categories.slice(1).map(c => <Link key={c} to={`/cuisine/${c}`} aria-current={c === id ? "page" : undefined}>{labelFor(c)}</Link>)}
        </nav>
        {!loading && <p className="count">{list.length} {list.length === 1 ? "dish" : "dishes"}{list.length > 0 && `, from ₹${Math.min(...list.map(d => d.price))}`}</p>}
        <div className="dish-grid">{list.map(d => <MenuCard key={d.id} item={d} />)}</div>
        <div className="actions cuisine-actions">
          <Link to="/menu" className="btn"><PiBookOpenText aria-hidden="true" /> Full menu</Link>
          <Link to="/how-to-order" className="btn ghost"><PiQrCode aria-hidden="true" /> How to order by QR</Link>
          <Link to="/contact" className="btn ghost"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
        </div>
      </div>
    </>
  );
}
