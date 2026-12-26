export const COLORS = {
  bg: "#0D0D0D",
  surface: "#1A1A1A",
  surface2: "#242424",
  text: "#FFFFFF",
  muted: "#9A9A9A",
  border: "rgba(255,255,255,0.10)",
  red: "#FF2D2D",
  orange: "#FF6B00",
  yellow: "#FFD60A",
  green: "#22C55E",
};

export const CATEGORIES = [
  "all",
  "fast-food",
  "snacks",
  "main-course",
  "chinese",
  "south-indian",
  "desserts",
  "drinks",
];

export const CAT_EMOJI = {
  all: "🍽️",
  "fast-food": "🍔",
  snacks: "🥙",
  "main-course": "🍛",
  chinese: "🥢",
  "south-indian": "🥞",
  desserts: "🍮",
  drinks: "🥤",
};

export const SPICE_LABELS = ["Mild", "Medium", "Spicy", "Extra Hot"];

export const RESTAURANT_INFO = {
  name: "Neel Chulha",
  phone: "+91 *** *** 7890",
  tel: process.env.EXPO_PUBLIC_PHONE_TEL || "",
};

export function formatCategory(cat) {
  if (!cat) return "";
  return cat
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
