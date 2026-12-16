# VacantClass — Execution Status & Architecture Report

**Application Name:** VacantClass  
**Tagline:** *Find. Verify. Reserve.*  
**Current Milestone:** Phase 2 — Supabase Backend, RLS, Auth & Realtime Integration Complete  
**Status:** ✅ Fully Implemented, Built & Running  
**Local Development Server:** `http://localhost:5173/`  
**Network URL:** `http://192.168.0.104:5173/`

---

## 1. Executive Summary

VacantClass has been upgraded from Phase 1 (mock/local prototype) to **Phase 2 (Full Supabase Backend Integration)**.

The system connects student **Class Representatives (CRs)** with faculty members, backed by a production-ready PostgreSQL relational database, Row Level Security (RLS) policies, server-side overlap prevention triggers, Supabase Authentication, and Realtime WebSocket subscriptions.

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `18.3.1` | Core reactive UI |
| **Type System** | TypeScript | `~5.6.2` | Strict end-to-end typing |
| **Bundler & Server** | Vite | `^6.0.1` | Lightning-fast development & production compilation |
| **Styling** | Tailwind CSS | `^3.4.16` | Design tokens and responsive layouts |
| **Backend & Database**| Supabase PostgreSQL | `^2.46.2` | Relational tables, foreign keys & RLS |
| **Authentication** | Supabase Auth | Native | Email/password JWT sessions & role claims |
| **Realtime Sync** | Supabase Realtime | WebSocket | Live push updates without page reloads |
| **Serverless Functions**| Supabase Edge Functions | Deno | Secure admin provisioning using service-role key |

---

## 3. Database Schema & Tables Created

All SQL migrations are organized in [`supabase/migrations/20261122_initial_schema.sql`](file:///d:/LAUC%20Project/supabase/migrations/20261122_initial_schema.sql):

1. **`profiles`:**
   - Linked directly to `auth.users(id)` via foreign key with `ON DELETE CASCADE`.
   - Stores `full_name`, `email`, `role` (`'admin' | 'cr' | 'teacher'`), `department`, and `section`.
   - Populated automatically via the `on_auth_user_created` PostgreSQL trigger.
2. **`buildings`:**
   - Academic blocks: Engineering Block, Science Complex, Management Block.
3. **`classrooms`:**
   - 18 rooms across 4 floors with room type, capacity, facilities array, and wing/bay coordinates.
4. **`cr_assignments`:**
   - Links CR user IDs to classroom IDs.
   - Enforces `UNIQUE(cr_user_id, classroom_id)` constraint.
5. **`status_updates`:**
   - Immutable audit trail of room confirmations (`status`, `note`, `expected_end_time`, `created_at`).
   - Indexed on `(classroom_id, created_at DESC)` for fast retrieval of current occupancy.
6. **`reservations`:**
   - Faculty reservations with `booking_date`, `start_time`, `end_time`, `purpose`, and `expected_students`.
   - Protected by database trigger `trg_prevent_reservation_overlap`.

---

## 4. Row Level Security (RLS) Policies

Row Level Security is enabled on all tables:

| Table | Policy Name | Permitted Operations | Security Rule / Condition |
| :--- | :--- | :--- | :--- |
| `profiles` | `profiles_select_authenticated` | `SELECT` | All authenticated users |
| `profiles` | `profiles_update_own` | `UPDATE` | `auth.uid() = id` (role cannot be changed by user) |
| `profiles` | `profiles_admin_all` | `ALL` | `public.is_admin() = true` |
| `classrooms` | `classrooms_select_active` | `SELECT` | `is_active = true OR public.is_admin()` |
| `classrooms` | `classrooms_admin_manage` | `ALL` | `public.is_admin() = true` |
| `cr_assignments` | `cr_assignments_select` | `SELECT` | `cr_user_id = auth.uid() OR public.is_admin()` |
| `cr_assignments` | `cr_assignments_admin_manage` | `ALL` | `public.is_admin() = true` |
| `status_updates` | `status_updates_select` | `SELECT` | All authenticated users |
| `status_updates` | `status_updates_insert_authorized_cr`| `INSERT` | `(public.is_cr_for_classroom(classroom_id) AND updated_by = auth.uid()) OR public.is_admin()` |
| `status_updates` | `status_updates_admin_manage` | `UPDATE, DELETE` | Strictly `public.is_admin() = true` |
| `reservations` | `reservations_select` | `SELECT` | All authenticated users |
| `reservations` | `reservations_insert_teacher` | `INSERT` | `booked_by = auth.uid() AND role IN ('teacher', 'admin')` |
| `reservations` | `reservations_update_own` | `UPDATE` | `booked_by = auth.uid() OR public.is_admin()` |

---

## 5. Security & Edge Function Implementation

- **No Public Registration:** Self-service registration is blocked.
- **Admin Provisioning Endpoint:** Located at [`supabase/functions/create-user/index.ts`](file:///d:/LAUC%20Project/supabase/functions/create-user/index.ts).
  - Validates caller JWT for admin role.
  - Provisions new user via Supabase Admin SDK using the `SUPABASE_SERVICE_ROLE_KEY` server-side.
  - Automatically associates CR classroom assignments in the same atomic call.
  - Never leaks service role credentials to the frontend.

---

## 6. Realtime Synchronization & Status Expiry

- **Supabase Realtime Channel (`vacantclass-live-telemetry`):**
  - Subscribes to PostgreSQL changes on `status_updates` and `reservations`.
  - When a CR taps `MARK VACANT` in the CR Portal, all active faculty dashboards and floor maps instantly update without manual page reloads.
- **45-Minute Hard TTL Rule:**
  - Preserved in [`statusUtils.ts`](file:///d:/LAUC%20Project/src/utils/statusUtils.ts).
  - Evaluated against the stored PostgreSQL `created_at` timestamp.
  - Any confirmation older than 45 minutes displays **UNVERIFIED**.
  - Missing confirmations display **UNVERIFIED**.
  - Includes an interactive `+50m (Expire)` test simulator in the sidebar.

---

## 7. Verification Checklist

- [x] `@supabase/supabase-js` installed and configured in `src/lib/supabase.ts`.
- [x] Environment files provided (`.env.example` and `.env`).
- [x] Database migrations written in `supabase/migrations/20261122_initial_schema.sql`.
- [x] Safe database seed script created in `supabase/seed.sql`.
- [x] Edge function written in `supabase/functions/create-user/index.ts`.
- [x] `AuthContext.tsx` handles JWT sessions, login, logout, and demo role switching.
- [x] `ProtectedRoute.tsx` enforces route authorization for the CR Portal.
- [x] `LoginPage.tsx` implemented with quick-fill demo accounts.
- [x] `ClassroomContext.tsx` queries Supabase tables and falls back gracefully when offline.
- [x] Realtime subscriptions active with clean unmount handling.
- [x] Production build (`npm run build`) succeeded with 0 errors.
- [x] Testing guide documented in `TESTING_GUIDE.md`.
