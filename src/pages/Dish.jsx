/** Interactive Dish Detail page: warm editorial layout, multi-photo lightbox, customization chips, live subtotal & tabbed info. */
import { useEffect, useState } from "react";
import {
  PiWarning,
  PiForkKnife,
  PiUsersThree,
  PiQrCode,
  PiPepperFill,
  PiCaretLeft,
  PiCaretRight,
  PiWhatsappLogo,
  PiMinus,
  PiPlus,
  PiCheck,
  PiX,
  PiMagnifyingGlassPlus,
  PiBookOpenText,
} from "react-icons/pi";
import { useApp } from "../store/AppStore.jsx";
import { localize } from "../lib/place.js";
import { useStore, tableStore, cartStore, changeQty } from "../store/cart.js";
import { Link, navigate } from "../lib/router.jsx";
import { MenuCard, fallback } from "../components/MenuCard.jsx";
import { SaveButton, ShareButton } from "../components/DishActions.jsx";
import { QrModal } from "../components/QrModal.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { labelFor, placeholderFor, thumb } from "../constants.js";

const PAIRS = {
  "snacks": ["drinks", "main-course"], "main-course": ["drinks", "desserts"], "south-indian": ["drinks", "desserts"],
  "chinese": ["drinks", "desserts"], "fast-food": ["drinks", "desserts"], "desserts": ["drinks", "snacks"], "drinks": ["snacks", "fast-food"],
};
const HEAT = ["Not spicy", "Mild", "Medium hot", "Very hot"];
const SPICE_PICKS = ["Mild", "Regular", "Extra spicy"];
const PREFS = ["Less oil", "No onion-garlic (Jain)", "Extra chutney", "Pack separately"];

