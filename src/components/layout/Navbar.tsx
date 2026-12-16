import React, { useState } from 'react';
import { 
  Building2, 
  UserCheck, 
  Menu, 
  X,
  Layers,
  LogOut,
  LogIn,
  CheckCircle2,
  Database
} from 'lucide-react';
import { useClassroom } from '../../context/ClassroomContext';
import { useAuth } from '../../context/AuthContext';
import { UserRole, Building } from '../../types';
import { NotificationDropdown } from './NotificationDropdown';
import { Link, useNavigate } from 'react-router-dom';

interface NavbarProps {
  onToggleMobileMenu: () => void;
  isMobileMenuOpen: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleMobileMenu,
  isMobileMenuOpen,
}) => {
  const {
    classrooms,
    currentRole,
    setRole,
    activeCR,
    setActiveCR,
    crProfiles,
    selectedBuilding,
    setSelectedBuilding,
    isBackendConnected
  } = useClassroom();

  const { user, profile, signOut, isConfigured } = useAuth();
  const navigate = useNavigate();

  const buildings: (Building | 'All Buildings')[] = [
    'All Buildings',
    ...Array.from(new Set(classrooms.map((c) => c.building))),
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90 shadow-xs">
      {/* Institutional Top Alert / Connection Status Banner */}
      <div className="bg-[#111C35] text-white text-[11px] py-1 px-4 flex items-center justify-between font-medium tracking-wide">
        <div className="flex items-center gap-2">
          <span className={`inline-block w-2 h-2 rounded-full ${isBackendConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
          <span className="uppercase tracking-wider font-bold text-slate-300">
            {isBackendConnected ? 'Supabase PostgreSQL & Realtime Active' : 'Academic Demonstration Mode'}
          </span>
          <span className="text-slate-400 hidden sm:inline">•</span>
          <span className="text-slate-300 hidden sm:inline">
            {isBackendConnected 
              ? 'Multi-user Cloud Synced Telemetry' 
              : 'Local Telemetry Active (Configure .env for Supabase Cloud)'}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="hidden md:inline text-slate-300">
            {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile Toggle & Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#111C35] to-[#176B9A] flex items-center justify-center text-white shadow-md shadow-[#176B9A]/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg text-[#111C35] tracking-tight">
                  Vacant<span className="text-[#176B9A]">Class</span>
                </span>
                <span className="text-[10px] font-bold bg-sky-100 text-[#176B9A] px-1.5 py-0.2 rounded-sm uppercase tracking-wider">
                  v2.0
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase -mt-1 hidden sm:block">
                Find. Verify. Reserve.
              </p>
            </div>
          </Link>
        </div>

        {/* Center: Campus / Building Context Selector */}
        <div className="hidden lg:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
          <Building2 className="w-4 h-4 text-[#176B9A]" />
          <span className="text-slate-400 font-semibold">Campus Building:</span>
          <select
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value as Building | 'All Buildings')}
            className="bg-transparent font-bold text-slate-800 focus:outline-hidden cursor-pointer"
          >
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {/* Right Section: Role Simulator, Notifications & User Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Role Switcher Pill */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-400 px-2 hidden sm:inline">
              Role:
            </span>
            {(['Teacher', 'CR', 'Admin'] as UserRole[]).map((r) => {
              const isActive = currentRole === r;
              return (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-all ${
                    isActive
                      ? 'bg-white text-[#111C35] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>

          {/* If CR role is active: show CR account switcher */}
          {currentRole === 'CR' && (
            <div className="hidden xl:flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-900 px-2.5 py-1 rounded-xl text-xs">
              <UserCheck className="w-3.5 h-3.5 text-amber-700" />
              <span className="text-[11px] font-medium text-amber-700">CR:</span>
              <select
                value={activeCR.id}
                onChange={(e) => {
                  const cr = crProfiles.find((p) => p.id === e.target.value);
                  if (cr) setActiveCR(cr);
                }}
                className="bg-transparent font-bold text-amber-900 text-xs focus:outline-hidden cursor-pointer"
              >
                {crProfiles.map((cr) => (
                  <option key={cr.id} value={cr.id}>
                    {cr.name} ({cr.section})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Notification dropdown */}
          <NotificationDropdown />

          {/* User Profile display */}
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
            <div className="w-8 h-8 rounded-full bg-[#111C35] text-white flex items-center justify-center font-bold text-xs shadow-xs">
              {currentRole === 'CR' ? (
                activeCR.name.charAt(0)
              ) : currentRole === 'Admin' ? (
                'A'
              ) : (
                'SJ'
              )}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-slate-800 leading-tight">
                {currentRole === 'CR'
                  ? activeCR.name
                  : currentRole === 'Admin'
                  ? 'Dean Facilities'
                  : (profile?.full_name || 'Dr. Sarah Jenkins')}
              </p>
              <p className="text-[10px] text-slate-400 font-medium">
                {currentRole === 'CR'
                  ? `CR • ${activeCR.section}`
                  : currentRole === 'Admin'
                  ? 'Administrator'
                  : 'Faculty of CS'}
              </p>
            </div>

            {/* Login / Logout Button */}
            {isConfigured && user ? (
              <button
                onClick={handleSignOut}
                title="Sign Out of Supabase"
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors ml-1"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <Link
                to="/login"
                title="Sign In with Institutional Account"
                className="p-1.5 text-slate-400 hover:text-brand-blue hover:bg-slate-100 rounded-lg transition-colors ml-1"
              >
                <LogIn className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
