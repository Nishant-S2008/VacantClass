export type ClassroomStatus = 'VACANT' | 'OCCUPIED' | 'UNVERIFIED';

export type UserRole = 'Teacher' | 'CR' | 'Admin';

export type Building =
  | 'Engineering Block'
  | 'Science Complex'
  | 'Management Block'
  | 'Pending Verification';

export type Floor =
  | 'Ground Floor'
  | 'First Floor'
  | 'Second Floor'
  | 'Third Floor'
  | 'Pending Verification';

export type ClassroomType =
  | 'Standard Classroom'
  | 'Tutorial Room'
  | 'Seminar Hall'
  | 'Auditorium'
  | 'Computer Lab'
  | 'Pending Verification';

export type ClassroomVerificationStatus = 'VERIFIED' | 'PENDING_VERIFICATION';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'cr' | 'teacher';
  department?: string;
  section?: string;
  avatar_url?: string;
  created_at?: string;
}

export interface Classroom {
  id: string; // Exact source room code for pilot classrooms (e.g. "6407L"), or DB UUID
  roomNumber: string; // e.g. "6407L", "6401CR", "NEW-CC3"
  name: string;
  building: Building;
  buildingId?: string | null;
  floor: Floor;
  wing?: string;
  bayNumber?: string;
  capacity: number | null; // null when pending verification (never inferred)
  type: ClassroomType;
  facilities: string[];
  verificationStatus?: ClassroomVerificationStatus;
  sourceDocument?: string;
  currentStatus: ClassroomStatus;
  lastUpdated: string; // ISO string
  updatedByCR?: {
    id: string;
    name: string;
    dept: string;
  };
  note?: string;
  nextScheduledClass?: {
    subject: string;
    time: string;
    instructor?: string;
  };
  freeUntil?: string;
  imageUrl?: string;
}

export interface CRProfile {
  id: string;
  name: string;
  email: string;
  role: 'Class Representative';
  department: string;
  section: string;
  assignedRoomIds: string[]; // Room numbers they are authorized to update
  avatar: string;
}

export interface ActivityLogItem {
  id: string;
  timestamp: string; // ISO string
  roomNumber: string;
  building: Building;
  action: 'MARKED_VACANT' | 'MARKED_OCCUPIED' | 'EXPIRED_TO_UNVERIFIED' | 'RESERVED' | 'CR_CHECK_IN';
  status: ClassroomStatus;
  actorName: string;
  actorRole: string;
  note?: string;
  hash?: string;
}

