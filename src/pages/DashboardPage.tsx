import React, { useState, useMemo } from 'react';
import { useClassroom, getDefaultCollegeWindow } from '../context/ClassroomContext';
import { StatCard } from '../components/common/StatCard';
import { ClassroomCard } from '../components/common/ClassroomCard';
import { RoomDetailModal } from '../components/common/RoomDetailModal';
import { UtilizationBar } from '../components/dashboard/UtilizationBar';
import { ActivityStream } from '../components/dashboard/ActivityStream';
import { Building, Floor, Classroom, AvailabilityResult } from '../types';
import { getRoomExpiryMinutes, LAB_STATUS_EXPIRY_MINUTES } from '../utils/statusUtils';
import {
  evaluateClassroomAvailability,
  formatDateLocal,
  minutesToTimeStr,
  resolveClassroomScheduleForDate,
  timesOverlap,
} from '../services/availabilityEngine';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Users,
  AlertCircle,
  Sparkles,
  Filter,
  ArrowRight,
  RotateCcw,
  CalendarDays,
  Clock,
  AlertTriangle,
} from 'lucide-react';

const COLLEGE_SLOTS = [
  { label: '09:00–10:00', start: '09:00', end: '10:00' },
  { label: '10:00–11:00', start: '10:00', end: '11:00' },
  { label: '11:10–12:10', start: '11:10', end: '12:10' },
  { label: '13:10–14:10', start: '13:10', end: '14:10' },
  { label: '14:10–15:10', start: '14:10', end: '15:10' },
  { label: '15:10–16:10', start: '15:10', end: '16:10' },
];

