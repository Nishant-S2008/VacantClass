import {
  Classroom,
  CsvFieldMapping,
  CsvValidatedRow,
  TimetableCsvTargetField,
  TimetableEntry,
} from '../types';
import { parseTimeToMinutes, timesOverlap } from './availabilityEngine';

export const TIMETABLE_CSV_REQUIRED_FIELDS: TimetableCsvTargetField[] = [
  'classroom_number',
  'day_of_week',
  'start_time',
  'end_time',
  'subject_name',
  'subject_code',
  'faculty_name',
];

export const TIMETABLE_CSV_OPTIONAL_FIELDS: TimetableCsvTargetField[] = [
  'department',
  'division',
  'academic_year',
  'semester',
  'effective_from',
  'effective_until',
];

export const TIMETABLE_CSV_ALL_FIELDS: {
  key: TimetableCsvTargetField;
  label: string;
  required: boolean;
}[] = [
  { key: 'classroom_number', label: 'Classroom Number', required: true },
  { key: 'day_of_week', label: 'Day of Week', required: true },
  { key: 'start_time', label: 'Start Time', required: true },
  { key: 'end_time', label: 'End Time', required: true },
  { key: 'subject_name', label: 'Subject Name', required: true },
  { key: 'subject_code', label: 'Subject Code', required: true },
  { key: 'faculty_name', label: 'Faculty Name', required: true },
  { key: 'department', label: 'Department', required: false },
  { key: 'division', label: 'Division / Section', required: false },
  { key: 'academic_year', label: 'Academic Year', required: false },
  { key: 'semester', label: 'Semester', required: false },
  { key: 'effective_from', label: 'Effective From (YYYY-MM-DD)', required: false },
  { key: 'effective_until', label: 'Effective Until (YYYY-MM-DD)', required: false },
];

/**
 * Generates a downloadable sample CSV template matching standard institutional timetable columns.
 */
export function generateSampleTimetableCsv(): string {
  const headers = [
    'classroom_number',
    'day_of_week',
    'start_time',
    'end_time',
    'subject_code',
    'subject_name',
    'faculty_name',
    'department',
    'division',
    'academic_year',
    'semester',
    'effective_from',
    'effective_until',
  ];
  const sampleRows = [
    [
      'A-201',
      'Monday',
      '09:00',
      '10:00',
      'SAMPLE-101',
      'Sample Subject Name',
      'Dr. Sample Faculty',
      'Computer Science',
      'Div-A',
      '2026-27',
      'Sem-1',
      '2026-07-01',
      '2026-12-31',
    ],
    [
      'A-204',
      'Tuesday',
      '10:15',
      '11:15',
      'SAMPLE-102',
      'Sample Seminar Topic',
      'Prof. Sample Instructor',
      'Electrical Engineering',
      'Div-B',
      '2026-27',
      'Sem-1',
      '2026-07-01',
      '2026-12-31',
    ],
  ];
  return [headers.join(','), ...sampleRows.map((r) => r.join(','))].join('\n');
}

/**
 * RFC-4180 compliant lightweight CSV parser handling quoted fields and commas.
 */
export function parseCsvText(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '"') {
      if (inQuotes && normalized[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === '\n' && !inQuotes) {
      if (current.trim().length > 0) {
        lines.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    lines.push(current);
  }

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        cells.push(cell.trim());
        cell = '';
      } else {
        cell += ch;
      }
    }
    cells.push(cell.trim());
    return cells;
  };

  const headers = splitLine(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i]);
    if (values.every((v) => v === '')) continue;
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? '';
    });
    rows.push(row);
  }

  return { headers, rows };
}

/**
 * Auto-suggests column mapping based on header names.
 */
export function inferCsvColumnMapping(headers: string[]): CsvFieldMapping {
  const findMatch = (aliases: string[]): string => {
    const lowerHeaders = headers.map((h) => ({ raw: h, norm: h.toLowerCase().replace(/[^a-z0-9]/g, '') }));
    for (const alias of aliases) {
      const hit = lowerHeaders.find((h) => h.norm === alias || h.norm.includes(alias));
      if (hit) return hit.raw;
    }
    return '';
  };

  return {
    classroom_number: findMatch(['classroomnumber', 'roomnumber', 'roomno', 'room', 'classroom']),
    day_of_week: findMatch(['dayofweek', 'day', 'weekday']),
    start_time: findMatch(['starttime', 'start', 'fromtime', 'from']),
    end_time: findMatch(['endtime', 'end', 'totime', 'to']),
    subject_name: findMatch(['subjectname', 'subject', 'coursename', 'course']),
    subject_code: findMatch(['subjectcode', 'coursecode', 'code']),
    faculty_name: findMatch(['facultyname', 'faculty', 'instructor', 'teacher', 'professor']),
    department: findMatch(['department', 'dept']),
    division: findMatch(['division', 'section', 'batch', 'div']),
    academic_year: findMatch(['academicyear', 'year']),
    semester: findMatch(['semester', 'sem', 'term']),
    effective_from: findMatch(['effectivefrom', 'validfrom', 'startdate']),
    effective_until: findMatch(['effectiveuntil', 'validuntil', 'enddate']),
  };
}

