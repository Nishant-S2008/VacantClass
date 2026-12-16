import React, { useState, useMemo } from 'react';
import { useClassroom } from '../context/ClassroomContext';
import { getRoomExpiryMinutes, LAB_STATUS_EXPIRY_MINUTES } from '../utils/statusUtils';
import { ClassroomCard } from '../components/common/ClassroomCard';
import { RoomDetailModal } from '../components/common/RoomDetailModal';
import {
  Building,
  Floor,
  ClassroomType,
  Classroom,
  AvailabilityCategory,
  AvailabilityResult,
} from '../types';
import {
  evaluateClassroomAvailability,
  formatDateLocal,
  minutesToTimeStr,
} from '../services/availabilityEngine';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  RotateCcw,
  SlidersHorizontal,
  Tv,
  Sparkles,
  Wind,
  Mic,
  HelpCircle,
  Calendar,
  Clock,
  CheckCircle2,
  CalendarClock,
  Ban,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';

type ConfidenceFilter =
  | 'ALL'
  | 'CONFIRMED_AVAILABLE_NOW'
  | 'SCHEDULED_FUTURE_AVAILABLE'
  | 'OCCUPIED'
  | 'UNVERIFIED'
  | 'CONFLICTING_SCHEDULE';

const CATEGORY_META: {
  key: AvailabilityCategory;
  title: string;
  subtitle: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: 'CONFIRMED_AVAILABLE_NOW',
    title: '1. Confirmed Available Now',
    subtitle: 'Verified VACANT by CR within 60 minutes with no timetable or reservation conflicts.',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
  {
    key: 'SCHEDULED_FUTURE_AVAILABLE',
    title: '2. Scheduled Future Availability',
    subtitle: 'Clear of official timetable lectures and active reservations for the requested future slot.',
    badgeClass: 'bg-sky-100 text-brand-blue border-sky-200',
    icon: CalendarClock,
  },
  {
    key: 'OCCUPIED',
    title: '3. Occupied',
    subtitle: 'Currently confirmed OCCUPIED by recent CR check-in.',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    icon: Ban,
  },
  {
    key: 'UNVERIFIED',
    title: '4. Unverified',
    subtitle: 'Live CR confirmation is missing or older than 60 minutes. Never treated as confirmed vacant.',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: AlertCircle,
  },
  {
    key: 'CONFLICTING_SCHEDULE',
    title: '5. Conflicting Schedule / Unsuitable',
    subtitle: 'Blocked by an official timetable lecture, active reservation, capacity limit, or missing facility.',
    badgeClass: 'bg-slate-200 text-slate-800 border-slate-300',
    icon: AlertTriangle,
  },
];

