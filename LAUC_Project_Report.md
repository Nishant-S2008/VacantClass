<div align="center">

### PIMPRI CHINCHWAD EDUCATION TRUST'S
## PIMPRI CHINCHWAD COLLEGE OF ENGINEERING
**Department of AS&H**

# Project Report

**Subject:** Linear Algebra & Univariate Calculus  
**Academic Year:** 2026-27  
**Semester:** I  

</div>

---

### Submitted by

| Sr. No. | Name of the Student | Roll Number | Branch |
| :---: | :--- | :--- | :--- |
| 1. | Nishant Suryawanshi | 126B1E036 | E&TC |
| 2. | Yatish Fegade | 126B1E048 | E&TC |
| 3. | Ayaan Shah | 126B1E030 | E&TC |
| 4. | Nikhilesh Salunkhe | 126B1E044 | E&TC |

**Submitted to:** Dr. Leena Sharma (HOD, AS & H)  
**Date:**  
**Sign:**  

---

### Project Title
**VacantClass — Smart Classroom Availability, Timetable Integration & Extra-Lecture Allocation System**

---

### Aim
To design and implement a mathematically grounded, real-time classroom availability and extra-lecture allocation web system (**VacantClass**) for PCCOE (Department of AS&H, E&TC First Year Divisions D, E, and F) that combines official college timetables, Class Representative (CR) live occupancy confirmations with time-decay expiry, active faculty reservations, and classroom capacity constraints to eliminate scheduling clashes and false vacancy assumptions.

---

### Theory / Concept Explanation

The VacantClass availability engine models campus room scheduling using concepts from **Linear Algebra (Matrices, Vectors, Set/Boolean Constraints)** and **Univariate Calculus (Piecewise Time-Decay & Rate Functions)**:

1. **Matrix Representation of Timetable & Reservations (Linear Algebra):**
   - Let $\mathcal{R} = \{r_1, r_2, \dots, r_m\}$ be the set of $m = 27$ unique E&TC classrooms/labs and $\mathcal{T} = \{s_1, s_2, \dots, s_n\}$ be discrete time intervals on a given day.
   - The **Official Timetable Matrix** $M_{\text{TT}} \in \{0, 1\}^{m \times n}$ has entries:
     $$M_{\text{TT}}[i, j] = \begin{cases} 1, & \text{if room } r_i \text{ has a scheduled lecture or practical batch overlapping slot } s_j \text{ (not cancelled by exception)} \\ 0, & \text{otherwise} \end{cases}$$
   - Similarly, the **Active Reservation Matrix** $M_{\text{RES}} \in \{0, 1\}^{m \times n}$ records faculty ad-hoc bookings, and an **Exception Matrix** $E \in \{-1, 0, 1\}^{m \times n}$ adjusts $M_{\text{TT}}$ for cancellations, room changes, holidays, or extra lectures.
   - Practical lab sessions (`Lab: X-1 / Y-2 / Z-3`) decompose one parent session vector into three orthogonal room-allocation rows in $M_{\text{TT}}$ so Batch 1, Batch 2, and Batch 3 occupy their respective assigned rooms independently.

2. **Capacity & Facility Vector Constraints (Linear Inequalities):**
   - Each classroom $r_i$ has a capacity scalar $c_i = 60$ and a binary facility vector $\mathbf{f}_i \in \{0, 1\}^k$.
   - A booking request with expected student cohort $p \in \mathbb{Z}^+$ and required facility vector $\mathbf{q} \in \{0, 1\}^k$ is feasible only when:
     $$p \le c_i \quad \text{and} \quad \mathbf{f}_i \cdot \mathbf{q} = \|\mathbf{q}\|_1$$

