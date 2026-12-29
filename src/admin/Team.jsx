/** Staff accounts (owner only) and the activity log. */
import { useState } from "react";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useToast } from "./toast.jsx";

const ROLE_HELP = { owner: "Everything", manager: "Menu, bookings, stock, money, site settings", staff: "Sold-out switch, bookings, messages, stock" };
const EMPTY = { name: "", username: "", password: "", role: "staff" };

export function Team({ me }) {
  const { rows, error, load, act } = useList("/admin/users");
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [notice, setNotice] = useState({ type: "", text: "" });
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
    } catch (err) { setNotice({ type: "bad", text: err.message }); toast.error(err.message); }
  }

  const reset = u => {
    const password = window.prompt(`New password for ${u.name} (at least 12 characters)`);
    if (password) act(`/admin/users/${u.id}`, "PATCH", { password }).then(() => toast.success(`Password updated for ${u.name}.`));
  };

  return (
    <section>
      <form className="card" onSubmit={add}>
        <h2 className="form-title">Add a person</h2>
        <div className="field-row">
          <label className="field"><span>Name</span><input className="input" value={form.name} onChange={set("name")} required maxLength={60} /></label>
          <label className="field"><span>Username</span><input className="input" value={form.username} onChange={set("username")} required autoCapitalize="none" maxLength={30} /></label>
          <label className="field"><span>Password (12+)</span><input className="input" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} required minLength={12} /></label>
          <label className="field"><span>Role</span><select className="input" value={form.role} onChange={set("role")}>{Object.keys(ROLE_HELP).map(r => <option key={r}>{r}</option>)}</select></label>
        </div>
        <p className="hint" style={{ marginBottom: 12 }}>{ROLE_HELP[form.role]}.</p>
        {notice.text && <p className={`notice ${notice.type}`} role="status">{notice.text}</p>}
        <button className="btn">Add person</button>
      </form>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
        <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Access</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{rows?.map(u => (
          <tr key={u.id}>
            <td>{u.name}{u.id === me.id && " (you)"}</td>
            <td>{u.username}</td>
            <td><select aria-label={`Role of ${u.name}`} value={u.role} disabled={u.id === me.id} onChange={e => act(`/admin/users/${u.id}`, "PATCH", { role: e.target.value })}>{Object.keys(ROLE_HELP).map(r => <option key={r}>{r}</option>)}</select></td>
            <td><button className={`btn small ${u.active ? "ghost" : "danger"}`} disabled={u.id === me.id} onClick={() => act(`/admin/users/${u.id}`, "PATCH", { active: !u.active })}>{u.active ? "Active" : "Disabled"}</button></td>
            <td>{u.id !== me.id && <div className="row-actions">
              <button className="btn ghost small" onClick={() => reset(u)}>Reset password</button>
              <button className="btn danger small" onClick={() => window.confirm(`Delete ${u.name}'s account?`) && act(`/admin/users/${u.id}`, "DELETE")}>Delete</button>
            </div>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

export function Activity() {
  const { rows, error } = useList("/admin/audit");
  const [query, setQuery] = useState("");
  const shown = rows?.filter(r => `${r.actor} ${r.action} ${r.detail || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section>
      <p>The last 300 sign-ins, changes and refused actions.</p>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar"><input className="input" type="search" aria-label="Search activity" placeholder="Search by person or action" value={query} onChange={e => setQuery(e.target.value)} /></div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
        <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
        <tbody>{shown?.map(r => <tr key={r.id}><td>{new Date(r.at).toLocaleString("en-IN")}</td><td>{r.actor}</td><td>{r.action}</td><td>{r.detail}</td></tr>)}</tbody>
      </table></div>
    </section>
  );
}
