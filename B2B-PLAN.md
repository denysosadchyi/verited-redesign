# VeritEd Institutional (B2B): screen plan

Source: `.orca/drops/Updated VeritEd Institutional Product Design plus FERPA section Sep2026.docx`.
Scope is the P0 MVP. Principle: VeritEd owns staffing, tutors opt in, and access follows the active assignment (FERPA).

## New role: Ops (VeritEd Program Manager), `replica/ops/`
It uses its own shell part (`dash-sidebar-ops`), built the same way as the tutor shell.

| # | Page | What it shows | Spec |
|---|------|---------------|------|
| 1 | `ops/dashboard.html` | Program Health across contracts: roster, staffing, sessions, dosage, documentation, assessment; alert feed | 15, 19 |
| 2 | `ops/organizations.html` | Organizations list (type), Organization → Sites → Programs hierarchy | 1 |
| 3 | `ops/program-new.html` | Program setup wizard: basics, model (1:1/group, size, duration, frequency, dosage), tutor requirements, assessment, **Student Data & Privacy**, recording, approval mode | 2, 17, F5, F6 |
| 4 | `ops/program.html` | Program detail with tabs: Overview (health), Roster, Groups, Assignments, Sessions, Assessments, Reports, Privacy | 2, 13, 19 |
| 5 | `ops/roster-import.html` | CSV upload → field mapping (required/optional) → validation errors → enroll | 3, F4 |
| 6 | `ops/groups.html` | Students → compatible groups / 1:1 → Assignment Need | 4 |
| 7 | `ops/opportunity.html` | Tutor Opportunity: eligibility filter funnel, tutor table (Eligible/Available/Interested/Capacity/Status), select tutor | 5, 6, 7 |
| 8 | `ops/assignment.html` | Assignment #1047: record, tutor history (reassignment), generated sessions, who has access | 9, 10, 16, F2 |
| 9 | `ops/student.html` | Institutional student: dosage planned/actual, attendance, assessments B/I/P, session records | 13, 14 |
| 10 | `ops/alerts.html` | Exceptions queue (8 alert types) | 15 |
| 11 | `ops/reports.html` | Monthly / Final Outcomes report + CSV/Excel export | 20 |
| 12 | `ops/tutors.html` | Tutor institutional qualification profile (two layers, eligibility badges) | 18 |
| 13 | `ops/audit-log.html` | Audit log (who viewed/exported/changed what) | F7 |
| 14 | `ops/program-close.html` | Program closure: export, access revoked, retention, scheduled deletion | F11 |
| 15 | `ops/users.html` | RBAC: roles + granular permissions | F3 |

## Tutor side (existing tutor shell)
| # | Page | What it shows | Spec |
|---|------|---------------|------|
| 16 | `tutor/opportunities.html` | Opportunity cards without student PII → Interested & Available / Decline; "You've been selected" → Accept / Decline | 5, 6, 8, F1 |
| 17 | `tutor/assignment.html` | Active assignment: students (minimum info), schedule, prior session notes after reassignment | 9, 11, F2 |
| 18 | `tutor/session-record.html` | Required post-session record (60–90 s form) | 12 |
| + | `tutor/dashboard.html` | "Today's Institutional Sessions" block | 11 |

## Learner side
Institutional session in the learner dashboard: no search, checkout or payment (spec 11). A state on the existing dashboard.

## Order (waves)
1. Ops shell + dashboard (1), alerts (10). Shared stat/health components.
2. Program setup (3), program detail (4), roster import (5), groups (6).
3. Opportunity (7), assignment (8), tutor opportunities/assignment/session record (16–18).
4. Student (9), reports (11), tutors (12), organizations (2).
5. Privacy/security: audit log (13), users/RBAC (15), program close (14).
