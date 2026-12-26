/**
 * AdminPage.jsx — staff dashboard. Tabs depend on the signed-in role; the server enforces the same rules.
 * Loaded lazily, so visitors never download it.
 */
import { useCallback, useEffect, useState } from "react";
import { PiHouse, PiCookingPot, PiQrCode, PiCalendarCheck, PiChatCircleText, PiForkKnife, PiPackage, PiGearSix, PiUsersThree, PiClockCounterClockwise, PiUserCircle, PiQuestion, PiList, PiX, PiArrowSquareOut, PiAddressBook, PiDatabase, PiChartLineUp, PiStar } from "react-icons/pi";
import { api } from "../lib/api.js";
import { Link } from "../lib/router.jsx";
import { Logo } from "../components/Logo.jsx";
import { Guide } from "./Guide.jsx";
import { useApp } from "../store/AppStore.jsx";
import { Overview } from "./Overview.jsx";
import { Bookings, Messages } from "./Inbox.jsx";
import { Team, Activity } from "./Team.jsx";
import { DishManager } from "./DishManager.jsx";
import { SettingsForm, PasswordForm, BackupBox } from "./SettingsForm.jsx";
import { Orders, Tables } from "./Orders.jsx";
import BackOffice from "./BackOffice.jsx";
import { Customers, System } from "./System.jsx";
import { UserContext } from "./user.js";
import { Insights, Reviews } from "./Insights.jsx";
import { TwoFactor } from "./TwoFactor.jsx";
import "./admin.css";
import "./print.css";

// [id, label, permission needed (null = everyone)]
const TABS = [
  ["overview", "Overview", null],
  ["orders", "Orders", "orders"],
  ["insights", "Insights", "finance"],
  ["tables", "Tables and QR", "orders"],
  ["bookings", "Table requests", "bookings"],
  ["messages", "Messages", "bookings"],
  ["customers", "Customers", "bookings"],
  ["reviews", "Reviews", "settings"],
  ["dishes", "Dishes", "menu:availability"],
  ["backoffice", "Back office", "stock"],
  ["settings", "Site settings", "settings"],
  ["team", "Team", "users"],
  ["activity", "Activity", "audit"],
  ["system", "Data and system", "backup"],
  ["account", "My account", null],
  ["guide", "How to use", null],
];

const ICONS = { overview: PiHouse, orders: PiCookingPot, tables: PiQrCode, bookings: PiCalendarCheck, messages: PiChatCircleText, dishes: PiForkKnife, backoffice: PiPackage, settings: PiGearSix, team: PiUsersThree, activity: PiClockCounterClockwise, account: PiUserCircle, guide: PiQuestion, customers: PiAddressBook, system: PiDatabase, insights: PiChartLineUp, reviews: PiStar };

