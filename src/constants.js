/**
 * constants.js
 * Shared constants used across pages and components.
 */

/** Menu categories, in display order. "all" is a UI-only filter. */
export const categories = [
  "all",
  "fast-food",
  "snacks",
  "main-course",
  "chinese",
  "south-indian",
  "desserts",
  "drinks",
];

/** Emoji icon for each category, used in tabs and filters */
export const catEmoji = {
  "all":          "🍽️",
  "fast-food":    "🍔",
  "snacks":       "🥙",
  "main-course":  "🍛",
  "chinese":      "🥢",
  "south-indian": "🥞",
  "desserts":     "🍮",
  "drinks":       "🥤",
};

/**
 * Restaurant details that live in code.
 * Hours and address are edited in the dashboard (site settings), not here.
 * The phone number is masked on purpose (open-source repo).
 * The real number is read from VITE_PHONE_TEL in .env.local on the owner's machine.
 */
export const RESTAURANT_INFO = {
  name:  "Food Menu",
  phone: "+91 *** *** 7890",
  tel:   import.meta.env?.VITE_PHONE_TEL || "",
};

/** Placeholder image used when a dish has no image or the image fails to load */
export const PLACEHOLDER_IMAGE = "/placeholders/dish-default.svg";

/** Category-specific placeholder image */
export function placeholderFor(category) {
  return `/placeholders/${category || "dish"}.svg`;
}
