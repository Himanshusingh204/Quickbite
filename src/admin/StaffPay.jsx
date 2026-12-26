/** Who works here, what they earn, and paying a month (recorded under Expenses as salary). */
import { useState } from "react";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { ExportBar } from "./ExportBar.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()).slice(0, 7);
const EMPTY = { name: "", job: "", monthly: "" };

export default function StaffPay() {
  const { rows, error, load, act } = useList("/admin/employees");
  const [form, setForm] = useState(EMPTY);
  const [month, setMonth] = useState(thisMonth);
  const [problem, setProblem] = useState("");
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const send = (path, body, after) => api(path, { method: "POST", body }).then(() => { setProblem(""); after?.(); load(); }).catch(e => setProblem(e.message));
  const pay = p => {
    const amount = window.prompt(`Pay ${p.name} for ${month}. Amount in rupees:`, p.monthly);
    if (amount !== null) send(`/admin/employees/${p.id}/pay`, { month, amount: Number(amount) });
  };
  return (
    <div>
      <form className="admin-toolbar" onSubmit={e => { e.preventDefault(); send("/admin/employees", form, () => setForm(EMPTY)); }}>
        <label>Name <input value={form.name} onChange={set("name")} maxLength={60} required /></label>
        <label>Job <input value={form.job} onChange={set("job")} maxLength={40} /></label>
        <label>Monthly pay <input type="number" min="1" value={form.monthly} onChange={set("monthly")} required /></label>
        <button className="btn">Add person</button>
        <label>Paying for <input type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
      </form>
      {(error || problem) && <p className="notice bad" role="alert">{error || problem}</p>}
      {rows?.length === 0 && <p className="empty">Add the people you pay every month.</p>}
      {rows?.length > 0 && <>
        <ExportBar name={`salaries-${month}`} rows={rows.map(p => ({ name: p.name, job: p.job, monthly: p.monthly, [month]: p.paidMonths.includes(month) ? "Paid" : "Due" }))} />
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Staff pay"><table className="admin-table">
          <thead><tr><th>Name</th><th>Job</th><th>Monthly</th><th>{month}</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map(p => (
            <tr key={p.id}><td>{p.name}</td><td>{p.job}</td><td>{rupees(p.monthly)}</td>
              <td>{p.paidMonths.includes(month) ? <span className="pill paid">Paid</span> : <span className="pill due">Due</span>}</td>
              <td><div className="row-actions">
                {!p.paidMonths.includes(month) && <button className="btn small" onClick={() => pay(p)}>Pay</button>}
                <button className="btn danger small" onClick={() => window.confirm(`Remove ${p.name}? Past payments stay in Expenses.`) && act(`/admin/employees/${p.id}`, "DELETE")}>Remove</button>
              </div></td></tr>
          ))}</tbody>
        </table></div>
      </>}
    </div>
  );
}
