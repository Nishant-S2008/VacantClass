import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ClassroomProvider } from './context/ClassroomContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { FloorMapPage } from './pages/FloorMapPage';
import { SearchFilterPage } from './pages/SearchFilterPage';
import { BookRoomPage } from './pages/BookRoomPage';
import { TimetablePage } from './pages/TimetablePage';
import { ImportReviewPage } from './pages/ImportReviewPage';
import { CRPortalPage } from './pages/CRPortalPage';
import { LoginPage } from './pages/LoginPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

export const App: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <AuthProvider>
      <ClassroomProvider>
        <Router>
          <div className="min-h-screen bg-[#F5F7FC] text-[#172033] flex flex-col font-sans">
            {/* Persistent Top Navbar */}
            <Navbar
              isMobileMenuOpen={isMobileMenuOpen}
              onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
            />

            {/* Body with Desktop Sidebar + Main Content */}
            <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
              {/* Sidebar */}
              <Sidebar
                isMobileOpen={isMobileMenuOpen}
                onCloseMobile={() => setIsMobileMenuOpen(false)}
              />

              {/* Main Application Page Viewport */}
              <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 overflow-x-clip">
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/floor-map" element={<FloorMapPage />} />
                  <Route path="/search" element={<SearchFilterPage />} />
                  <Route path="/book" element={<BookRoomPage />} />
                  <Route path="/timetable" element={<TimetablePage />} />
                  <Route
                    path="/import-review"
                    element={
                      <ProtectedRoute allowedRoles={['Admin']}>
                        <ImportReviewPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/cr-portal"
                    element={
                      <ProtectedRoute allowedRoles={['CR', 'Admin']}>
                        <CRPortalPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
            </div>

            {/* Institutional Footer */}
            <footer className="bg-white border-t border-slate-200/80 py-4 px-6 text-center text-xs text-slate-500">
              <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[#111C35]">VacantClass</span>
                  <span>•</span>
                  <span className="font-medium text-slate-400">Find. Verify. Reserve.</span>
                  <span>•</span>
                  <span className="text-[11px] bg-sky-100 text-brand-blue font-bold px-2 py-0.5 rounded-full font-mono">
                    Phase 3 Timetable, Smart Availability & Supabase RLS
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Institutional Room Allocation System. Role-Based Security Policies Enforced.
                </div>
              </div>
            </footer>
          </div>
        </Router>
      </ClassroomProvider>
    </AuthProvider>
  );
};

export default App;
