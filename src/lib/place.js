/** Swaps the sample shop's name and locality for the owner's own, in text written for the sample shop. */
export function placeOf(address = "") {
  const [area = "", city = ""] = String(address).split(",").map(s => s.trim());
  return { area, city: city || area };
}

export function localize(text, { name = "", address = "" } = {}) {
  const { area, city } = placeOf(address);
  const own = { "Jhatpat Bites": name, Sardarpura: area, Jodhpur: city };
  return String(text).replace(/Jhatpat Bites|Sardarpura|Jodhpur/g, word => own[word] || word);
}