export const DashboardPage: React.FC = () => {
  const {
    classrooms,
    timetableEntries,
    timetableExceptions,
    reservations,
    stats,
    currentRole,
    activeCR,
    selectedBuilding,
    setSelectedBuilding,
    evalWindow,
    setEvalWindow,
    ttlMinutes,
  } = useClassroom();

  const navigate = useNavigate();

  // Local filter states
  const [selectedFloor, setSelectedFloor] = useState<Floor | 'All Floors'>('All Floors');
  const [activeModalRoom, setActiveModalRoom] = useState<Classroom | null>(null);

  const windowDate = evalWindow.date;
  const windowStart = evalWindow.startTime;
  const windowEnd = evalWindow.endTime;

  const buildings = useMemo<(Building | 'All Buildings')[]>(() => {
    const unique = Array.from(new Set(classrooms.map((c) => c.building)));
    return ['All Buildings', ...unique];
  }, [classrooms]);

  const floors = useMemo<(Floor | 'All Floors')[]>(() => {
    const unique = Array.from(new Set(classrooms.map((c) => c.floor)));
    return ['All Floors', ...unique];
  }, [classrooms]);

  const filteredClassrooms = useMemo(() => {
    return classrooms.filter((room) => {
      if (selectedBuilding !== 'All Buildings' && room.building !== selectedBuilding) {
        return false;
      }
      if (selectedFloor !== 'All Floors' && room.floor !== selectedFloor) {
        return false;
      }
      return true;
    });
  }, [classrooms, selectedBuilding, selectedFloor]);

  // Immediate & Window availability via Smart Availability Engine
  const immediateAvailabilityMap = useMemo(() => {
    const map = new Map<string, AvailabilityResult>();
    for (const room of filteredClassrooms) {
      map.set(
        room.id,
        evaluateClassroomAvailability(
          {
            classroomId: room.id,
            requestedDate: windowDate,
            requestedStartTime: windowStart,
            requestedEndTime: windowEnd,
            expiryMinutes: getRoomExpiryMinutes(room, ttlMinutes),
          },
          room,
          timetableEntries,
          timetableExceptions,
          reservations
        )
      );
    }
    return map;
  }, [
    filteredClassrooms,
    windowDate,
    windowStart,
    windowEnd,
    timetableEntries,
    timetableExceptions,
    reservations,
    ttlMinutes,
  ]);

  const immediatelyAvailableRooms = useMemo(() => {
    return filteredClassrooms.filter((room) => {
      const avail = immediateAvailabilityMap.get(room.id);
      return avail?.availability_status === 'CONFIRMED_AVAILABLE_NOW';
    });
  }, [filteredClassrooms, immediateAvailabilityMap]);

  // Timetable Summary for the selected window
  const timetableSummary = useMemo(() => {
    const currentLectures: {
      roomNumber: string;
      label: string;
      startTime: string;
      endTime: string;
    }[] = [];
    const upcomingLectures: {
      roomNumber: string;
      label: string;
      startTime: string;
      endTime: string;
    }[] = [];
    const roomsWithoutSchedule: Classroom[] = [];
    const confirmedVacantRooms: Classroom[] = [];
    const unverifiedRooms: Classroom[] = [];
    const conflictingRooms: { room: Classroom; result: AvailabilityResult }[] = [];

    for (const room of filteredClassrooms) {
      const schedule = resolveClassroomScheduleForDate(
        room,
        windowDate,
        timetableEntries,
        timetableExceptions
      );

      for (const blk of schedule.activeTimetableBlocks) {
        if (timesOverlap(windowStart, windowEnd, blk.startTime, blk.endTime)) {
          currentLectures.push({
            roomNumber: room.roomNumber,
            label: blk.label,
            startTime: blk.startTime,
            endTime: blk.endTime,
          });
        } else if (blk.startTime >= windowEnd) {
          upcomingLectures.push({
            roomNumber: room.roomNumber,
            label: blk.label,
            startTime: blk.startTime,
            endTime: blk.endTime,
          });
        }
      }

      const hasLectureInWindow = schedule.activeTimetableBlocks.some((blk) =>
        timesOverlap(windowStart, windowEnd, blk.startTime, blk.endTime)
      );
      if (!hasLectureInWindow) {
        roomsWithoutSchedule.push(room);
      }

      const evalRes = immediateAvailabilityMap.get(room.id)!;

      if (evalRes.availability_status === 'CONFIRMED_AVAILABLE_NOW') {
        confirmedVacantRooms.push(room);
      } else if (evalRes.timetable_conflict || evalRes.reservation_conflict || evalRes.availability_status === 'CONFLICTING_SCHEDULE') {
        conflictingRooms.push({ room, result: evalRes });
      } else if (evalRes.availability_status === 'UNVERIFIED' || evalRes.availability_status === 'SCHEDULED_FUTURE_AVAILABLE') {
        unverifiedRooms.push(room);
      }
    }

    currentLectures.sort((a, b) => a.startTime.localeCompare(b.startTime));
    upcomingLectures.sort((a, b) => a.startTime.localeCompare(b.startTime));

    return {
      currentLectures,
      upcomingLectures,
      roomsWithoutSchedule,
      confirmedVacantRooms,
      unverifiedRooms,
      conflictingRooms,
    };
  }, [
    filteredClassrooms,
    windowDate,
    windowStart,
    windowEnd,
    timetableEntries,
    timetableExceptions,
    immediateAvailabilityMap,
  ]);

  const handleSelectRoomNumber = (roomNumber: string) => {
    const room = classrooms.find((c) => c.roomNumber === roomNumber);
    if (room) setActiveModalRoom(room);
  };

  const handleReserve = (room: Classroom) => {
    navigate(
      `/book?room=${encodeURIComponent(room.roomNumber)}&date=${encodeURIComponent(
        windowDate
      )}&start=${encodeURIComponent(windowStart)}&end=${encodeURIComponent(windowEnd)}`
    );
  };

  const handleResetToLiveNow = () => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= 9 * 60 && mins < 17 * 60 + 10 && now.getDay() >= 1 && now.getDay() <= 5) {
      setEvalWindow({
        date: formatDateLocal(now),
        startTime: minutesToTimeStr(mins),
        endTime: minutesToTimeStr(Math.min(17 * 60 + 10, mins + 60)),
      });
    } else {
      setEvalWindow(getDefaultCollegeWindow(now));
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Header / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              University Lecture Allocation System
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            {currentRole === 'Teacher' && 'Faculty Lecture Dashboard'}
            {currentRole === 'CR' && `Class Representative Dashboard — ${activeCR.name}`}
            {currentRole === 'Admin' && 'Academic Operations & Space Command'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Combined timetable occupancy ({windowDate} • {windowStart}–{windowEnd}), active reservations, and {ttlMinutes}-minute CR confirmation expiry.
          </p>
        </div>

        {/* Quick Date & Status badge */}
        <div className="flex items-center gap-2.5">
          <div className="bg-white border border-slate-200 px-3.5 py-2 rounded-2xl shadow-subtle flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
            <span className="font-bold text-slate-800">{classrooms.length} Lecture Spaces Monitored</span>
          </div>
        </div>
      </div>

      {/* 4 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Monitored"
          value={stats.total}
          subtitle={selectedBuilding === 'All Buildings' ? 'E&TC Div D, E, F Room Master' : selectedBuilding}
          icon={Building2}
          accentColor="navy"
          badge={{ text: 'E&TC Pilot', variant: 'blue' }}
        />

        <StatCard
          title="Vacant Now"
          value={stats.vacant}
          subtitle="CR-verified & schedule-free"
          icon={CheckCircle2}
          accentColor="green"
          badge={{ text: `${stats.vacantPercent}% Verified Free`, variant: 'green' }}
        />

        <StatCard
          title="Occupied / Scheduled"
          value={stats.occupied}
          subtitle={`${stats.occupiedPercent}% active in ${windowStart}–${windowEnd}`}
          icon={Users}
          accentColor="red"
          badge={{ text: 'In Session', variant: 'red' }}
        />

        <StatCard
          title="Unverified"
          value={stats.unverified}
          subtitle={`Unscheduled & no CR (${ttlMinutes}m / ${LAB_STATUS_EXPIRY_MINUTES}m Lab)`}
          icon={AlertCircle}
          accentColor="amber"
          badge={{ text: 'Requires CR Sweep', variant: 'amber' }}
        />
      </div>

      {/* Utilization Bar */}
      <UtilizationBar />

      {/* Building & Floor Filter Controls */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-subtle space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Building:
            </span>
            {buildings.map((b) => (
              <button
                key={b}
                onClick={() => setSelectedBuilding(b)}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                  selectedBuilding === b
                    ? 'bg-[#111C35] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
              Floor:
            </span>
            {floors.map((f) => (
              <button
                key={f}
                onClick={() => setSelectedFloor(f)}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                  selectedFloor === f
                    ? 'bg-brand-blue text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {f === 'All Floors' ? 'All' : f.replace(' Floor', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Phase 3: Timetable & Smart Availability Summary Section */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-subtle space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-brand-blue" />
              <h2 className="text-base font-black text-[#111C35] tracking-tight">
                Timetable &amp; Smart Availability Summary
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Evaluating E&amp;TC Divisions D, E, F official timetable &amp; exceptions for{' '}
              <strong>{windowDate}</strong> ({windowStart}–{windowEnd}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={windowDate}
              onChange={(e) => setEvalWindow({ ...evalWindow, date: e.target.value })}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
            />
            <input
              type="time"
              value={windowStart}
              onChange={(e) => setEvalWindow({ ...evalWindow, startTime: e.target.value })}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
            />
            <span className="text-slate-400 font-bold">–</span>
            <input
              type="time"
              value={windowEnd}
              onChange={(e) => setEvalWindow({ ...evalWindow, endTime: e.target.value })}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
            />
            <button
              onClick={handleResetToLiveNow}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
              title="Reset to active college window"
            >
              Auto Slot
            </button>
            <button
              onClick={() => navigate('/timetable')}
              className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-brand-blue font-bold rounded-xl border border-sky-200 transition-colors inline-flex items-center gap-1"
            >
              <span>Full Timetable</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Quick College Lecture Slot Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
            College Slots:
          </span>
          {COLLEGE_SLOTS.map((slot) => {
            const active = windowStart === slot.start && windowEnd === slot.end;
            return (
              <button
                key={slot.label}
                onClick={() =>
                  setEvalWindow({ ...evalWindow, startTime: slot.start, endTime: slot.end })
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                  active
                    ? 'bg-[#111C35] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {slot.label}
              </button>
            );
          })}
        </div>

        {/* 6 Summary Metric Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Active in Window
            </span>
            <span className="text-xl font-black text-[#111C35]">
              {timetableSummary.currentLectures.length}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {windowStart}–{windowEnd} lectures/labs
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Later Today
            </span>
            <span className="text-xl font-black text-brand-blue">
              {timetableSummary.upcomingLectures.length}
            </span>
            <span className="text-[10px] text-slate-500 block">Upcoming on {windowDate}</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80">
            <span className="text-[10px] font-bold text-brand-blue uppercase block">
              Unscheduled Rooms
            </span>
            <span className="text-xl font-black text-[#111C35]">
              {timetableSummary.roomsWithoutSchedule.length}
            </span>
            <span className="text-[10px] text-slate-600 block">
              No lecture ({windowStart}–{windowEnd})
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200">
            <span className="text-[10px] font-bold text-emerald-700 uppercase block">
              Confirmed Vacant
            </span>
            <span className="text-xl font-black text-emerald-700">
              {timetableSummary.confirmedVacantRooms.length}
            </span>
            <span className="text-[10px] text-emerald-700 block">Schedule + CR verified</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-700 uppercase block">
              Unverified Rooms
            </span>
            <span className="text-xl font-black text-amber-700">
              {timetableSummary.unverifiedRooms.length}
            </span>
            <span className="text-[10px] text-amber-700 block">Needs CR confirmation</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200">
            <span className="text-[10px] font-bold text-rose-700 uppercase block">
              Occupied / Blocked
            </span>
            <span className="text-xl font-black text-rose-700">
              {timetableSummary.conflictingRooms.length}
            </span>
            <span className="text-[10px] text-rose-700 block">Lecture / Lab / Booking</span>
          </div>
        </div>

        {/* Current & Upcoming Timetable Snippets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/70 space-y-2">
            <h4 className="text-xs font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-brand-blue" />
              Scheduled Lectures ({windowStart}–{windowEnd} &amp; Later)
            </h4>
            {timetableSummary.currentLectures.length === 0 &&
            timetableSummary.upcomingLectures.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                No scheduled lectures found for {windowDate} (weekend or outside Mon–Fri timetable).
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {[...timetableSummary.currentLectures, ...timetableSummary.upcomingLectures]
                  .slice(0, 8)
                  .map((lec, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-xl border border-slate-100"
                    >
                      <div className="truncate pr-2">
                        <span className="font-extrabold text-[#111C35] font-mono">
                          {lec.roomNumber}
                        </span>
                        <span className="text-slate-400 mx-1.5">•</span>
                        <span className="text-slate-700 font-medium">{lec.label}</span>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-brand-blue flex-shrink-0">
                        {lec.startTime}–{lec.endTime}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/70 space-y-2">
            <h4 className="text-xs font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              Rooms Blocked in Selected Window ({windowStart}–{windowEnd})
            </h4>
            {timetableSummary.conflictingRooms.length === 0 ? (
              <p className="text-xs text-emerald-700 font-medium">
                No timetable or reservation conflicts detected in {windowStart}–{windowEnd}.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {timetableSummary.conflictingRooms.slice(0, 8).map(({ room, result }) => (
                  <div
                    key={room.id}
                    className="flex items-start justify-between gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-rose-100"
                  >
                    <div>
                      <span className="font-extrabold text-[#111C35] font-mono">
                        {room.roomNumber}
                      </span>
                      <p className="text-[11px] text-rose-700 line-clamp-1">
                        {result.conflict_reason || result.explanation}
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveModalRoom(room)}
                      className="text-[11px] font-bold text-brand-blue hover:underline flex-shrink-0"
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Immediately Available Rooms + Live Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#111C35] tracking-tight">
                  Immediately Vacant Rooms for Extra Lecture
                </h2>
                <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  {immediatelyAvailableRooms.length} Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Verified by CR confirmation within the last {ttlMinutes} minutes AND free of conflicting timetable lectures or active reservations.
              </p>
            </div>

            <button
              onClick={() => navigate('/search')}
              className="text-xs font-bold text-brand-blue hover:text-brand-blueHover flex items-center gap-1 group"
            >
              <span>Explore All Classrooms</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {immediatelyAvailableRooms.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                No Confirmed Vacant Classrooms Right Now
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Unscheduled rooms show <strong>UNVERIFIED</strong> until an authorized Class Representative submits a live check-in within the last {ttlMinutes} minutes (missing timetable entries never prove a room is vacant).
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => navigate('/cr-portal')}
                  className="text-xs font-bold px-4 py-2 bg-[#111C35] hover:bg-brand-blue rounded-xl text-white transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Open CR Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setSelectedBuilding('All Buildings');
                    setSelectedFloor('All Floors');
                  }}
                  className="text-xs font-bold px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-colors inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Filters</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {immediatelyAvailableRooms.map((room) => (
                <ClassroomCard
                  key={room.id}
                  classroom={room}
                  availability={immediateAvailabilityMap.get(room.id)}
                  onSelect={(r) => setActiveModalRoom(r)}
                  onReserve={handleReserve}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Live Activity Stream */}
        <div className="lg:col-span-1">
          <ActivityStream onSelectRoom={handleSelectRoomNumber} />
        </div>
      </div>

      {/* Room Detail Modal */}
      <RoomDetailModal classroom={activeModalRoom} onClose={() => setActiveModalRoom(null)} />
    </div>
  );
};
