/**
 * Departments offered in the staff directory's dropdown. ICT can still type one that isn't listed
 * ("Another department…"); anything already used in the directory joins the list automatically.
 * Edit this list to match the university's own.
 */
export const DEPARTMENTS = [
  'Accounting',
  'Biochemistry',
  'Biological Sciences',
  'Business Administration',
  'Computer Science',
  'Economics',
  'English and Literary Studies',
  'General Studies',
  'History and International Studies',
  'ICT and Quality Assurance',
  'Mass Communication',
  'Mathematics',
  'Microbiology',
  'Philosophy',
  'Physics',
  'Political Science',
  'Pure and Applied Chemistry',
  'Software Engineering',
  'Theology',
];

/** The dropdown's options: the fixed list plus any department already in the directory, sorted. */
export const departmentOptions = (staff = []) => [...new Set([...DEPARTMENTS, ...staff.map((s) => s.dept).filter(Boolean)])].filter((d) => d !== 'Unassigned').sort((a, b) => a.localeCompare(b));
