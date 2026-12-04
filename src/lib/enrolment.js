import { COURSE_CODE_REGEX } from './courses.js';

/**
 * Course enrolment: which students are expected at which course's classes.
 *
 * One row per student per course: { matric, code, source, at }.
 *   source 'form'     : the student's own course form (uploaded at first sign-in, or later)
 *   source 'lecturer' : added by one of the course's lecturers
 *   source 'registry' : imported by ICT from the official registration list (wins over the others)
 * Codes need not be in the catalogue yet: a course on a form that no lecturer has added still enrols
 * the student, and their classes appear the day the lecturer adds the course.
 *
 * A class counts against a student once it has ended (status closed) for a course they are on and
 * they have no record of it. An approved excuse counts as attended, with or without a check-in.
 */

export const SOURCES = { form: 'Course form', lecturer: 'Added by lecturer', registry: 'Registry' };

/** Codes this student is enrolled on. */
export const coursesOf = (enrolments, matric) => new Set((enrolments ?? []).filter((e) => e.matric === matric).map((e) => e.code));

/** Matric numbers expected at this course's classes. */
export const studentsOf = (enrolments, code) => (enrolments ?? []).filter((e) => e.code === code).map((e) => e.matric);

/**
 * Ended classes of this student's courses that they have no record of. Returns history rows shaped
 * like attendance records, with status 'missed' (or 'excused' when an approved excuse covers it).
 */
export function missedClasses({ events, logs, excuses, enrolments, matric }) {
  const mine = coursesOf(enrolments, matric);
  if (!mine.size) return [];
  const seen = new Set(logs.filter((l) => l.matric === matric).map((l) => l.eventId));
  const excused = new Set(excuses.filter((x) => x.matric === matric && x.status === 'approved').map((x) => x.eventId));
  return events
    .filter((e) => e.status === 'closed' && mine.has(e.code) && !seen.has(e.id))
    .map((e) => ({ id: `missed-${e.id}`, eventId: e.id, matric, time: null, distance: null, rssi: null, status: excused.has(e.id) ? 'excused' : 'missed', synthetic: true }));
}

/** Absentees of one ended class: enrolled, no record, no approved excuse. */
export function absenteesOf({ event, logs, excuses, enrolments }) {
  const present = new Set(logs.filter((l) => l.eventId === event.id).map((l) => l.matric));
  const excused = new Set(excuses.filter((x) => x.eventId === event.id && x.status === 'approved').map((x) => x.matric));
  return studentsOf(enrolments, event.code).filter((m) => !present.has(m) && !excused.has(m));
}

/* ------------------------------------------------------------------ */
/* Course form: read the codes and matric number from the student's file */
/* ------------------------------------------------------------------ */

export const FORM_MAX_BYTES = 10 * 1024 * 1024;

/**
 * What the file really is, from its first bytes (never its name or the type the browser reports):
 * a renamed "selfie.jpg.php" or a script saved as .pdf is refused.
 */
export async function sniffFile(file) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const at = (i, ...bytes) => bytes.every((x, j) => b[i + j] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return 'pdf'; // %PDF-
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpeg';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp'; // RIFF....WEBP
  return null;
}

const MATRIC_IN_TEXT = /VUG\s*[/\\|]\s*([A-Z]{3})\s*[/\\|]\s*(\d{2})\s*[/\\|]\s*(\d{3,5})/;
/** A matric number from what ICT types: "VUG/SEN/22/7311", "vugsen227311", or either address form. */
export function matricFrom(text) {
  const up = String(text ?? '').toUpperCase();
  const m = up.match(MATRIC_IN_TEXT) ?? up.match(/VUG([A-Z]{3})(\d{2})(\d{3,5})(?!\d)/);
  return m ? `VUG/${m[1]}/${m[2]}/${m[3]}` : null;
}

// "CSC 412", "CSC412", "CSC-412". Not followed by another digit, so phone numbers and years don't match.
const CODE_IN_TEXT = /(?<![A-Z])([A-Z]{3})\s?[-–]?\s?(\d{3})(?!\d)/g;

/**
 * Pull the matric number and course codes out of a course form's text.
 * Returns { matric, codes: [...known first, then unknown], known: Set, unknown: Set }.
 */
export function readCourseForm(text, catalogue = []) {
  const up = String(text ?? '').toUpperCase();
  const m = up.match(MATRIC_IN_TEXT);
  const matric = m ? `VUG/${m[1]}/${m[2]}/${m[3]}` : null;
  const listed = new Set(catalogue.map((c) => c.code));
  const found = new Set();
  for (const hit of up.matchAll(CODE_IN_TEXT)) {
    const code = `${hit[1]}${hit[2]}`;
    if (hit[1] === 'VUG' || !COURSE_CODE_REGEX.test(code)) continue;
    found.add(code);
  }
  const known = new Set([...found].filter((c) => listed.has(c)));
  const unknown = new Set([...found].filter((c) => !listed.has(c)));
  return { matric, codes: [...known, ...unknown], known, unknown };
}

/** Text of a PDF (text-based forms printed from the portal). Loaded only when a PDF is chosen. */
async function pdfText(file) {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
  const worker = await import('pdfjs-dist/build/pdf.worker.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    pages.push(content.items.map((it) => it.str).join(' '));
  }
  return { text: pages.join('\n'), scanned: pages.join('').trim().length < 20, doc };
}

/** Text of a photo or screenshot (or a scanned PDF page) by on-device OCR. Loaded only when needed. */
async function imageText(source, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, { logger: (m) => m.status === 'recognizing text' && onProgress?.(m.progress) });
  try {
    const { data } = await worker.recognize(source);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

async function firstPageImage(doc) {
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  return canvas;
}

/**
 * Read a course form file on this phone. Nothing is uploaded: only the course codes the student
 * confirms are sent. Throws an Error with a message for the student when the file can't be used.
 */
export async function scanCourseForm(file, catalogue, onProgress) {
  if (!file) throw new Error('Choose your course form.');
  if (file.size > FORM_MAX_BYTES) throw new Error('That file is over 10 MB. Use the PDF from the portal, or a smaller photo.');
  const kind = await sniffFile(file);
  if (!kind) throw new Error('That isn’t a PDF or a photo. Use the course form PDF from the portal, or a clear photo of the printed form.');
  let text;
  if (kind === 'pdf') {
    const { text: t, scanned, doc } = await pdfText(file);
    text = scanned ? await imageText(await firstPageImage(doc), onProgress) : t;
  } else {
    text = await imageText(file, onProgress);
  }
  return readCourseForm(text, catalogue);
}
