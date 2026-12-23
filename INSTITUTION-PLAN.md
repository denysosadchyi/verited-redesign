# Institutions: delivery plan (design-only prototype)

All stages run to the end without questions. Open client decisions are settled by the defaults below and can be reversed later. The only step that needs the user is publishing (push to main = production).

## Defaults
- Institution workspace: designed now, a P1 item in the client's spec. Reports from VeritEd stay the P0 answer.
- Institution enrolls and discharges its own students within contracted seats. VeritEd places them in groups and staffs tutors.
- Parents see school schedule and attendance only if the program allows it (off by default).
- A learner attaches the school to an existing account with a school code. The school never learns about private tutoring.
- Export for the institution: District Admin and the data & privacy contact only, always logged. School Admin: no export.
- Only a VeritEd Super Admin invites an institution, and only after the DPA is signed. MFA is required.
- One term everywhere: "Discharged" (replaces "Withdrawn").

## Stages and file ownership (run in parallel, one worktree each)
| Stage | Result | Files |
|---|---|---|
| A. Students in Admin | Add one student; discharge; re-enroll; Discharged status and filter; audit entries; privacy settings (institution access, parent visibility) | `ops/student`, `program`, `program-new`, `roster-import`, `program-close`, `reports`, `audit-log`; parts `modal-enroll-student`, `modal-discharge-student` |
| B. Private + school learner | School code; school sessions in calendar and bookings; parent view; after discharge | `learner/*`, `parent/*` |
| C. Invitation | Invite from an organization, statuses, email, accept, expired, MFA | `ops/organizations`, `ops/users`, `auth/*` |
| D. Institution workspace | Shell, program (overview, students, reports, approvals), student, team, roster upload | `institution/*`; parts `dash-sidebar-inst`, `dash-topbar-inst` |
| E. Finish | Merge, prototype menu, link check, gates, review, commit | `nav.html`, shared layer |

## Shared cast
ABC Unified School District, program "Grade 8 Math Intervention" (Fall 2026, Oct 6 – Dec 17, 45 contracted seats, 40 used; Lincoln MS 22, Roosevelt MS 18). Maria Gonzalez: District Admin. James Chen: School Admin, Lincoln MS. Kevin Tran: data & privacy contact. Dana Wright: VeritEd Program Manager. Jordan Park: VeritEd Super Admin. Student Maya Chen, S-1001, group M8-04, tutor Michael R. Today: Dec 9, 2026.