export interface Reservation {
  id: string;
  classroomId?: string;
  classroomNumber: string;
  building: Building;
  floor: Floor;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  purpose: string;
  subjectCode: string;
  studentCount: number;
  instructorName: string;
  instructorEmail: string;
  status: 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

// ============================================================================
// PHASE 3 & E&TC PILOT: TIMETABLE, BATCHES, IMPORT REVIEW & AVAILABILITY TYPES
// ============================================================================

export type TimetableEntryType =
  | 'LECTURE'
  | 'PRACTICAL_BATCH'
  | 'LUNCH'
  | 'FREE'
  | 'EMPOWERMENT_HOUR'
  | 'UNASSIGNED_ROOM';

export type TimetableVerificationStatus =
  | 'VERIFIED'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export type TimetableExceptionType =
  | 'CANCELLED'
  | 'RESCHEDULED'
  | 'EXTRA_LECTURE'
  | 'ROOM_CHANGE'
  | 'HOLIDAY'
  | 'SPECIAL_EVENT';

export interface TimetableEntry {
  id: string;
  classroomId: string | null; // exact source code in pilot mode or DB UUID; null for Lunch/Free/Empowerment/#
  classroomCode?: string | null; // exact source code e.g. "6407L"
  classroomNumber: string; // display code or '' when unassigned
  buildingId?: string | null;
  building: Building;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  startTime: string; // HH:MM (24-hour)
  endTime: string; // HH:MM (24-hour)
  subjectName: string;
  subjectCode: string;
  department: string; // e.g. "AS&H"
  division: string; // e.g. "D", "E", "F"
  facultyName: string; // display faculty or initials
  facultyInitials?: string; // e.g. "SKJ"
  batch?: string | null; // "1" | "2" | "3" | null
  entryType: TimetableEntryType;
  parentSessionId?: string | null; // shared across Lab X-1 / Y-2 / Z-3 batches
  academicYear: string; // e.g. "2026–27"
  semester: string; // e.g. "Semester I"
  effectiveFrom?: string; // YYYY-MM-DD (e.g. "2026-09-28")
  effectiveUntil?: string; // YYYY-MM-DD
  sourceDocument?: string; // e.g. "ETC_Timetable_Div_D_E_F.pdf"
  importBatchId?: string;
  verificationStatus: TimetableVerificationStatus;
  reviewNotes?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableException {
  id: string;
  timetableEntryId?: string;
  classroomId?: string;
  classroomNumber?: string;
  buildingId?: string;
  building?: Building;
  exceptionDate: string; // YYYY-MM-DD
  exceptionType: TimetableExceptionType;
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  replacementClassroomId?: string;
  replacementClassroomNumber?: string;
  subjectName?: string;
  subjectCode?: string;
  facultyName?: string;
  department?: string;
  division?: string;
  reason: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type AvailabilityCategory =
  | 'CONFIRMED_AVAILABLE_NOW'
  | 'SCHEDULED_FUTURE_AVAILABLE'
  | 'OCCUPIED'
  | 'UNVERIFIED'
  | 'CONFLICTING_SCHEDULE';

export interface AvailabilityQuery {
  classroomId: string;
  requestedDate: string; // YYYY-MM-DD
  requestedStartTime: string; // HH:MM
  requestedEndTime: string; // HH:MM
  expectedStudentCount?: number;
  requiredFacilities?: string[];
  referenceNow?: Date;
  expiryMinutes?: number;
}

export interface AvailabilityConflictDetail {
  source:
    | 'TIMETABLE'
    | 'TIMETABLE_EXCEPTION'
    | 'RESERVATION'
    | 'CR_STATUS'
    | 'CAPACITY'
    | 'FACILITIES'
    | 'TIME_RANGE';
  title: string;
  detail: string;
  startTime?: string;
  endTime?: string;
}

export interface AvailableTimeWindow {
  start: string;
  end: string;
  label: string;
}

export interface AvailabilityResult {
  availability_status: AvailabilityCategory;
  classroom_id: string;
  classroom_number: string;
  conflict_reason: string | null;
  explanation: string;
  timetable_conflict: boolean;
  reservation_conflict: boolean;
  cr_verification_status: ClassroomStatus;
  capacity_suitable: boolean;
  facilities_suitable: boolean;
  available_time_window: AvailableTimeWindow | null;
  is_bookable: boolean;
  is_future_query: boolean;
  applied_exceptions: TimetableException[];
  conflicts: AvailabilityConflictDetail[];
  early_finish_note?: string;
}

// Pilot Source Extraction & Admin Import Review Types
export type PilotImportWarningType =
  | 'MISSING_ROOM_HASH'
  | 'MISSING_ROOM_UNSPECIFIED'
  | 'ROOM_PENDING_VERIFICATION'
  | 'ROOM_NOT_IN_MASTER'
  | 'INVALID_TIME_RANGE'
  | 'DUPLICATE_ENTRY'
  | 'OVERLAPPING_ALLOCATION'
  | 'NON_CLASSROOM_SPECIAL';

export interface PilotImportWarning {
  type: PilotImportWarningType;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface PilotExtractedRecord {
  tempId: string;
  sourcePage: number;
  sourceRowIndex: number;
  sourceRawSubject: string;
  sourceRawFaculty: string;
  sourceRawRoom: string;
  division: 'D' | 'E' | 'F';
  department: 'AS&H';
  academicYear: '2026–27';
  semester: 'Semester I';
  effectiveFrom: '2026-09-28';
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectName: string;
  facultyInitials: string;
  batch: string | null;
  classroomCode: string | null;
  entryType: TimetableEntryType;
  parentSessionId: string | null;
  sourceDocument: string;
  importBatchId: string;
  verificationStatus: TimetableVerificationStatus;
  reviewNotes: string;
  warnings: PilotImportWarning[];
  approvedForImport: boolean;
}

// CSV Import Types
export type TimetableCsvTargetField =
  | 'classroom_number'
  | 'day_of_week'
  | 'start_time'
  | 'end_time'
  | 'subject_name'
  | 'subject_code'
  | 'faculty_name'
  | 'department'
  | 'division'
  | 'academic_year'
  | 'semester'
  | 'effective_from'
  | 'effective_until';

export type CsvFieldMapping = Record<TimetableCsvTargetField, string>;

export interface CsvValidatedRow {
  rowIndex: number;
  raw: Record<string, string>;
  normalized?: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>;
  status: 'VALID' | 'INVALID' | 'DUPLICATE' | 'OVERLAP';
  errors: string[];
}

// Database Entities mapping Supabase tables
export interface DbBuilding {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface DbClassroom {
  id: string;
  room_number: string;
  building_id: string | null;
  floor: string | null;
  wing: string | null;
  bay_number: string | null;
  capacity: number | null;
  room_type: string | null;
  facilities: string[];
  is_active: boolean;
  verification_status?: ClassroomVerificationStatus;
  source_document?: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  building?: DbBuilding;
}

export interface DbStatusUpdate {
  id: string;
  classroom_id: string;
  updated_by: string;
  status: 'VACANT' | 'OCCUPIED';
  note: string | null;
  expected_end_time: string | null;
  created_at: string;
  profiles?: UserProfile;
}

export interface DbReservation {
  id: string;
  classroom_id: string;
  booked_by: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  subject: string;
  expected_students: number;
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  created_at: string;
  profiles?: UserProfile;
  classrooms?: DbClassroom;
}

export interface DbCrAssignment {
  id: string;
  cr_user_id: string;
  classroom_id: string;
  assigned_at: string;
}

export interface DbTimetableEntry {
  id: string;
  classroom_id: string | null;
  classroom_code?: string | null;
  building_id: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  subject_code: string;
  department: string | null;
  division: string | null;
  faculty_name: string | null;
  faculty_initials?: string | null;
  batch?: string | null;
  entry_type?: TimetableEntryType;
  parent_session_id?: string | null;
  academic_year: string | null;
  semester: string | null;
  effective_from: string | null;
  effective_until: string | null;
  source_document?: string | null;
  import_batch_id?: string | null;
  verification_status?: TimetableVerificationStatus;
  review_notes?: string | null;
  is_demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTimetableException {
  id: string;
  timetable_entry_id: string | null;
  classroom_id: string | null;
  building_id: string | null;
  exception_date: string;
  exception_type: TimetableExceptionType;
  start_time: string | null;
  end_time: string | null;
  replacement_classroom_id: string | null;
  subject_name: string | null;
  subject_code: string | null;
  faculty_name: string | null;
  department: string | null;
  division: string | null;
  reason: string | null;
  is_demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
