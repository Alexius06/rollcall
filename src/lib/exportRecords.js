import { strToU8, zipSync } from 'fflate';
import { displayCode } from './courses.js';
import { absenteesOf } from './enrolment.js';

/**
 * Attendance export. Builds rows from logs + sessions, filtered by course and date range,
 * then writes CSV, Excel (.xlsx), JSON or a print-ready PDF view. Runs fully in the browser;
 * once there is a backend, run the same query server-side so exports respect row-level access.
 */

export const EXPORT_FORMATS = [
  { value: 'csv', label: 'CSV', note: 'Opens anywhere' },
  { value: 'xlsx', label: 'Excel', note: '.xlsx workbook' },
  { value: 'json', label: 'JSON', note: 'For other systems' },
  { value: 'pdf', label: 'PDF', note: 'Print or save' },
];

export const EXPORT_COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'course', label: 'Course' },
  { key: 'session', label: 'Session' },
  { key: 'start', label: 'Starts' },
  { key: 'end', label: 'Ends' },
  { key: 'student', label: 'Student' },
  { key: 'matric', label: 'Matric number' },
  { key: 'checkedInAt', label: 'Checked in at' },
  { key: 'distance', label: 'Distance (m)', numeric: true },
  { key: 'rssi', label: 'Bluetooth (dBm)', numeric: true },
  { key: 'status', label: 'Status' },
];

const STATUS_WORD = { verified: 'Verified', approved: 'Approved by host', rejected: 'Rejected', excused: 'Excused', terminated: 'Removed by ICT/QA', absent: 'Absent' };

/**
 * Rows for the given courses and inclusive ISO date range ('' = open ended). With the course lists
 * (`enrolments`), every ended class also gets a row for each listed student who never checked in.
 */
export function buildRows({ logs, events, courses, from, to, enrolments = [], excuses = [] }) {
  const byId = Object.fromEntries(events.map((e) => [e.id, e]));
  const inScope = (e) => e && courses.includes(e.code) && (!from || e.date >= from) && (!to || e.date <= to);
  const absent = events
    .filter((e) => e.status === 'closed' && inScope(e))
    .flatMap((e) => absenteesOf({ event: e, logs, excuses, enrolments }).map((matric) => ({ eventId: e.id, student: '', matric, time: '', distance: null, rssi: null, status: 'absent' })));
  return [...logs, ...absent]
    .map((l) => ({ l, e: byId[l.eventId] }))
    .filter(({ e }) => inScope(e))
    .sort((a, b) => (a.e.date + (a.l.time || '99') < b.e.date + (b.l.time || '99') ? -1 : 1))
    .map(({ l, e }) => ({
      date: e.date,
      course: displayCode(e.code),
      courseCode: e.code,
      session: e.title,
      start: e.time,
      end: e.end ?? '',
      student: l.student,
      matric: l.matric,
      checkedInAt: l.time,
      distance: l.distance,
      rssi: l.rssi,
      status: STATUS_WORD[l.status] ?? l.status,
    }));
}

function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// A cell starting with = + - @ (or tab/CR) is run as a formula by Excel and Sheets, so a typed name
// like "=HYPERLINK(...)" could act when a lecturer opens the file. Prefix those with ' to keep them text.
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function toCsv(rows) {
  const head = EXPORT_COLUMNS.map((c) => csvCell(c.label)).join(',');
  const body = rows.map((r) => EXPORT_COLUMNS.map((c) => csvCell(r[c.key])).join(','));
  // BOM so Excel reads UTF-8 names correctly.
  return '﻿' + [head, ...body].join('\r\n');
}

const xml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function colName(i) {
  let n = i + 1;
  let s = '';
  while (n) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Minimal valid .xlsx: one sheet, inline strings, numbers as numbers, bold header via a tiny stylesheet. */
function toXlsx(rows, sheetName) {
  const cell = (ref, v, numeric, style) => {
    if (numeric && v !== '' && v !== null && !Number.isNaN(Number(v))) return `<c r="${ref}"${style}><v>${Number(v)}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  };
  const header = `<row r="1">${EXPORT_COLUMNS.map((c, i) => cell(`${colName(i)}1`, c.label, false, ' s="1"')).join('')}</row>`;
  const body = rows
    .map((r, ri) => `<row r="${ri + 2}">${EXPORT_COLUMNS.map((c, ci) => cell(`${colName(ci)}${ri + 2}`, r[c.key], c.numeric, '')).join('')}</row>`)
    .join('');
  const widths = EXPORT_COLUMNS.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.key === 'session' || c.key === 'student' ? 30 : 16}" customWidth="1"/>`).join('');

  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${header}${body}</sheetData></worksheet>`,
  };
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
  return new Blob([zipped], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/** PDF: a print-ready table in a hidden frame; the browser's print dialog saves it as PDF. */
function printPdf(rows, title, subtitle) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html><head><title>${xml(title)}</title><style>
    @page{size:A4 landscape;margin:14mm}
    body{font:11px/1.4 system-ui,sans-serif;color:#17131D}
    h1{font-size:18px;margin:0 0 2px} p{margin:0 0 12px;color:#5a5260}
    table{width:100%;border-collapse:collapse} th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #ddd6e4}
    th{font-weight:600;background:#f4f1fa} td.n{text-align:right;font-variant-numeric:tabular-nums}
  </style></head><body><h1>${xml(title)}</h1><p>${xml(subtitle)}</p><table><thead><tr>${EXPORT_COLUMNS.map((c) => `<th>${xml(c.label)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${EXPORT_COLUMNS.map((c) => `<td${c.numeric ? ' class="n"' : ''}>${xml(r[c.key])}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></body></html>`);
  doc.close();
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 1000);
  }, 150);
}

/** Write the export. Returns the number of rows written. */
export function exportRecords({ rows, format, baseName, title, subtitle }) {
  if (format === 'csv') download(`${baseName}.csv`, new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  if (format === 'json') download(`${baseName}.json`, new Blob([JSON.stringify({ title, range: subtitle, rows: rows.map(({ course, ...r }) => r) }, null, 2)], { type: 'application/json' }));
  if (format === 'xlsx') download(`${baseName}.xlsx`, toXlsx(rows, 'Attendance'));
  if (format === 'pdf') printPdf(rows, title, subtitle);
  return rows.length;
}
