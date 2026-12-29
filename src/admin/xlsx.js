/** xlsx.js — a one-sheet Excel workbook from a list of objects. Text is stored as text, so it can never run as a formula. */
import { zipSync, strToU8 } from "fflate";
import { label, totals } from "./csv.js";

const xml = v => String(v ?? "").replace(/[^\t\n\r -퟿-�]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Styles: 0 plain, 1 header, 2 bold totals
const cell = (v, style = 0) => {
  const s = style ? ` s="${style}"` : "";
  return typeof v === "number" && Number.isFinite(v) ? `<c${s}><v>${v}</v></c>` : `<c t="inlineStr"${s}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
};
const column = n => (n >= 26 ? column(Math.floor(n / 26) - 1) : "") + String.fromCharCode(65 + (n % 26));
const STYLES = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2B4D"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBF4E4"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="2" fillId="3" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (type, target) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/${type}" Target="${target}"/></Relationships>`;

export function xlsxBytes(rows, title = "Sheet1") {
  const keys = Object.keys(rows[0]);
  const total = totals(rows);
  const lines = [
    keys.map(k => cell(label(k), 1)),
    ...rows.map(r => keys.map(k => cell(r[k]))),
    ...(total ? [keys.map((k, i) => cell(k in total.sums ? total.sums[k] : i === 0 ? "Total" : "", 2))] : []),
  ];
  const sheet = lines.map(cells => `<row>${cells.join("")}</row>`).join("");
  const widths = keys.map((k, i) => {
    const longest = rows.reduce((n, r) => Math.max(n, String(r[k] ?? "").length), label(k).length);
    return `<col min="${i + 1}" max="${i + 1}" width="${Math.min(Math.max(longest + 3, 10), 50)}" customWidth="1"/>`;
  }).join("");
  const name = xml(title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  const files = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": rels("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": `${HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": rels("worksheet", "worksheets/sheet1.xml").replace("</Relationships>", `<Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": HEAD + STYLES,
    "xl/worksheets/sheet1.xml": `${HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${sheet}</sheetData><autoFilter ref="A1:${column(keys.length - 1)}${rows.length + 1}"/></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([file, text]) => [file, strToU8(text)])));
}
