/** Customers list, and the owner's "Data and system" page: health, backups, errors, moving data in and out. */
import { useEffect, useState } from "react";
import { api, downloadFile } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { ExportBar } from "./ExportBar.jsx";
import { useTable } from "./useTable.jsx";
import { parseCSV } from "./csv.js";
import { useToast } from "./toast.jsx";
import { FormModal } from "./ConfirmModal.jsx";
import { PiStarFill, PiNotePencil } from "react-icons/pi";

export function Customers({ find = "" }) {
  const toast = useToast();
  const { rows, error, load } = useList("/admin/customers");
  const [search, setSearch] = useState(find);
  const [onlyVip, setOnlyVip] = useState(false);
  const [editing, setEditing] = useState(null);
  const q = search.trim().toLowerCase();
  const shown = rows?.filter(c => (!onlyVip || c.vip) && `${c.name} ${c.phone} ${c.note || ""}`.toLowerCase().includes(q)) || [];
  const { view, th, pager } = useTable(shown);
  const totalGuests = rows?.length || 0;
  const vipCount = rows?.filter(c => c.vip).length || 0;
  const withNotes = rows?.filter(c => c.note).length || 0;
  return (
    <section className="admin-panel">
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="stat-row">
        <div className="stat-card"><span>Total guests</span><b>{totalGuests}</b></div>
        <div className="stat-card"><span>VIP / Repeat</span><b>{vipCount}</b></div>
        <div className="stat-card"><span>Table requests</span><b>{(rows || []).reduce((s, c) => s + (c.requests || 0), 0)}</b></div>
        <div className="stat-card"><span>With CRM notes</span><b>{withNotes}</b></div>
      </div>
      <div className="admin-toolbar">
        <input className="input" type="search" aria-label="Find by name, phone or note" placeholder="Search name, phone or note…" value={search} onChange={e => setSearch(e.target.value)} />
        <label className="check"><input type="checkbox" checked={onlyVip} onChange={e => setOnlyVip(e.target.checked)} /> VIP only ({vipCount})</label>
        <p className="hint" style={{ margin: 0 }}>Privacy-first guest CRM with owner notes.</p>
      </div>
      {rows && shown.length === 0 && <p className="empty">No customers found.</p>}
      {shown.length > 0 && <>
        <ExportBar name="customers" rows={shown} />
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Customers"><table className="admin-table">
          <thead><tr>{th("name", "Guest")}{th("phone", "Phone")}{th("requests", "Requests")}{th("messages", "Messages")}<th>Notes</th>{th("last", "Last contact")}<th><span className="sr-only">Note</span></th></tr></thead>
          <tbody>{view.map(c => (
            <tr key={c.phone}>
              <td data-label="Guest"><strong>{c.name}</strong> {c.vip && <span className="vip-badge"><PiStarFill aria-hidden="true" /> VIP</span>}</td>
              <td data-label="Phone"><a href={`tel:${c.phone}`}>{c.phone}</a></td>
              <td data-label="Requests">{c.requests}</td>
              <td data-label="Messages">{c.messages}</td>
              <td data-label="Notes">{c.note || <span className="hint">—</span>}</td>
              <td data-label="Last contact">{c.last}</td>
              <td data-label=""><button className="btn ghost small" onClick={() => setEditing(c)}><PiNotePencil aria-hidden="true" /> Note</button></td>
            </tr>
          ))}</tbody>
        </table></div>
        {pager}
      </>}
      <FormModal
        open={Boolean(editing)}
        title={`Guest note — ${editing?.name || ""}`}
        subtitle={editing?.phone}
        fields={[
          { key: "note", label: "Allergies, seating preference or owner note", type: "textarea", maxLength: 300, placeholder: "e.g. Prefers Jain food, window table" },
          { key: "vip", label: "VIP Guest", type: "checkbox", placeholder: "Mark as VIP / repeat guest" },
        ]}
        initial={{ note: editing?.note || "", vip: Boolean(editing?.vip) }}
        submitLabel="Save note"
        onCancel={() => setEditing(null)}
        onSubmit={vals => {
          const target = editing;
          setEditing(null);
          api("/admin/customers/note", { method: "PUT", body: { phone: target.phone, note: vals.note || "", vip: Boolean(vals.vip) } })
            .then(() => { toast.success(`Note saved for ${target.name}.`); load(); })
            .catch(e => toast.error(e.message));
        }}
      />
    </section>
  );
}

const KINDS = [
  ["dishes", "Dishes", "name, category, price, description, veg"],
  ["stock", "Stock", "name, unit, quantity, reorder_level"],
  ["expenses", "Expenses", "date, category, amount, note"],
  ["sales", "Daily sales", "date, cash, digital, covers, note"],
];
const mb = bytes => `${(bytes / 1048576).toFixed(1)} MB`;

