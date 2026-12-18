import { useApp } from "../store/AppStore.jsx";
import { isOpenNow, to12h } from "../lib/hours.js";

/** Shows "Open now" or "Closed" with the next change of state, from the owner's opening and closing times. */
export function OpenBadge() {
  const { settings } = useApp();
  const open = isOpenNow(settings.open_time, settings.close_time);
  return (
    <span className={`open-badge ${open ? "is-open" : "is-closed"}`}>
      <span className="open-dot" aria-hidden="true" />
      {open
        ? `Open now · closes ${to12h(settings.close_time)}`
        : `Closed · opens ${to12h(settings.open_time)}`}
    </span>
  );
}
