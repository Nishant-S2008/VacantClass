import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Classroom,
  ClassroomStatus,
  ActivityLogItem,
  Reservation,
  UserRole,
  CRProfile,
  Building,
  TimetableEntry,
  TimetableException,
  PilotExtractedRecord,
} from '../types';
import { ETC_PILOT_CLASSROOMS } from '../data/etcPilotClassrooms';
import { ETC_PILOT_RAW_ROWS } from '../data/etcPilotTimetableSource';
import { MOCK_CR_PROFILES } from '../data/mockCRs';
import { STATUS_EXPIRY_MINUTES } from '../config/constants';
import { getRoomExpiryMinutes } from '../utils/statusUtils';
import {
  evaluateClassroomAvailability,
  formatDateLocal,
  getDayOfWeekFromDate,
  minutesToTimeStr,
  parseTimeToMinutes,
  timesOverlap,
} from '../services/availabilityEngine';
import {
  convertPilotRecordsToTimetableEntries,
  extractPilotTimetableRecords,
} from '../services/pilotImportService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface AddReservationInput extends Omit<Reservation, 'id' | 'createdAt' | 'status'> {
  requiredFacilities?: string[];
}

function getInitialClassroomsMaster(): Classroom[] {
  return [...ETC_PILOT_CLASSROOMS];
}

function getInitialPilotTimetable(): TimetableEntry[] {
  const extracted = extractPilotTimetableRecords(ETC_PILOT_RAW_ROWS, ETC_PILOT_CLASSROOMS);
  return convertPilotRecordsToTimetableEntries(extracted, ETC_PILOT_CLASSROOMS);
}

export interface EvaluationWindow {
  date: string;
  startTime: string;
  endTime: string;
}

export function getDefaultCollegeWindow(now: Date = new Date()): EvaluationWindow {
  const dow = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();

  // If weekend (Sat=6, Sun=0), use upcoming Monday starting 09:00–10:00
  if (dow === 0 || dow === 6) {
    const nextMon = new Date(now);
    nextMon.setDate(now.getDate() + (dow === 6 ? 2 : 1));
    return {
      date: formatDateLocal(nextMon),
      startTime: '09:00',
      endTime: '10:00',
    };
  }

  const todayStr = formatDateLocal(now);
  // Within PCCOE lecture hours (09:00 - 17:10): evaluate live clock window
  if (mins >= 9 * 60 && mins < 17 * 60 + 10) {
    return {
      date: todayStr,
      startTime: minutesToTimeStr(mins),
      endTime: minutesToTimeStr(Math.min(17 * 60 + 10, mins + 60)),
    };
  }

  // Outside college lecture hours (e.g. evening/early morning): default to 09:00-10:00 on active college day
  return {
    date: todayStr,
    startTime: '09:00',
    endTime: '10:00',
  };
}

interface ClassroomContextType {
  classrooms: Classroom[];
  activities: ActivityLogItem[];
  reservations: Reservation[];
  timetableEntries: TimetableEntry[];
  timetableExceptions: TimetableException[];
  currentRole: UserRole;
  activeCR: CRProfile;
  crProfiles: CRProfile[];
  assignedDbRoomNumbers: string[] | null;
  selectedBuilding: Building | 'All Buildings';
  evalWindow: EvaluationWindow;
  setEvalWindow: (window: EvaluationWindow) => void;
  ttlMinutes: number;
  isLoading: boolean;
  isBackendConnected: boolean;
  error: string | null;
  stats: {
    total: number;
    vacant: number;
    occupied: number;
    unverified: number;
    vacantPercent: number;
    occupiedPercent: number;
    unverifiedPercent: number;
  };
  setRole: (role: UserRole) => void;
  setActiveCR: (cr: CRProfile) => void;
  setSelectedBuilding: (building: Building | 'All Buildings') => void;
  setTtlMinutes: (minutes: number) => void;
  updateRoomStatus: (
    roomNumber: string,
    newStatus: ClassroomStatus,
    note?: string,
    expectedEndTime?: string
  ) => Promise<{ success: boolean; message: string }>;
  addReservation: (
    data: AddReservationInput
  ) => Promise<{ success: boolean; message: string; reservation?: Reservation }>;
  cancelReservation: (id: string) => Promise<void>;
  addTimetableEntry: (
    entry: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; message: string; entry?: TimetableEntry }>;
  updateTimetableEntry: (
    id: string,
    updates: Partial<Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<{ success: boolean; message: string }>;
  deleteTimetableEntry: (id: string) => Promise<{ success: boolean; message: string }>;
  importTimetableEntries: (
    entries: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<{ success: boolean; message: string; importedCount: number }>;
  importPilotTimetableRecords: (
    records: PilotExtractedRecord[]
  ) => Promise<{ success: boolean; message: string; importedCount: number }>;
  addTimetableException: (
    exception: Omit<TimetableException, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; message: string; exception?: TimetableException }>;
  deleteTimetableException: (id: string) => Promise<{ success: boolean; message: string }>;
  clearDemoTimetableData: () => void;
  loadDemoTimetableData: () => void;
  simulateAgeTelemetry: (minutesToAdd: number) => void;
  resetDemoData: () => void;
  refreshData: () => Promise<void>;
}

const STORAGE_KEY_PREFIX = 'vacantclass_etc_pilot_v5';

const ClassroomContext = createContext<ClassroomContextType | undefined>(undefined);

export const ClassroomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, role: authRole, switchDemoRole } = useAuth();
  const configured = isSupabaseConfigured();

