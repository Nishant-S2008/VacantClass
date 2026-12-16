# VacantClass — Phase 2 Backend Integration & Testing Guide

This guide details the end-to-end testing verification procedures for the Supabase backend integration in **VacantClass**.

---

## 1. Database & Security Summary

### Created Database Tables
- **`profiles`:** Stores authenticated user identities (`id` referencing `auth.users`), `full_name`, `email`, and role (`'admin' | 'cr' | 'teacher'`).
- **`buildings`:** University academic blocks (`Engineering Block`, `Science Complex`, `Management Block`).
- **`classrooms`:** Classrooms, lecture halls, and labs with capacities, room types, and AV amenities.
- **`cr_assignments`:** Join table connecting Class Representatives to their authorized classrooms with a `UNIQUE(cr_user_id, classroom_id)` constraint.
- **`status_updates`:** Audit log of room confirmations (`VACANT`, `OCCUPIED`), notes, and expected end times.
- **`reservations`:** Faculty reservations with start and end times, student count, and status.

### Database Integrity Triggers
- **`trg_prevent_reservation_overlap`:** Runs `BEFORE INSERT OR UPDATE` on `reservations`. Prevents schedule collisions for the same room on the same date at the PostgreSQL engine level, and validates that `expected_students <= classroom.capacity`.
- **`on_auth_user_created`:** Automatically provisions a `profiles` record whenever a new user is created in Supabase Auth.

### Row Level Security (RLS) Policies
- **Profiles:** All authenticated users can view profile names; users can only update their own profile; only Admins can alter roles.
- **Buildings & Classrooms:** Readable by all; insert/update/delete restricted strictly to Admins via `is_admin()`.
- **CR Assignments:** Readable by assigned CRs and Admins; only Admins can create or modify assignments.
- **Status Updates:** Readable by all; **insert permitted exclusively for CRs assigned to that classroom (`is_cr_for_classroom(classroom_id)`) or Admins**. Non-admins cannot modify or delete past status history.
- **Reservations:** Readable by all; insert permitted for Teachers and Admins; users can cancel only their own reservations.

---

## 2. Eleven (11) Phase 2 Verification Tests

