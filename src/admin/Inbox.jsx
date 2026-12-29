/** Table requests and messages with search, status filters, bulk select, bulk actions, and bulk delete. */
import { useCallback, useEffect, useState } from "react";
import { PiCalendarCheck, PiChatCircleText, PiWhatsappLogo, PiArrowsClockwise, PiTrash, PiCheckCircle, PiXCircle } from "react-icons/pi";
import { api } from "../lib/api.js";
import { Empty } from "./Empty.jsx";
import { useToast } from "./toast.jsx";
import { ConfirmModal } from "./ConfirmModal.jsx";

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
  const toast = useToast();
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [confirmState, setConfirmState] = useState(null);
  const shown = rows?.filter(r => (status === "all" || r.status === status) && `${r.name} ${r.phone} ${r.day} ${r.note || ""}`.toLowerCase().includes(query.trim().toLowerCase())) || [];

  const toggle = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = shown.length > 0 && shown.every(r => picked.has(r.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(shown.map(r => r.id)));
  const bulk = async (fn, doneMsg) => {
    const ids = [...picked];
    await Promise.all(ids.map(id => fn(id).catch(() => {})));
    setPicked(new Set());
    await load();
    if (doneMsg) toast.success(`${ids.length} booking${ids.length === 1 ? "" : "s"} ${doneMsg}.`);
  };

  return (
    <section className="admin-panel">
      <div className="filter-pills" role="tablist" aria-label="Booking status filter">
        {[["all", "All"], ["new", "New"], ["confirmed", "Confirmed"], ["seated", "Seated"], ["cancelled", "Cancelled"]].map(([val, lbl]) => {
          const cnt = val === "all" ? (rows?.length || 0) : (rows?.filter(r => r.status === val).length || 0);
          return (
            <button key={val} type="button" role="tab" aria-selected={status === val} className={`filter-pill${status === val ? ` is-on st-${val}` : ""}`} onClick={() => setStatus(val)}>
              {lbl} <span>{cnt}</span>
            </button>
          );
        })}
      </div>

      <div className="admin-toolbar">
        <input className="input" type="search" aria-label="Search requests" placeholder="Search name, phone, date or note…" value={query} onChange={e => setQuery(e.target.value)} />
        <button className="btn ghost small" onClick={load}><PiArrowsClockwise aria-hidden="true" /> Refresh</button>
      </div>

      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk booking actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn ghost small" onClick={() => bulk(id => api(`/admin/bookings/${id}`, { method: "PATCH", body: { status: "confirmed" } }), "confirmed")}><PiCheckCircle aria-hidden="true" /> Confirm all</button>
          <button className="btn ghost small" onClick={() => bulk(id => api(`/admin/bookings/${id}`, { method: "PATCH", body: { status: "cancelled" } }), "cancelled")}><PiXCircle aria-hidden="true" /> Cancel all</button>
          <button className="btn danger small" onClick={() => setConfirmState({ title: `Delete ${picked.size} booking${picked.size === 1 ? "" : "s"}?`, message: "Selected table requests will be removed permanently.", confirmLabel: "Delete selected", onConfirm: () => { setConfirmState(null); bulk(id => api(`/admin/bookings/${id}`, { method: "DELETE", body: {} }), "deleted"); } })}><PiTrash aria-hidden="true" /> Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      <State rows={rows && shown} error={error} empty="No table requests here yet." icon={PiCalendarCheck} text="Requests sent from your website land here." />
      {shown.length > 0 && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
          <thead>
            <tr>
              <th><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all requests shown" /></th>
              <th>When</th><th>Guest</th><th>Party</th><th>Note</th><th>Status</th><th><span className="sr-only">Delete</span></th>
            </tr>
          </thead>
          <tbody>{shown.map(r => (
            <tr key={r.id}>
              <td><input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select request from ${r.name}`} /></td>
              <td><strong>{r.day}</strong><span className="cell-sub">{r.time}</span></td>
              <td><strong>{r.name}</strong><span className="cell-sub"><a href={`tel:${r.phone}`}>{r.phone}</a></span></td>
              <td><span className="status-chip blue">{r.guests} guest{r.guests === 1 ? "" : "s"}</span></td>
              <td>{r.note || <span className="hint">—</span>}</td>
              <td><select className={`status-select st-${r.status}`} aria-label={`Status for ${r.name}`} value={r.status} onChange={e => act(`/admin/bookings/${r.id}`, "PATCH", { status: e.target.value }).then(() => toast.success(`${r.name} marked ${e.target.value}.`))}>
                {["new", "confirmed", "seated", "cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
              </select></td>
              <td>
                <div className="row-actions">
                  {String(r.phone || "").replace(/\D/g, "").length >= 10 && (
                    <a
                      className="btn ghost small"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Send WhatsApp confirmation"
                      href={`https://wa.me/${String(r.phone).replace(/\D/g, "").length === 10 ? `91${String(r.phone).replace(/\D/g, "")}` : String(r.phone).replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${r.name}, your table for ${r.guests} guest(s) on ${r.day} at ${r.time} is ${r.status === "confirmed" ? "confirmed" : "received"}. We look forward to hosting you!`)}`}
                    >
                      <PiWhatsappLogo aria-hidden="true" />
                    </a>
                  )}
                  <button className="btn danger small" aria-label={`Delete request from ${r.name}`} title="Delete request" onClick={() => setConfirmState({ title: `Delete request from ${r.name}?`, message: `${r.day} at ${r.time} · ${r.guests} guest(s).`, confirmLabel: "Delete", onConfirm: () => { setConfirmState(null); act(`/admin/bookings/${r.id}`, "DELETE"); } })}><PiTrash aria-hidden="true" /></button>
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <ConfirmModal open={Boolean(confirmState)} title={confirmState?.title} message={confirmState?.message} confirmLabel={confirmState?.confirmLabel} danger onConfirm={confirmState?.onConfirm} onCancel={() => setConfirmState(null)} />
    </section>
  );
}

export function Messages() {
  const { rows, error, load, act } = useList("/admin/messages");
  const toast = useToast();
  const [show, setShow] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const q = query.trim().toLowerCase();
  const shown = rows?.filter(m =>
    (show === "all" || Boolean(m.handled) === (show === "answered")) &&
    (!q || `${m.name} ${m.phone} ${m.message}`.toLowerCase().includes(q))
  );

  const toggle = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = Boolean(shown?.length) && shown.every(m => picked.has(m.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(shown.map(m => m.id)));
  const bulk = async (fn, confirmText, doneMsg) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const ids = [...picked];
    await Promise.all(ids.map(id => fn(id).catch(() => {})));
    setPicked(new Set());
    await load();
    if (doneMsg) toast.success(`${ids.length} message${ids.length === 1 ? "" : "s"} ${doneMsg}.`);
  };

  return (
    <section>
      <div className="admin-toolbar">
        <select className="input" aria-label="Filter messages" value={show} onChange={e => setShow(e.target.value)}><option value="all">All messages</option><option value="waiting">Waiting for a reply</option><option value="answered">Answered</option></select>
        <input className="input" type="search" aria-label="Search messages" placeholder="Search name, phone or text…" value={query} onChange={e => setQuery(e.target.value)} />
        {shown?.length > 0 && <label className="check"><input type="checkbox" checked={allOn} onChange={toggleAll} /> Select all</label>}
        <button className="btn ghost small" onClick={load}>Refresh</button>
      </div>

      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk message actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn ghost small" onClick={() => bulk(id => api(`/admin/messages/${id}`, { method: "PATCH", body: { handled: true } }), null, "marked answered")}>Mark answered</button>
          <button className="btn danger small" onClick={() => bulk(id => api(`/admin/messages/${id}`, { method: "DELETE", body: {} }), `Delete ${picked.size} selected message${picked.size === 1 ? "" : "s"}?`, "deleted")}>Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      <State rows={shown} error={error} empty="No messages here." icon={PiChatCircleText} text="Messages sent from your website land here." />
      {shown?.map(m => (
        <article className={`card message${m.handled ? " done" : ""}`} key={m.id}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggle(m.id)} aria-label={`Select message from ${m.name}`} style={{ marginTop: 4 }} />
            <div style={{ flex: 1 }}>
              <p><strong>{m.name}</strong>, <a href={`tel:${m.phone}`}>{m.phone}</a>, {new Date(m.at).toLocaleString("en-IN")}</p>
              <p>{m.message}</p>
              <div className="row-actions">
                <button className="btn ghost small" onClick={() => act(`/admin/messages/${m.id}`, "PATCH", { handled: !m.handled })}>{m.handled ? "Mark unanswered" : "Mark answered"}</button>
                <button className="btn danger small" onClick={() => window.confirm("Delete this message?") && act(`/admin/messages/${m.id}`, "DELETE")}>Delete</button>
              </div>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