  // 1. Data States
  const [classrooms, setClassrooms] = useState<Classroom[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_classrooms`);
      return saved ? JSON.parse(saved) : getInitialClassroomsMaster();
    } catch {
      return getInitialClassroomsMaster();
    }
  });

  const [activities, setActivities] = useState<ActivityLogItem[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_activities`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [reservations, setReservations] = useState<Reservation[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_reservations`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[]>(() => {
    if (configured) return [];
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_timetable`);
      return saved ? JSON.parse(saved) : getInitialPilotTimetable();
    } catch {
      return getInitialPilotTimetable();
    }
  });

  const [timetableExceptions, setTimetableExceptions] = useState<TimetableException[]>(() => {
    if (configured) return [];
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_timetable_exceptions`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 2. UI / Filter States (persisted in localStorage so refresh preserves state)
  const [activeCR, setActiveCR] = useState<CRProfile>(() => {
    try {
      const savedId = localStorage.getItem(`${STORAGE_KEY_PREFIX}_active_cr`);
      const match = MOCK_CR_PROFILES.find((c) => c.id === savedId);
      if (match) return match;
    } catch {}
    return MOCK_CR_PROFILES[0];
  });
  const [assignedDbRoomNumbers, setAssignedDbRoomNumbers] = useState<string[] | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | 'All Buildings'>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_building`) as
        | (Building | 'All Buildings')
        | null;
      if (saved) return saved;
    } catch {}
    return 'All Buildings';
  });
  const [evalWindow, setEvalWindow] = useState<EvaluationWindow>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}_eval_window`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.date && parsed?.startTime && parsed?.endTime) {
          return parsed;
        }
      }
    } catch {}
    return getDefaultCollegeWindow();
  });
  const [ttlMinutes, setTtlMinutes] = useState<number>(STATUS_EXPIRY_MINUTES);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(null);

  const currentRole = authRole;
  const setRole = useCallback(
    (newRole: UserRole) => {
      switchDemoRole(newRole);
    },
    [switchDemoRole]
  );

  // Sync to localStorage only in demo/offline mode
  useEffect(() => {
    if (configured && backendConnected) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_classrooms`, JSON.stringify(classrooms));
    } catch {}
  }, [classrooms, configured, backendConnected]);

  useEffect(() => {
    if (configured && backendConnected) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_activities`, JSON.stringify(activities));
    } catch {}
  }, [activities, configured, backendConnected]);

  useEffect(() => {
    if (configured && backendConnected) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_reservations`, JSON.stringify(reservations));
    } catch {}
  }, [reservations, configured, backendConnected]);

  useEffect(() => {
    if (configured && backendConnected) return;
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_timetable`, JSON.stringify(timetableEntries));
    } catch {}
  }, [timetableEntries, configured, backendConnected]);

  useEffect(() => {
    if (configured && backendConnected) return;
    try {
      localStorage.setItem(
        `${STORAGE_KEY_PREFIX}_timetable_exceptions`,
        JSON.stringify(timetableExceptions)
      );
    } catch {}
  }, [timetableExceptions, configured, backendConnected]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_active_cr`, activeCR.id);
    } catch {}
  }, [activeCR]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_building`, selectedBuilding);
    } catch {}
  }, [selectedBuilding]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}_eval_window`, JSON.stringify(evalWindow));
    } catch {}
  }, [evalWindow]);

  // Periodic check: recalculates status when confirmations exceed 60m expiry
  useEffect(() => {
    const timer = setInterval(() => {
      setClassrooms((prev) => [...prev]);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // ----------------------------------------------------------------------------
  // SUPABASE DATA FETCHING & TRANSFORM
  // ----------------------------------------------------------------------------
  const fetchSupabaseData = useCallback(async () => {
    if (!configured) return;

    setIsLoading(true);
    setError(null);

    try {
      const { data: dbRooms, error: roomsErr } = await supabase
        .from('classrooms')
        .select(`
          id,
          room_number,
          building_id,
          floor,
          wing,
          bay_number,
          capacity,
          room_type,
          facilities,
          verification_status,
          source_document,
          image_url,
          building:buildings(id, name),
          status_updates(
            id,
            status,
            note,
            created_at,
            profiles(full_name, section, department)
          )
        `)
        .eq('is_active', true);

      const roomLookupById = new Map<
        string,
        { roomNumber: string; building: Building; buildingId: string | null; floor: Building | string }
      >();

      if (roomsErr) {
        console.warn('Supabase fetch classrooms notice:', roomsErr.message);
        setBackendConnected(false);
      } else if (dbRooms && dbRooms.length > 0) {
        setBackendConnected(true);

        const transformed: Classroom[] = dbRooms.map((r: any) => {
          const updates = r.status_updates || [];
          updates.sort(
            (a: any, b: any) =>
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
          const latestUpdate = updates[0];
          const bName: Building = (r.building?.name as Building) || 'Pending Verification';

          roomLookupById.set(r.id, {
            roomNumber: r.room_number,
            building: bName,
            buildingId: r.building_id ?? null,
            floor: r.floor || 'Pending Verification',
          });

          return {
            id: r.id,
            roomNumber: r.room_number,
            name: r.room_type ? `${r.room_type} ${r.room_number}` : `Room ${r.room_number}`,
            building: bName,
            buildingId: r.building_id ?? null,
            floor: (r.floor as any) || 'Pending Verification',
            wing: r.wing || undefined,
            bayNumber: r.bay_number || undefined,
            capacity: r.capacity ?? null,
            type: (r.room_type as any) || 'Pending Verification',
            facilities: r.facilities || [],
            verificationStatus: r.verification_status || 'VERIFIED',
            sourceDocument: r.source_document || undefined,
            currentStatus: (latestUpdate?.status as ClassroomStatus) || 'UNVERIFIED',
            lastUpdated: latestUpdate?.created_at || '',
            updatedByCR: latestUpdate?.profiles
              ? {
                  id: latestUpdate.profiles.full_name,
                  name: latestUpdate.profiles.full_name,
                  dept:
                    latestUpdate.profiles.section ||
                    latestUpdate.profiles.department ||
                    'CR Cohort',
                }
              : undefined,
            note: latestUpdate?.note || undefined,
            imageUrl: r.image_url,
          };
        });

        setClassrooms(transformed);
      }

      if (user) {
        const { data: dbAssignments, error: assignErr } = await supabase
          .from('cr_assignments')
          .select('classroom_id')
          .eq('cr_user_id', user.id);

        if (!assignErr && dbAssignments) {
          const roomNums = dbAssignments
            .map((a: any) => roomLookupById.get(a.classroom_id)?.roomNumber)
            .filter((n): n is string => Boolean(n));
          setAssignedDbRoomNumbers(roomNums);
        }
      } else {
        setAssignedDbRoomNumbers(null);
      }

      const { data: dbReservations, error: resErr } = await supabase
        .from('reservations')
        .select(`
          id,
          classroom_id,
          booking_date,
          start_time,
          end_time,
          purpose,
          subject,
          expected_students,
          status,
          created_at,
          classroom:classrooms(room_number, floor, building:buildings(name)),
          profile:profiles(full_name, email)
        `)
        .neq('status', 'CANCELLED')
        .order('booking_date', { ascending: true });

      if (!resErr && dbReservations) {
        const transformedRes: Reservation[] = dbReservations.map((r: any) => ({
          id: r.id,
          classroomId: r.classroom_id,
          classroomNumber: r.classroom?.room_number || 'Unknown',
          building: (r.classroom?.building?.name as Building) || 'Pending Verification',
          floor: (r.classroom?.floor as any) || 'Pending Verification',
          date: r.booking_date,
          startTime: r.start_time.slice(0, 5),
          endTime: r.end_time.slice(0, 5),
          purpose: r.purpose,
          subjectCode: r.subject,
          studentCount: r.expected_students,
          instructorName: r.profile?.full_name || 'Faculty Member',
          instructorEmail: r.profile?.email || 'faculty@campus.edu',
          status: r.status,
          createdAt: r.created_at,
        }));

        setReservations(transformedRes);
      }

      const { data: dbTimetable, error: ttErr } = await supabase
        .from('timetable_entries')
        .select('*')
        .order('day_of_week', { ascending: true })
        .order('start_time', { ascending: true });

      if (!ttErr && dbTimetable) {
        const transformedTT: TimetableEntry[] = dbTimetable.map((t: any) => {
          const roomMeta = t.classroom_id ? roomLookupById.get(t.classroom_id) : undefined;
          const roomCode = t.classroom_code || roomMeta?.roomNumber || '';
          return {
            id: t.id,
            classroomId: t.classroom_id || null,
            classroomCode: t.classroom_code || roomMeta?.roomNumber || null,
            classroomNumber: roomCode,
            buildingId: t.building_id ?? null,
            building: roomMeta?.building || 'Pending Verification',
            dayOfWeek: t.day_of_week,
            startTime: String(t.start_time).slice(0, 5),
            endTime: String(t.end_time).slice(0, 5),
            subjectName: t.subject_name,
            subjectCode: t.subject_code,
            department: t.department || 'AS&H',
            division: t.division || 'D',
            facultyName: t.faculty_initials || t.faculty_name || '',
            facultyInitials: t.faculty_initials || t.faculty_name || '',
            batch: t.batch || null,
            entryType: t.entry_type || 'LECTURE',
            parentSessionId: t.parent_session_id || null,
            academicYear: t.academic_year || '2026–27',
            semester: t.semester || 'Semester I',
            effectiveFrom: t.effective_from || undefined,
            effectiveUntil: t.effective_until || undefined,
            sourceDocument: t.source_document || undefined,
            importBatchId: t.import_batch_id || undefined,
            verificationStatus: t.verification_status || 'VERIFIED',
            reviewNotes: t.review_notes || undefined,
            isDemo: Boolean(t.is_demo),
            createdAt: t.created_at,
            updatedAt: t.updated_at,
          };
        });
        setTimetableEntries(transformedTT);
      }

      const { data: dbExceptions, error: exErr } = await supabase
        .from('timetable_exceptions')
        .select('*')
        .order('exception_date', { ascending: true });

      if (!exErr && dbExceptions) {
        const transformedEx: TimetableException[] = dbExceptions.map((ex: any) => {
          const roomMeta = ex.classroom_id ? roomLookupById.get(ex.classroom_id) : undefined;
          const replMeta = ex.replacement_classroom_id
            ? roomLookupById.get(ex.replacement_classroom_id)
            : undefined;
          return {
            id: ex.id,
            timetableEntryId: ex.timetable_entry_id || undefined,
            classroomId: ex.classroom_id || undefined,
            classroomNumber: roomMeta?.roomNumber,
            buildingId: ex.building_id || undefined,
            building: roomMeta?.building,
            exceptionDate: ex.exception_date,
            exceptionType: ex.exception_type,
            startTime: ex.start_time ? String(ex.start_time).slice(0, 5) : undefined,
            endTime: ex.end_time ? String(ex.end_time).slice(0, 5) : undefined,
            replacementClassroomId: ex.replacement_classroom_id || undefined,
            replacementClassroomNumber: replMeta?.roomNumber,
            subjectName: ex.subject_name || undefined,
            subjectCode: ex.subject_code || undefined,
            facultyName: ex.faculty_name || undefined,
            department: ex.department || undefined,
            division: ex.division || undefined,
            reason: ex.reason || '',
            isDemo: Boolean(ex.is_demo),
            createdAt: ex.created_at,
            updatedAt: ex.updated_at,
          };
        });
        setTimetableExceptions(transformedEx);
      }

      const { data: dbActivities, error: actErr } = await supabase
        .from('status_updates')
        .select(`
          id,
          status,
          note,
          created_at,
          classroom:classrooms(room_number, building:buildings(name)),
          profile:profiles(full_name, role, section)
        `)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!actErr && dbActivities) {
        const transformedAct: ActivityLogItem[] = dbActivities.map((a: any) => ({
          id: a.id,
          timestamp: a.created_at,
          roomNumber: a.classroom?.room_number || 'Room',
          building: (a.classroom?.building?.name as Building) || 'Pending Verification',
          action: a.status === 'VACANT' ? 'MARKED_VACANT' : 'MARKED_OCCUPIED',
          status: a.status as ClassroomStatus,
          actorName: a.profile?.full_name || 'Class Representative',
          actorRole: a.profile?.section ? `CR (${a.profile.section})` : 'Authorized Signer',
          note: a.note || undefined,
          hash: '#' + a.id.slice(0, 6),
        }));

        setActivities(transformedAct);
      }
    } catch (err: any) {
      console.error('Supabase load error:', err);
      setError(err.message || 'Failed to sync with Supabase');
    } finally {
      setIsLoading(false);
    }
  }, [configured, user]);

  useEffect(() => {
    fetchSupabaseData();
  }, [fetchSupabaseData]);

  // ----------------------------------------------------------------------------
  // SUPABASE REALTIME SUBSCRIPTION
  // ----------------------------------------------------------------------------
  useEffect(() => {
    if (!configured) return;

    const channel = supabase
      .channel('vacantclass-live-telemetry')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'status_updates' }, () => {
        fetchSupabaseData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => {
        fetchSupabaseData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timetable_entries' }, () => {
        fetchSupabaseData();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'timetable_exceptions' },
        () => {
          fetchSupabaseData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured, fetchSupabaseData]);

  // ----------------------------------------------------------------------------
  // DYNAMIC STATISTICS CALCULATION (Combines Timetable + Reservations + CR Live)
  // ----------------------------------------------------------------------------
  const stats = useMemo(() => {
    const filteredByBuilding =
      selectedBuilding === 'All Buildings'
        ? classrooms
        : classrooms.filter((c) => c.building === selectedBuilding);

    const total = filteredByBuilding.length;
    let vacant = 0;
    let occupied = 0;
    let unverified = 0;

    filteredByBuilding.forEach((room) => {
      const avail = evaluateClassroomAvailability(
        {
          classroomId: room.id,
          requestedDate: evalWindow.date,
          requestedStartTime: evalWindow.startTime,
          requestedEndTime: evalWindow.endTime,
          expiryMinutes: getRoomExpiryMinutes(room, ttlMinutes),
        },
        room,
        timetableEntries,
        timetableExceptions,
        reservations
      );

      if (avail.availability_status === 'CONFIRMED_AVAILABLE_NOW') {
        vacant++;
      } else if (
        avail.availability_status === 'OCCUPIED' ||
        avail.timetable_conflict ||
        avail.reservation_conflict
      ) {
        occupied++;
      } else {
        // Missing timetable entry without recent CR check-in MUST remain UNVERIFIED
        unverified++;
      }
    });

    const vacantPercent = total > 0 ? Math.round((vacant / total) * 100) : 0;
    const occupiedPercent = total > 0 ? Math.round((occupied / total) * 100) : 0;
    const unverifiedPercent = total > 0 ? Math.max(0, 100 - vacantPercent - occupiedPercent) : 0;

    return {
      total,
      vacant,
      occupied,
      unverified,
      vacantPercent,
      occupiedPercent,
      unverifiedPercent,
    };
  }, [
    classrooms,
    selectedBuilding,
    evalWindow,
    ttlMinutes,
    timetableEntries,
    timetableExceptions,
    reservations,
  ]);

  // ----------------------------------------------------------------------------
  // CR STATUS UPDATE (NEVER MODIFIES OFFICIAL TIMETABLE)
  // ----------------------------------------------------------------------------
  const updateRoomStatus = useCallback(
    async (
      roomNumber: string,
      newStatus: ClassroomStatus,
      note?: string,
      expectedEndTime?: string
    ): Promise<{ success: boolean; message: string }> => {
      const room = classrooms.find((c) => c.roomNumber === roomNumber);
      if (!room) {
        return { success: false, message: `Room ${roomNumber} not found.` };
      }

      if (currentRole !== 'CR' && currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Teachers cannot change classroom live occupancy status.',
        };
      }

      if (newStatus !== 'VACANT' && newStatus !== 'OCCUPIED') {
        return {
          success: false,
          message: 'Invalid status: CRs may only submit VACANT or OCCUPIED confirmations.',
        };
      }

      const allowedRooms =
        configured && backendConnected && assignedDbRoomNumbers !== null
          ? assignedDbRoomNumbers
          : activeCR.assignedRoomIds;

      if (currentRole === 'CR' && !allowedRooms.includes(roomNumber)) {
        return {
          success: false,
          message: `Permission Denied: As CR ${activeCR.name}, you are only authorized to update rooms [${allowedRooms.join(', ')}].`,
        };
      }

      if (configured && user && backendConnected) {
        try {
          const { error: insertErr } = await supabase.from('status_updates').insert({
            classroom_id: room.id,
            updated_by: user.id,
            status: newStatus,
            note: note || null,
            expected_end_time: expectedEndTime || null,
          });

          if (insertErr) {
            return {
              success: false,
              message: `Database RLS policy rejection: ${insertErr.message}`,
            };
          }

          await fetchSupabaseData();
          return {
            success: true,
            message: `Room ${roomNumber} updated to ${newStatus} in Supabase PostgreSQL (official timetable preserved).`,
          };
        } catch (err: any) {
          return { success: false, message: err.message || 'Database insert failed' };
        }
      }

      const timestamp = new Date().toISOString();
      const actorName =
        currentRole === 'CR'
          ? activeCR.name
          : currentRole === 'Admin'
          ? 'Campus Admin'
          : profile?.full_name || 'Dr. Sarah Jenkins';
      const actorRole = currentRole === 'CR' ? `CR (${activeCR.section})` : currentRole;

      setClassrooms((prev) =>
        prev.map((c) => {
          if (c.roomNumber === roomNumber) {
            return {
              ...c,
              currentStatus: newStatus,
              lastUpdated: timestamp,
              updatedByCR:
                currentRole === 'CR'
                  ? {
                      id: activeCR.id,
                      name: activeCR.name,
                      dept: activeCR.section,
                    }
                  : c.updatedByCR,
              note:
                note ||
                (newStatus === 'VACANT'
                  ? 'Room marked vacant and verified ready.'
                  : 'In-session lecture confirmed.'),
            };
          }
          return c;
        })
      );

      const newActivity: ActivityLogItem = {
        id: `act-${Date.now()}`,
        timestamp,
        roomNumber,
        building: room.building,
        action: newStatus === 'VACANT' ? 'MARKED_VACANT' : 'MARKED_OCCUPIED',
        status: newStatus,
        actorName,
        actorRole,
        note:
          note ||
          (newStatus === 'VACANT'
            ? 'Verified vacant and clear for extra lecture.'
            : 'Occupancy confirmed.'),
        hash: '#' + Math.random().toString(36).substring(2, 8),
      };

      setActivities((prev) => [newActivity, ...prev]);

      return {
        success: true,
        message: `Room ${roomNumber} successfully marked ${newStatus}. Official timetable remains unchanged.`,
      };
    },
    [
      classrooms,
      currentRole,
      activeCR,
      assignedDbRoomNumbers,
      configured,
      user,
      backendConnected,
      fetchSupabaseData,
      profile,
    ]
  );

  // ----------------------------------------------------------------------------
  // RESERVATION CREATION WITH IMMEDIATE AVAILABILITY ENGINE REVALIDATION
  // ----------------------------------------------------------------------------
  const addReservation = useCallback(
    async (
      data: AddReservationInput
    ): Promise<{ success: boolean; message: string; reservation?: Reservation }> => {
      if (currentRole === 'CR') {
        return {
          success: false,
          message: 'Permission Denied: Only Faculty Teachers and Admins can reserve classrooms.',
        };
      }

      const room = classrooms.find((c) => c.roomNumber === data.classroomNumber);
      if (!room) {
        return { success: false, message: `Room ${data.classroomNumber} not found.` };
      }

      let latestReservations = reservations;
      let latestTimetable = timetableEntries;
      let latestExceptions = timetableExceptions;

      if (configured && user && backendConnected) {
        try {
          const [resQ, ttQ, exQ] = await Promise.all([
            supabase
              .from('reservations')
              .select('id, classroom_id, booking_date, start_time, end_time, purpose, subject, expected_students, status, created_at')
              .eq('classroom_id', room.id)
              .eq('booking_date', data.date)
              .neq('status', 'CANCELLED'),
            supabase.from('timetable_entries').select('*').eq('classroom_id', room.id),
            supabase.from('timetable_exceptions').select('*').eq('exception_date', data.date),
          ]);

          if (!resQ.error && resQ.data) {
            latestReservations = resQ.data.map((r: any) => ({
              id: r.id,
              classroomId: r.classroom_id,
              classroomNumber: room.roomNumber,
              building: room.building,
              floor: room.floor,
              date: r.booking_date,
              startTime: String(r.start_time).slice(0, 5),
              endTime: String(r.end_time).slice(0, 5),
              purpose: r.purpose,
              subjectCode: r.subject,
              studentCount: r.expected_students,
              instructorName: 'Faculty',
              instructorEmail: '',
              status: r.status,
              createdAt: r.created_at,
            }));
          }
          if (!ttQ.error && ttQ.data) {
            latestTimetable = ttQ.data.map((t: any) => ({
              id: t.id,
              classroomId: t.classroom_id,
              classroomCode: t.classroom_code || room.roomNumber,
              classroomNumber: room.roomNumber,
              buildingId: t.building_id,
              building: room.building,
              dayOfWeek: t.day_of_week,
              startTime: String(t.start_time).slice(0, 5),
              endTime: String(t.end_time).slice(0, 5),
              subjectName: t.subject_name,
              subjectCode: t.subject_code,
              department: t.department || 'AS&H',
              division: t.division || 'D',
              facultyName: t.faculty_initials || t.faculty_name || '',
              facultyInitials: t.faculty_initials || t.faculty_name || '',
              batch: t.batch || null,
              entryType: t.entry_type || 'LECTURE',
              parentSessionId: t.parent_session_id || null,
              academicYear: t.academic_year || '2026–27',
              semester: t.semester || 'Semester I',
              effectiveFrom: t.effective_from || undefined,
              effectiveUntil: t.effective_until || undefined,
              sourceDocument: t.source_document || undefined,
              importBatchId: t.import_batch_id || undefined,
              verificationStatus: t.verification_status || 'VERIFIED',
              isDemo: Boolean(t.is_demo),
              createdAt: t.created_at,
              updatedAt: t.updated_at,
            }));
          }
          if (!exQ.error && exQ.data) {
            latestExceptions = exQ.data.map((ex: any) => ({
              id: ex.id,
              timetableEntryId: ex.timetable_entry_id || undefined,
              classroomId: ex.classroom_id || undefined,
              classroomNumber: ex.classroom_id === room.id ? room.roomNumber : undefined,
              exceptionDate: ex.exception_date,
              exceptionType: ex.exception_type,
              startTime: ex.start_time ? String(ex.start_time).slice(0, 5) : undefined,
              endTime: ex.end_time ? String(ex.end_time).slice(0, 5) : undefined,
              replacementClassroomId: ex.replacement_classroom_id || undefined,
              replacementClassroomNumber:
                ex.replacement_classroom_id === room.id ? room.roomNumber : undefined,
              subjectName: ex.subject_name || undefined,
              subjectCode: ex.subject_code || undefined,
              facultyName: ex.faculty_name || undefined,
              reason: ex.reason || '',
              isDemo: Boolean(ex.is_demo),
              createdAt: ex.created_at,
            }));
          }
        } catch (err) {
          console.warn('Pre-save revalidation fetch warning:', err);
        }
      }

      const availability = evaluateClassroomAvailability(
        {
          classroomId: room.id,
          requestedDate: data.date,
          requestedStartTime: data.startTime,
          requestedEndTime: data.endTime,
          expectedStudentCount: data.studentCount,
          requiredFacilities: data.requiredFacilities || [],
          expiryMinutes: getRoomExpiryMinutes(room, ttlMinutes),
        },
        room,
        latestTimetable,
        latestExceptions,
        latestReservations
      );

      if (!availability.is_bookable) {
        return {
          success: false,
          message:
            availability.conflict_reason ||
            availability.explanation ||
            `Room ${room.roomNumber} is unavailable for the requested slot.`,
        };
      }

      if (configured && user && backendConnected) {
        try {
          const { data: inserted, error: insertErr } = await supabase
            .from('reservations')
            .insert({
              classroom_id: room.id,
              booked_by: user.id,
              booking_date: data.date,
              start_time: data.startTime,
              end_time: data.endTime,
              purpose: data.purpose,
              subject: data.subjectCode,
              expected_students: data.studentCount,
              status: 'CONFIRMED',
            })
            .select()
            .single();

          if (insertErr) {
            return {
              success: false,
              message: `Database Conflict / Validation Error: ${insertErr.message}`,
            };
          }

          await fetchSupabaseData();
          return {
            success: true,
            message: `Reservation confirmed for Room ${data.classroomNumber} on ${data.date}. Stored in Supabase.`,
            reservation: {
              ...data,
              id: inserted.id,
              status: 'CONFIRMED',
              createdAt: inserted.created_at,
            },
          };
        } catch (err: any) {
          return { success: false, message: err.message || 'Database error creating reservation' };
        }
      }

      const newRes: Reservation = {
        classroomId: room.id,
        classroomNumber: data.classroomNumber,
        building: data.building,
        floor: data.floor,
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        purpose: data.purpose,
        subjectCode: data.subjectCode,
        studentCount: data.studentCount,
        instructorName: data.instructorName,
        instructorEmail: data.instructorEmail,
        id: `res-${Date.now()}`,
        status: 'CONFIRMED',
        createdAt: new Date().toISOString(),
      };

      setReservations((prev) => [newRes, ...prev]);

      const newActivity: ActivityLogItem = {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        roomNumber: room.roomNumber,
        building: room.building,
        action: 'RESERVED',
        status: 'OCCUPIED',
        actorName: data.instructorName,
        actorRole: 'Faculty Reservation',
        note: `Extra lecture booked for ${data.subjectCode} (${data.startTime} - ${data.endTime}).`,
        hash: '#' + Math.random().toString(36).substring(2, 8),
      };

      setActivities((prev) => [newActivity, ...prev]);

      return {
        success: true,
        message: `Reservation confirmed for Room ${data.classroomNumber} on ${data.date} (${data.startTime} - ${data.endTime}).`,
        reservation: newRes,
      };
    },
    [
      currentRole,
      classrooms,
      reservations,
      timetableEntries,
      timetableExceptions,
      ttlMinutes,
      configured,
      user,
      backendConnected,
      fetchSupabaseData,
    ]
  );

  const cancelReservation = useCallback(
    async (id: string) => {
      if (configured && backendConnected) {
        try {
          await supabase.from('reservations').update({ status: 'CANCELLED' }).eq('id', id);
          await fetchSupabaseData();
          return;
        } catch (err) {
          console.error('Cancel reservation err:', err);
        }
      }

      setReservations((prev) =>
        prev.map((res) => (res.id === id ? { ...res, status: 'CANCELLED' } : res))
      );
    },
    [configured, backendConnected, fetchSupabaseData]
  );

  // ----------------------------------------------------------------------------
  // TIMETABLE CRUD & IMPORT (ADMIN-ONLY)
  // ----------------------------------------------------------------------------
  const validateTimetablePayload = (
    entry: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>,
    ignoreId?: string
  ): string | null => {
    const startMins = parseTimeToMinutes(entry.startTime);
    const endMins = parseTimeToMinutes(entry.endTime);
    if (startMins === null || endMins === null || endMins <= startMins) {
      return 'Invalid time range: End time must be later than start time.';
    }
    if (entry.effectiveFrom && entry.effectiveUntil && entry.effectiveUntil < entry.effectiveFrom) {
      return 'Invalid effective date range: Effective Until must be on or after Effective From.';
    }

    if (
      entry.classroomNumber &&
      (entry.entryType === 'LECTURE' || entry.entryType === 'PRACTICAL_BATCH')
    ) {
      const overlap = timetableEntries.find((existing) => {
        if (ignoreId && existing.id === ignoreId) return false;
        if (!existing.classroomNumber) return false;
        if (existing.classroomNumber !== entry.classroomNumber) return false;
        if (existing.dayOfWeek !== entry.dayOfWeek) return false;
        if (existing.verificationStatus === 'REJECTED') return false;
        const datesOverlap =
          (!entry.effectiveFrom ||
            !existing.effectiveUntil ||
            entry.effectiveFrom <= existing.effectiveUntil) &&
          (!entry.effectiveUntil ||
            !existing.effectiveFrom ||
            entry.effectiveUntil >= existing.effectiveFrom);
        if (!datesOverlap) return false;
        return timesOverlap(entry.startTime, entry.endTime, existing.startTime, existing.endTime);
      });

      if (overlap) {
        return `Timetable overlap: ${entry.classroomNumber} already has "${overlap.subjectCode}" (Div ${overlap.division}, ${overlap.startTime}–${overlap.endTime}) on that day.`;
      }
    }
    return null;
  };

  const addTimetableEntry = useCallback(
    async (
      entry: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<{ success: boolean; message: string; entry?: TimetableEntry }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can add official timetable entries.',
        };
      }

      const room = entry.classroomNumber
        ? classrooms.find(
            (c) => c.id === entry.classroomId || c.roomNumber === entry.classroomNumber
          )
        : undefined;

      if (entry.classroomNumber && !room) {
        return { success: false, message: `Classroom ${entry.classroomNumber} not found in master.` };
      }

      const validationErr = validateTimetablePayload(entry);
      if (validationErr) {
        return { success: false, message: validationErr };
      }

      if (configured && user && backendConnected) {
        const { data: inserted, error: insertErr } = await supabase
          .from('timetable_entries')
          .insert({
            classroom_id: room ? room.id : null,
            classroom_code: room ? room.roomNumber : null,
            building_id: room?.buildingId ?? null,
            day_of_week: entry.dayOfWeek,
            start_time: entry.startTime,
            end_time: entry.endTime,
            subject_name: entry.subjectName,
            subject_code: entry.subjectCode,
            department: entry.department || null,
            division: entry.division || null,
            faculty_name: entry.facultyName || null,
            faculty_initials: entry.facultyInitials || entry.facultyName || null,
            batch: entry.batch || null,
            entry_type: entry.entryType || 'LECTURE',
            parent_session_id: entry.parentSessionId || null,
            academic_year: entry.academicYear || null,
            semester: entry.semester || null,
            effective_from: entry.effectiveFrom || null,
            effective_until: entry.effectiveUntil || null,
            source_document: entry.sourceDocument || null,
            import_batch_id: entry.importBatchId || null,
            verification_status: entry.verificationStatus || 'VERIFIED',
            review_notes: entry.reviewNotes || null,
            is_demo: Boolean(entry.isDemo),
            created_by: user.id,
          })
          .select()
          .single();

        if (insertErr) {
          return { success: false, message: `Supabase Error: ${insertErr.message}` };
        }
        await fetchSupabaseData();
        return {
          success: true,
          message: `Added ${entry.subjectCode} to official timetable.`,
          entry: {
            ...entry,
            id: inserted.id,
            createdAt: inserted.created_at,
            updatedAt: inserted.updated_at,
          },
        };
      }

      const nowIso = new Date().toISOString();
      const newEntry: TimetableEntry = {
        ...entry,
        classroomId: room ? room.id : null,
        classroomCode: room ? room.roomNumber : null,
        classroomNumber: room ? room.roomNumber : '',
        building: room ? room.building : 'Pending Verification',
        id: `tt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setTimetableEntries((prev) => [...prev, newEntry]);
      return {
        success: true,
        message: `Added ${entry.subjectCode} (${entry.startTime}–${entry.endTime}).`,
        entry: newEntry,
      };
    },
    [currentRole, classrooms, timetableEntries, configured, user, backendConnected, fetchSupabaseData]
  );

  const updateTimetableEntry = useCallback(
    async (
      id: string,
      updates: Partial<Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>>
    ): Promise<{ success: boolean; message: string }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can edit official timetable entries.',
        };
      }

      const existing = timetableEntries.find((t) => t.id === id);
      if (!existing) {
        return { success: false, message: 'Timetable entry not found.' };
      }

      const merged: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'> = {
        ...existing,
        ...updates,
      };
      const room = merged.classroomNumber
        ? classrooms.find(
            (c) => c.id === merged.classroomId || c.roomNumber === merged.classroomNumber
          )
        : undefined;

      if (merged.classroomNumber && !room) {
        return { success: false, message: 'Target classroom not found in master.' };
      }

      merged.classroomId = room ? room.id : null;
      merged.classroomCode = room ? room.roomNumber : null;
      merged.classroomNumber = room ? room.roomNumber : '';
      merged.building = room ? room.building : 'Pending Verification';
      merged.buildingId = room?.buildingId ?? null;

      const validationErr = validateTimetablePayload(merged, id);
      if (validationErr) {
        return { success: false, message: validationErr };
      }

      if (configured && user && backendConnected) {
        const { error: updErr } = await supabase
          .from('timetable_entries')
          .update({
            classroom_id: merged.classroomId,
            classroom_code: merged.classroomCode,
            building_id: merged.buildingId,
            day_of_week: merged.dayOfWeek,
            start_time: merged.startTime,
            end_time: merged.endTime,
            subject_name: merged.subjectName,
            subject_code: merged.subjectCode,
            department: merged.department || null,
            division: merged.division || null,
            faculty_name: merged.facultyName || null,
            faculty_initials: merged.facultyInitials || merged.facultyName || null,
            batch: merged.batch || null,
            entry_type: merged.entryType,
            verification_status: merged.verificationStatus,
            review_notes: merged.reviewNotes || null,
            academic_year: merged.academicYear || null,
            semester: merged.semester || null,
            effective_from: merged.effectiveFrom || null,
            effective_until: merged.effectiveUntil || null,
          })
          .eq('id', id);

        if (updErr) {
          return { success: false, message: `Supabase Error: ${updErr.message}` };
        }
        await fetchSupabaseData();
        return { success: true, message: 'Timetable entry updated in Supabase.' };
      }

      setTimetableEntries((prev) =>
        prev.map((t) =>
          t.id === id ? { ...merged, id, createdAt: t.createdAt, updatedAt: new Date().toISOString() } : t
        )
      );
      return { success: true, message: 'Timetable entry updated.' };
    },
    [currentRole, timetableEntries, classrooms, configured, user, backendConnected, fetchSupabaseData]
  );

  const deleteTimetableEntry = useCallback(
    async (id: string): Promise<{ success: boolean; message: string }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can delete official timetable entries.',
        };
      }

      if (configured && user && backendConnected) {
        const { error: delErr } = await supabase.from('timetable_entries').delete().eq('id', id);
        if (delErr) {
          return { success: false, message: `Supabase Error: ${delErr.message}` };
        }
        await fetchSupabaseData();
        return { success: true, message: 'Timetable entry deleted from Supabase.' };
      }

      setTimetableEntries((prev) => prev.filter((t) => t.id !== id));
      return { success: true, message: 'Timetable entry deleted.' };
    },
    [currentRole, configured, user, backendConnected, fetchSupabaseData]
  );

  const importTimetableEntries = useCallback(
    async (
      entries: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'>[]
    ): Promise<{ success: boolean; message: string; importedCount: number }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can import timetable records.',
          importedCount: 0,
        };
      }

      if (entries.length === 0) {
        return { success: false, message: 'No valid entries selected to import.', importedCount: 0 };
      }

      if (configured && user && backendConnected) {
        const payload = entries.map((e) => ({
          classroom_id: e.classroomId,
          classroom_code: e.classroomCode || e.classroomNumber || null,
          building_id: e.buildingId ?? null,
          day_of_week: e.dayOfWeek,
          start_time: e.startTime,
          end_time: e.endTime,
          subject_name: e.subjectName,
          subject_code: e.subjectCode,
          department: e.department || null,
          division: e.division || null,
          faculty_name: e.facultyName || null,
          faculty_initials: e.facultyInitials || e.facultyName || null,
          batch: e.batch || null,
          entry_type: e.entryType || 'LECTURE',
          parent_session_id: e.parentSessionId || null,
          academic_year: e.academicYear || null,
          semester: e.semester || null,
          effective_from: e.effectiveFrom || null,
          effective_until: e.effectiveUntil || null,
          source_document: e.sourceDocument || null,
          import_batch_id: e.importBatchId || null,
          verification_status: e.verificationStatus || 'VERIFIED',
          review_notes: e.reviewNotes || null,
          is_demo: false,
          created_by: user.id,
        }));

        const { error: insErr } = await supabase.from('timetable_entries').insert(payload);
        if (insErr) {
          return {
            success: false,
            message: `Supabase Import Error: ${insErr.message}`,
            importedCount: 0,
          };
        }
        await fetchSupabaseData();
        return {
          success: true,
          message: `Successfully imported ${entries.length} timetable records to Supabase.`,
          importedCount: entries.length,
        };
      }

      const nowIso = new Date().toISOString();
      const created: TimetableEntry[] = entries.map((e, idx) => ({
        ...e,
        id: `tt-csv-${Date.now()}-${idx}`,
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      setTimetableEntries((prev) => [...prev, ...created]);
      return {
        success: true,
        message: `Successfully imported ${created.length} timetable records.`,
        importedCount: created.length,
      };
    },
    [currentRole, configured, user, backendConnected, fetchSupabaseData]
  );

  const importPilotTimetableRecords = useCallback(
    async (
      records: PilotExtractedRecord[]
    ): Promise<{ success: boolean; message: string; importedCount: number }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can commit reviewed timetable imports.',
          importedCount: 0,
        };
      }

      const toImport = records.filter((r) => r.verificationStatus !== 'REJECTED');
      if (toImport.length === 0) {
        return { success: false, message: 'No records selected for import.', importedCount: 0 };
      }

      // Ensure any new room codes added during review exist in classroom master as pending verification
      const knownCodes = new Set(classrooms.map((c) => c.roomNumber.toUpperCase()));
      const newRooms: Classroom[] = [];
      for (const rec of toImport) {
        if (rec.classroomCode && !knownCodes.has(rec.classroomCode.toUpperCase())) {
          knownCodes.add(rec.classroomCode.toUpperCase());
          newRooms.push({
            id: rec.classroomCode,
            roomNumber: rec.classroomCode,
            name: `Room ${rec.classroomCode}`,
            building: 'Pending Verification',
            buildingId: null,
            floor: 'Pending Verification',
            capacity: null,
            type: 'Pending Verification',
            facilities: [],
            verificationStatus: 'PENDING_VERIFICATION',
            sourceDocument: rec.sourceDocument,
            currentStatus: 'UNVERIFIED',
            lastUpdated: '',
            note: 'Added during Admin Import Review — metadata pending verification.',
          });
        }
      }

      const updatedMaster = [...classrooms, ...newRooms];
      const converted = convertPilotRecordsToTimetableEntries(toImport, updatedMaster);

      if (configured && user && backendConnected) {
        if (newRooms.length > 0) {
          await supabase.from('classrooms').upsert(
            newRooms.map((nr) => ({
              room_number: nr.roomNumber,
              building_id: null,
              floor: null,
              capacity: null,
              room_type: null,
              facilities: [],
              is_active: true,
              verification_status: 'PENDING_VERIFICATION',
              source_document: nr.sourceDocument || 'ETC_Timetable_Div_D_E_F.pdf',
            })),
            { onConflict: 'room_number' }
          );
        }

        // Re-fetch classrooms to obtain DB UUIDs for classroom_id FK
        const { data: dbRooms } = await supabase
          .from('classrooms')
          .select('id, room_number, building_id');
        const dbRoomMap = new Map<string, { id: string; building_id: string | null }>();
        (dbRooms || []).forEach((r: any) => dbRoomMap.set(r.room_number.toUpperCase(), r));

        const batchId = toImport[0].importBatchId;
        await supabase.from('timetable_entries').delete().eq('import_batch_id', batchId);

        const payload = converted.map((e) => {
          const dbRoom = e.classroomCode ? dbRoomMap.get(e.classroomCode.toUpperCase()) : undefined;
          return {
            classroom_id: dbRoom?.id ?? null,
            classroom_code: e.classroomCode ?? null,
            building_id: dbRoom?.building_id ?? null,
            day_of_week: e.dayOfWeek,
            start_time: e.startTime,
            end_time: e.endTime,
            subject_name: e.subjectName,
            subject_code: e.subjectCode,
            department: e.department,
            division: e.division,
            faculty_name: e.facultyName,
            faculty_initials: e.facultyInitials,
            batch: e.batch,
            entry_type: e.entryType,
            parent_session_id: e.parentSessionId,
            academic_year: e.academicYear,
            semester: e.semester,
            effective_from: e.effectiveFrom,
            source_document: e.sourceDocument,
            import_batch_id: e.importBatchId,
            verification_status: e.verificationStatus,
            review_notes: e.reviewNotes,
            is_demo: false,
            created_by: user.id,
          };
        });

        const { error: insErr } = await supabase.from('timetable_entries').insert(payload);
        if (insErr) {
          return {
            success: false,
            message: `Supabase Pilot Import Error: ${insErr.message}`,
            importedCount: 0,
          };
        }

        await fetchSupabaseData();
        return {
          success: true,
          message: `Imported ${payload.length} E&TC First Year (Div D, E, F) timetable records to Supabase.`,
          importedCount: payload.length,
        };
      }

      if (newRooms.length > 0) {
        setClassrooms(updatedMaster);
      }

      const batchIds = new Set(toImport.map((r) => r.importBatchId));
      setTimetableEntries((prev) => [
        ...prev.filter((e) => !e.importBatchId || !batchIds.has(e.importBatchId)),
        ...converted,
      ]);

      return {
        success: true,
        message: `Successfully applied ${converted.length} E&TC First Year (Div D, E, F) timetable records from ETC_Timetable_Div_D_E_F.pdf.`,
        importedCount: converted.length,
      };
    },
    [currentRole, classrooms, configured, user, backendConnected, fetchSupabaseData]
  );

  const addTimetableException = useCallback(
    async (
      ex: Omit<TimetableException, 'id' | 'createdAt' | 'updatedAt'>
    ): Promise<{ success: boolean; message: string; exception?: TimetableException }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can manage timetable exceptions.',
        };
      }

      if (ex.startTime && ex.endTime) {
        const s = parseTimeToMinutes(ex.startTime);
        const e = parseTimeToMinutes(ex.endTime);
        if (s === null || e === null || e <= s) {
          return {
            success: false,
            message: 'Invalid exception time range: end time must be after start time.',
          };
        }
      }

      if (configured && user && backendConnected) {
        const { data: inserted, error: insErr } = await supabase
          .from('timetable_exceptions')
          .insert({
            timetable_entry_id: ex.timetableEntryId || null,
            classroom_id: ex.classroomId || null,
            building_id: ex.buildingId || null,
            exception_date: ex.exceptionDate,
            exception_type: ex.exceptionType,
            start_time: ex.startTime || null,
            end_time: ex.endTime || null,
            replacement_classroom_id: ex.replacementClassroomId || null,
            subject_name: ex.subjectName || null,
            subject_code: ex.subjectCode || null,
            faculty_name: ex.facultyName || null,
            department: ex.department || null,
            division: ex.division || null,
            reason: ex.reason || null,
            is_demo: Boolean(ex.isDemo),
            created_by: user.id,
          })
          .select()
          .single();

        if (insErr) {
          return { success: false, message: `Supabase Error: ${insErr.message}` };
        }
        await fetchSupabaseData();
        return {
          success: true,
          message: `Exception (${ex.exceptionType}) recorded for ${ex.exceptionDate}.`,
          exception: { ...ex, id: inserted.id, createdAt: inserted.created_at },
        };
      }

      const newEx: TimetableException = {
        ...ex,
        id: `tt-ex-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setTimetableExceptions((prev) => [newEx, ...prev]);
      return {
        success: true,
        message: `Exception (${ex.exceptionType}) recorded for ${ex.exceptionDate}.`,
        exception: newEx,
      };
    },
    [currentRole, configured, user, backendConnected, fetchSupabaseData]
  );

  const deleteTimetableException = useCallback(
    async (id: string): Promise<{ success: boolean; message: string }> => {
      if (currentRole !== 'Admin') {
        return {
          success: false,
          message: 'Permission Denied: Only Administrators can delete timetable exceptions.',
        };
      }

      if (configured && user && backendConnected) {
        const { error: delErr } = await supabase.from('timetable_exceptions').delete().eq('id', id);
        if (delErr) {
          return { success: false, message: `Supabase Error: ${delErr.message}` };
        }
        await fetchSupabaseData();
        return { success: true, message: 'Timetable exception removed.' };
      }

      setTimetableExceptions((prev) => prev.filter((e) => e.id !== id));
      return { success: true, message: 'Timetable exception removed.' };
    },
    [currentRole, configured, user, backendConnected, fetchSupabaseData]
  );

  const clearDemoTimetableData = useCallback(() => {
    setTimetableEntries((prev) => prev.filter((t) => !t.isDemo));
    setTimetableExceptions((prev) => prev.filter((e) => !e.isDemo));
  }, []);

  const loadDemoTimetableData = useCallback(() => {
    setTimetableEntries(getInitialPilotTimetable());
    setTimetableExceptions([]);
  }, []);

  const simulateAgeTelemetry = useCallback(
    (minutesToAdd: number) => {
      setClassrooms((prev) =>
        prev.map((room) => {
          if (!room.lastUpdated) return room;
          const d = new Date(room.lastUpdated);
          d.setMinutes(d.getMinutes() - minutesToAdd);
          return {
            ...room,
            lastUpdated: d.toISOString(),
          };
        })
      );

      const newActivity: ActivityLogItem = {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        roomNumber: 'SYSTEM',
        building: 'Engineering Block',
        action: 'EXPIRED_TO_UNVERIFIED',
        status: 'UNVERIFIED',
        actorName: 'Demo Telemetry Accelerator',
        actorRole: 'Demo Simulation Tool',
        note: `Simulated +${minutesToAdd} minutes of telemetry age. Rooms past ${ttlMinutes}m expiry automatically transitioned to UNVERIFIED.`,
        hash: '#sys_ttl',
      };
      setActivities((prev) => [newActivity, ...prev]);
    },
    [ttlMinutes]
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_classrooms`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_activities`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_reservations`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_timetable`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_timetable_exceptions`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_eval_window`);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}_import_review`);
    setClassrooms(getInitialClassroomsMaster());
    setActivities([]);
    setReservations([]);
    setTimetableEntries(getInitialPilotTimetable());
    setTimetableExceptions([]);
    setEvalWindow(getDefaultCollegeWindow());
  }, []);

  return (
    <ClassroomContext.Provider
      value={{
        classrooms,
        activities,
        reservations,
        timetableEntries,
        timetableExceptions,
        currentRole,
        activeCR,
        crProfiles: MOCK_CR_PROFILES,
        assignedDbRoomNumbers,
        selectedBuilding,
        evalWindow,
        setEvalWindow,
        ttlMinutes,
        isLoading,
        isBackendConnected: backendConnected,
        error,
        stats,
        setRole,
        setActiveCR,
        setSelectedBuilding,
        setTtlMinutes,
        updateRoomStatus,
        addReservation,
        cancelReservation,
        addTimetableEntry,
        updateTimetableEntry,
        deleteTimetableEntry,
        importTimetableEntries,
        importPilotTimetableRecords,
        addTimetableException,
        deleteTimetableException,
        clearDemoTimetableData,
        loadDemoTimetableData,
        simulateAgeTelemetry,
        resetDemoData,
        refreshData: fetchSupabaseData,
      }}
    >
      {children}
    </ClassroomContext.Provider>
  );
};

export const useClassroom = () => {
  const context = useContext(ClassroomContext);
  if (!context) {
    throw new Error('useClassroom must be used within a ClassroomProvider');
  }
  return context;
};