3. **Univariate Time-Decay & Confirmation Expiry (Univariate Calculus):**
   - Live room status reported by a Class Representative at timestamp $t_0$ is modeled as a function of elapsed time $\Delta t(t) = t - t_0$ (in minutes, with $t \ge t_0$).
   - Define the room-specific expiry threshold:
     $$\tau(r_i) = \begin{cases} 60\text{ min}, & \text{if } r_i \text{ is a standard classroom} \\ 120\text{ min}, & \text{if } r_i \text{ is a laboratory} \end{cases}$$
   - The live verification indicator function $V_i(t)$ is a **piecewise step function** with a right-continuous boundary at $\Delta t = \tau(r_i)$:
     $$V_i(t) = \begin{cases} \text{Status}(t_0) \in \{\text{VACANT}, \text{OCCUPIED}\}, & 0 \le t - t_0 \le \tau(r_i) \\ \text{UNVERIFIED}, & t - t_0 > \tau(r_i) \text{ or } t_0 \text{ missing} \end{cases}$$
   - Thus, instantaneous campus utilization $\eta(t)$ over $m$ monitored rooms is computed as:
     $$\eta(t) = \frac{1}{m} \sum_{i=1}^{m} O_i(t) \times 100\%$$
     where $O_i(t) = 1$ if room $r_i$ is occupied by a scheduled lecture, active reservation, or valid CR `OCCUPIED` check-in.

---

### Examples

1. **Practical Batch Allocation (`Lab: ECH-1 / LS-2 / FEE-3`):**
   - Source row (Division D, Monday `09:00–11:00`): `SKJ / BSS / VVP` in `6407L / 6401CR / 6506L`.
   - The engine creates **3 separate timetable records** sharing `parentSessionId = D-D1-0900-LAB`:
     - Batch 1: `ECH` $\to$ `SKJ` $\to$ `6407L`
     - Batch 2: `LS` $\to$ `BSS` $\to$ `6401CR`
     - Batch 3: `FEE` $\to$ `VVP` $\to$ `6506L`
   - All three rooms are marked **Scheduled / Occupied** independently during `09:00–11:00`.

2. **Classroom (60-Minute) vs. Lab (120-Minute) CR Expiry:**
   - **Classroom `6501CR`:** A `VACANT` check-in at `t = 59 min` or `60 min` remains `VACANT`; at `t = 61 min`, $\Delta t > 60$, so it transitions automatically to `UNVERIFIED`.
   - **Laboratory `6407L` / `NEW-CC3`:** Because labs run 2-hour practicals, a `VACANT` or `OCCUPIED` check-in at `t = 90 min` or `120 min` remains valid, and transitions to `UNVERIFIED` at `t = 121 min` ($\Delta t > 120$).

3. **Capacity & Overlap Validation (`Book Room`):**
   - Booking `6501CR` (capacity `60`) for `40` students on Tuesday `11:30–12:30` succeeds because $40 \le 60$ and no timetable lecture or reservation overlaps.
   - Attempting to book `75` students fails ($75 > 60$), and attempting a second booking overlapping `11:30–12:30` is blocked by both the frontend Smart Availability Engine and the PostgreSQL `trg_prevent_reservation_overlap` trigger.

4. **Handling Missing Room (`#`) & Special Entries:**
   - Entries marked `#` (e.g., Div D Wed `09:00–10:00` `ECH #`) and Div E Wed `09:00–10:00` `LAUC` (blank room) are stored as `PENDING_REVIEW` (`UNASSIGNED_ROOM`) without guessing a room.
   - `Lunch` (15 records), `Free` (2 records), and `Empowerment Hour` (3 records) are stored as non-classroom schedule entries and never falsely prove that a room is vacant.

---

### Simulation

The project is implemented as a full-stack web simulation and production-ready platform (`React 18`, `TypeScript`, `Vite`, `Tailwind CSS`, and `Supabase PostgreSQL` with Row Level Security & Realtime):

1. **Master Timetable Extraction (`ETC_Timetable_Div_D_E_F.pdf`):**
   - Extracted **128 records** across Divisions D (42), E (44), and F (42), spanning **27 unique room codes** (`6009L` to `NEW-CC3`), **54 practical batch records**, **42 lecture records**, **20 special entries**, and **12 manual-review records**.
