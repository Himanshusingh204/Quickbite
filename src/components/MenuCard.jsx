import { memo, useState } from "react";
import { placeholderFor, PLACEHOLDER_IMAGE } from "../constants.js";
import { DishTags } from "./DishTags.jsx";

/**
 * MenuCard — one dish: image, badges, name, description.
 * Falls back to a category placeholder when the image is missing or fails to load.
 */
export const MenuCard = memo(({ item }) => {
  const [src, setSrc] = useState(item.image || placeholderFor(item.category));
  const unavailable = item.available === false;

  return (
    <article className={`menu-card${unavailable ? " is-unavailable" : ""}`}>
      <div className="menu-image">
        <a href={`#dish/${item.id}`} tabIndex={-1} aria-hidden="true">
          <img
            src={src}
            alt=""
            loading="lazy"
            onError={() => { if (src !== PLACEHOLDER_IMAGE) setSrc(PLACEHOLDER_IMAGE); }}
          />
        </a>
        {item.popular && !unavailable && <span className="popular-badge">Popular</span>}
        {unavailable && <span className="popular-badge sold-out">Sold out today</span>}
        <span className="price-badge">₹{item.price}</span>
      </div>
      <div className="menu-content">
        <span className="menu-cat">{item.category}</span>
        <h3><a href={`#dish/${item.id}`}>{item.name}</a></h3>
        <p>{item.description}</p>
        <DishTags item={item} />
      </div>
    </article>
  );
});
MenuCard.displayName = "MenuCard";
