/** Table requests and messages. */
import { useCallback, useEffect, useState } from "react";
import { PiCalendarCheck, PiChatCircleText } from "react-icons/pi";
import { api } from "../lib/api.js";
import { Empty } from "./Empty.jsx";

export function useList(path) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api(path).then(d => { setRows(d); setError(""); }).catch(e => setError(e.message)), [path]);
  useEffect(() => { load(); }, [load]);
  const act = (p, method, body = {}) => api(p, { method, body }).then(load).catch(e => setError(e.message));
  return { rows, error, load, act };
}

const State = ({ rows, error, empty, icon, text }) => (
  <>
    {error && <p className="notice bad" role="alert">{error}</p>}
    {!rows && !error && <p>Loading…</p>}
    {rows?.length === 0 && <Empty icon={icon} title={empty} text={text}><a className="btn ghost small" href="/contact" target="_blank" rel="noreferrer">See the form guests use</a></Empty>}
  </>
);

export function Bookings() {
  const { rows, error, load, act } = useList("/admin/bookings");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const shown = rows?.filter(r => (status === "all" || r.status === status) && `${r.name} ${r.phone} ${r.day}`.toLowerCase().includes(query.trim().toLowerCase())) || [];
  return (
    <section>
      <div className="admin-toolbar">
        <label>Show <select value={status} onChange={e => setStatus(e.target.value)}>{["all", "new", "confirmed", "seated", "cancelled"].map(s => <option key={s}>{s}</option>)}</select></label>
        <input className="input" type="search" aria-label="Search requests" placeholder="Name, phone or date" value={query} onChange={e => setQuery(e.target.value)} />
        <button className="btn ghost small" onClick={load}>Refresh</button>
      </div>
      <State rows={rows && shown} error={error} empty="No table requests here yet." icon={PiCalendarCheck} text="Requests sent from your website land here." />
      {shown.length > 0 && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
          <thead><tr><th>When</th><th>Guest</th><th>Party</th><th>Note</th><th>Status</th><th><span className="sr-only">Delete</span></th></tr></thead>
          <tbody>{shown.map(r => (
            <tr key={r.id}>
              <td>{r.day}<br />{r.time}</td>
              <td>{r.name}<br /><a href={`tel:${r.phone}`}>{r.phone}</a></td>
              <td>{r.guests}</td>
              <td>{r.note}</td>
              <td><select aria-label={`Status for ${r.name}`} value={r.status} onChange={e => act(`/admin/bookings/${r.id}`, "PATCH", { status: e.target.value })}>
                {["new", "confirmed", "seated", "cancelled"].map(s => <option key={s}>{s}</option>)}
              </select></td>
              <td><button className="btn danger small" onClick={() => window.confirm(`Delete the request from ${r.name}?`) && act(`/admin/bookings/${r.id}`, "DELETE")}>Delete</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

export function Messages() {
  const { rows, error, load, act } = useList("/admin/messages");
  const [show, setShow] = useState("all");
  const shown = rows?.filter(m => show === "all" || Boolean(m.handled) === (show === "answered"));
  return (
    <section>
      <div className="admin-toolbar">
        <label>Show <select value={show} onChange={e => setShow(e.target.value)}><option value="all">All</option><option value="waiting">Waiting for a reply</option><option value="answered">Answered</option></select></label>
        <button className="btn ghost small" onClick={load}>Refresh</button>
      </div>
      <State rows={shown} error={error} empty="No messages here." icon={PiChatCircleText} text="Messages sent from your website land here." />
      {shown?.map(m => (
        <article className={`card message${m.handled ? " done" : ""}`} key={m.id}>
          <p><strong>{m.name}</strong>, <a href={`tel:${m.phone}`}>{m.phone}</a>, {new Date(m.at).toLocaleString("en-IN")}</p>
          <p>{m.message}</p>
          <div className="row-actions">
            <button className="btn ghost small" onClick={() => act(`/admin/messages/${m.id}`, "PATCH", { handled: !m.handled })}>{m.handled ? "Mark unanswered" : "Mark answered"}</button>
            <button className="btn danger small" onClick={() => window.confirm("Delete this message?") && act(`/admin/messages/${m.id}`, "DELETE")}>Delete</button>
          </div>
        </article>
      ))}
    </section>
  );
}