export const SearchFilterPage: React.FC = () => {
  const {
    classrooms,
    timetableEntries,
    timetableExceptions,
    reservations,
    ttlMinutes,
    selectedBuilding,
    setSelectedBuilding,
    evalWindow,
  } = useClassroom();
  const navigate = useNavigate();

  // Filters State (initialized from active evaluation window)
  const [searchTerm, setSearchTerm] = useState('');
  const [floorFilter, setFloorFilter] = useState<Floor | 'All Floors'>('All Floors');
  const [capacityMin, setCapacityMin] = useState<number>(0);
  const [typeFilter, setTypeFilter] = useState<ClassroomType | 'All Types'>('All Types');
  const [requestedDate, setRequestedDate] = useState<string>(evalWindow.date);
  const [startTime, setStartTime] = useState<string>(evalWindow.startTime);
  const [endTime, setEndTime] = useState<string>(evalWindow.endTime);
  const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>('ALL');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [includeUnverified, setIncludeUnverified] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<'capacity-desc' | 'capacity-asc' | 'recent' | 'room'>('capacity-desc');
  const [activeModalRoom, setActiveModalRoom] = useState<Classroom | null>(null);

  const buildings = useMemo<(Building | 'All Buildings')[]>(
    () => ['All Buildings', ...Array.from(new Set(classrooms.map((c) => c.building)))],
    [classrooms]
  );

  const floors = useMemo<(Floor | 'All Floors')[]>(
    () => ['All Floors', ...Array.from(new Set(classrooms.map((c) => c.floor)))],
    [classrooms]
  );

  const types = useMemo<(ClassroomType | 'All Types')[]>(
    () => ['All Types', ...Array.from(new Set(classrooms.map((c) => c.type)))],
    [classrooms]
  );

  const facilitiesList = [
    { id: 'Projector', label: 'Projector', icon: Tv },
    { id: 'Smart Board', label: 'Smart Board', icon: Sparkles },
    { id: 'Air Conditioning', label: 'Air Conditioned', icon: Wind },
    { id: 'Audio/PA System', label: 'Audio/PA Mic', icon: Mic },
  ];

  const toggleFacility = (facility: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(facility) ? prev.filter((f) => f !== facility) : [...prev, facility]
    );
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedBuilding('All Buildings');
    setFloorFilter('All Floors');
    setCapacityMin(0);
    setTypeFilter('All Types');
    setRequestedDate(evalWindow.date);
    setStartTime(evalWindow.startTime);
    setEndTime(evalWindow.endTime);
    setConfidenceFilter('ALL');
    setSelectedFacilities([]);
    setIncludeUnverified(true);
    setSortBy('capacity-desc');
  };

  const evaluatedItems = useMemo(() => {
    const items: { classroom: Classroom; availability: AvailabilityResult }[] = [];

    for (const room of classrooms) {
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchNumber = room.roomNumber.toLowerCase().includes(term);
        const matchName = room.name.toLowerCase().includes(term);
        const matchWing = room.wing?.toLowerCase().includes(term) || false;
        if (!matchNumber && !matchName && !matchWing) continue;
      }

      if (selectedBuilding !== 'All Buildings' && room.building !== selectedBuilding) {
        continue;
      }

      if (floorFilter !== 'All Floors' && room.floor !== floorFilter) {
        continue;
      }

      if (typeFilter !== 'All Types' && room.type !== typeFilter) {
        continue;
      }

      const availability = evaluateClassroomAvailability(
        {
          classroomId: room.id,
          requestedDate,
          requestedStartTime: startTime,
          requestedEndTime: endTime,
          expectedStudentCount: capacityMin,
          requiredFacilities: selectedFacilities,
          expiryMinutes: getRoomExpiryMinutes(room, ttlMinutes),
        },
        room,
        timetableEntries,
        timetableExceptions,
        reservations
      );

      if (confidenceFilter !== 'ALL' && availability.availability_status !== confidenceFilter) {
        continue;
      }

      if (
        !includeUnverified &&
        confidenceFilter !== 'UNVERIFIED' &&
        availability.availability_status === 'UNVERIFIED'
      ) {
        continue;
      }

      items.push({ classroom: room, availability });
    }

    items.sort((a, b) => {
      if (sortBy === 'capacity-desc') return (b.classroom.capacity ?? -1) - (a.classroom.capacity ?? -1);
      if (sortBy === 'capacity-asc') return (a.classroom.capacity ?? 9999) - (b.classroom.capacity ?? 9999);
      if (sortBy === 'room') return a.classroom.roomNumber.localeCompare(b.classroom.roomNumber);
      if (sortBy === 'recent') {
        return (
          new Date(b.classroom.lastUpdated).getTime() -
          new Date(a.classroom.lastUpdated).getTime()
        );
      }
      return 0;
    });

    return items;
  }, [
    classrooms,
    searchTerm,
    selectedBuilding,
    floorFilter,
    typeFilter,
    requestedDate,
    startTime,
    endTime,
    capacityMin,
    selectedFacilities,
    ttlMinutes,
    timetableEntries,
    timetableExceptions,
    reservations,
    confidenceFilter,
    includeUnverified,
    sortBy,
  ]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<AvailabilityCategory, { classroom: Classroom; availability: AvailabilityResult }[]>();
    for (const meta of CATEGORY_META) {
      map.set(meta.key, []);
    }
    for (const item of evaluatedItems) {
      map.get(item.availability.availability_status)?.push(item);
    }
    return map;
  }, [evaluatedItems]);

  const handleReserve = (room: Classroom) => {
    navigate(
      `/book?room=${encodeURIComponent(room.roomNumber)}&date=${encodeURIComponent(
        requestedDate
      )}&start=${encodeURIComponent(startTime)}&end=${encodeURIComponent(endTime)}`
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Smart Availability Discovery & Filtering
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            Search & Filter Classrooms
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Combines official college timetable, CR live confirmations ({ttlMinutes}m expiry), active reservations, capacity, and facilities.
          </p>
        </div>

        {/* Counter Badge */}
        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs text-xs">
          <span className="font-bold text-slate-500 uppercase">Evaluated Spaces:</span>
          <span className="font-extrabold text-[#111C35] text-sm bg-slate-100 px-2 py-0.5 rounded-lg">
            {evaluatedItems.length} Halls
          </span>
        </div>
      </div>

      {/* Filter Control Box */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-subtle space-y-5">
        {/* Row 1: Search Bar & Building Dropdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Search by classroom code (e.g. 6501CR, 6407L, NEW-CC3) or room name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-brand-blue focus:bg-white transition-all"
            />
          </div>

          <div>
            <select
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value as Building | 'All Buildings')}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:border-brand-blue cursor-pointer"
            >
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Requested Date, Start Time, End Time, Availability Confidence */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Requested Date
            </label>
            <input
              type="date"
              value={requestedDate}
              onChange={(e) => setRequestedDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Start Time
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3 h-3" />
              End Time
            </label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Availability Confidence
            </label>
            <select
              value={confidenceFilter}
              onChange={(e) => setConfidenceFilter(e.target.value as ConfidenceFilter)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="ALL">All Availability Categories</option>
              <option value="CONFIRMED_AVAILABLE_NOW">Confirmed Available Now</option>
              <option value="SCHEDULED_FUTURE_AVAILABLE">Scheduled Future Availability</option>
              <option value="OCCUPIED">Occupied</option>
              <option value="UNVERIFIED">Unverified</option>
              <option value="CONFLICTING_SCHEDULE">Conflicting Schedule</option>
            </select>
          </div>
        </div>

        {/* Row 3: Floor Pills & Minimum Capacity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Level / Floor:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {floors.map((f) => (
                <button
                  key={f}
                  onClick={() => setFloorFilter(f)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                    floorFilter === f
                      ? 'bg-[#111C35] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f === 'All Floors' ? 'All Floors' : f.replace(' Floor', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Min Seating Capacity:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[0, 30, 60, 90, 120].map((cap) => (
                <button
                  key={cap}
                  onClick={() => setCapacityMin(cap)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                    capacityMin === cap
                      ? 'bg-brand-blue text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {cap === 0 ? 'Any' : `${cap}+`}
                </button>
              ))}
              <input
                type="number"
                min={0}
                max={500}
                value={capacityMin || ''}
                onChange={(e) => setCapacityMin(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Custom"
                className="w-20 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Row 4: Type, Sort & Facilities */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Room Category:
            </span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ClassroomType | 'All Types')}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
            >
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Sort Results By:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
            >
              <option value="capacity-desc">Capacity: High to Low</option>
              <option value="capacity-asc">Capacity: Low to High</option>
              <option value="recent">Recently Updated</option>
              <option value="room">Room Number (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Row 5: Facilities checkboxes & Unverified Toggle */}
        <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
              Required Facilities:
            </span>
            {facilitiesList.map((fac) => {
              const isChecked = selectedFacilities.includes(fac.id);
              const Icon = fac.icon;
              return (
                <button
                  key={fac.id}
                  onClick={() => toggleFacility(fac.id)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all ${
                    isChecked
                      ? 'bg-sky-50 border-brand-blue text-brand-blue font-bold shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                  <span>{fac.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeUnverified}
                onChange={(e) => setIncludeUnverified(e.target.checked)}
                className="w-4 h-4 text-brand-blue rounded-md border-slate-300 focus:ring-brand-blue cursor-pointer"
              />
              <span className="flex items-center gap-1">
                Show Unverified Category
                <span
                  title={`When checked, displays the separate Unverified category for rooms whose confirmation expired (> ${ttlMinutes}m)`}
                >
                  <HelpCircle className="w-3 h-3 text-slate-400" />
                </span>
              </span>
            </label>

            <button
              onClick={handleResetFilters}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-medium px-1">
        <span>
          Evaluated <strong>{evaluatedItems.length}</strong> classrooms for{' '}
          <strong>{requestedDate}</strong> ({startTime} – {endTime})
        </span>
        <span className="text-[11px]">
          CR verification expiry: <strong>{ttlMinutes}m</strong> (Classrooms) •{' '}
          <strong>{LAB_STATUS_EXPIRY_MINUTES}m</strong> (Labs)
        </span>
      </div>

      {/* Categorized Availability Sections */}
      {evaluatedItems.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-800">No Classrooms Match Your Active Query</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your requested date/time, building, floor, or confidence filter.
          </p>
          <button
            onClick={handleResetFilters}
            className="text-xs font-bold px-4 py-2 bg-[#111C35] text-white rounded-xl hover:bg-brand-blue transition-colors"
          >
            Clear All Search Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {CATEGORY_META.map((cat) => {
            const list = groupedByCategory.get(cat.key) || [];
            if (list.length === 0) return null;
            const Icon = cat.icon;

            return (
              <section key={cat.key} className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#111C35]" />
                      <h2 className="text-base font-black text-[#111C35]">{cat.title}</h2>
                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${cat.badgeClass}`}
                      >
                        {list.length} {list.length === 1 ? 'Room' : 'Rooms'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{cat.subtitle}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {list.map(({ classroom, availability }) => (
                    <ClassroomCard
                      key={classroom.id}
                      classroom={classroom}
                      availability={availability}
                      onSelect={(r) => setActiveModalRoom(r)}
                      onReserve={handleReserve}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <RoomDetailModal classroom={activeModalRoom} onClose={() => setActiveModalRoom(null)} />
    </div>
  );
};
