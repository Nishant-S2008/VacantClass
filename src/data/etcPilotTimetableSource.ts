export interface RawPdfTimetableRow {
  sourcePage: 1 | 2 | 3;
  sourceRowIndex: number;
  division: 'D' | 'E' | 'F';
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  rawTime: string;
  rawSubject: string;
  rawFaculty: string;
  rawRoom: string;
}

export const ETC_PILOT_SOURCE_METADATA = {
  sourceDocument: 'ETC_Timetable_Div_D_E_F.pdf',
  institution: 'PCCOE',
  department: 'AS&H',
  program: 'E&TC First Year',
  divisions: ['D', 'E', 'F'] as const,
  semester: 'Semester I',
  academicYear: '2026–27',
  effectiveFrom: '2026-09-28',
  effectiveLabel: '28/09/2026',
} as const;

/**
 * Verbatim source rows extracted from ETC_Timetable_Div_D_E_F.pdf (Pages 1–3).
 * No missing rooms or metadata have been fabricated or guessed.
 */
export const ETC_PILOT_RAW_ROWS: RawPdfTimetableRow[] = [
  // ============================================================================
  // PAGE 1: E&TC First Year – Division D
  // ============================================================================
  // MONDAY (6 rows)
  { sourcePage: 1, sourceRowIndex: 1, division: 'D', dayOfWeek: 1, rawTime: '9:00–11:00', rawSubject: 'Lab: ECH-1 / LS-2 / FEE-3', rawFaculty: 'SKJ / BSS / VVP', rawRoom: '6407L / 6401CR / 6506L' },
  { sourcePage: 1, sourceRowIndex: 2, division: 'D', dayOfWeek: 1, rawTime: '11:10–12:10', rawSubject: 'LAUC', rawFaculty: 'LAS', rawRoom: '6501CR' },
  { sourcePage: 1, sourceRowIndex: 3, division: 'D', dayOfWeek: 1, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 4, division: 'D', dayOfWeek: 1, rawTime: '1:10–2:10', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6402CR' },
  { sourcePage: 1, sourceRowIndex: 5, division: 'D', dayOfWeek: 1, rawTime: '2:10–3:10', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6402CR' },
  { sourcePage: 1, sourceRowIndex: 6, division: 'D', dayOfWeek: 1, rawTime: '3:10–4:10', rawSubject: 'Empowerment Hour (self learning)', rawFaculty: '', rawRoom: '' },

  // TUESDAY (5 rows)
  { sourcePage: 1, sourceRowIndex: 7, division: 'D', dayOfWeek: 2, rawTime: '9:00–11:00', rawSubject: 'Lab: PPS-1 / FEE-2 / ENG-3', rawFaculty: 'SVP / SSS / VAG', rawRoom: '6508L / 6506L / 6505L' },
  { sourcePage: 1, sourceRowIndex: 8, division: 'D', dayOfWeek: 2, rawTime: '11:10–12:10', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6510CR' },
  { sourcePage: 1, sourceRowIndex: 9, division: 'D', dayOfWeek: 2, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 10, division: 'D', dayOfWeek: 2, rawTime: '1:10–3:10', rawSubject: 'Lab: ENG-1 / LAUC-2 / LS-3', rawFaculty: 'VS / LAS / BSS', rawRoom: '6505L / 6503T / 6502CR' },
  { sourcePage: 1, sourceRowIndex: 11, division: 'D', dayOfWeek: 2, rawTime: '3:10–4:10', rawSubject: 'FEE', rawFaculty: 'SSS', rawRoom: '6406CR' },

  // WEDNESDAY (6 rows)
  { sourcePage: 1, sourceRowIndex: 12, division: 'D', dayOfWeek: 3, rawTime: '9:00–10:00', rawSubject: 'ECH #', rawFaculty: 'SKJ', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 13, division: 'D', dayOfWeek: 3, rawTime: '10:00–11:00', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6416CR' },
  { sourcePage: 1, sourceRowIndex: 14, division: 'D', dayOfWeek: 3, rawTime: '11:10–1:10', rawSubject: 'Lab: LAUC-1 / ENG-2 / ECH-3', rawFaculty: 'LAS / VAG / SKJ', rawRoom: '6505L / 6208L / 6407L' },
  { sourcePage: 1, sourceRowIndex: 15, division: 'D', dayOfWeek: 3, rawTime: '1:10–2:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 16, division: 'D', dayOfWeek: 3, rawTime: '2:10–3:10', rawSubject: 'PPS', rawFaculty: 'SVP', rawRoom: '6510CR' },
  { sourcePage: 1, sourceRowIndex: 17, division: 'D', dayOfWeek: 3, rawTime: '3:10–4:10', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6510CR' },

  // THURSDAY (7 rows)
  { sourcePage: 1, sourceRowIndex: 18, division: 'D', dayOfWeek: 4, rawTime: '9:00–10:00', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6401CR' },
  { sourcePage: 1, sourceRowIndex: 19, division: 'D', dayOfWeek: 4, rawTime: '10:00–11:00', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6401CR' },
  { sourcePage: 1, sourceRowIndex: 20, division: 'D', dayOfWeek: 4, rawTime: '11:10–12:10', rawSubject: 'LAUC', rawFaculty: 'LAS', rawRoom: '6401CR' },
  { sourcePage: 1, sourceRowIndex: 21, division: 'D', dayOfWeek: 4, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 22, division: 'D', dayOfWeek: 4, rawTime: '1:10–2:10', rawSubject: 'FEE', rawFaculty: 'SSS', rawRoom: '6401CR' },
  { sourcePage: 1, sourceRowIndex: 23, division: 'D', dayOfWeek: 4, rawTime: '2:10–3:10', rawSubject: 'FEE #', rawFaculty: 'SSS', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 24, division: 'D', dayOfWeek: 4, rawTime: '3:10–4:10', rawSubject: 'LAUC #', rawFaculty: 'LAS', rawRoom: '' },

  // FRIDAY (6 rows)
  { sourcePage: 1, sourceRowIndex: 25, division: 'D', dayOfWeek: 5, rawTime: '9:00–11:00', rawSubject: 'Lab: LS-1 / ECH-2 / PPS-3', rawFaculty: 'BSS / SKJ / SVP', rawRoom: '6405CR / 6407L / 6506L' },
  { sourcePage: 1, sourceRowIndex: 26, division: 'D', dayOfWeek: 5, rawTime: '11:10–12:10', rawSubject: 'FEE', rawFaculty: 'SSS', rawRoom: '9301CR' },
  { sourcePage: 1, sourceRowIndex: 27, division: 'D', dayOfWeek: 5, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 1, sourceRowIndex: 28, division: 'D', dayOfWeek: 5, rawTime: '1:10–3:10', rawSubject: 'Lab: FEE-1 / PPS-2 / LAUC-3', rawFaculty: 'SSS / SVP / LAS', rawRoom: '6506L / 6508L / 6505L' },
  { sourcePage: 1, sourceRowIndex: 29, division: 'D', dayOfWeek: 5, rawTime: '3:10–4:10', rawSubject: 'PPS', rawFaculty: 'SVP', rawRoom: '6509CR' },
  { sourcePage: 1, sourceRowIndex: 30, division: 'D', dayOfWeek: 5, rawTime: '4:10–5:10', rawSubject: 'PPS #', rawFaculty: 'SVP', rawRoom: '' },

  // ============================================================================
  // PAGE 2: E&TC First Year – Division E
  // ============================================================================
  // MONDAY (6 rows)
  { sourcePage: 2, sourceRowIndex: 1, division: 'E', dayOfWeek: 1, rawTime: '9:00–10:00', rawSubject: 'PPS', rawFaculty: 'SVP', rawRoom: '6502CR' },
  { sourcePage: 2, sourceRowIndex: 2, division: 'E', dayOfWeek: 1, rawTime: '10:00–11:00', rawSubject: 'LAUC', rawFaculty: 'RGT', rawRoom: '6509CR' },
  { sourcePage: 2, sourceRowIndex: 3, division: 'E', dayOfWeek: 1, rawTime: '11:10–12:10', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6509CR' },
  { sourcePage: 2, sourceRowIndex: 4, division: 'E', dayOfWeek: 1, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 5, division: 'E', dayOfWeek: 1, rawTime: '1:10–3:10', rawSubject: 'Lab: PPS-1 / FEE-2 / ENG-3', rawFaculty: 'PNM / KSP / SPG', rawRoom: '6118L / 6507L / 6504L' },
  { sourcePage: 2, sourceRowIndex: 6, division: 'E', dayOfWeek: 1, rawTime: '3:10–5:10', rawSubject: 'Lab: LAUC-1 / ENG-2 / LAUC-3', rawFaculty: 'DBK / RT / SUP', rawRoom: '6009L / 6418L / 6505L' },

  // TUESDAY (7 rows)
  { sourcePage: 2, sourceRowIndex: 7, division: 'E', dayOfWeek: 2, rawTime: '9:00–10:00', rawSubject: 'Free', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 8, division: 'E', dayOfWeek: 2, rawTime: '10:00–11:00', rawSubject: 'Empowerment Hour (self learning)', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 9, division: 'E', dayOfWeek: 2, rawTime: '11:10–12:10', rawSubject: 'PPS #', rawFaculty: 'SVP', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 10, division: 'E', dayOfWeek: 2, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 11, division: 'E', dayOfWeek: 2, rawTime: '1:10–2:10', rawSubject: 'FEE', rawFaculty: 'KSP', rawRoom: '6402CR' },
  { sourcePage: 2, sourceRowIndex: 12, division: 'E', dayOfWeek: 2, rawTime: '2:10–3:10', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6402CR' },
  { sourcePage: 2, sourceRowIndex: 13, division: 'E', dayOfWeek: 2, rawTime: '3:10–5:10', rawSubject: 'Lab: LS-1 / LAUC-2 / LS-3', rawFaculty: 'RGT / SUP / APK', rawRoom: '6401CR / 6503T / 6405CR' },

  // WEDNESDAY (6 rows)
  { sourcePage: 2, sourceRowIndex: 14, division: 'E', dayOfWeek: 3, rawTime: '9:00–10:00', rawSubject: 'LAUC', rawFaculty: 'RGT', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 15, division: 'E', dayOfWeek: 3, rawTime: '10:00–11:00', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6409CR' },
  { sourcePage: 2, sourceRowIndex: 16, division: 'E', dayOfWeek: 3, rawTime: '11:10–12:10', rawSubject: 'FEE', rawFaculty: 'KSP', rawRoom: '6409CR' },
  { sourcePage: 2, sourceRowIndex: 17, division: 'E', dayOfWeek: 3, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 18, division: 'E', dayOfWeek: 3, rawTime: '1:10–3:10', rawSubject: 'Lab: FEE-1 / PPS-2 / ECH-3', rawFaculty: 'KSP / PNM / APK', rawRoom: '6507L / 6506L / 6408L' },
  { sourcePage: 2, sourceRowIndex: 19, division: 'E', dayOfWeek: 3, rawTime: '3:10–4:10', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6409CR' },

  // THURSDAY (7 rows)
  { sourcePage: 2, sourceRowIndex: 20, division: 'E', dayOfWeek: 4, rawTime: '9:00–10:00', rawSubject: 'ECH #', rawFaculty: 'SKJ', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 21, division: 'E', dayOfWeek: 4, rawTime: '10:00–11:00', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6406CR' },
  { sourcePage: 2, sourceRowIndex: 22, division: 'E', dayOfWeek: 4, rawTime: '11:10–12:10', rawSubject: 'PPS', rawFaculty: 'SVP', rawRoom: '6406CR' },
  { sourcePage: 2, sourceRowIndex: 23, division: 'E', dayOfWeek: 4, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 24, division: 'E', dayOfWeek: 4, rawTime: '1:10–3:10', rawSubject: 'Lab: ENG-1 / ECH-2 / PPS-3', rawFaculty: 'VAG / SKJ / PNM', rawRoom: '6504L / 6408L / 6210L' },
  { sourcePage: 2, sourceRowIndex: 25, division: 'E', dayOfWeek: 4, rawTime: '3:10–4:10', rawSubject: 'LAUC', rawFaculty: 'RGT', rawRoom: '6310CR' },
  { sourcePage: 2, sourceRowIndex: 26, division: 'E', dayOfWeek: 4, rawTime: '4:10–5:10', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6310CR' },

  // FRIDAY (6 rows)
  { sourcePage: 2, sourceRowIndex: 27, division: 'E', dayOfWeek: 5, rawTime: '9:00–11:00', rawSubject: 'Free', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 28, division: 'E', dayOfWeek: 5, rawTime: '11:10–12:10', rawSubject: 'FEE #', rawFaculty: 'KSP', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 29, division: 'E', dayOfWeek: 5, rawTime: '12:10–1:10', rawSubject: 'FEE', rawFaculty: 'KSP', rawRoom: '6401CR' },
  { sourcePage: 2, sourceRowIndex: 30, division: 'E', dayOfWeek: 5, rawTime: '1:10–2:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 2, sourceRowIndex: 31, division: 'E', dayOfWeek: 5, rawTime: '2:10–3:10', rawSubject: 'ECH', rawFaculty: 'SKJ', rawRoom: '6401CR' },
  { sourcePage: 2, sourceRowIndex: 32, division: 'E', dayOfWeek: 5, rawTime: '3:10–5:10', rawSubject: 'Lab: ECH-1 / LS-2 / FEE-3', rawFaculty: 'SKJ / PRP / KSP', rawRoom: '6408L / 6406CR / 6507L' },

  // ============================================================================
  // PAGE 3: E&TC First Year – Division F
  // ============================================================================
  // MONDAY (6 rows)
  { sourcePage: 3, sourceRowIndex: 1, division: 'F', dayOfWeek: 1, rawTime: '9:00–11:00', rawSubject: 'Lab: LAUC-1 / ENG-2 / ECH-3', rawFaculty: 'SRS / PRP / FSB', rawRoom: '6503T / 6505L / 6408L' },
  { sourcePage: 3, sourceRowIndex: 2, division: 'F', dayOfWeek: 1, rawTime: '11:10–12:10', rawSubject: 'LAUC', rawFaculty: 'SRS', rawRoom: '6406CR' },
  { sourcePage: 3, sourceRowIndex: 3, division: 'F', dayOfWeek: 1, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 4, division: 'F', dayOfWeek: 1, rawTime: '1:10–2:10', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6502CR' },
  { sourcePage: 3, sourceRowIndex: 5, division: 'F', dayOfWeek: 1, rawTime: '2:10–3:10', rawSubject: 'LAUC #', rawFaculty: 'SRS', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 6, division: 'F', dayOfWeek: 1, rawTime: '3:10–4:10', rawSubject: 'Empowerment Hour (self learning)', rawFaculty: '', rawRoom: '' },

  // TUESDAY (5 rows)
  { sourcePage: 3, sourceRowIndex: 7, division: 'F', dayOfWeek: 2, rawTime: '9:00–11:00', rawSubject: 'Lab: ENG-1 / LS-2 / LS-3', rawFaculty: 'PRP / APK / FSB', rawRoom: '6408L / 6502CR / 6405CR' },
  { sourcePage: 3, sourceRowIndex: 8, division: 'F', dayOfWeek: 2, rawTime: '11:10–12:10', rawSubject: 'FEE', rawFaculty: 'VVP', rawRoom: '6409CR' },
  { sourcePage: 3, sourceRowIndex: 9, division: 'F', dayOfWeek: 2, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 10, division: 'F', dayOfWeek: 2, rawTime: '1:10–3:10', rawSubject: 'Lab: PPS-1 / FEE-2 / ENG-3', rawFaculty: 'PNM / VVP / PRP', rawRoom: '6506L / 6507L / 6504L' },
  { sourcePage: 3, sourceRowIndex: 11, division: 'F', dayOfWeek: 2, rawTime: '3:10–4:10', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6510CR' },

  // WEDNESDAY (7 rows)
  { sourcePage: 3, sourceRowIndex: 12, division: 'F', dayOfWeek: 3, rawTime: '9:00–10:00', rawSubject: 'PPS #', rawFaculty: 'PNM', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 13, division: 'F', dayOfWeek: 3, rawTime: '10:00–11:00', rawSubject: 'PPS', rawFaculty: 'PNM', rawRoom: '6502CR' },
  { sourcePage: 3, sourceRowIndex: 14, division: 'F', dayOfWeek: 3, rawTime: '11:10–12:10', rawSubject: 'LAUC', rawFaculty: 'SRS', rawRoom: '6502CR' },
  { sourcePage: 3, sourceRowIndex: 15, division: 'F', dayOfWeek: 3, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 16, division: 'F', dayOfWeek: 3, rawTime: '1:10–2:10', rawSubject: 'FEE', rawFaculty: 'VVP', rawRoom: '6405CR' },
  { sourcePage: 3, sourceRowIndex: 17, division: 'F', dayOfWeek: 3, rawTime: '2:10–3:10', rawSubject: 'ECH', rawFaculty: 'FSB', rawRoom: '6405CR' },
  { sourcePage: 3, sourceRowIndex: 18, division: 'F', dayOfWeek: 3, rawTime: '3:10–5:10', rawSubject: 'Lab: FEE-1 / PPS-2 / LAUC-3', rawFaculty: 'VVP / PNM / SRS', rawRoom: '6507L / 6506L / 6503T' },

  // THURSDAY (5 rows)
  { sourcePage: 3, sourceRowIndex: 19, division: 'F', dayOfWeek: 4, rawTime: '9:00–11:00', rawSubject: 'Lab: LS-1 / ECH-2 / PPS-3', rawFaculty: 'SRS / FSB / PNM', rawRoom: '6515CR / 6408L / 6506L' },
  { sourcePage: 3, sourceRowIndex: 20, division: 'F', dayOfWeek: 4, rawTime: '11:10–1:10', rawSubject: 'Lab: ECH-1 / LAUC-2 / FEE-3', rawFaculty: 'FSB / SRS / VVP', rawRoom: '6408L / NEW-CC3 / 6507L' },
  { sourcePage: 3, sourceRowIndex: 21, division: 'F', dayOfWeek: 4, rawTime: '1:10–2:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 22, division: 'F', dayOfWeek: 4, rawTime: '2:10–3:10', rawSubject: 'ECH', rawFaculty: 'FSB', rawRoom: '6502CR' },
  { sourcePage: 3, sourceRowIndex: 23, division: 'F', dayOfWeek: 4, rawTime: '3:10–4:10', rawSubject: 'IKS', rawFaculty: 'PSP', rawRoom: '6502CR' },

  // FRIDAY (7 rows)
  { sourcePage: 3, sourceRowIndex: 24, division: 'F', dayOfWeek: 5, rawTime: '9:00–10:00', rawSubject: 'FEE #', rawFaculty: 'VVP', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 25, division: 'F', dayOfWeek: 5, rawTime: '10:00–11:00', rawSubject: 'ECH', rawFaculty: 'FSB', rawRoom: '6509CR' },
  { sourcePage: 3, sourceRowIndex: 26, division: 'F', dayOfWeek: 5, rawTime: '11:10–12:10', rawSubject: 'COI', rawFaculty: 'PRP', rawRoom: '6509CR' },
  { sourcePage: 3, sourceRowIndex: 27, division: 'F', dayOfWeek: 5, rawTime: '12:10–1:10', rawSubject: 'Lunch', rawFaculty: '', rawRoom: '' },
  { sourcePage: 3, sourceRowIndex: 28, division: 'F', dayOfWeek: 5, rawTime: '1:10–2:10', rawSubject: 'PPS', rawFaculty: 'PNM', rawRoom: '6509CR' },
  { sourcePage: 3, sourceRowIndex: 29, division: 'F', dayOfWeek: 5, rawTime: '2:10–3:10', rawSubject: 'FEE', rawFaculty: 'VVP', rawRoom: '6509CR' },
  { sourcePage: 3, sourceRowIndex: 30, division: 'F', dayOfWeek: 5, rawTime: '3:10–4:10', rawSubject: 'ECH #', rawFaculty: 'FSB', rawRoom: '' },
];