export function normalizeDayOfWeek(raw: string): number | null {
  const val = raw.trim().toLowerCase();
  if (!val) return null;
  if (/^[0-6]$/.test(val)) return Number(val);
  if (val === '7') return 0; // Allow ISO 7 = Sunday

  const map: Record<string, number> = {
    sun: 0,
    sunday: 0,
    mon: 1,
    monday: 1,
    tue: 2,
    tues: 2,
    tuesday: 2,
    wed: 3,
    wednesday: 3,
    thu: 4,
    thur: 4,
    thurs: 4,
    thursday: 4,
    fri: 5,
    friday: 5,
    sat: 6,
    saturday: 6,
  };
  return val in map ? map[val] : null;
}

export function normalizeTimeFormat(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support 24h HH:MM or H:MM or HH:MM:SS
  const match24 = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
  if (match24) {
    return `${String(Number(match24[1])).padStart(2, '0')}:${match24[2]}`;
  }

  // Support 12h H:MM AM/PM
  const match12 = /^(1[0-2]|0?[1-9]):([0-5]\d)\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    let hours = Number(match12[1]);
    const mins = match12[2];
    const meridiem = match12[3].toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${mins}`;
  }

  return null;
}

function isValidIsoDate(val: string): boolean {
  if (!val) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const d = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}

function effectiveDatesOverlap(
  aFrom?: string,
  aUntil?: string,
  bFrom?: string,
  bUntil?: string
): boolean {
  const cond1 = !aFrom || !bUntil || aFrom <= bUntil;
  const cond2 = !aUntil || !bFrom || aUntil >= bFrom;
  return cond1 && cond2;
}

/**
 * Validates parsed CSV rows using configurable column mapping against existing classrooms
 * and existing timetable entries. Detects invalid fields, duplicates, and overlaps.
 */
export function validateTimetableCsvRows(
  rows: Record<string, string>[],
  mapping: CsvFieldMapping,
  classrooms: Classroom[],
  existingEntries: TimetableEntry[]
): CsvValidatedRow[] {
  const classroomByNumber = new Map<string, Classroom>();
  for (const c of classrooms) {
    classroomByNumber.set(c.roomNumber.trim().toUpperCase(), c);
  }

  const seenValidEntries: (Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'> & {
    rowIndex: number;
  })[] = [];

  return rows.map((raw, idx) => {
    const rowIndex = idx + 1;
    const errors: string[] = [];

    const getVal = (field: TimetableCsvTargetField): string => {
      const col = mapping[field];
      return col ? (raw[col] ?? '').trim() : '';
    };

    const roomRaw = getVal('classroom_number');
    const matchedRoom = classroomByNumber.get(roomRaw.toUpperCase());
    if (!roomRaw) {
      errors.push('Missing classroom number.');
    } else if (!matchedRoom) {
      errors.push(`Unknown classroom "${roomRaw}". Must match an active campus classroom.`);
    }

    const dayRaw = getVal('day_of_week');
    const dayOfWeek = normalizeDayOfWeek(dayRaw);
    if (dayOfWeek === null) {
      errors.push(`Invalid day of week "${dayRaw}". Expected Monday–Sunday or 0–6.`);
    }

    const startRaw = getVal('start_time');
    const endRaw = getVal('end_time');
    const startTime = normalizeTimeFormat(startRaw);
    const endTime = normalizeTimeFormat(endRaw);

    if (!startTime) {
      errors.push(`Invalid start time "${startRaw}". Expected HH:MM or H:MM AM/PM.`);
    }
    if (!endTime) {
      errors.push(`Invalid end time "${endRaw}". Expected HH:MM or H:MM AM/PM.`);
    }
    if (startTime && endTime) {
      const sMins = parseTimeToMinutes(startTime)!;
      const eMins = parseTimeToMinutes(endTime)!;
      if (eMins <= sMins) {
        errors.push(`Invalid time range: end time (${endTime}) must be after start time (${startTime}).`);
      }
    }

    const subjectName = getVal('subject_name');
    const subjectCode = getVal('subject_code');
    const facultyName = getVal('faculty_name');
    if (!subjectName) errors.push('Missing subject name.');
    if (!subjectCode) errors.push('Missing subject code.');
    if (!facultyName) errors.push('Missing faculty name.');

    const effectiveFrom = getVal('effective_from') || undefined;
    const effectiveUntil = getVal('effective_until') || undefined;
    if (effectiveFrom && !isValidIsoDate(effectiveFrom)) {
      errors.push(`Invalid effective_from date "${effectiveFrom}". Use YYYY-MM-DD.`);
    }
    if (effectiveUntil && !isValidIsoDate(effectiveUntil)) {
      errors.push(`Invalid effective_until date "${effectiveUntil}". Use YYYY-MM-DD.`);
    }
    if (effectiveFrom && effectiveUntil && effectiveUntil < effectiveFrom) {
      errors.push('effective_until cannot precede effective_from.');
    }

    if (errors.length > 0 || !matchedRoom || dayOfWeek === null || !startTime || !endTime) {
      return {
        rowIndex,
        raw,
        status: 'INVALID',
        errors,
      };
    }

    const normalized: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'> = {
      classroomId: matchedRoom.id,
      classroomCode: matchedRoom.roomNumber,
      classroomNumber: matchedRoom.roomNumber,
      buildingId: matchedRoom.buildingId,
      building: matchedRoom.building,
      dayOfWeek,
      startTime,
      endTime,
      subjectName,
      subjectCode,
      department: getVal('department') || 'AS&H',
      division: getVal('division') || 'D',
      facultyName,
      facultyInitials: facultyName,
      batch: null,
      entryType: 'LECTURE',
      parentSessionId: null,
      academicYear: getVal('academic_year') || '2026–27',
      semester: getVal('semester') || 'Semester I',
      effectiveFrom,
      effectiveUntil,
      sourceDocument: 'CSV Import',
      verificationStatus: 'VERIFIED',
      isDemo: false,
    };

    // Check duplicate against existing entries
    const isExactMatch = (other: {
      classroomNumber: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      subjectCode: string;
    }) =>
      other.classroomNumber.toUpperCase() === normalized.classroomNumber.toUpperCase() &&
      other.dayOfWeek === normalized.dayOfWeek &&
      other.startTime === normalized.startTime &&
      other.endTime === normalized.endTime &&
      other.subjectCode.toUpperCase() === normalized.subjectCode.toUpperCase();

    const dupExisting = existingEntries.find(isExactMatch);
    if (dupExisting) {
      return {
        rowIndex,
        raw,
        normalized,
        status: 'DUPLICATE',
        errors: [
          `Duplicate of existing timetable entry (${dupExisting.subjectCode} at ${dupExisting.startTime}-${dupExisting.endTime}).`,
        ],
      };
    }

    const dupInCsv = seenValidEntries.find(isExactMatch);
    if (dupInCsv) {
      return {
        rowIndex,
        raw,
        normalized,
        status: 'DUPLICATE',
        errors: [`Duplicate of CSV row #${dupInCsv.rowIndex}.`],
      };
    }

    // Check overlap against existing entries
    const overlapExisting = existingEntries.find(
      (ex) =>
        ex.classroomNumber.toUpperCase() === normalized.classroomNumber.toUpperCase() &&
        ex.dayOfWeek === normalized.dayOfWeek &&
        effectiveDatesOverlap(normalized.effectiveFrom, normalized.effectiveUntil, ex.effectiveFrom, ex.effectiveUntil) &&
        timesOverlap(normalized.startTime, normalized.endTime, ex.startTime, ex.endTime)
    );
    if (overlapExisting) {
      return {
        rowIndex,
        raw,
        normalized,
        status: 'OVERLAP',
        errors: [
          `Overlaps existing scheduled entry "${overlapExisting.subjectCode}" (${overlapExisting.startTime}–${overlapExisting.endTime}).`,
        ],
      };
    }

    const overlapInCsv = seenValidEntries.find(
      (ex) =>
        ex.classroomNumber.toUpperCase() === normalized.classroomNumber.toUpperCase() &&
        ex.dayOfWeek === normalized.dayOfWeek &&
        effectiveDatesOverlap(normalized.effectiveFrom, normalized.effectiveUntil, ex.effectiveFrom, ex.effectiveUntil) &&
        timesOverlap(normalized.startTime, normalized.endTime, ex.startTime, ex.endTime)
    );
    if (overlapInCsv) {
      return {
        rowIndex,
        raw,
        normalized,
        status: 'OVERLAP',
        errors: [
          `Overlaps CSV row #${overlapInCsv.rowIndex} ("${overlapInCsv.subjectCode}" ${overlapInCsv.startTime}–${overlapInCsv.endTime}).`,
        ],
      };
    }

    seenValidEntries.push({ ...normalized, rowIndex });

    return {
      rowIndex,
      raw,
      normalized,
      status: 'VALID',
      errors: [],
    };
  });
}
