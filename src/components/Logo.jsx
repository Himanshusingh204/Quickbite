/** The mark: a Jodhpur jharokha arch framing a hot cloche burger. Brand files live in public/brand. */
import { useApp } from "../store/AppStore.jsx";

export function Logo() {
  const { settings } = useApp();
  return (
    <span className="logo">
      <img src={settings.logo_url || "/brand/mark.png"} alt="" width="44" height="44" decoding="async" onError={e => { e.currentTarget.src = "/brand/mark.png"; }} />
      <span className="logo-words">{settings.name}{(settings.shop_line ?? "Jodhpur fast food") && <small>{settings.shop_line ?? "Jodhpur fast food"}</small>}</span>
    </span>
  );
}
