import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  MapPin, 
  Search, 
  CalendarCheck, 
  CalendarDays,
  FileCheck2,
  ShieldCheck, 
  RotateCcw,
  Zap
} from 'lucide-react';
import { useClassroom } from '../../context/ClassroomContext';
import { LAB_STATUS_EXPIRY_MINUTES } from '../../config/constants';

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onCloseMobile }) => {
  const { currentRole, resetDemoData, simulateAgeTelemetry, ttlMinutes } = useClassroom();

  const navItems = [
    {
      to: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: 'Live',
    },
    {
      to: '/floor-map',
      label: 'Live Floor Map',
      icon: MapPin,
      badge: undefined,
    },
    {
      to: '/search',
      label: 'Search & Filter',
      icon: Search,
      badge: undefined,
    },
    {
      to: '/book',
      label: 'Book Room',
      icon: CalendarCheck,
      badge: undefined,
    },
    {
      to: '/timetable',
      label: 'Timetable',
      icon: CalendarDays,
      badge: currentRole === 'Admin' ? 'Manage' : undefined,
    },
    ...(currentRole === 'Admin'
      ? [
          {
            to: '/import-review',
            label: 'Import Review',
            icon: FileCheck2,
            badge: 'Admin',
          },
        ]
      : []),
    {
      to: '/cr-portal',
      label: 'CR Portal',
      icon: ShieldCheck,
      badge: currentRole === 'CR' ? 'Active' : undefined,
    },
  ];

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 bg-white border-r border-slate-200/90 shadow-subtle">
      {/* Navigation Links */}
      <div className="space-y-6">
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2 block">
            Institutional Navigation
          </span>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                      isActive
                        ? 'bg-[#111C35] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#111C35] hover:bg-slate-100/80'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${isActive ? 'text-sky-300' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-md uppercase tracking-wider ${
                            isActive
                              ? 'bg-sky-400/20 text-sky-200'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Demo Telemetry Controls (Interactive simulation helper) */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Demo Simulator
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              TTL: {ttlMinutes}m / {LAB_STATUS_EXPIRY_MINUTES}m Lab
            </span>
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">
            Fast-forward time to simulate confirmations expiring past {ttlMinutes}m (Classrooms) or {LAB_STATUS_EXPIRY_MINUTES}m (Labs) to <strong>UNVERIFIED</strong>:
          </p>

          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() => simulateAgeTelemetry(30)}
              className="py-1 px-1.5 text-[10px] font-bold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg transition-colors"
              title="Age telemetry by +30 mins"
            >
              +30m
            </button>
            <button
              onClick={() => simulateAgeTelemetry(65)}
              className="py-1 px-1.5 text-[10px] font-bold bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 rounded-lg transition-colors"
              title="Age telemetry by +65 mins (Expires 60m Classrooms)"
            >
              +65m
            </button>
            <button
              onClick={() => simulateAgeTelemetry(125)}
              className="py-1 px-1.5 text-[10px] font-bold bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 rounded-lg transition-colors"
              title="Age telemetry by +125 mins (Expires 120m Labs)"
            >
              +125m Lab
            </button>
          </div>

          <button
            onClick={resetDemoData}
            className="w-full py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Demo State</span>
          </button>
        </div>
      </div>

      {/* Bottom Telemetry Status Card */}
      <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-3 text-xs space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200 animate-pulse" />
          <span className="font-bold text-slate-800 text-[11px]">Campus Network Live</span>
        </div>
        <p className="text-[10px] text-slate-500 leading-tight">
          Telemetry confirmations auto-expire after {ttlMinutes}m (Classrooms) or {LAB_STATUS_EXPIRY_MINUTES}m (Labs).
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:block w-64 flex-shrink-0 h-[calc(100vh-4rem)] sticky top-16">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[80vw] bg-white h-full z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
