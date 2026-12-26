/** The mark: a clay chulha with a flame and a cooking pot. Same drawing as public/icon.svg; other versions are in public/brand. */
import { useApp } from "../store/AppStore.jsx";

export function Logo() {
  const { settings } = useApp();
  return (
    <span className="logo">
      <img src="/icon.svg" alt="" width="44" height="44" />
      <span className="logo-words">{settings.name}<small>Jodhpur kitchen</small></span>
    </span>
  );
}
