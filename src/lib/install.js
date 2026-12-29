/** The browser offers "install app" once, often before the Download page has loaded, so it is kept here. */
let offer = null;
const listeners = new Set();
const set = value => { offer = value; listeners.forEach(fn => fn()); };

export function watchInstall() {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); set(e); });
  window.addEventListener("appinstalled", () => set(null));
}
export const subscribeInstall = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export const installOffer = () => offer;
export async function install() {
  if (!offer) return false;
  offer.prompt();
  const { outcome } = await offer.userChoice;
  set(null);
  return outcome === "accepted";
}
