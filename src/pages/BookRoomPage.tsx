import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useClassroom } from '../context/ClassroomContext';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { getRoomExpiryMinutes } from '../utils/statusUtils';
import {
  evaluateClassroomAvailability,
  formatDateLocal,
} from '../services/availabilityEngine';
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Info,
  AlertTriangle,
  Tv,
  Sparkles,
  Wind,
  Mic,
} from 'lucide-react';

export const BookRoomPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    classrooms,
    reservations,
    timetableEntries,
    timetableExceptions,
    addReservation,
    cancelReservation,
    ttlMinutes,
    isBackendConnected,
    currentRole,
  } = useClassroom();

  const { profile } = useAuth();

  const preselectedRoom = searchParams.get('room') || '6501CR';
  const preselectedDate = searchParams.get('date') || formatDateLocal(new Date());
  const preselectedStart = searchParams.get('start') || '11:30';
  const preselectedEnd = searchParams.get('end') || '12:30';

  // Form states
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>(preselectedRoom);
  const [date, setDate] = useState<string>(preselectedDate);
  const [startTime, setStartTime] = useState<string>(preselectedStart);
  const [endTime, setEndTime] = useState<string>(preselectedEnd);
  const [purpose, setPurpose] = useState<string>('Extra Makeup Lecture');
  const [subjectCode, setSubjectCode] = useState<string>('');
  const [studentCount, setStudentCount] = useState<number>(40);
  const [requiredFacilities, setRequiredFacilities] = useState<string[]>([]);
  const [instructorName, setInstructorName] = useState<string>(
    profile?.full_name || 'Faculty Member'
  );
  const [instructorEmail, setInstructorEmail] = useState<string>(
    profile?.email || 'faculty@pccoe.edu'
  );

  // Feedback states
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const qRoom = searchParams.get('room');
    const qDate = searchParams.get('date');
    const qStart = searchParams.get('start');
    const qEnd = searchParams.get('end');

    if (qRoom && classrooms.some((c) => c.roomNumber === qRoom)) {
      setSelectedRoomNumber(qRoom);
    }
    if (qDate) setDate(qDate);
    if (qStart) setStartTime(qStart);
    if (qEnd) setEndTime(qEnd);
  }, [searchParams, classrooms]);

  const targetRoom = useMemo(() => {
    return classrooms.find((c) => c.roomNumber === selectedRoomNumber) || classrooms[0];
  }, [classrooms, selectedRoomNumber]);

  const facilitiesOptions = [
    { id: 'Projector', label: 'Projector', icon: Tv },
    { id: 'Smart Board', label: 'Smart Board', icon: Sparkles },
    { id: 'Air Conditioning', label: 'Air Conditioning', icon: Wind },
    { id: 'Audio/PA System', label: 'Audio/PA System', icon: Mic },
  ];

  const toggleFacility = (fac: string) => {
    setRequiredFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  // Evaluate availability through reusable Smart Availability Engine
  const availability = useMemo(() => {
    if (!targetRoom) return null;
    return evaluateClassroomAvailability(
      {
        classroomId: targetRoom.id,
        requestedDate: date,
        requestedStartTime: startTime,
        requestedEndTime: endTime,
        expectedStudentCount: studentCount,
        requiredFacilities,
        expiryMinutes: getRoomExpiryMinutes(targetRoom, ttlMinutes),
      },
      targetRoom,
      timetableEntries,
      timetableExceptions,
      reservations
    );
  }, [
    targetRoom,
    date,
    startTime,
    endTime,
    studentCount,
    requiredFacilities,
    ttlMinutes,
    timetableEntries,
    timetableExceptions,
    reservations,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!targetRoom) return;

    if (!subjectCode.trim()) {
      setErrorMessage('Please enter a Subject / Division (e.g. LAUC - Div D) before confirming.');
      return;
    }

    setIsSubmitting(true);
    const result = await addReservation({
      classroomId: targetRoom.id,
      classroomNumber: targetRoom.roomNumber,
      building: targetRoom.building,
      floor: targetRoom.floor,
      date,
      startTime,
      endTime,
      purpose,
      subjectCode: subjectCode.trim(),
      studentCount,
      requiredFacilities,
      instructorName: instructorName.trim() || profile?.full_name || 'Faculty Member',
      instructorEmail: instructorEmail.trim() || profile?.email || 'faculty@pccoe.edu',
    });
    setIsSubmitting(false);

    if (!result.success) {
      setErrorMessage(result.message);
    } else {
      setSuccessMessage(result.message);
      setTimeout(() => setSuccessMessage(null), 6000);
    }
  };

  const capacityPercent =
    targetRoom && targetRoom.capacity !== null
      ? Math.round((studentCount / targetRoom.capacity) * 100)
      : 0;
  const isBlocked = !availability || !availability.is_bookable || currentRole === 'CR';

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5" />
              Institutional Ad-Hoc Lecture Reservation
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            Book a Classroom for Extra Lecture
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Validated by Smart Availability Engine against official timetable, exceptions, active reservations, capacity, and facilities.
          </p>
        </div>

        {/* Mode Pill */}
        <div
          className={`p-2.5 rounded-2xl flex items-center gap-2 text-xs shadow-xs border ${
            isBackendConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200/80 text-amber-900'
          }`}
        >
          <Info className="w-4 h-4 flex-shrink-0" />
          <span className="font-medium">
            {isBackendConnected ? (
              <>
                <strong>Supabase Live Validation:</strong> Trigger-enforced overlap & timetable checks active.
              </>
            ) : (
              <>
                <strong>Demonstration Engine:</strong> Bookings update local state & availability engine.
              </>
            )}
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Reservation Parameters Form */}
        <div className="lg:col-span-2 space-y-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-subtle space-y-6"
          >
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#111C35]">Reservation Parameters</h3>
                <p className="text-xs text-slate-400 font-medium">
                  Availability is revalidated immediately before saving; official timetable entries are never overwritten
                </p>
              </div>
              <span className="text-[11px] font-bold bg-slate-100 text-slate-600 px-3 py-1 rounded-full uppercase">
                {targetRoom ? `${getRoomExpiryMinutes(targetRoom, ttlMinutes)}m Live TTL` : `${ttlMinutes}m Live TTL`}
              </span>
            </div>

            {currentRole === 'CR' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  Classroom reservations are restricted to <strong>Teacher</strong> and{' '}
                  <strong>Admin</strong> accounts. Switch role in the header to create a booking.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold block">Reservation Could Not Be Completed:</span>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {successMessage && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold block">Reservation Successfully Recorded!</span>
                  <span>{successMessage}</span>
                </div>
              </div>
            )}

            {/* Target Classroom Dropdown */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>Target Classroom *</span>
                <span className="text-[11px] text-brand-blue font-semibold">
                  {targetRoom?.building} • {targetRoom?.floor}
                </span>
              </label>

              <select
                value={selectedRoomNumber}
                onChange={(e) => {
                  setSelectedRoomNumber(e.target.value);
                  setErrorMessage(null);
                }}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:border-brand-blue cursor-pointer"
              >
                {classrooms.map((c) => (
                  <option key={c.id} value={c.roomNumber}>
                    {c.roomNumber} ({c.name}) •{' '}
                    {c.capacity !== null ? `${c.capacity} Seats` : 'Capacity Pending'} • {c.building}
                  </option>
                ))}
              </select>
            </div>

            {/* Date, Start Time, End Time */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Date *
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-hidden focus:border-brand-blue"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Start Time *
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:border-brand-blue"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  End Time *
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:border-brand-blue"
                  required
                />
              </div>
            </div>

            {/* Purpose & Subject Code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Purpose of Booking *
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:border-brand-blue cursor-pointer"
                >
                  <option value="Extra Makeup Lecture">Extra Makeup Lecture</option>
                  <option value="Remedial / Doubt Session">Remedial / Doubt Session</option>
                  <option value="Mid-Term Quiz / Assessment">Mid-Term Quiz / Assessment</option>
                  <option value="Seminar / Guest Speaker">Seminar / Guest Speaker</option>
                  <option value="Student Project Presentation">Student Project Presentation</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  Subject & Department Code *
                </label>
                <input
                  type="text"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="e.g. CS301 - Operating Systems"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-hidden focus:border-brand-blue"
                  required
                />
              </div>
            </div>

            {/* Expected Student Count Slider */}
            <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 uppercase tracking-wider">
                  Expected Student Cohort:
                </span>
                <span
                  className={`font-black text-sm ${
                    targetRoom && targetRoom.capacity !== null && studentCount > targetRoom.capacity
                      ? 'text-rose-600'
                      : 'text-slate-800'
                  }`}
                >
                  {studentCount} /{' '}
                  {targetRoom?.capacity !== null && targetRoom?.capacity !== undefined
                    ? `${targetRoom.capacity} Seats (${capacityPercent}%)`
                    : 'Pending Verification'}
                </span>
              </div>

              <input
                type="range"
                min="5"
                max={Math.max(180, targetRoom?.capacity ?? 100)}
                value={studentCount}
                onChange={(e) => setStudentCount(Number(e.target.value))}
                className="w-full accent-[#111C35] cursor-pointer"
              />

              <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                <span>Small Batch (15)</span>
                <span>Tutorial Quorum (45)</span>
                <span>
                  Max Hall Capacity (
                  {targetRoom?.capacity !== null && targetRoom?.capacity !== undefined
                    ? targetRoom.capacity
                    : 'Pending'}
                  )
                </span>
              </div>
            </div>

            {/* Required Facilities Verification */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Required Facilities (Optional Check):
              </span>
              <div className="flex flex-wrap gap-2">
                {facilitiesOptions.map((fac) => {
                  const active = requiredFacilities.includes(fac.id);
                  const Icon = fac.icon;
                  return (
                    <button
                      type="button"
                      key={fac.id}
                      onClick={() => toggleFacility(fac.id)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all ${
                        active
                          ? 'bg-sky-50 border-brand-blue text-brand-blue font-bold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{fac.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Availability Engine Verification Panel */}
            {availability && (
              <div className="p-4 rounded-2xl border border-slate-200 space-y-3 bg-gradient-to-r from-slate-50 to-white">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-brand-blue" />
                    Smart Availability Engine Pre-Check
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      !availability.is_bookable
                        ? 'bg-rose-100 text-rose-800'
                        : availability.availability_status === 'UNVERIFIED'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {availability.availability_status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* 5-point checklist */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  <div
                    className={`p-2 rounded-xl border ${
                      availability.timetable_conflict
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span className="font-bold block">Timetable</span>
                    <span>{availability.timetable_conflict ? 'Conflict' : 'Clear'}</span>
                  </div>

                  <div
                    className={`p-2 rounded-xl border ${
                      availability.reservation_conflict
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span className="font-bold block">Reservations</span>
                    <span>{availability.reservation_conflict ? 'Overlap' : 'Clear'}</span>
                  </div>

                  <div
                    className={`p-2 rounded-xl border ${
                      !availability.capacity_suitable
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span className="font-bold block">Capacity</span>
                    <span>{availability.capacity_suitable ? 'Suitable' : 'Exceeded'}</span>
                  </div>

                  <div
                    className={`p-2 rounded-xl border ${
                      !availability.facilities_suitable
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span className="font-bold block">Facilities</span>
                    <span>{availability.facilities_suitable ? 'Matched' : 'Missing'}</span>
                  </div>

                  <div
                    className={`p-2 rounded-xl border ${
                      availability.cr_verification_status === 'VACANT'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : availability.cr_verification_status === 'OCCUPIED'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <span className="font-bold block">CR Live</span>
                    <span>{availability.cr_verification_status}</span>
                  </div>
                </div>

                <p
                  className={`text-xs ${
                    !availability.is_bookable
                      ? 'text-rose-700 font-semibold'
                      : availability.availability_status === 'UNVERIFIED'
                      ? 'text-amber-800 font-medium'
                      : 'text-slate-600'
                  }`}
                >
                  {availability.explanation}
                </p>

                {availability.available_time_window && (
                  <p className="text-[11px] text-slate-500">
                    Next / Current Schedule-Free Window on {date}:{' '}
                    <strong className="font-mono text-slate-800">
                      {availability.available_time_window.label}
                    </strong>
                  </p>
                )}
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2 space-y-2">
              {successMessage && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Reservation Successfully Recorded!</span>
                    <span>{successMessage}</span>
                  </div>
                </div>
              )}
              {isBlocked && !successMessage && (
                <p className="text-xs text-rose-700 font-semibold bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                  {currentRole === 'CR'
                    ? 'Switch to Teacher or Admin role in the top bar to confirm a reservation.'
                    : availability?.conflict_reason ||
                      availability?.explanation ||
                      'Select a valid conflict-free slot to enable booking.'}
                </p>
              )}
              <button
                type="submit"
                disabled={isBlocked || isSubmitting}
                className={`w-full py-3.5 px-6 rounded-2xl font-black text-sm tracking-wide transition-all shadow-md flex items-center justify-center gap-2 ${
                  isBlocked || isSubmitting
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
                    : 'bg-[#111C35] hover:bg-brand-blue text-white hover:shadow-card'
                }`}
              >
                <CalendarCheck className="w-4 h-4" />
                <span>
                  {isSubmitting ? 'Revalidating & Saving...' : 'Confirm Classroom Reservation'}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Col: Target Room Info Card & Active Bookings */}
        <div className="lg:col-span-1 space-y-6">
          {targetRoom && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-subtle space-y-4">
              <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Selected Venue
                  </span>
                  <h3 className="text-2xl font-black text-[#111C35]">{targetRoom.roomNumber}</h3>
                  <p className="text-xs text-slate-500 truncate max-w-[200px]">
                    {targetRoom.name}
                  </p>
                </div>

                <StatusBadge
                  status={availability?.cr_verification_status || 'UNVERIFIED'}
                  size="md"
                />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Building</span>
                  <span className="font-bold text-slate-800">{targetRoom.building}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Floor</span>
                  <span className="font-bold text-slate-800">{targetRoom.floor}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Seating Capacity</span>
                  <span className="font-bold text-slate-800">
                    {targetRoom.capacity !== null
                      ? `${targetRoom.capacity} Students`
                      : 'Pending Verification'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Class Category</span>
                  <span className="font-bold text-slate-800">{targetRoom.type}</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Installed Hardware
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {targetRoom.facilities.map((fac) => (
                    <span
                      key={fac}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold"
                    >
                      {fac}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Active Bookings List */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-brand-blue" />
                Active Faculty Bookings ({reservations.filter((r) => r.status !== 'CANCELLED').length})
              </h3>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {reservations.filter((r) => r.status !== 'CANCELLED').length === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-4">
                  No active classroom reservations logged.
                </p>
              ) : (
                reservations
                  .filter((r) => r.status !== 'CANCELLED')
                  .map((res) => (
                    <div
                      key={res.id}
                      className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-slate-50 transition-colors text-xs space-y-2 group"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <span>Room {res.classroomNumber}</span>
                            <span className="text-slate-400">•</span>
                            <span className="text-brand-blue">{res.purpose}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">{res.subjectCode}</p>
                        </div>

                        <button
                          onClick={() => cancelReservation(res.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                          title="Cancel Reservation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-1.5">
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {res.date} • {res.startTime} - {res.endTime}
                        </span>
                        <span className="font-semibold text-slate-600">
                          {res.studentCount} Students
                        </span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
