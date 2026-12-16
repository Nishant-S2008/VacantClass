import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Layers, 
  Lock, 
  Mail, 
  ArrowRight, 
  AlertCircle, 
  ShieldCheck, 
  Info,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { signIn, isLoading, error, clearError, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('s.jenkins@campus.edu');
  const [password, setPassword] = useState('Teacher@123');
  const [localError, setLocalError] = useState<string | null>(null);

  const from = (location.state as any)?.from?.pathname || '/';

  const handleQuickFill = (presetEmail: string, presetPass: string) => {
    setEmail(presetEmail);
    setPassword(presetPass);
    clearError();
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email || !password) {
      setLocalError('Please enter both your institutional email and password.');
      return;
    }

    const res = await signIn(email, password);
    if (res.success) {
      navigate(from, { replace: true });
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-10 px-4">
      <div className="max-w-md w-full space-y-6">
        {/* Header Logo & Title */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#111C35] to-[#176B9A] flex items-center justify-center text-white mx-auto shadow-md shadow-[#176B9A]/20">
            <Layers className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-[#111C35] tracking-tight">
            Vacant<span className="text-[#176B9A]">Class</span> Authentication
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            University Centralized Lecture Room & Telemetry Access
          </p>
        </div>

        {/* Card Box */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-card space-y-5">
          {/* Connection Status Banner */}
          <div className={`p-3 rounded-2xl border text-xs flex items-center justify-between ${
            isConfigured 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              <span className="font-bold">
                {isConfigured ? 'Supabase Backend Connected' : 'Supabase Demo Simulator Active'}
              </span>
            </div>
            <span className="text-[10px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-white/70">
              {isConfigured ? 'Live Cloud' : 'Mock Fallback'}
            </span>
          </div>

          {/* Error Message */}
          {(error || localError) && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{error || localError}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Institutional Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. s.jenkins@campus.edu"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-hidden focus:border-brand-blue focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-hidden focus:border-brand-blue focus:bg-white transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-[#111C35] hover:bg-brand-blue text-white font-bold text-xs sm:text-sm transition-all duration-150 flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In with Institutional ID</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Preset Accounts for Demonstration */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block text-center">
              Demonstration Accounts (Click to Fill):
            </span>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickFill('s.jenkins@campus.edu', 'Teacher@123')}
                className="p-2 text-center rounded-xl border border-slate-200 hover:border-brand-blue hover:bg-sky-50/50 transition-all text-xs"
              >
                <span className="font-bold text-slate-800 block text-[11px]">Teacher</span>
                <span className="text-[10px] text-slate-400 truncate block">Dr. Sarah</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFill('rahul.sharma@campus.edu', 'Cr@12345')}
                className="p-2 text-center rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/50 transition-all text-xs"
              >
                <span className="font-bold text-amber-700 block text-[11px]">CR</span>
                <span className="text-[10px] text-slate-400 truncate block">Rahul S.</span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFill('admin@campus.edu', 'Admin@123')}
                className="p-2 text-center rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50/50 transition-all text-xs"
              >
                <span className="font-bold text-purple-700 block text-[11px]">Admin</span>
                <span className="text-[10px] text-slate-400 truncate block">Operations</span>
              </button>
            </div>
          </div>

          {/* Security policy note */}
          <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-blue flex-shrink-0 mt-0.5" />
            <p>
              <strong>Security Protocol:</strong> Public user self-registration is disabled. Class Representative accounts are provisioned exclusively through authorized university administrators.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