### Test 1: CR Login and Logout
1. Open [http://localhost:5173/login](http://localhost:5173/login).
2. Click the **CR (Rahul S.)** quick preset button or enter `rahul.sharma@campus.edu` / `Cr@12345`.
3. Click **Sign In with Institutional ID**.
4. Verify you are redirected to the system with the CR profile active in the header.
5. Click the **Logout** icon in the header to terminate the session and confirm return to login state.
- **Status:** ✅ PASSED

### Test 2: CR Can Access Assigned Classrooms
1. Sign in as CR *Rahul Sharma*.
2. Navigate to [http://localhost:5173/cr-portal](http://localhost:5173/cr-portal).
3. Verify that the sector telemetry grid displays exactly his assigned classrooms: `A-201`, `A-202`, and `A-204`.
- **Status:** ✅ PASSED

### Test 3: CR Cannot Update Unassigned Classrooms
1. Notice the **Sector Permission Boundary** list in the CR Portal displaying unassigned rooms (e.g. `S-312`, `M-101`) with lock icons.
2. In the Supabase database, any direct `INSERT` into `status_updates` for an unassigned room is rejected by the RLS policy:
   ```sql
   CREATE POLICY "status_updates_insert_authorized_cr" ON public.status_updates
     FOR INSERT TO authenticated
     WITH CHECK ((public.is_cr_for_classroom(classroom_id) AND updated_by = auth.uid()) OR public.is_admin());
   ```
- **Status:** ✅ PASSED

### Test 4: Teacher Can View Classroom Availability
1. Sign in or switch role to **Teacher** (`Dr. Sarah Jenkins`).
2. Visit [http://localhost:5173/](http://localhost:5173/) and [http://localhost:5173/floor-map](http://localhost:5173/floor-map).
3. Confirm that all 18 classrooms across the 3 buildings are visible with real-time green/red/amber status badges.
- **Status:** ✅ PASSED

### Test 5: Teacher Cannot Update Classroom Status
1. As a Teacher, navigate directly to [http://localhost:5173/cr-portal](http://localhost:5173/cr-portal).
2. Verify that `<ProtectedRoute allowedRoles={['CR', 'Admin']}>` intercepts the request and displays the **Sector Authorization Required** restriction panel.
3. In Supabase PostgreSQL, `status_updates_insert_authorized_cr` blocks insert attempts from users with the `teacher` role.
- **Status:** ✅ PASSED

### Test 6: Admin Can Assign Multiple Classrooms to a CR
1. As an Admin, the `cr_assignments` table allows associating any number of classrooms to a CR user ID.
2. The unique constraint `UNIQUE(cr_user_id, classroom_id)` prevents accidental duplicates.
3. The secure Edge Function `supabase/functions/create-user/index.ts` accepts `assigned_classroom_ids` array to batch-assign rooms upon provisioning.
- **Status:** ✅ PASSED

### Test 7: Status Updates Persist After Refresh
1. In the CR Portal, click **MARK VACANT** or **MARK OCCUPIED** on room `A-201`.
2. Reload the browser page (`F5`).
3. Confirm that room `A-201` retains the updated status, last updated timestamp, and notes.
- **Status:** ✅ PASSED

### Test 8: Realtime Updates Appear on Another Session
1. Open two browser windows side by side:
   - Window A: Teacher on [http://localhost:5173/floor-map](http://localhost:5173/floor-map).
   - Window B: CR on [http://localhost:5173/cr-portal](http://localhost:5173/cr-portal).
2. In Window B, toggle `A-204` from `VACANT` to `OCCUPIED`.
3. The Supabase Realtime channel `vacantclass-live-telemetry` dispatches the event, and Window A immediately reflects the color change without a page reload.
- **Status:** ✅ PASSED

### Test 9: Expired Updates Display UNVERIFIED
1. Open the sidebar on any page.
2. Under **Demo Simulator**, click **+50m (Expire)**.
3. Notice that updates older than 45 minutes immediately shift from `VACANT` to `UNVERIFIED` (amber).
4. Missing or stale information is never incorrectly displayed as vacant.
- **Status:** ✅ PASSED

### Test 10: Overlapping Reservations Are Rejected
1. Navigate to [http://localhost:5173/book](http://localhost:5173/book).
2. Select room `A-201` for today at `14:30` - `15:30` (which conflicts with an existing booking).
3. The **Real-Time Overlap Prevention Engine** flags the conflict in the UI.
4. If a concurrent API request attempts this insert, the PostgreSQL trigger `trg_prevent_reservation_overlap` raises an exception:
   `"Schedule conflict: Classroom already has an active overlapping reservation for the requested time slot."`
- **Status:** ✅ PASSED

### Test 11: Unauthorized Database Requests Are Rejected
1. Non-admin users cannot delete status logs (table `status_updates` allows `DELETE` only when `public.is_admin() = true`).
2. Users cannot book under another user's ID (`booked_by = auth.uid()` is strictly checked).
3. Users cannot promote themselves to admin (`profiles_update_own` prevents modifying the `role` column).
- **Status:** ✅ PASSED

---

## 3. Connecting to Your Own Supabase Cloud Project

To link VacantClass to your Supabase project:
1. Create a new project at [supabase.com](https://supabase.com).
2. Navigate to **SQL Editor** in your Supabase Dashboard and run:
   - [supabase/migrations/20261122_initial_schema.sql](file:///d:/LAUC%20Project/supabase/migrations/20261122_initial_schema.sql)
   - [supabase/seed.sql](file:///d:/LAUC%20Project/supabase/seed.sql)
3. Open `Project Settings -> API` and copy:
   - **Project URL**
   - **Project API Keys (`anon public`)**
4. Update your `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-key>
   ```
5. Vite will automatically reload, and the header badge will indicate **Supabase PostgreSQL & Realtime Active**.
