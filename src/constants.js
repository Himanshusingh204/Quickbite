/** Shared constants used across pages and components. */

export const categories = ["all", "snacks", "main-course", "south-indian", "chinese", "fast-food", "desserts", "drinks"];

const LABELS = {
  all: "Everything", snacks: "Snacks and tandoor", "main-course": "Main course", "south-indian": "South Indian",
  chinese: "Indo-Chinese", "fast-food": "Fast food", desserts: "Sweets", drinks: "Drinks",
};
export const labelFor = c => t(LABELS[c] || c);

/**
 * Hours and address are edited in the dashboard. The phone number is masked on purpose (open-source repo);
 * the real number comes from VITE_PHONE_TEL in .env.local on the owner's machine.
 */
export const RESTAURANT_INFO = {
  name: "Jhatpat Bites",
  phone: "+91 *** *** 7890",
  tel: import.meta.env?.VITE_PHONE_TEL || "",
};

/** The small copy of one of our own photos, for cards and lists. Anything else is used as it is. */
export const thumb = src => src?.replace(/^\/photos\/(gallery\/)?([\w-]+\.jpg)$/, "/photos/$1thumbs/$2");

export const PLACEHOLDER_IMAGE = "/placeholders/dish-default.svg";
export const placeholderFor = category => `/placeholders/${category || "dish-default"}.svg`;import { t } from "./lib/i18n.js";

