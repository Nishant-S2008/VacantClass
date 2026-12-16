import React, { useState, useMemo } from 'react';
import { useClassroom } from '../context/ClassroomContext';
import { AvailabilityResult, Building, ClassroomStatus, Floor } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatRelativeTime, getMinutesUntilExpiration, getRoomExpiryMinutes } from '../utils/statusUtils';
import {
  evaluateClassroomAvailability,
  resolveClassroomScheduleForDate,
} from '../services/availabilityEngine';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Layers,
  Tv,
  Sparkles,
  Wind,
  Mic,
  Users,
  Clock,
  ShieldCheck,
  ArrowRight,
  Info,
  Compass,
  Footprints,
  CalendarCheck,
  CalendarDays,
} from 'lucide-react';

const QUICK_SLOTS = [
  { label: '09:00–10:00', start: '09:00', end: '10:00' },
  { label: '10:00–11:00', start: '10:00', end: '11:00' },
  { label: '11:10–12:10', start: '11:10', end: '12:10' },
  { label: '13:10–14:10', start: '13:10', end: '14:10' },
  { label: '14:10–15:10', start: '14:10', end: '15:10' },
  { label: '15:10–16:10', start: '15:10', end: '16:10' },
];

export const FloorMapPage: React.FC = () => {
  const {
    classrooms,
    timetableEntries,
    timetableExceptions,
    reservations,
    ttlMinutes,
    selectedBuilding,
    setSelectedBuilding,
    evalWindow,
    setEvalWindow,
  } = useClassroom();
  const navigate = useNavigate();

  const [currentBuilding, setCurrentBuilding] = useState<Building>(
    selectedBuilding === 'All Buildings'
      ? classrooms[0]?.building || 'Pending Verification'
      : selectedBuilding
  );
  const [currentFloor, setCurrentFloor] = useState<Floor>(
    classrooms[0]?.floor || 'Pending Verification'
  );
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>(
    classrooms[0]?.roomNumber || '6009L'
  );

  const buildings = useMemo<Building[]>(
    () => Array.from(new Set(classrooms.map((c) => c.building))),
    [classrooms]
  );
  const floors = useMemo<Floor[]>(
    () => Array.from(new Set(classrooms.map((c) => c.floor))),
    [classrooms]
  );

  const floorRooms = useMemo(() => {
    return classrooms.filter(
      (c) => c.building === currentBuilding && c.floor === currentFloor
    );
  }, [classrooms, currentBuilding, currentFloor]);

  // Evaluate combined status (Timetable + Reservations + CR Live 60m) for each room on floor
  const roomEvaluations = useMemo(() => {
    const map = new Map<
      string,
      {
        availability: AvailabilityResult;
        displayStatus: ClassroomStatus;
        badgeText: string;
        scheduledLabel?: string;
      }
    >();

    for (const room of floorRooms) {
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

      let displayStatus: ClassroomStatus = 'UNVERIFIED';
      let badgeText = 'Unverified';
      let scheduledLabel: string | undefined;

      if (avail.availability_status === 'CONFIRMED_AVAILABLE_NOW') {
        displayStatus = 'VACANT';
        badgeText = avail.available_time_window
          ? `Free ${avail.available_time_window.label}`
          : 'Vacant';
      } else if (avail.timetable_conflict) {
        displayStatus = 'OCCUPIED';
        const firstConflict = avail.conflicts.find(
          (c) => c.source === 'TIMETABLE' || c.source === 'TIMETABLE_EXCEPTION'
        );
        badgeText = 'Scheduled';
        scheduledLabel = firstConflict?.detail;
      } else if (avail.reservation_conflict) {
        displayStatus = 'OCCUPIED';
        badgeText = 'Reserved';
        scheduledLabel = avail.conflicts.find((c) => c.source === 'RESERVATION')?.detail;
      } else if (avail.availability_status === 'OCCUPIED') {
        displayStatus = 'OCCUPIED';
        badgeText = 'In Session';
      } else {
        displayStatus = 'UNVERIFIED';
        badgeText = 'Unverified';
      }

      map.set(room.id, {
        availability: avail,
        displayStatus,
        badgeText,
        scheduledLabel,
      });
    }
    return map;
  }, [
    floorRooms,
    evalWindow,
    ttlMinutes,
    timetableEntries,
    timetableExceptions,
    reservations,
  ]);

  const selectedRoom = useMemo(() => {
    const found = floorRooms.find((r) => r.roomNumber === selectedRoomNumber);
    if (found) return found;
    return floorRooms[0] || classrooms[0];
  }, [floorRooms, selectedRoomNumber, classrooms]);

  const selectedRoomEval = selectedRoom ? roomEvaluations.get(selectedRoom.id) : undefined;
  const selectedRoomDisplayStatus: ClassroomStatus =
    selectedRoomEval?.displayStatus || 'UNVERIFIED';

  const selectedRoomDaySchedule = useMemo(() => {
    if (!selectedRoom) return [];
    return resolveClassroomScheduleForDate(
      selectedRoom,
      evalWindow.date,
      timetableEntries,
      timetableExceptions
    ).activeTimetableBlocks;
  }, [selectedRoom, evalWindow.date, timetableEntries, timetableExceptions]);

  const minutesLeft = selectedRoom
    ? getMinutesUntilExpiration(selectedRoom.lastUpdated, getRoomExpiryMinutes(selectedRoom, ttlMinutes))
    : 0;

  const handleBookSelected = () => {
    if (selectedRoom) {
      navigate(
        `/book?room=${encodeURIComponent(selectedRoom.roomNumber)}&date=${encodeURIComponent(
          evalWindow.date
        )}&start=${encodeURIComponent(evalWindow.startTime)}&end=${encodeURIComponent(
          evalWindow.endTime
        )}`
      );
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Interactive Floor Navigation &amp; Timetable Overlay
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            Live Campus Floor Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Combines official timetable &amp; reservations ({evalWindow.date} • {evalWindow.startTime}–
            {evalWindow.endTime}) with live {ttlMinutes}m CR confirmations.
          </p>
        </div>

        {/* Legend pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> CR Vacant
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Scheduled / Occupied
          </span>
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Unverified
          </span>
        </div>
      </div>

      {/* Building, Floor & Time Window Selector Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-subtle space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Building Tabs */}
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400 mr-1" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Building:</span>
            <div className="flex flex-wrap gap-1.5">
              {buildings.map((b) => (
                <button
                  key={b}
                  onClick={() => {
                    setCurrentBuilding(b);
                    setSelectedBuilding(b);
                  }}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                    currentBuilding === b
                      ? 'bg-[#111C35] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* Floor Tabs */}
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-400 mr-1" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Level:</span>
            <div className="flex flex-wrap gap-1.5">
              {floors.map((f) => (
                <button
                  key={f}
                  onClick={() => setCurrentFloor(f)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                    currentFloor === f
                      ? 'bg-brand-blue text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f.replace(' Floor', '')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Time Slot Selector */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              Time Window:
            </span>
            <input
              type="date"
              value={evalWindow.date}
              onChange={(e) => setEvalWindow({ ...evalWindow, date: e.target.value })}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
            />
            <input
              type="time"
              value={evalWindow.startTime}
              onChange={(e) => setEvalWindow({ ...evalWindow, startTime: e.target.value })}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
            />
            <span className="text-slate-400 font-bold">–</span>
            <input
              type="time"
              value={evalWindow.endTime}
              onChange={(e) => setEvalWindow({ ...evalWindow, endTime: e.target.value })}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_SLOTS.map((s) => {
              const active = evalWindow.startTime === s.start && evalWindow.endTime === s.end;
              return (
                <button
                  key={s.label}
                  onClick={() =>
                    setEvalWindow({ ...evalWindow, startTime: s.start, endTime: s.end })
                  }
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#111C35] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Disclaimer Notice */}
      <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl flex items-center justify-between text-xs text-amber-900">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>
            <strong>Rule Reminder:</strong> Scheduled lectures mark rooms{' '}
            <strong>Scheduled / Occupied</strong> during class hours. Rooms without a scheduled lecture stay <strong>UNVERIFIED</strong> until a CR confirms vacancy within 60 mins.
          </span>
        </div>
      </div>

      {/* Main Floor Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Schematic Floor Plan Canvas */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle p-6 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-[#111C35] flex items-center gap-2">
                  <span>{currentBuilding}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-brand-blue">{currentFloor} Schematic</span>
                </h3>
                <p className="text-xs text-slate-400 font-medium">
                  Click any classroom bay to inspect its timetable &amp; CR verification status
                </p>
              </div>

              <div className="text-xs text-slate-500 font-mono bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                {floorRooms.length} Spaces on this Level
              </div>
            </div>

            <div className="space-y-4">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Classroom &amp; Lab Inventory ({evalWindow.startTime}–{evalWindow.endTime})
              </span>

              {floorRooms.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  No configured classrooms found on {currentFloor} of {currentBuilding}. Switch floor or building above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {floorRooms.map((room) => {
                    const evalInfo = roomEvaluations.get(room.id);
                    const eff = evalInfo?.displayStatus || 'UNVERIFIED';
                    const isSelected = selectedRoom?.roomNumber === room.roomNumber;

                    const borderColors = {
                      VACANT: isSelected
                        ? 'border-emerald-600 ring-2 ring-emerald-300'
                        : 'border-emerald-200 hover:border-emerald-400',
                      OCCUPIED: isSelected
                        ? 'border-rose-600 ring-2 ring-rose-300'
                        : 'border-rose-200 hover:border-rose-400',
                      UNVERIFIED: isSelected
                        ? 'border-amber-600 ring-2 ring-amber-300'
                        : 'border-amber-200 hover:border-amber-400',
                    }[eff];

                    const bgTint = {
                      VACANT: isSelected ? 'bg-emerald-50/90' : 'bg-white hover:bg-emerald-50/30',
                      OCCUPIED: isSelected ? 'bg-rose-50/90' : 'bg-white hover:bg-rose-50/30',
                      UNVERIFIED: isSelected ? 'bg-amber-50/90' : 'bg-white hover:bg-amber-50/30',
                    }[eff];

                    return (
                      <button
                        key={room.id}
                        onClick={() => setSelectedRoomNumber(room.roomNumber)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all duration-150 ${borderColors} ${bgTint} shadow-xs relative flex flex-col justify-between min-h-[144px] group`}
                      >
                        {/* Top Bay Tag & Status indicator */}
                        <div className="flex items-center justify-between w-full">
                          <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-400">
                            {room.bayNumber || 'ROOM'}
                          </span>
                          <span
                            className={`w-3 h-3 rounded-full flex-shrink-0 ${
                              eff === 'VACANT'
                                ? 'bg-emerald-500 ring-2 ring-emerald-200 animate-pulse'
                                : eff === 'OCCUPIED'
                                ? 'bg-rose-500'
                                : 'bg-amber-500'
                            }`}
                          />
                        </div>

                        {/* Room Number & Scheduled Session */}
                        <div>
                          <h4 className="text-xl font-black text-[#111C35] tracking-tight group-hover:text-brand-blue transition-colors">
                            {room.roomNumber}
                          </h4>
                          <p className="text-[11px] text-slate-500 font-medium truncate">
                            {evalInfo?.scheduledLabel || room.name}
                          </p>
                        </div>

                        {/* Specs & Status Pill */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100/80 text-xs">
                          <div className="flex items-center gap-1 text-slate-600 font-semibold">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>{room.capacity ?? 'TBD'}</span>
                          </div>

                          <span
                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full whitespace-nowrap ${
                              eff === 'VACANT'
                                ? 'bg-emerald-100 text-emerald-800'
                                : eff === 'OCCUPIED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {evalInfo?.badgeText || 'Unverified'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Landmarks */}
            <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-xs font-semibold text-slate-600">
                <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-xs flex items-center justify-center gap-2">
                  <Footprints className="w-4 h-4 text-slate-400" />
                  <span>Stairwell &amp; Elevators</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-xs flex items-center justify-center gap-2">
                  <Layers className="w-4 h-4 text-brand-blue" />
                  <span>PCCOE E&amp;TC Pilot Grid</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-xs flex items-center justify-center gap-2">
                  <Compass className="w-4 h-4 text-slate-400" />
                  <span>27 Source Room Codes</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col: Interactive Room Inspection Dock */}
        <div className="lg:col-span-1">
          {selectedRoom ? (
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 space-y-5 sticky top-24">
              {/* Dock Header */}
              <div className="pb-4 border-b border-slate-100 flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    {selectedRoom.building} • {selectedRoom.floor}
                  </span>
                  <h3 className="text-3xl font-black text-[#111C35] tracking-tight">
                    {selectedRoom.roomNumber}
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">{selectedRoom.name}</p>
                </div>

                <StatusBadge status={selectedRoomDisplayStatus} size="md" />
              </div>

              {/* Specs Metric Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Capacity
                  </span>
                  <div className="flex items-center gap-1.5 font-extrabold text-[#111C35]">
                    <Users className="w-4 h-4 text-brand-blue" />
                    <span>
                      {selectedRoom.capacity !== null ? `${selectedRoom.capacity} Desks` : 'Pending'}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    CR Live Check
                  </span>
                  <span className="text-xs font-bold text-slate-800 block">
                    {selectedRoomEval?.availability.cr_verification_status || 'UNVERIFIED'}
                  </span>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Last CR Update
                  </span>
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-800">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatRelativeTime(selectedRoom.lastUpdated)}</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    TTL Expiry
                  </span>
                  <span
                    className={`text-xs font-bold block ${
                      minutesLeft > 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {minutesLeft > 0 ? `${minutesLeft}m left` : 'Expired / None'}
                  </span>
                </div>
              </div>

              {/* Official Timetable Schedule for Selected Date */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 text-xs space-y-2">
                <div className="font-bold text-[#111C35] flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-brand-blue" />
                  <span>Timetable on {evalWindow.date}</span>
                </div>
                {selectedRoomDaySchedule.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    No official lectures scheduled for {selectedRoom.roomNumber} on this date.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {selectedRoomDaySchedule.map((blk, idx) => (
                      <div
                        key={idx}
                        className="bg-white px-2.5 py-1.5 rounded-lg border border-slate-100 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-medium text-slate-700 truncate">{blk.label}</span>
                        <span className="font-mono font-bold text-brand-blue flex-shrink-0">
                          {blk.startTime}–{blk.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* CR Verification Details */}
              <div className="bg-sky-50/60 rounded-2xl p-3.5 border border-sky-100 text-xs space-y-1">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-brand-blue" />
                  <span>Combined Availability Explanation</span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  {selectedRoomEval?.availability.explanation || selectedRoom.note}
                </p>
              </div>

              {/* Facilities Chips */}
              {selectedRoom.facilities.length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    Installed Amenities &amp; Tech
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRoom.facilities.map((fac) => (
                      <span
                        key={fac}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        {fac === 'Projector' && <Tv className="w-3 h-3 text-brand-blue" />}
                        {fac === 'Smart Board' && <Sparkles className="w-3 h-3 text-emerald-600" />}
                        {fac === 'Air Conditioning' && <Wind className="w-3 h-3 text-sky-600" />}
                        {fac === 'Audio/PA System' && <Mic className="w-3 h-3 text-purple-600" />}
                        <span>{fac}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Reserve Button */}
              <div className="pt-2">
                <button
                  onClick={handleBookSelected}
                  disabled={selectedRoomDisplayStatus === 'OCCUPIED'}
                  className={`w-full py-3 px-4 rounded-2xl font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-sm ${
                    selectedRoomDisplayStatus === 'OCCUPIED'
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                      : 'bg-[#111C35] hover:bg-brand-blue text-white shadow-card'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>
                    {selectedRoomDisplayStatus === 'OCCUPIED'
                      ? 'Room Scheduled / Occupied in Window'
                      : `Reserve Room ${selectedRoom.roomNumber} (${evalWindow.startTime}–${evalWindow.endTime})`}
                  </span>
                  {selectedRoomDisplayStatus !== 'OCCUPIED' && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-slate-400 text-xs">
              Select a room bay from the floor schematic to view details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