/** Counts of things waiting for someone, shown on the menu. Checked once a minute. */
function useWaiting(user, tab) {
  const [counts, setCounts] = useState({});
  useEffect(() => {
    if (!user) return;
    const can = p => user.permissions.includes(p);
    const load = () => Promise.all([
      can("orders") ? api("/admin/orders") : [],
      can("bookings") ? api("/admin/bookings") : [],
      can("bookings") ? api("/admin/messages") : [],
    ]).then(([orders, bookings, messages]) => setCounts({
      orders: orders.filter(o => o.status === "new").length,
      bookings: bookings.filter(b => b.status === "new").length,
      messages: messages.filter(m => !m.handled).length,
    })).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [user, tab]);
  return counts;
}

export default function AdminPage() {
  const [user, setUser] = useState(undefined); // undefined = checking
  const [tab, setTab] = useState("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const counts = useWaiting(user, tab);
  const go = id => { setTab(id); setMenuOpen(false); window.scrollTo(0, 0); };
  useEffect(() => {
    if (!user) return;
    const label = () => document.querySelectorAll(".admin-table").forEach(table => {
      const heads = [...table.querySelectorAll("thead th")].map(th => (th.querySelector(".sr-only") ? "" : th.textContent.trim()));
      table.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td, i) => { td.dataset.label = heads[i] || ""; }));
    });
    const watch = new MutationObserver(label);
    watch.observe(document.getElementById("root"), { childList: true, subtree: true });
    label();
    return () => watch.disconnect();
  }, [user]);
  const can = useCallback(p => !p || Boolean(user?.permissions.includes(p)), [user]);

  useEffect(() => {
    api("/auth/me").then(r => setUser(r.user)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <p className="wrap pad">Checking your session…</p>;
  if (!user) return <LoginGate onLogin={u => { setTab("overview"); setUser(u); }} />;

  const logout = () => api("/auth/logout", { method: "POST", body: {} }).catch(() => {}).then(() => setUser(null));

  return (
    <div className="admin">
      <aside>
        <Link to="/" className="brand"><Logo /></Link>
        <button type="button" className="admin-burger" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
          {menuOpen ? <PiX aria-hidden="true" /> : <PiList aria-hidden="true" />} Menu
          {(counts.orders || 0) + (counts.bookings || 0) + (counts.messages || 0) > 0 && <i aria-hidden="true">{counts.orders + counts.bookings + counts.messages}</i>}
        </button>
        <nav aria-label="Dashboard sections" className={menuOpen ? "open" : undefined}>
          {TABS.filter(([, , need]) => !need || user.permissions.includes(need)).map(([id, label]) => {
            const Icon = ICONS[id];
            return (
              <button key={id} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
                <Icon aria-hidden="true" /><span>{label}</span>{counts[id] > 0 && <i aria-hidden="true">{counts[id]}</i>}
              </button>
            );
          })}
          <a href="/" target="_blank" rel="noreferrer"><PiArrowSquareOut aria-hidden="true" /><span>View website</span></a>
        </nav>
        <div className="who">
          <p>{user.name} <span>({user.role})</span></p>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main id="main">
        <UserContext.Provider value={user}>
        <h1>{TABS.find(t => t[0] === tab)[1]}</h1>
        {tab === "overview" && <Overview can={can} go={go} />}
        {tab === "orders" && <Orders />}
        {tab === "tables" && <Tables canEdit={can("settings")} />}
        {tab === "bookings" && <Bookings />}
        {tab === "messages" && <Messages />}
        {tab === "dishes" && <DishManager canWrite={can("menu:write")} />}
        {tab === "backoffice" && <BackOffice can={can} />}
        {tab === "settings" && <SettingsForm />}
        {tab === "team" && <Team me={user} />}
        {tab === "activity" && <Activity />}
        {tab === "customers" && <Customers />}
        {tab === "insights" && <Insights />}
        {tab === "reviews" && <Reviews />}
        {tab === "system" && <System />}
        {tab === "guide" && <Guide />}
        {tab === "account" && <><PasswordForm /><TwoFactor user={user} />{can("backup") && <BackupBox />}</>}
        </UserContext.Provider>
      </main>
    </div>
  );
}

function LoginGate({ onLogin }) {
  const { reload } = useApp();
  const [form, setForm] = useState({ username: "owner", password: "", code: "" });
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("/auth/login", { method: "POST", body: form });
      if (res.needCode) return setNeedCode(true);
      await reload();
      onLogin(res.user);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <h1>Staff login</h1>
        {error && <p className="notice bad" role="alert">{error}</p>}
        <label className="field"><span>Username</span><input autoComplete="username" autoCapitalize="none" value={form.username} onChange={set("username")} required /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={form.password} onChange={set("password")} required /></label>
        {needCode && <label className="field"><span>6-digit code from your authenticator app</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={form.code} onChange={set("code")} autoFocus required /></label>}
        <button className="btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p><Link to="/" className="text-link">Back to the website</Link></p>
      </form>
    </main>
  );
}