export function System() {
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [auto, setAuto] = useState(null);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("dishes");
  const load = () => Promise.all([
    api("/admin/system").then(setInfo),
    api("/admin/automation").then(setAuto).catch(() => {}),
  ]).catch(e => setStatus({ type: "bad", text: e.message }));
  useEffect(() => { load(); }, []);

  async function run(job) {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      const text = await job();
      if (text) { setStatus({ type: "good", text }); toast.success(text); }
      await load();
    } catch (e) { setStatus({ type: "bad", text: e.message }); toast.error(e.message); }
    finally { setBusy(false); }
  }

  const picked = async e => {
    const file = e.target.files[0];
    e.target.value = "";
    return file ? file.text() : null;
  };

  const restore = async e => {
    const text = await picked(e);
    if (text === null) return;
    if (!window.confirm("This replaces the menu, orders, requests, stock and accounts books with what is in the file. A copy of today's data is saved first. Continue?")) return;
    run(async () => {
      let data;
      try { data = JSON.parse(text); } catch { throw new Error("That file is not readable."); }
      const res = await api("/admin/import", { method: "POST", body: data });
      return `Loaded ${Object.entries(res.counts).map(([t, n]) => `${n} ${t.replace(/_/g, " ")}`).join(", ")}. The old data is saved on the server as ${res.safety}. Reload the page to see it.`;
    });
  };

  const addRows = async e => {
    const text = await picked(e);
    if (text === null) return;
    run(async () => {
      const rows = parseCSV(text);
      if (!rows.length) throw new Error("The file needs a header row and at least one data row.");
      let added = 0;
      const skipped = [];
      for (let at = 0; at < rows.length; at += 200) {
        const res = await api("/admin/import-rows", { method: "POST", body: { kind, rows: rows.slice(at, at + 200) } });
        added += res.added;
        skipped.push(...res.skipped.map(s => `line ${at + s.row + 2}: ${s.error}`));
      }
      return `Added ${added} of ${rows.length}.${skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 8).join("; ")}` : ""}`;
    });
  };

  return (
    <section className="admin-panel">
      {status.text && <p className={`notice ${status.type}`} role="status">{status.text}</p>}

      {auto && (
        <div className="card">
          <div className="section-head" style={{ marginBottom: 8 }}>
            <h3 className="form-title" style={{ margin: 0 }}>Automation center</h3>
            <button
              className="btn small"
              disabled={busy}
              onClick={() => run(async () => {
                const res = await api("/admin/automation/run", { method: "POST", body: {} });
                return `Automation complete: ${res.expiredCoupons} coupon(s) paused, ${res.prunedSessions} old session(s) cleared, ${res.soldOutDishes} dish(es) auto-paused, ${res.resetDishes} dish(es) restored.`;
              })}
            >
              Run automations now
            </button>
          </div>
          <p className="hint" style={{ marginTop: 0 }}>
            Runs automatically at startup and every hour. Active rules: {[
              auto.rules.auto_sync_sales && "Sales sync",
              auto.rules.auto_soldout_zero_stock && "Zero-stock sold-out",
              auto.rules.auto_expire_coupons && "Coupon expiry",
              auto.rules.auto_reset_soldout && "Opening reset",
            ].filter(Boolean).join(" · ") || "None (all paused)"}
          </p>
          {auto.lastRun && (
            <p style={{ marginBottom: 0 }}>
              Last run: <strong>{new Date(auto.lastRun.at).toLocaleString("en-IN")}</strong> ({auto.lastRun.reason}) —
              {" "}Expired coupons: <b>{auto.lastRun.expiredCoupons}</b> · Pruned sessions: <b>{auto.lastRun.prunedSessions}</b> ·
              {" "}Low stock: <b>{auto.lastRun.lowStockCount}</b> · Sales synced: <b>{auto.lastRun.salesSynced ? "Yes" : "No"}</b>
            </p>
          )}
        </div>
      )}

      {info && (
        <div className="card">
          <h3 className="form-title">System</h3>
          <p>Database {mb(info.database)} · running {Math.floor(info.uptime / 3600)} h · Node {info.node}</p>
          <p>Email: {info.email ? "set up" : "not set up, so no emails are sent"}</p>
          <p>Newest automatic backup: {info.backups[0] ? `${info.backups[0].name} (${mb(info.backups[0].size)})` : "none yet"}. {info.backups.length} kept, one a day.</p>
          <div className="row-actions">
            <button className="btn ghost" disabled={busy} onClick={() => run(async () => { await api("/admin/system/backup", { method: "POST", body: {} }); return "Backup made."; })}>Back up now</button>
            <button className="btn ghost" disabled={busy} onClick={() => run(async () => {
              const res = await api("/admin/audit/verify");
              if (!res.ok) throw new Error(`Audit chain warning at entry #${res.brokenId}: ${res.reason}`);
              return `Audit log verified (${res.checked} hash-chained entries intact).`;
            })}>Verify audit log</button>
          </div>
        </div>
      )}

      <div className="card">
        <h3 className="form-title">Move your data</h3>
        <p>The export holds the menu, settings, tables and QR codes, orders, requests, messages, stock and accounts books. Staff logins are not included. It holds guests' phone numbers, so keep it private.</p>
        <div className="row-actions">
          <button className="btn" disabled={busy} onClick={() => run(async () => { await downloadFile("/admin/export", "restaurant-export.json"); return "Export downloaded."; })}>Export everything</button>
          <label className="btn ghost">Import an export<input type="file" accept=".json,application/json" className="sr-only" onChange={restore} disabled={busy} /></label>
        </div>
      </div>

      <div className="card">
        <h3 className="form-title">Bring data from other software</h3>
        <p>Save a sheet from your old billing or menu software as CSV. Name its first row as shown.</p>
        <label className="field"><span>What is in the file</span>
          <select className="input" value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <p><code>{KINDS.find(k => k[0] === kind)[2]}</code></p>
        <label className="btn ghost">Choose CSV file<input type="file" accept=".csv,text/csv" className="sr-only" onChange={addRows} disabled={busy} /></label>
      </div>

      {info && (
        <div className="card">
          <h3 className="form-title">Recent errors</h3>
          {info.errors.length === 0 ? <p>None recorded.</p> : <>
            <ul>{info.errors.slice(0, 20).map(e => <li key={e.id}>{new Date(e.at).toLocaleString("en-IN")} · {e.source} · {e.message} <small>{e.path}</small></li>)}</ul>
            <button className="btn ghost small" disabled={busy} onClick={() => run(async () => { await api("/admin/system/errors", { method: "DELETE" }); })}>Clear list</button>
          </>}
        </div>
      )}
    </section>
  );
}
