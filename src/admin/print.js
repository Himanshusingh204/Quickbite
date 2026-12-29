import { label, totals } from "./csv.js";

/**
 * Printing. A copy of the one thing to print is placed directly on the page and everything else is removed
 * from the printout, so there are no blank sheets. With Chrome's kiosk printing no window opens.
 */
export function printOnly(element) {
  document.querySelector(".print-root")?.remove();
  const root = document.createElement("div");
  root.className = "print-root";
  const copy = element.cloneNode(true);
  copy.classList.add("printing");
  root.appendChild(copy);
  document.body.appendChild(root);
  document.body.classList.add("print-one");
  const done = () => { root.remove(); document.body.classList.remove("print-one"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  // Pictures (QR codes, logo) must be decoded before the page is captured
  Promise.all([...copy.querySelectorAll("img")].map(i => i.decode().catch(() => {}))).then(() => window.print());
}

/** A thermal roll is black and white; A4 gets the coloured invoice. */
export function printReceipt(paper, id = "receipt") {
  const page = document.createElement("style");
  const target = `body.print-one #${id}.printing`;
  page.textContent = paper === "a4"
    ? `@page { size: A4; margin: 12mm } @media print { ${target} { width: 160mm; max-width: none; margin: 0 auto; padding: 0; font-size: 15px } ${target} header { padding-bottom: 10px; border-bottom: 3px solid #1f2b4d } ${target} th { background: #1f2b4d; color: #fff; padding: 8px } ${target} td { padding: 7px 8px; border-bottom: 1px solid #e2e5ec } ${target} .receipt-total { background: #fbf4e4; color: #141a33; padding: 10px 12px; border-block: 2px solid #1f2b4d } }`
    : `@page { size: ${paper}mm auto; margin: 0 } @media print { ${target} { width: ${paper - 6}mm; padding: 2mm; font-size: ${paper === "58" ? 11 : 13}px } ${target}, ${target} * { color: #000 !important; background: none !important; border-color: #000 !important } }`;
  document.head.appendChild(page);
  window.addEventListener("afterprint", () => page.remove(), { once: true });
  printOnly(document.getElementById(id));
}

/**
 * A list of rows as an A4 report: logo and restaurant, title, table, totals and page numbers.
 * `details` are the restaurant's lines under its name; `period` says which days or filter the list covers.
 */
export function printReport(title, rows, restaurant, { details = [], period = "", withTotals = true, image = "" } = {}) {
  const keys = Object.keys(rows[0]);
  const make = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text; // text only: a guest's name can never become markup
    if (className) el.className = className;
    return el;
  };
  const numeric = k => rows.every(r => typeof r[k] === "number");
  const show = v => (typeof v === "number" ? v.toLocaleString("en-IN") : String(v ?? ""));
  const total = withTotals ? totals(rows) : null;
  const dated = keys.find(k => /^(day|date|month)$/i.test(k));
  const days = dated ? rows.map(r => String(r[dated] || "")).filter(Boolean).sort() : [];
  if (!period && days.length) period = days[0] === days.at(-1) ? days[0] : `${days[0]} to ${days.at(-1)}`;

  const sheet = make("div", undefined, "report-sheet");
  const head = make("header");
  const logo = make("img");
  logo.src = image || "/brand/mark.png";
  logo.alt = "";
  const who = make("div");
  who.append(make("h1", restaurant), ...details.filter(Boolean).map(line => make("p", line)));
  const what = make("div", undefined, "report-meta");
  what.append(make("h2", title), ...(period ? [make("p", period)] : []), make("p", `${rows.length} ${rows.length === 1 ? "row" : "rows"}`), make("p", `Printed ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`));
  head.append(logo, who, what);

  const table = make("table"), thead = make("thead"), body = make("tbody"), top = make("tr");
  keys.forEach(k => top.appendChild(make("th", label(k), numeric(k) ? "num" : "")));
  thead.appendChild(top);
  rows.forEach(r => {
    const tr = body.appendChild(make("tr"));
    keys.forEach(k => tr.appendChild(make("td", show(r[k]), numeric(k) ? "num" : "")));
  });
  if (total) {
    const sum = body.appendChild(make("tr", undefined, "sum"));
    keys.forEach((k, i) => sum.appendChild(make("td", k in total.sums ? show(total.sums[k]) : i === 0 ? "Total" : "", numeric(k) ? "num" : "")));
  }
  table.append(thead, body);
  sheet.append(head, table);
  if (total?.note) sheet.append(make("p", total.note, "report-note"));
  const page = make("style", `@page { size: A4 ${keys.length > 6 ? "landscape" : "portrait"}; margin: 12mm 10mm 14mm; @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 9px } }`);
  document.head.appendChild(page);
  window.addEventListener("afterprint", () => page.remove(), { once: true });
  printOnly(sheet);
}
