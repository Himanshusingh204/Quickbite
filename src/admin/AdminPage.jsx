/**
 * AdminPage.jsx — staff dashboard with grouped sidebar, topbar, notification bell,
 * theme switcher, and global toast notifications. Loaded lazily so visitors never download it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  PiHouse, PiCookingPot, PiQrCode, PiCalendarCheck, PiChatCircleText, PiForkKnife,
  PiPackage, PiGearSix, PiUsersThree, PiClockCounterClockwise, PiUserCircle, PiQuestion,
  PiList, PiX, PiArrowSquareOut, PiAddressBook, PiDatabase, PiChartLineUp, PiStar,
  PiUser, PiLock, PiEye, PiEyeSlash, PiSignIn, PiArrowLeft, PiShieldCheck, PiReceipt,
  PiBell, PiSun, PiMoon, PiSignOut, PiWarningCircle, PiTag, PiPrinter, PiListChecks,
} from "react-icons/pi";
import { api } from "../lib/api.js";
import { Link } from "../lib/router.jsx";
import { Logo } from "../components/Logo.jsx";
import { Guide } from "./Guide.jsx";
import { useApp } from "../store/AppStore.jsx";
import { Overview } from "./Overview.jsx";
import { Bookings, Messages } from "./Inbox.jsx";
import { Team, Activity } from "./Team.jsx";
import { DishManager } from "./DishManager.jsx";
import { SettingsForm, PasswordForm, BackupBox, ActiveDevices } from "./SettingsForm.jsx";
import { Orders, Tables } from "./Orders.jsx";
import BackOffice, { Coupons } from "./BackOffice.jsx";
import { PrintHub } from "./PrintHub.jsx";
import { Prep } from "./Prep.jsx";
import { Customers, System } from "./System.jsx";
import { UserContext } from "./user.js";
import { Insights, Reviews } from "./Insights.jsx";
import { TwoFactor } from "./TwoFactor.jsx";
import { GlobalSearch } from "./GlobalSearch.jsx";
import { ToastProvider, useToast } from "./toast.jsx";
import "./admin.css";
import "./print.css";

// [id, label, permission, group, subtitle]
const TABS = [
  ["overview",   "Overview",        null,                "Workspace",   "Live snapshot of your kitchen, tables and trade today."],
  ["orders",     "Orders",          "orders",            "Workspace",   "Kitchen board, live table calls, bills and split payments."],
  ["insights",   "Insights",        "finance",           "Workspace",   "Sales trends, peak hours and dish performance."],
  ["tables",     "Tables and QR",   "orders",            "Guests",      "Generate, print and rotate QR codes for every table."],
  ["bookings",   "Table requests",  "bookings",          "Guests",      "Confirm, seat, filter and bulk-manage guest bookings."],
  ["messages",   "Messages",        "bookings",          "Guests",      "Customer enquiries from your website contact form."],
  ["customers",  "Customers",       "bookings",          "Guests",      "Guest directory built from requests and messages."],
  ["prep",       "Prep planner",    "stock",             "Catalog",     "What to cook and what to buy for tomorrow."],
  ["coupons",    "Coupons",         "finance",           "Guests",      "Discount codes for offers and happy hours."],
  ["print",      "QR and printing", "orders",            "Catalog",     "Printed menu, table QR cards and counter posters."],
  ["reviews",    "Reviews",         "settings",          "Guests",      "Star ratings and feedback left after paid meals."],
  ["dishes",     "Dishes",          "menu:availability", "Catalog",     "Add, upload photos, price and manage your live menu."],
  ["backoffice", "Back office",     "stock",             "Catalog",     "Stock, recipes, suppliers, purchases, GST, shifts and pay."],
  ["settings",   "Site settings",   "settings",          "System",      "Branding, hours, GST/UPI, delivery apps and policies."],
  ["team",       "Team",            "users",             "System",      "Staff accounts, role permissions and password resets."],
  ["activity",   "Activity",        "audit",             "System",      "Hash-chained audit log of sign-ins and edits."],
  ["system",     "Data and system", "backup",            "System",      "Health, backups, CSV/JSON imports and error logs."],
  ["account",    "My account",      null,                "System",      "Password, two-factor sign-in and personal backup."],
  ["guide",      "How to use",      null,                "System",      "Quick owner & staff walkthrough for every screen."],
];

const GROUPS = ["Workspace", "Guests", "Catalog", "System"];

const ICONS = {
  overview: PiHouse, orders: PiCookingPot, tables: PiQrCode, bookings: PiCalendarCheck,
  messages: PiChatCircleText, dishes: PiForkKnife, backoffice: PiPackage, settings: PiGearSix,
  team: PiUsersThree, activity: PiClockCounterClockwise, account: PiUserCircle, guide: PiQuestion,
  customers: PiAddressBook, coupons: PiTag, print: PiPrinter, prep: PiListChecks, system: PiDatabase, insights: PiChartLineUp, reviews: PiStar,
};

/** Counts of items waiting for action, polled every 45 s. */
function useWaiting(user, tab) {
  const [counts, setCounts] = useState({ orders: 0, bookings: 0, messages: 0, lowStock: 0 });
  useEffect(() => {
    if (!user) return;
    const can = p => user.permissions.includes(p);
    const load = () => Promise.all([
      can("orders") ? api("/admin/orders") : [],
      can("bookings") ? api("/admin/bookings") : [],
      can("bookings") ? api("/admin/messages") : [],
      can("stock") ? api("/admin/inventory") : [],
    ]).then(([orders, bookings, messages, stock]) => setCounts({
      orders: orders.filter(o => o.status === "new").length,
      bookings: bookings.filter(b => b.status === "new").length,
      messages: messages.filter(m => !m.handled).length,
      lowStock: stock.filter(i => i.low).length,
    })).catch(() => {});
    load();
    const t = setInterval(load, 45000);
    return () => clearInterval(t);
  }, [user, tab]);
  return counts;
}

