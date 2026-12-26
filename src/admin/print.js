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
    ? `@page { size: A4; margin: 12mm } @media print { ${target} { width: 160mm; max-width: none; margin: 0 auto; padding: 0; font-size: 15px } ${target} header { background: #1f2b4d; color: #fff; padding: 16px; border-bottom: 6px solid #dda032 } ${target} header h2 { color: #fff } ${target} th { background: #8c3b28; color: #fff; padding: 8px } ${target} td { padding: 7px 8px } ${target} .receipt-total { background: #3d6148; color: #fff; padding: 10px 12px; border: 0 } }`
    : `@page { size: ${paper}mm auto; margin: 0 } @media print { ${target} { width: ${paper - 6}mm; padding: 2mm; font-size: ${paper === "58" ? 11 : 13}px } ${target}, ${target} * { color: #000 !important; background: none !important; border-color: #000 !important } }`;
  document.head.appendChild(page);
  window.addEventListener("afterprint", () => page.remove(), { once: true });
  printOnly(document.getElementById(id));
}

const MONEY = /sales|amount|total|price|monthly|cash|digital|expenses|spent|profit|value|tax|cgst|sgst|taxable|discount/i;

/** A list of rows as a coloured A4 report: title band, table, and totals for the money columns. */
export function printReport(title, rows, restaurant) {
  const keys = Object.keys(rows[0]);
  const make = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text; // text only: a guest's name can never become markup
    if (className) el.className = className;
    return el;
  };
  const label = k => k.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  const numeric = k => rows.every(r => typeof r[k] === "number");
  const show = (k, v) => (typeof v === "number" ? v.toLocaleString("en-IN") : String(v ?? ""));

  const sheet = make("div", undefined, "report-sheet");
  const head = make("header");
  head.append(make("h1", restaurant), make("h2", title), make("p", `${rows.length} rows · printed ${new Date().toLocaleString("en-IN")}`));
  const table = make("table"), body = make("tbody"), top = make("thead").appendChild(make("tr"));
  keys.forEach(k => top.appendChild(make("th", label(k), numeric(k) ? "num" : "")));
  rows.forEach(r => {
    const tr = body.appendChild(make("tr"));
    keys.forEach(k => tr.appendChild(make("td", show(k, r[k]), numeric(k) ? "num" : "")));
  });
  table.append(top.parentElement, body);
  if (rows.length > 1 && keys.some(k => numeric(k) && MONEY.test(k))) {
    const sum = body.appendChild(make("tr", undefined, "sum"));
    keys.forEach((k, i) => sum.appendChild(make("td", numeric(k) && MONEY.test(k) ? show(k, Math.round(rows.reduce((s, r) => s + r[k], 0) * 100) / 100) : i === 0 ? "Total" : "", numeric(k) ? "num" : "")));
  }
  sheet.append(head, table);
  const page = make("style", `@page { size: A4 ${keys.length > 6 ? "landscape" : "portrait"}; margin: 10mm }`);
  document.head.appendChild(page);
  window.addEventListener("afterprint", () => page.remove(), { once: true });
  printOnly(sheet);
}
