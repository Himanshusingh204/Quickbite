import { t } from "../lib/i18n.js";
import { useApp } from "../store/AppStore.jsx";
import { isOpenNow, to12h } from "../lib/hours.js";

/** Shows "Open now" or "Closed" with the next change of state, from the owner's opening and closing times. */
export function OpenBadge() {
  const { settings } = useApp();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const holiday = (settings.closed_dates || "").split(",").some(d => d.trim() === today)
    || (settings.weekly_off !== "" && settings.weekly_off !== undefined && new Date(today).getUTCDay() === Number(settings.weekly_off));
  if (holiday) return <span className="open-badge is-closed"><span className="open-dot" aria-hidden="true" />{t("Closed today")}</span>;
  const open = isOpenNow(settings.open_time, settings.close_time);
  return (
    <span className={`open-badge ${open ? "is-open" : "is-closed"}`}>
      <span className="open-dot" aria-hidden="true" />
      {open
        ? t("Open now · closes {time}", { time: to12h(settings.close_time) })
        : t("Closed · opens {time}", { time: to12h(settings.open_time) })}
    </span>
  );
}
