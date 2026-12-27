/** One dish: large photo, story, ingredients, allergens, pairings and next/previous. */
import { useEffect } from "react";
import { PiWarning, PiForkKnife, PiUsersThree, PiQrCode, PiPepperFill } from "react-icons/pi";
import { useApp } from "../store/AppStore.jsx";
import { useStore, tableStore } from "../store/cart.js";
import { Link } from "../lib/router.jsx";
import { MenuCard, fallback } from "../components/MenuCard.jsx";
import { AddToOrder, SaveButton, ShareButton } from "../components/DishActions.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { labelFor, placeholderFor, thumb } from "../constants.js";

// Which cuisines go well beside each other
const PAIRS = {
  "snacks": ["drinks", "main-course"], "main-course": ["drinks", "desserts"], "south-indian": ["drinks", "desserts"],
  "chinese": ["drinks", "desserts"], "fast-food": ["drinks", "desserts"], "desserts": ["drinks", "snacks"], "drinks": ["snacks", "fast-food"],
};
const HEAT = ["Not spicy", "Mild", "Medium hot", "Very hot"];

export default function Dish({ id }) {
  const { menu, settings, loading, error, retry } = useApp();
  const table = useStore(tableStore);
  const index = menu.findIndex(i => i.id === id);
  const item = menu[index];
  useEffect(() => { if (item) document.title = `${item.name} | Jhatpat Bites, Jodhpur`; }, [item]);

  if (loading) return <div className="wrap pad page-wait"><div className="dish skeleton" /></div>;
  if (!item) {
    return (
      <div className="wrap pad center">
        <h1>{error ? "This dish didn’t load" : "Dish not found"}</h1>
        <p>{error || "This dish may have been removed or renamed."}</p>
        {error && <button className="btn ghost" onClick={retry}>Try again</button>}
        <Link className="btn" to="/menu">Back to the menu</Link>
      </div>
    );
  }

  const available = item.available !== false;
  const others = menu.filter(i => i.id !== item.id && i.available !== false);
  const pairs = (PAIRS[item.category] || []).flatMap((c, n) => others.filter(i => i.category === c).slice(0, n ? 1 : 2));
  const related = others.filter(i => i.category === item.category && !pairs.includes(i)).slice(0, 4);
  const prev = menu[(index - 1 + menu.length) % menu.length];
  const next = menu[(index + 1) % menu.length];
  const photo = item.image || placeholderFor(item.category);
  const spice = HEAT[item.spice] ? item.spice : 0;

  return (
    <article className={`dish-detail tone-${item.category}`} key={item.id}>
      <div className="wrap">
        <div className="pd">
          <figure className="pd-photo">
            <img src={photo} alt={item.name} width="960" height="720" fetchPriority="high" onError={fallback} />
          </figure>
          <div className="pd-info">
            <nav aria-label="Breadcrumb" className="crumbs">
              <Link to="/menu">Menu</Link><span aria-hidden="true">/</span><Link to={`/cuisine/${item.category}`}>{labelFor(item.category)}</Link>
            </nav>
            <h1>{item.name}</h1>
            <p className="dish-intro">{item.description}</p>
            <div className="detail-price">
              <span className="price-tag">₹{item.price}</span>
              {!available ? <span className="flag off">Sold out today</span> : item.popular && <span className="flag">Popular</span>}
            </div>
            <div className="actions">
              <AddToOrder item={item} />
              {table
                ? <Link className="btn light" to={`/order?t=${table}`}>View my order</Link>
                : <Link className="btn marigold" to="/contact">Book a table</Link>}
              {settings.whatsapp && <a className="btn light" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hello, I have a question about ${item.name}.`)}`}>Ask on WhatsApp</a>}
              <ShareButton name={item.name} />
              <SaveButton id={item.id} name={item.name} />
            </div>
            <ul className="pd-facts">
              <li><span className={`veg-mark ${item.veg !== false ? "is-veg" : "is-nonveg"}`} aria-hidden="true" />{item.veg !== false ? "Vegetarian" : "Non-vegetarian"}</li>
              <li><span className="heat" aria-hidden="true">{[1, 2, 3].map(n => <PiPepperFill key={n} className={n <= spice ? "on" : ""} />)}</span>{HEAT[spice]}</li>
              {item.serving && <li><PiUsersThree aria-hidden="true" />{item.serving}</li>}
            </ul>
            {item.ingredients && (
              <>
                <h2><PiForkKnife aria-hidden="true" /> What goes in it</h2>
                <ul className="ingredients">{item.ingredients.split(",").map(x => <li key={x}>{x.trim()}</li>)}</ul>
              </>
            )}
            <div className="allergy">
              <PiWarning aria-hidden="true" />
              <p><strong>Allergens: {item.allergens || "ask our staff"}.</strong> This is the usual recipe. Our kitchen also handles dairy, nuts, wheat and soy, so tell us about any allergy before you order.</p>
            </div>
          </div>
        </div>

        {item.story && (
          <section className="pd-story reveal">
            <h2>About this dish</h2>
            <p>{item.story}</p>
          </section>
        )}

        {!table && <p className="table-note reveal"><PiQrCode aria-hidden="true" /> Sitting with us now? Scan the QR code on your table to order this. <Link to="/how-to-order">How it works</Link></p>}

        {pairs.length > 0 && (
          <section className="dish-more" aria-labelledby="pairs">
            <h2 id="pairs">Goes well with</h2>
            <div className="dish-grid">{pairs.map(r => <div className="reveal" key={r.id}><MenuCard item={r} /></div>)}</div>
          </section>
        )}
        {related.length > 0 && (
          <section className="dish-more" aria-labelledby="more">
            <h2 id="more">More {labelFor(item.category).toLowerCase()}</h2>
            <div className="dish-grid">{related.map(r => <div className="reveal" key={r.id}><MenuCard item={r} /></div>)}</div>
          </section>
        )}
        {menu.length > 1 && (
          <nav className="pager" aria-label="Other dishes">
            {[[prev, "Previous dish"], [next, "Next dish"]].map(([dish, label]) => (
              <Link key={label} to={`/dish/${dish.id}`}>
                <img src={thumb(dish.image) || placeholderFor(dish.category)} alt="" loading="lazy" onError={fallback} />
                <span><small>{label}</small><b>{dish.name}</b></span>
              </Link>
            ))}
          </nav>
        )}
      </div>
      <FindUs title="Taste it at our table" />
    </article>
  );
}
