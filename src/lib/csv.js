import { normalizeCourseCode } from './courses.js';
import { isEmail } from './data/auth.js';

/**
 * CSV import for ICT: the course catalogue with its lecturers, and the registry's course
 * registrations. Parsed in the browser; only the cleaned rows are sent.
 */

export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

/** RFC 4180-ish: commas (or semicolons/tabs, guessed from the header), quoted fields, "" escapes. */
export function parseCsv(text) {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

/** Read a chosen file as text, refusing anything that isn't plain text (a renamed binary has NUL bytes). */
export async function readTextFile(file) {
  if (file.size > IMPORT_MAX_BYTES) throw new Error('That file is over 5 MB. Split it and import the parts.');
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (head.includes(0) || (head[0] === 0x50 && head[1] === 0x4b)) throw new Error('That isn’t a CSV file. In Excel, use File > Save As > CSV, then choose that file.');
  return file.text();
}

const norm = (h) => h.toLowerCase().replace(/[^a-z]/g, '');
const col = (header, ...names) => header.findIndex((h) => names.includes(norm(h)));

/**
 * Catalogue: code, title, lecturer email, lecturer name, department. One row per course and lecturer
 * (repeat the course for a second lecturer), or several emails in one cell separated by ; or |.
 * Returns { rows: [{ code, title, lecturers: [{ email, name, dept }] }], problems: [string] }.
 */
export function readCatalogue(table) {
  const [header = [], ...body] = table;
  const iCode = col(header, 'code', 'coursecode', 'course');
  const iTitle = col(header, 'title', 'coursetitle', 'name', 'coursename');
  const iEmail = col(header, 'email', 'lectureremail', 'staffemail');
  const iName = col(header, 'lecturer', 'lecturername', 'staffname', 'fullname');
  const iDept = col(header, 'department', 'dept', 'lecturerdepartment');
  const problems = [];
  if (iCode < 0) return { rows: [], problems: ['No “code” column. The first row must name the columns: code, title, lecturer email, lecturer name, department.'] };
  const byCode = new Map();
  body.forEach((r, n) => {
    const line = n + 2;
    const code = normalizeCourseCode(r[iCode]);
    if (!code) return problems.push(`Row ${line}: “${r[iCode] ?? ''}” has no course code.`);
    const entry = byCode.get(code) ?? { code, title: '', lecturers: [] };
    if (iTitle >= 0 && r[iTitle] && !entry.title) entry.title = r[iTitle];
    const emails = iEmail >= 0 ? (r[iEmail] ?? '').split(/[;|]/).map((e) => e.trim().toLowerCase()).filter(Boolean) : [];
    for (const email of emails) {
      if (!isEmail(email)) problems.push(`Row ${line}: “${email}” isn’t an email address.`);
      else if (!entry.lecturers.some((l) => l.email === email)) entry.lecturers.push({ email, name: iName >= 0 && emails.length === 1 ? r[iName] ?? '' : '', dept: iDept >= 0 ? r[iDept] ?? '' : '' });
    }
    byCode.set(code, entry);
  });
  return { rows: [...byCode.values()], problems };
}

/** Registrations: matric, course code. One row per student per course. */
export function readRegistrations(table) {
  const [header = [], ...body] = table;
  const iMatric = col(header, 'matric', 'matricnumber', 'matricno', 'regno', 'student');
  const iCode = col(header, 'code', 'coursecode', 'course');
  if (iMatric < 0 || iCode < 0) return { rows: [], problems: ['The first row must name the columns: matric, code.'] };
  const problems = [];
  const seen = new Set();
  const rows = [];
  body.forEach((r, n) => {
    const line = n + 2;
    const m = (r[iMatric] ?? '').toUpperCase().replace(/\s+/g, '');
    const code = normalizeCourseCode(r[iCode]);
    if (!/^VUG\/[A-Z]{3}\/[0-9]{2}\/[0-9]{3,5}$/.test(m)) return problems.push(`Row ${line}: “${r[iMatric] ?? ''}” isn’t a matric number.`);
    if (!code) return problems.push(`Row ${line}: “${r[iCode] ?? ''}” has no course code.`);
    const key = `${m}|${code}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ matric: m, code });
  });
  return { rows, problems };
}
