/**
 * DishTags — the Indian-menu veg mark (green square for vegetarian, red for non-vegetarian) and the spice level (0 to 3 chilies).
 * Each mark has a text label for screen readers; colour is never the only signal.
 */
export function DishTags({ item }) {
  const veg = item.veg !== false;
  const spice = Number.isInteger(item.spice) ? item.spice : 0;
  return (
    <div className="dish-tags">
      <span className={`veg-mark ${veg ? "is-veg" : "is-nonveg"}`} role="img" aria-label={veg ? "Vegetarian" : "Non-vegetarian"} />
      {spice > 0 && (
        <span className="spice" role="img" aria-label={`Spice level ${spice} of 3`}>
          {"🌶".repeat(spice)}
        </span>
      )}
    </div>
  );
}