const initials = name => String(name || "U").trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("") || "U";

export default function AdminPage() {
  return (
    <ToastProvider>
      <AdminShell />
    </ToastProvider>
  );
}

function AdminShell() {
  const toast = useToast();
  const [user, setUser] = useState(undefined);
  const [tab, setTab] = useState("overview");
  const [find, setFind] = useState(""); // what the top-bar search asked the screen to show
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("theme") === "dark"; } catch { return false; }
  });
  const counts = useWaiting(user, tab);
  const go = (id, query = "") => { setTab(id); setFind(query); setMenuOpen(false); setBellOpen(false); window.scrollTo(0, 0); };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* ignore */ }
  };

  useEffect(() => {
    const onDocClick = e => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!user) return;
    const label = () => document.querySelectorAll(".admin-table").forEach(table => {
      const heads = [...table.querySelectorAll("thead th")].map(th => (th.querySelector(".sr-only") ? "" : th.textContent.trim()));
      table.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td, i) => {
        if (!td.dataset.label) td.dataset.label = heads[i] || "";
      }));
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

  if (user === undefined) {
    return (
      <div className="admin-boot">
        <img src="/brand/mark.png" alt="" width="56" height="56" />
        <p>Loading dashboard…</p>
      </div>
    );
  }
  if (!user) {
    return (
      <LoginGate
        onLogin={u => {
          setTab("overview");
          setUser(u);
          toast.success(`Welcome back, ${u.name}.`);
        }}
      />
    );
  }

  const logout = () => api("/auth/logout", { method: "POST", body: {} })
    .catch(() => {})
    .then(() => { setUser(null); toast.info("You have signed out."); });

  const totalAlerts = (counts.orders || 0) + (counts.bookings || 0) + (counts.messages || 0) + (counts.lowStock || 0);
  const currentTab = TABS.find(t => t[0] === tab) || TABS[0];
  const visibleTabs = TABS.filter(([, , need]) => !need || user.permissions.includes(need));

  const alertRows = [
    counts.orders > 0 && { key: "orders", icon: PiCookingPot, label: `${counts.orders} new order${counts.orders === 1 ? "" : "s"}`, hint: "Waiting in kitchen", to: "orders" },
    counts.bookings > 0 && { key: "bookings", icon: PiCalendarCheck, label: `${counts.bookings} table request${counts.bookings === 1 ? "" : "s"}`, hint: "Need confirmation", to: "bookings" },
    counts.messages > 0 && { key: "messages", icon: PiChatCircleText, label: `${counts.messages} unanswered message${counts.messages === 1 ? "" : "s"}`, hint: "From contact form", to: "messages" },
    counts.lowStock > 0 && { key: "backoffice", icon: PiWarningCircle, label: `${counts.lowStock} low-stock item${counts.lowStock === 1 ? "" : "s"}`, hint: "Reorder soon", to: "backoffice" },
  ].filter(Boolean);

  return (
    <div className="admin">
      <aside>
        <div className="aside-head">
          <Link to="/" className="brand"><Logo /></Link>
          <span className="aside-hq">HQ</span>
        </div>
        <button type="button" className="admin-burger" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
          {menuOpen ? <PiX aria-hidden="true" /> : <PiList aria-hidden="true" />} Menu
          {totalAlerts > 0 && <i aria-hidden="true">{totalAlerts}</i>}
        </button>

        <nav aria-label="Dashboard sections" className={menuOpen ? "open" : undefined}>
          {GROUPS.map(group => {
            const items = visibleTabs.filter(t => t[3] === group);
            if (!items.length) return null;
            return (
              <div className="nav-group" key={group}>
                <span className="nav-group-label">{group}</span>
                {items.map(([id, label]) => {
                  const Icon = ICONS[id];
                  const badge = id === "backoffice" ? counts.lowStock : counts[id];
                  return (
                    <button key={id} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
                      <Icon aria-hidden="true" /><span>{label}</span>{badge > 0 && <i aria-hidden="true">{badge}</i>}
                    </button>
                  );
                })}
              </div>
            );
          })}
          <a href="/" target="_blank" rel="noreferrer" className="nav-ext">
            <PiArrowSquareOut aria-hidden="true" /><span>View website</span>
          </a>
        </nav>

        <div className="who">
          <div className="who-card">
            <span className="who-avatar" aria-hidden="true">{initials(user.name)}</span>
            <p><strong>{user.name}</strong><span>{user.role}</span></p>
          </div>
          <button className="btn ghost small who-logout" onClick={logout} title="Log out">
            <PiSignOut aria-hidden="true" /> <span>Log out</span>
          </button>
        </div>
      </aside>

      <main id="main">
        <UserContext.Provider value={user}>
          <header className="admin-topbar">
            <div className="topbar-title">
              <h1>{currentTab[1]}</h1>
              <p>{currentTab[4]}</p>
            </div>
            <div className="topbar-actions">
              <GlobalSearch can={can} onPick={go} />
              <div className="bell-wrap" ref={bellRef}>
                <button
                  type="button"
                  className="topbar-icon-btn"
                  aria-label={`Notifications${totalAlerts ? ` (${totalAlerts} pending)` : ""}`}
                  aria-expanded={bellOpen}
                  onClick={() => setBellOpen(o => !o)}
                >
                  <PiBell aria-hidden="true" />
                  {totalAlerts > 0 && <span className="bell-dot">{totalAlerts > 9 ? "9+" : totalAlerts}</span>}
                </button>
                {bellOpen && (
                  <div className="bell-popover" role="region" aria-label="Notifications">
                    <div className="bell-head">
                      <strong>Notifications</strong>
                      <span>{totalAlerts ? `${totalAlerts} pending` : "All clear"}</span>
                    </div>
                    {alertRows.length === 0 ? (
                      <p className="bell-empty">Nothing waiting right now.</p>
                    ) : (
                      <ul>
                        {alertRows.map(a => {
                          const AIcon = a.icon;
                          return (
                            <li key={a.key}>
                              <button type="button" onClick={() => go(a.to)}>
                                <AIcon aria-hidden="true" />
                                <span><b>{a.label}</b><small>{a.hint}</small></span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="topbar-icon-btn"
                onClick={toggleTheme}
                aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
                title={dark ? "Light theme" : "Dark theme"}
              >
                {dark ? <PiSun aria-hidden="true" /> : <PiMoon aria-hidden="true" />}
              </button>

              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="topbar-icon-btn topbar-site"
                aria-label="Open live website"
                title="Open live website"
              >
                <PiArrowSquareOut aria-hidden="true" />
              </a>

              <button type="button" className="topbar-user" onClick={() => go("account")} title="My account">
                <span className="who-avatar small" aria-hidden="true">{initials(user.name)}</span>
                <span className="topbar-user-meta"><b>{user.name}</b><small>{user.role}</small></span>
              </button>
            </div>
          </header>

          <div className="admin-stage" key={`${tab}:${find}`}>
            {tab === "overview" && <Overview can={can} go={go} />}
            {tab === "orders" && <Orders find={find} />}
            {tab === "tables" && <Tables canEdit={can("settings")} />}
            {tab === "bookings" && <Bookings />}
            {tab === "messages" && <Messages />}
            {tab === "dishes" && <DishManager canWrite={can("menu:write")} find={find} />}
            {tab === "backoffice" && <BackOffice can={can} />}
            {tab === "settings" && <SettingsForm />}
            {tab === "team" && <Team me={user} />}
            {tab === "activity" && <Activity />}
            {tab === "customers" && <Customers find={find} />}
            {tab === "coupons" && <div className="admin-panel"><Coupons /></div>}
            {tab === "print" && <PrintHub go={go} />}
            {tab === "prep" && <Prep />}
            {tab === "insights" && <Insights />}
            {tab === "reviews" && <Reviews />}
            {tab === "system" && <System />}
            {tab === "guide" && <Guide />}
            {tab === "account" && <div className="account-grid"><PasswordForm /><TwoFactor user={user} /><ActiveDevices />{can("backup") && <BackupBox />}</div>}
          </div>
        </UserContext.Provider>
      </main>
    </div>
  );
}

function LoginGate({ onLogin }) {
  const { reload, settings } = useApp();
  const toast = useToast();
  const [form, setForm] = useState({ username: "owner", password: "", code: "" });
  const [showPass, setShowPass] = useState(false);
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = { ...form, username: form.username.trim().toLowerCase() };
      const res = await api("/auth/login", { method: "POST", body: payload });
      if (res.needCode) {
        setNeedCode(true);
        toast.info("Enter your 6-digit authenticator code.");
        return;
      }
      await reload();
      onLogin(res.user);
    } catch (err) {
      setError(err.message);
      toast.error(err.message, "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-split">
      <section className="login-art" aria-hidden="true">
        <img src="/photos/hero.jpg" alt="" className="login-art-bg" />
        <div className="login-art-overlay">
          <div className="login-brand">
            <img src="/brand/mark.png" alt="" width="48" height="48" />
            <div>
              <b>{settings.name}</b>
              <small>{settings.shop_line}</small>
            </div>
          </div>
          <div className="login-art-copy">
            <h2>Your kitchen, orders &amp; billing — in one calm place.</h2>
            <p>Manage live table QR orders, GST invoices, stock recipes, and daily cash shifts smoothly.</p>
            <ul>
              <li><PiCookingPot /> Live kitchen tickets &amp; table calls</li>
              <li><PiReceipt /> GST Rule-46 invoices &amp; split payments</li>
              <li><PiShieldCheck /> Role-based access, 2FA &amp; audit protection</li>
            </ul>
          </div>
          <span className="login-art-foot">© {new Date().getFullYear()} {settings.name}</span>
        </div>
      </section>

      <section className="login-side">
        <div className="login-card">
          <div className="login-mobile-brand">
            <img src="/brand/mark.png" alt="" width="40" height="40" />
            <b>{settings.name}</b>
          </div>

          <p className="login-kicker">Staff portal</p>
          <h1>Sign in to Dashboard</h1>
          <p className="login-sub">Enter your owner or staff account credentials to continue.</p>

          {error && (
            <div className="login-error" role="alert">
              <PiShieldCheck aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit}>
            <label className="login-field">
              <span>Username</span>
              <div className="login-input-wrap">
                <PiUser aria-hidden="true" className="login-ic" />
                <input
                  autoComplete="username"
                  autoCapitalize="none"
                  placeholder="owner"
                  value={form.username}
                  onChange={set("username")}
                  required
                />
              </div>
            </label>

            <label className="login-field">
              <span>Password</span>
              <div className="login-input-wrap">
                <PiLock aria-hidden="true" className="login-ic" />
                <input
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={set("password")}
                  required
                />
                <button
                  type="button"
                  className="login-eye"
                  onClick={() => setShowPass(s => !s)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <PiEyeSlash aria-hidden="true" /> : <PiEye aria-hidden="true" />}
                </button>
              </div>
            </label>

            {needCode && (
              <label className="login-field">
                <span>6-digit authenticator code</span>
                <div className="login-input-wrap">
                  <PiShieldCheck aria-hidden="true" className="login-ic" />
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    placeholder="123456"
                    value={form.code}
                    onChange={set("code")}
                    autoFocus
                    required
                  />
                </div>
              </label>
            )}

            <button className="login-submit" type="submit" disabled={busy}>
              <PiSignIn aria-hidden="true" />
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="login-security-note">
            <PiShieldCheck aria-hidden="true" /> Protected by rate limiting, salted hashing &amp; SHA-256 sessions.
          </p>
          <p className="login-back">
            <Link to="/"><PiArrowLeft aria-hidden="true" /> Back to website</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
