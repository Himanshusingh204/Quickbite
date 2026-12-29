/** The favourites: one large dish and four beside it — entire cards clickable with crisp hover zoom. */
import { PiArrowRight } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { fallback } from "./MenuCard.jsx";
import { AddToOrder, SaveButton } from "./DishActions.jsx";
import { labelFor, placeholderFor } from "../constants.js";

export function Showcase({ items }) {
  const list = items.slice(0, 5);
  if (!list.length) return null;
  return (
    <section className="showcase" aria-labelledby="showcase-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="showcase-title">What people ask for</h2>
          <Link to="/popular" className="btn marigold">All popular dishes <PiArrowRight aria-hidden="true" /></Link>
        </div>
        <ul className="fav-grid">
          {list.map(d => (
            <li key={d.id} className="fav-card reveal in">
              <Link to={`/dish/${d.id}`} className="fav-cover" aria-label={`${d.name}, ₹${d.price}`}>
                <img src={d.image || placeholderFor(d.category)} alt="" loading="lazy" decoding="async" onError={fallback} />
              </Link>
              <SaveButton id={d.id} name={d.name} />
              <div className="fav-info">
                <small>{labelFor(d.category)}</small>
                <h3><Link to={`/dish/${d.id}`}>{d.name}</Link></h3>
                <span><b>₹{d.price}</b><AddToOrder item={d} /></span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
