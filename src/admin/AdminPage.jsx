/**
 * AdminPage.jsx — owner dashboard (route #admin).
 * Gate: password login (session cookie). Tabs: Overview, Dishes, Settings.
 * Loaded lazily, so visitors to the public site never download this code.
 */
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { Overview } from "./Overview.jsx";
import { DishManager } from "./DishManager.jsx";
import { SettingsForm } from "./SettingsForm.jsx";
import BackOffice from "./BackOffice.jsx";

const TABS = [
  ["overview", "Overview"],
  ["dishes", "Dishes"],
  ["backoffice", "Back office"],
  ["settings", "Site settings"],
];

export default function AdminPage() {
  const [state, setState] = useState("checking"); // checking | out | in
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    api("/auth/me")
      .then(r => setState(r.admin ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);

  async function logout() {
    await api("/auth/logout", { method: "POST", body: {} }).catch(() => {});
    setState("out");
  }

  if (state === "checking") {
    return <main className="page section"><div className="container"><p>Checking your session…</p></div></main>;
  }
  if (state === "out") {
    return <LoginGate onLoggedIn={() => setState("in")} />;
  }

  return (
    <main className="page section admin">
      <div className="container">
        <div className="admin-header">
          <div>
            <span className="eyebrow">Admin</span>
            <h2>Dashboard</h2>
          </div>
          <button className="btn-ghost" onClick={logout}>Log out</button>
        </div>

        <nav className="admin-tabs" aria-label="Dashboard sections">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              className={tab === id ? "selected" : ""}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "overview" && <Overview />}
        {tab === "dishes" && <DishManager />}
        {tab === "settings" && <SettingsForm />}
        {tab === "backoffice" && <BackOffice />}
      </div>
    </main>
  );
}

function LoginGate({ onLoggedIn }) {
  const { reload } = useApp();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/login", { method: "POST", body: { password } });
      setPassword("");
      await reload();
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page section">
      <div className="container">
        <form className="contact-form admin-login" onSubmit={submit}>
          <p className="login-brand">FOOD MENU · Dashboard</p>
          <h2 className="form-title">Owner login</h2>
          {error && <div className="notice notice-error" role="alert">{error}</div>}
          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          <button className="btn-red submit" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
