import type { Role, User } from "./types";

export type Permission =
  | "dashboard.view"
  | "admissions.view"
  | "admissions.manage"
  | "students.view"
  | "students.edit"
  | "students.contact"
  | "programs.manage"
  | "timetable.view"
  | "timetable.manage"
  | "attendance.view"
  | "attendance.record"
  | "learning.view"
  | "learning.manage"
  | "grades.view"
  | "grades.record"
  | "finance.view"
  | "finance.manage"
  | "support.view"
  | "support.manage"
  | "support.confidential"
  | "reports.view"
  | "comms.view"
  | "audit.view"
  | "ai.runs.view"
  | "ai.approve"
  | "settings.manage"
  | "demo.reset";

const ALL_STAFF: Role[] = ["admin", "admissions", "coordinator", "lecturer", "finance", "counsellor"];

export const MATRIX: Record<Permission, Role[]> = {
  "dashboard.view": ALL_STAFF,
  "admissions.view": ["admin", "admissions", "coordinator"],
  "admissions.manage": ["admin", "admissions"],
  "students.view": ALL_STAFF,
  "students.edit": ["admin", "coordinator"],
  "students.contact": ["admin", "admissions", "coordinator", "lecturer", "finance", "counsellor"],
  "programs.manage": ["admin", "coordinator"],
  "timetable.view": ALL_STAFF,
  "timetable.manage": ["admin", "coordinator"],
  "attendance.view": ["admin", "coordinator", "lecturer", "counsellor"],
  "attendance.record": ["coordinator", "lecturer"],
  "learning.view": ["admin", "coordinator", "lecturer"],
  "learning.manage": ["coordinator", "lecturer"],
  "grades.view": ["admin", "coordinator", "lecturer"],
  "grades.record": ["coordinator", "lecturer"],
  "finance.view": ["admin", "finance"],
  "finance.manage": ["finance"],
  "support.view": ["admin", "coordinator", "counsellor", "finance", "admissions"],
  "support.manage": ["coordinator", "counsellor", "finance", "admissions"],
  "support.confidential": ["counsellor"],
  "reports.view": ["admin", "coordinator", "admissions", "finance"],
  "comms.view": ["admin", "admissions", "coordinator", "finance", "counsellor"],
  "audit.view": ["admin"],
  "ai.runs.view": ["admin", "coordinator"],
  "ai.approve": ["admin", "coordinator", "admissions", "lecturer", "finance", "counsellor"],
  "settings.manage": ["admin"],
  "demo.reset": ["admin"],
};

export function can(user: Pick<User, "role"> | null | undefined, perm: Permission): boolean {
  return Boolean(user && MATRIX[perm].includes(user.role));
}

export class PermissionError extends Error {
  constructor(public perm: Permission) {
    super(`Permission denied: ${perm}`);
    this.name = "PermissionError";
  }
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Institution administrator",
  admissions: "Admissions officer",
  coordinator: "Academic coordinator",
  lecturer: "Lecturer",
  student: "Student",
  guardian: "Parent / guardian",
  finance: "Finance officer",
  counsellor: "Student support",
};

export const ROLE_HOME: Record<Role, string> = {
  admin: "/console",
  admissions: "/console/admissions",
  coordinator: "/console",
  lecturer: "/console/attendance",
  finance: "/console/finance",
  counsellor: "/console/support",
  student: "/portal",
  guardian: "/guardian",
};
