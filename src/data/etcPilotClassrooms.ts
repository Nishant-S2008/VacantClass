import { Classroom } from '../types';

/**
 * Exact unique classroom codes extracted from ETC_Timetable_Div_D_E_F.pdf
 * (PCCOE, Dept. of AS&H, E&TC First Year, Divisions D, E, F, Sem I, AY 2026-27).
 *
 * - Uses the exact source code as `id` (`classroom_id`).
 * - Capacity is set to 60 seats per confirmed institutional classroom capacity.
 * - Building, floor, room type, and facilities remain uninferred (Pending Verification).
 * - Live occupancy starts as UNVERIFIED until confirmed by an authorized CR.
 */
export const ETC_PILOT_CLASSROOM_CODES: readonly string[] = [
  '6009L',
  '6118L',
  '6208L',
  '6210L',
  '6310CR',
  '6401CR',
  '6402CR',
  '6405CR',
  '6406CR',
  '6407L',
  '6408L',
  '6409CR',
  '6416CR',
  '6418L',
  '6501CR',
  '6502CR',
  '6503T',
  '6504L',
  '6505L',
  '6506L',
  '6507L',
  '6508L',
  '6509CR',
  '6510CR',
  '6515CR',
  '9301CR',
  'NEW-CC3',
] as const;

export const DEFAULT_ETC_CLASSROOM_CAPACITY = 60;

export const ETC_PILOT_CLASSROOMS: Classroom[] = ETC_PILOT_CLASSROOM_CODES.map((code) => ({
  id: code,
  roomNumber: code,
  name: `Room ${code}`,
  building: 'Pending Verification',
  buildingId: null,
  floor: 'Pending Verification',
  capacity: DEFAULT_ETC_CLASSROOM_CAPACITY,
  type: 'Pending Verification',
  facilities: [],
  verificationStatus: 'PENDING_VERIFICATION',
  sourceDocument: 'ETC_Timetable_Div_D_E_F.pdf',
  currentStatus: 'UNVERIFIED',
  lastUpdated: '',
  note: 'Capacity: 60 seats. Building, floor, facilities pending verification; live occupancy requires CR check-in.',
}));
