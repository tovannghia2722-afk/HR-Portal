# Manager reporting-line RLS review

Date: 2026-12-22. Evidence: read-only catalog and aggregate metadata inspection; no employee names or profile values were read.

## Confirmed schema mismatch

- `profiles.role` has a CHECK constraint allowing only `hr` and `nv`.
- The live `hr_is_manager_of(uuid)` helper returns true only when the caller's role is one of `manager`, `trưởng phòng`, or `truong_phong`, and the target employee is in the same department.
- Therefore the helper cannot identify any manager under the current role constraint. It is referenced by SELECT/UPDATE policies for attendance, leaves, overtime records, profiles, salary advances, shift assignments and training enrollments.
- The live aggregate snapshot showed 58 profiles, 0 profiles with manager_id, and no index on `profiles.manager_id`. No names or row-level data were queried.
- The HR profile editor exposes a direct-manager selector backed by `profiles.manager_id`; the approval RPC also builds its chain from `manager_id`.

## Proposed additive remediation

`16_manager_reporting_line_read_policies.sql`:
- Adds a btree index on `profiles.manager_id`.
- Adds `hr_is_manager_of_v2(uuid)`, SECURITY DEFINER with empty search_path, using a recursive reporting-line CTE based on `manager_id`.
- Uses `UNION` rather than `UNION ALL` to terminate even if an accidental reporting cycle exists.
- Revokes PUBLIC/anon EXECUTE and grants authenticated/service_role.
- Adds SELECT-only manager reporting-line policies to attendance, leaves, overtime_records, profiles, salary_advances, shift_assignments and training_enrollments.
- Preserves all existing policies and the old helper.
- Does not add manager UPDATE/INSERT/DELETE rights. Approval writes need dedicated field-scoped RPCs.

## Required non-production tests

1. Synthetic manager with a direct report can read the direct report's permitted profile/attendance/leave/overtime/advance/shift/training rows.
2. Manager can read indirect reports in the hierarchy.
3. Unrelated employee cannot read those rows.
4. Employee self-read and HR access remain unchanged.
5. Anon cannot execute the helper or read these rows.
6. A reporting cycle does not recurse indefinitely.
7. Managers still cannot update leave status, overtime approval or salary-advance approval via direct table writes.
8. When HR populates manager_id, the app's team views load correctly; empty manager_id currently means no manager gains additional visibility.

This is a draft. No SQL was executed and no employee rows were modified.
