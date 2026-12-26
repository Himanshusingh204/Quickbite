/** Customers list, and the owner's "Data and system" page: health, backups, errors, moving data in and out. */
import { useEffect, useState } from "react";
import { api, downloadFile } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { ExportBar } from "./ExportBar.jsx";
import { parseCSV } from "./csv.js";

export function Customers() {
  const { rows, error } = useList("/admin/customers");
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const shown = rows?.filter(c => `${c.name} ${c.phone}`.toLowerCase().includes(q)) || [];
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar">
        <label>Find by name or phone <input value={search} onChange={e => setSearch(e.target.value)} /></label>
        <p>Built from table requests and messages.</p>
      </div>
      {rows && shown.length === 0 && <p className="empty">No customers found.</p>}
      {shown.length > 0 && <>
        <ExportBar name="customers" rows={shown} />
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Customers"><table className="admin-table">
          <thead><tr><th>Name</th><th>Phone</th><th>Table requests</th><th>Messages</th><th>Last contact</th></tr></thead>
          <tbody>{shown.map(c => <tr key={c.phone}><td>{c.name}</td><td><a href={`tel:${c.phone}`}>{c.phone}</a></td><td>{c.requests}</td><td>{c.messages}</td><td>{c.last}</td></tr>)}</tbody>
        </table></div>
      </>}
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
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("dishes");
  const load = () => api("/admin/system").then(setInfo).catch(e => setStatus({ type: "bad", text: e.message }));
  useEffect(() => { load(); }, []);

  async function run(job) {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      const text = await job();
      if (text) setStatus({ type: "good", text });
      await load();
    } catch (e) { setStatus({ type: "bad", text: e.message }); }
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

      {info && (
        <div className="card">
          <h3 className="form-title">System</h3>
          <p>Database {mb(info.database)} · running {Math.floor(info.uptime / 3600)} h · Node {info.node}</p>
          <p>Email: {info.email ? "set up" : "not set up, so no emails are sent"}</p>
          <p>Newest automatic backup: {info.backups[0] ? `${info.backups[0].name} (${mb(info.backups[0].size)})` : "none yet"}. {info.backups.length} kept, one a day.</p>
          <button className="btn ghost" disabled={busy} onClick={() => run(async () => { await api("/admin/system/backup", { method: "POST", body: {} }); return "Backup made."; })}>Back up now</button>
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
