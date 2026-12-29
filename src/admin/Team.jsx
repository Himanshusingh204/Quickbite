/** Staff accounts (owner only) and the hash-chained activity log. */
import { useState } from "react";
import { PiUserPlus, PiShieldCheck, PiKey, PiTrash, PiCrown, PiBriefcase, PiUser, PiMagnifyingGlass } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useToast } from "./toast.jsx";
import { ConfirmModal, FormModal } from "./ConfirmModal.jsx";

const ROLE_META = {
  owner: { label: "Owner", help: "Full access: team, billing, backups, settings & audit", Icon: PiCrown },
  manager: { label: "Manager", help: "Menu, bookings, stock, coupons, GST, shifts & settings", Icon: PiBriefcase },
  staff: { label: "Staff", help: "Sold-out switch, live orders, bookings, messages & stock", Icon: PiUser },
};
const EMPTY = { name: "", username: "", password: "", role: "staff" };

export function Team({ me }) {
  const { rows, error, load, act } = useList("/admin/users");
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [resetTarget, setResetTarget] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/users", { method: "POST", body: form });
      const msg = `${form.name} can now sign in as "${form.username}".`;
      setNotice({ type: "good", text: msg });
      toast.success(msg, "Team member added");
      setForm(EMPTY);
      load();
    } catch (err) {
      setNotice({ type: "bad", text: err.message });
      toast.error(err.message);
    }
  }

  return (
    <section className="admin-panel">
      <form className="card settings-card" onSubmit={add} style={{ marginBottom: 18 }}>
        <div className="settings-card-head">
          <span className="ov-kpi-ic tone-blue"><PiUserPlus aria-hidden="true" /></span>
          <div><h3>Add team member</h3><p>Create role-scoped accounts so staff only see what they need.</p></div>
        </div>
        <div className="field-row">
          <label className="field"><span>Full name</span><input className="input" placeholder="e.g. Rohan Sharma" value={form.name} onChange={set("name")} required maxLength={60} /></label>
          <label className="field"><span>Username</span><input className="input" placeholder="rohan" value={form.username} onChange={set("username")} required autoCapitalize="none" maxLength={30} /></label>
          <label className="field"><span>Password (12+ chars)</span><input className="input" type="password" autoComplete="new-password" placeholder="Minimum 12 characters" value={form.password} onChange={set("password")} required minLength={12} /></label>
        </div>
        <div className="field">
          <label>Role permissions</label>
          <div className="seg-row" role="group" aria-label="Role selector">
            {Object.entries(ROLE_META).map(([role, meta]) => {
              const Icon = meta.Icon;
              return (
                <button key={role} type="button" className={form.role === role ? "on accent" : undefined} onClick={() => setForm(f => ({ ...f, role }))}>
                  <Icon aria-hidden="true" /> {meta.label}
                </button>
              );
            })}
          </div>
          <small className="hint">{ROLE_META[form.role].help}.</small>
        </div>
        {notice.text && <p className={`notice ${notice.type}`} role="status">{notice.text}</p>}
        <button className="btn"><PiUserPlus aria-hidden="true" /> Add team member</button>
      </form>

      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Team accounts">
        <table className="admin-table">
          <thead><tr><th>Member</th><th>Username</th><th>Role</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows?.map(u => (
              <tr key={u.id}>
                <td data-label="Member"><strong>{u.name}</strong>{u.id === me.id && <span className="status-chip blue" style={{ marginLeft: 8 }}>You</span>}</td>
                <td data-label="Username"><code>{u.username}</code></td>
                <td data-label="Role">
                  <select className={`status-select role-${u.role}`} aria-label={`Role of ${u.name}`} value={u.role} disabled={u.id === me.id} onChange={e => act(`/admin/users/${u.id}`, "PATCH", { role: e.target.value }).then(() => toast.success(`${u.name} updated to ${e.target.value}.`))}>
                    {Object.entries(ROLE_META).map(([r, m]) => <option key={r} value={r}>{m.label}</option>)}
                  </select>
                </td>
                <td data-label="Status">
                  <button className={`pill ${u.active ? "pill-on" : "pill-off"}`} disabled={u.id === me.id} onClick={() => act(`/admin/users/${u.id}`, "PATCH", { active: !u.active }).then(() => toast.info(`${u.name} ${u.active ? "disabled" : "activated"}.`))}>
                    {u.active ? "Active" : "Disabled"}
                  </button>
                </td>
                <td data-label="Actions">
                  {u.id !== me.id && (
                    <div className="row-actions">
                      <button className="btn ghost small" onClick={() => setResetTarget(u)}><PiKey aria-hidden="true" /> Reset</button>
                      <button className="btn danger small" onClick={() => setDelTarget(u)}><PiTrash aria-hidden="true" /> Delete</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <FormModal
        open={Boolean(resetTarget)}
        title={`Reset password — ${resetTarget?.name || ""}`}
        subtitle="Also clears their 2FA if they lost their phone."
        fields={[{ key: "password", label: "New password (12+ chars)", type: "password", required: true, minLength: 12, placeholder: "Minimum 12 characters" }]}
        initial={{ password: "" }}
        submitLabel="Update password"
        onCancel={() => setResetTarget(null)}
        onSubmit={vals => {
          if (String(vals.password || "").length < 12) return "Password must be at least 12 characters.";
          const u = resetTarget;
          setResetTarget(null);
          act(`/admin/users/${u.id}`, "PATCH", { password: vals.password }).then(() => toast.success(`Password updated for ${u.name}.`));
        }}
      />

      <ConfirmModal
        open={Boolean(delTarget)}
        title={`Delete ${delTarget?.name || ""}'s account?`}
        message="They will be signed out immediately and lose access to the dashboard."
        confirmLabel="Delete account"
        danger
        onCancel={() => setDelTarget(null)}
        onConfirm={() => {
          const u = delTarget;
          setDelTarget(null);
          act(`/admin/users/${u.id}`, "DELETE").then(() => toast.info(`${u.name} removed.`));
        }}
      />
    </section>
  );
}

const actionTone = a => {
  const s = String(a || "");
  if (s.includes("denied") || s.includes("failed") || s.startsWith("DELETE")) return "rose";
  if (s.includes("login") || s.startsWith("POST")) return "emerald";
  if (s.startsWith("PATCH") || s.startsWith("PUT")) return "amber";
  return "blue";
};

export function Activity() {
  const { rows, error } = useList("/admin/audit");
  const [query, setQuery] = useState("");
  const shown = rows?.filter(r => `${r.actor} ${r.action} ${r.detail || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="admin-panel">
      <div className="admin-toolbar">
        <div className="search-field" style={{ maxWidth: 360 }}>
          <PiMagnifyingGlass aria-hidden="true" />
          <input className="input" type="search" aria-label="Search activity" placeholder="Search person, action or detail…" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <span className="status-chip emerald"><PiShieldCheck aria-hidden="true" /> Hash-chained tamper-evident log</span>
      </div>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Activity log">
        <table className="admin-table">
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>
            {shown?.map(r => (
              <tr key={r.id}>
                <td data-label="When">{new Date(r.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</td>
                <td data-label="Actor"><strong>{r.actor}</strong></td>
                <td data-label="Action"><span className={`status-chip ${actionTone(r.action)}`}>{r.action}</span></td>
                <td data-label="Detail">{r.detail || <span className="hint">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