export default function Dish({ id }) {
  const { menu, settings, loading, error, retry } = useApp();
  const table = useStore(tableStore);
  const cartQty = useStore(cartStore)[id] || 0;
  const index = menu.findIndex(i => i.id === id);
  const item = menu[index];

  const [photoIdx, setPhotoIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [qty, setQty] = useState(1);
  const [spicePick, setSpicePick] = useState("Regular");
  const [prefs, setPrefs] = useState([]);
  const [tab, setTab] = useState("overview");
  const [added, setAdded] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    setPhotoIdx(0);
    setZoom(false);
    setQty(1);
    setPrefs([]);
    setTab("overview");
    setAdded(false);
    if (item) document.title = `${item.name} | ${settings.name}`;
  }, [item, id, settings.name]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = e => {
      if (e.key === "Escape") setZoom(false);
      else if (e.key === "ArrowRight") setPhotoIdx(i => (i + 1) % Math.max(1, item?.images?.length || 1));
      else if (e.key === "ArrowLeft") setPhotoIdx(i => (i - 1 + Math.max(1, item?.images?.length || 1)) % Math.max(1, item?.images?.length || 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, item]);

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

  const gallery = (Array.isArray(item.images) && item.images.length
    ? item.images
    : [item.image || placeholderFor(item.category)]
  ).filter(Boolean);
  const safeIdx = Math.min(photoIdx, gallery.length - 1);
  const currentPhoto = gallery[safeIdx] || placeholderFor(item.category);
  const available = item.available !== false;
  const others = menu.filter(i => i.id !== item.id && i.available !== false);
  const pairs = (PAIRS[item.category] || []).flatMap((c, n) => others.filter(i => i.category === c).slice(0, n ? 1 : 2));
  const related = others.filter(i => i.category === item.category && !pairs.includes(i)).slice(0, 4);
  const prev = menu[(index - 1 + menu.length) % menu.length];
  const next = menu[(index + 1) % menu.length];
  const spice = HEAT[item.spice] ? item.spice : 0;
  const lineTotal = item.price * qty;

  const togglePref = p => setPrefs(list => list.includes(p) ? list.filter(x => x !== p) : [...list, p]);

  const addSelected = goAfter => {
    for (let i = 0; i < qty; i++) changeQty(item.id, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
    if (goAfter) navigate(table ? `/order?t=${table}` : "/order");
  };

  return (
    <article className="bistro-dish" key={item.id}>
      <div className="wrap">
        <nav aria-label="Breadcrumb" className="crumbs bistro-crumbs">
          <Link to="/menu">Menu</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/cuisine/${item.category}`}>{labelFor(item.category)}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{item.name}</span>
        </nav>

        <div className="bd-grid">
          {/* Interactive Photo Gallery + Click-to-Zoom Lightbox */}
          <div className="pd-gallery">
            <figure className="pd-photo bd-photo">
              <img
                src={currentPhoto}
                alt={`${item.name}${gallery.length > 1 ? ` — photo ${safeIdx + 1} of ${gallery.length}` : ""}`}
                width="960"
                height="720"
                fetchPriority="high"
                onError={fallback}
                onClick={() => setZoom(true)}
                style={{ cursor: "zoom-in" }}
              />
              <button type="button" className="bd-zoom-btn" onClick={() => setZoom(true)} aria-label="Zoom photo">
                <PiMagnifyingGlassPlus aria-hidden="true" />
              </button>
              {gallery.length > 1 && (
                <>
                  <button type="button" className="pd-gal-btn prev" aria-label="Previous photo" onClick={() => setPhotoIdx(i => (i - 1 + gallery.length) % gallery.length)}><PiCaretLeft /></button>
                  <button type="button" className="pd-gal-btn next" aria-label="Next photo" onClick={() => setPhotoIdx(i => (i + 1) % gallery.length)}><PiCaretRight /></button>
                  <span className="pd-gal-count" aria-live="polite">{safeIdx + 1} / {gallery.length}</span>
                </>
              )}
            </figure>
            {gallery.length > 1 && (
              <div className="pd-thumbs" role="group" aria-label="Dish photos">
                {gallery.map((src, i) => (
                  <button key={src + i} type="button" className={i === safeIdx ? "on" : ""} aria-pressed={i === safeIdx} aria-label={`View photo ${i + 1}`} onClick={() => setPhotoIdx(i)}>
                    <img src={thumb(src) || src} alt="" onError={fallback} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Warm Bistro Info & Interactive Order Configurator */}
          <div className="bd-panel">
            <div className="bd-meta-row">
              <span className={`veg-mark ${item.veg !== false ? "is-veg" : "is-nonveg"}`} aria-hidden="true" />
              <span>{item.veg !== false ? "Vegetarian" : "Non-vegetarian"}</span>
              <span className="bd-dot" aria-hidden="true">·</span>
              <span className="heat" aria-hidden="true">{[1, 2, 3].map(n => <PiPepperFill key={n} className={n <= spice ? "on" : ""} />)}</span>
              <span>{HEAT[spice]}</span>
              {item.prep_mins > 0 && <><span className="bd-dot" aria-hidden="true">·</span><span>~{item.prep_mins} mins</span></>}
              {item.calories > 0 && <><span className="bd-dot" aria-hidden="true">·</span><span>{item.calories} kcal</span></>}
              {!available ? <span className="bd-tag off">Sold out</span> : item.popular && <span className="bd-tag">Guest favourite</span>}
              {Array.isArray(item.tags) && item.tags.slice(0, 3).map(t => <span key={t} className="bd-tag">{t}</span>)}
            </div>

            <h1>{item.name}</h1>
            <p className="bd-desc">{item.description}</p>
            <p className="bd-price">₹{item.price} <small>{item.serving || "Freshly prepared to order"}</small></p>

            {/* Interactive Customization Chips */}
            {available && (
              <div className="bd-custom">
                <div className="bd-custom-group">
                  <span className="bd-label">Spice preference</span>
                  <div className="bd-chips" role="group" aria-label="Spice preference">
                    {SPICE_PICKS.map(s => (
                      <button key={s} type="button" aria-pressed={spicePick === s} className={spicePick === s ? "on" : ""} onClick={() => setSpicePick(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bd-custom-group">
                  <span className="bd-label">Kitchen note (optional)</span>
                  <div className="bd-chips" role="group" aria-label="Kitchen preferences">
                    {PREFS.map(p => (
                      <button key={p} type="button" aria-pressed={prefs.includes(p)} className={prefs.includes(p) ? "on" : ""} onClick={() => togglePref(p)}>
                        {prefs.includes(p) && <PiCheck aria-hidden="true" />} {p}
                      </button>
                    ))}
                  </div>
                </div>
                {(spicePick !== "Regular" || prefs.length > 0) && (
                  <p className="bd-note-preview">Note: {[spicePick !== "Regular" ? spicePick : "", ...prefs].filter(Boolean).join(", ")}</p>
                )}

                {/* Quantity Stepper + Live Total + Action Buttons */}
                <div className="bd-buy-row">
                  <div className="bd-qty" role="group" aria-label="Quantity">
                    <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease quantity"><PiMinus /></button>
                    <b aria-live="polite">{qty}</b>
                    <button type="button" onClick={() => setQty(q => Math.min(20, q + 1))} aria-label="Increase quantity"><PiPlus /></button>
                  </div>
                  <button type="button" className="btn bd-add-btn" onClick={() => addSelected(false)}>
                    {added ? <><PiCheck aria-hidden="true" /> Added to {table ? "order" : "pre-order"}</> : <>{table ? "Add to order" : "Add to pre-order"} · ₹{lineTotal}</>}
                  </button>
                </div>

                <div className="bd-secondary-row">
                  <button type="button" className="btn ghost small" onClick={() => addSelected(true)}>
                    <PiBookOpenText aria-hidden="true" /> {cartQty > 0 ? `Go to ${table ? "order" : "pre-order"} (${cartQty})` : "Add & book table"}
                  </button>
                  <button type="button" className="btn ghost small" onClick={() => setShowQr(true)}><PiQrCode aria-hidden="true" /> Dish QR</button>
                  <ShareButton name={item.name} />
                  <SaveButton id={item.id} name={item.name} />
                  {settings.whatsapp && (
                    <a className="btn ghost small" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hello, I want to ask about ${qty}× ${item.name} (${spicePick}).`)}`}>
                      <PiWhatsappLogo aria-hidden="true" /> WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Clean Tabbed Details (no wall of boxes) */}
            <div className="bd-tabs-wrap">
              <div className="bd-tabs" role="tablist" aria-label="Dish information">
                {[
                  ["overview", "Overview"],
                  item.ingredients && ["ingredients", "Ingredients"],
                  ["allergens", "Allergens"],
                ].filter(Boolean).map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="bd-tab-body" role="tabpanel">
                {tab === "overview" && (
                  <p><PiUsersThree aria-hidden="true" /> {item.story || localize(`${item.description} Prepared fresh when ordered in our Sardarpura kitchen.`, settings)}</p>
                )}
                {tab === "ingredients" && item.ingredients && (
                  <ul className="bd-ing-list"><PiForkKnife aria-hidden="true" />{item.ingredients.split(",").map(x => <li key={x}>{x.trim()}</li>)}</ul>
                )}
                {tab === "allergens" && (
                  <p className="bd-allergy-line"><PiWarning aria-hidden="true" /> <strong>Contains: {item.allergens || "Ask our staff"}.</strong> Our kitchen also handles dairy, nuts, wheat and soy.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {pairs.length > 0 && (
          <section className="dish-more" aria-labelledby="pairs">
            <h2 id="pairs">Pairs well with</h2>
            <div className="dish-grid">{pairs.map(r => <MenuCard key={r.id} item={r} />)}</div>
          </section>
        )}
        {related.length > 0 && (
          <section className="dish-more" aria-labelledby="more">
            <h2 id="more">More {labelFor(item.category).toLowerCase()}</h2>
            <div className="dish-grid">{related.map(r => <MenuCard key={r.id} item={r} />)}</div>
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

      {/* Fullscreen Lightbox Zoom */}
      {zoom && (
        <div className="bd-lightbox" role="dialog" aria-modal="true" aria-label={`${item.name} full photo`} onClick={e => { if (e.target === e.currentTarget) setZoom(false); }}>
          <button type="button" className="bd-lb-close" aria-label="Close photo" onClick={() => setZoom(false)}><PiX /></button>
          <img src={currentPhoto} alt={item.name} onError={fallback} />
          {gallery.length > 1 && (
            <>
              <button type="button" className="pd-gal-btn prev" aria-label="Previous photo" onClick={() => setPhotoIdx(i => (i - 1 + gallery.length) % gallery.length)}><PiCaretLeft /></button>
              <button type="button" className="pd-gal-btn next" aria-label="Next photo" onClick={() => setPhotoIdx(i => (i + 1) % gallery.length)}><PiCaretRight /></button>
            </>
          )}
        </div>
      )}

      {showQr && <QrModal path={`/dish/${item.id}`} title={`${item.name} QR`} onClose={() => setShowQr(false)} />}
      <FindUs title="Taste it at our table" />
    </article>
  );
}