2. **Interactive Dashboards & Simulators:**
   - **Dashboard (`/`) & Live Floor Map (`/floor-map`):** Dynamically compute room availability across selectable college time slots (`09:00–10:00` through `15:10–16:10`), displaying Scheduled/Occupied, CR-Confirmed Vacant, and Unverified rooms.
   - **CR Portal (`/cr-portal`) & Sidebar Demo Simulator:** Allows authorized CRs for Divisions D, E, and F to submit live `VACANT` / `OCCUPIED` updates and simulate time progression (`+30m`, `+65m`, `+125m Lab`) to observe 60-minute classroom and 120-minute lab expiry in real time.
   - **Admin Import & Review (`/import-review`) & CSV Importer:** Enables administrators to inspect warnings, edit/assign missing rooms, detect duplicates/overlaps, and commit validated records.
3. **Automated Verification:**
   - Executed `npm test` covering **28 unit and integration test cases** (Div D/E/F extraction, batch splitting, `#` review preservation, Free/Lunch rules, overlap/duplicate detection, 59m/60m/61m & 90m/120m/121m expiry, capacity limits, and future-slot checks) — **28 / 28 passed**.
   - Production build (`npm run build`: `tsc && vite build`) succeeded with zero errors.

---

### Self-Evaluation
- **Strengths Achieved:**
  - Successfully integrated the real E&TC First Year (Divisions D, E, F) master timetable without fabricating missing rooms or metadata.
  - Enforced strict distinction between *scheduled timetable occupancy* and *CR-verified live vacancy*, preserving the 60-minute classroom and 120-minute lab expiry thresholds.
  - Passed all 28 automated tests, production TypeScript/Vite build, and live browser end-to-end testing across all pages with zero console errors.
- **Pending Institutional Inputs:**
  - Confirming classroom numbers for the 12 `#` / blank-room entries in the master timetable.
  - Verifying exact building, floor, room type, and AV/AC facilities for the 27 room codes, along with full subject titles, faculty emails, and live Supabase CR account provisioning.

---

### Real Life Applications
1. **Extra & Makeup Lecture Scheduling:** Enables faculty to instantly locate verified vacant classrooms of sufficient seating capacity (`60` seats) without clashing with regular classes or practical batches.
2. **Departmental Space Utilization Analytics:** Helps HODs and academic coordinators monitor actual room usage versus scheduled timetable occupancy across divisions.
3. **Eliminating Manual Coordination Overhead:** Replaces WhatsApp/verbal inquiries with CR-signed, time-bounded (`60m` / `120m`) live occupancy telemetry and database-enforced reservation locking.
4. **Campus-Wide Timetable Digitization & Conflict Auditing:** Detects cross-division room overlaps, duplicate entries, and unassigned (`#`) slots before semester commencement.

---

### References
1. PCCOE Department of AS&H — *E&TC First Year Master Time Table (Divisions D, E, F), Semester I, AY 2026–27, W.E.F. 28/09/2026* (`ETC_Timetable_Div_D_E_F.pdf`).
2. Strang, G. *Introduction to Linear Algebra* (Matrices, Vector Constraints, and Scheduling Systems).
3. Thomas, G. B., Weir, M. D., & Hass, J. *Thomas' Calculus* (Univariate Functions, Piecewise Continuity, and Rate of Change).
4. React 18, TypeScript, Tailwind CSS, and Supabase PostgreSQL Row Level Security Documentation.

---

### Contributor

| Name | Roll Number | Role | Contribution |
| :--- | :--- | :--- | :--- |
| Nishant Suryawanshi | 126B1E036 | **Team Leader** | System architecture, mathematical modeling, timetable integration, availability logic, CR updates, timetable-based availability logic, 60 min status update expiry for CR and 120 min status expiry for Labs |
| Yatish Fegade | 126B1E048 | Member | Database schema design, Supabase integration, validation triggers, and security rules |
| Ayaan Shah | 126B1E030 | Member | Timetable data extraction, CSV/Admin review workflow, end-to-end testing, and converted college timetable into simple project-readable format |
| Nikhilesh Salunkhe | 126B1E044 | Member | Helped in data collection from college (Excel format timetable) |

---

### Feedback

&nbsp;

&nbsp;

&nbsp;

*(Signature of Faculty / Evaluator)*
