import { t } from "../lib/i18n.js";
import { memo } from "react";
import { placeholderFor, PLACEHOLDER_IMAGE, labelFor, thumb } from "../constants.js";
import { Link } from "../lib/router.jsx";
import { DishTags } from "./DishTags.jsx";
import { AddToOrder, SaveButton } from "./DishActions.jsx";

export const fallback = e => {
  const img = e.currentTarget;
  if (img.src.includes("/photos/thumbs/")) { img.src = img.src.replace("/thumbs/", "/"); return; } // no small copy yet
  if (!e.currentTarget.src.endsWith(PLACEHOLDER_IMAGE)) e.currentTarget.src = PLACEHOLDER_IMAGE;
};

/** One dish: photo, name, price, description. */
export const MenuCard = memo(({ item }) => {
  const unavailable = item.available === false;
  return (
    <article className={`dish tone-${item.category}${unavailable ? " is-unavailable" : ""}`}>
      <SaveButton id={item.id} name={item.name} />
      <Link to={`/dish/${item.id}`} className="dish-photo" tabIndex={-1} aria-hidden="true">
        <img src={thumb(item.image) || placeholderFor(item.category)} alt="" loading="lazy" decoding="async" width="640" height="480" onError={fallback} />
      </Link>
      <div className="dish-body">
        <div className="dish-head">
          <h3><Link to={`/dish/${item.id}`}>{item.name}</Link></h3>
          <span className="price">₹{item.price}</span>
        </div>
        <p>{item.description}</p>
        <div className="dish-foot">
          <DishTags item={item} />
          <span className="dish-cat">{labelFor(item.category)}</span>
          {unavailable ? <span className="flag off">{t("Sold out today")}</span> : item.popular && <span className="flag">{t("Popular")}</span>}
        </div>
        <AddToOrder item={item} />
      </div>
    </article>
  );
});
MenuCard.displayName = "MenuCard";
