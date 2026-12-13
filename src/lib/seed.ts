// Deterministic synthetic dataset. Same seed → same world (names, ids, records);
// dates are laid out relative to the day the demo is reset so it always looks current.
// All people, organisations and transactions are fictional.

import type {
  Application,
  ApplicationDocument,
  ApplicationStatus,
  Appointment,
  Assessment,
  Assignment,
  AttendanceRecord,
  AttendanceStatus,
  AuditEvent,
  Cohort,
  Course,
  DemoState,
  DocType,
  Enrollment,
  FeePlan,
  Grade,
  Guardian,
  Invoice,
  LearningResource,
  Notification,
  Payment,
  Program,
  Role,
  Room,
  Student,
  Submission,
  SupportCase,
  TimetableSlot,
  User,
} from "./types";
import { addDays, isoDate, rng, startOfWeek, uuid } from "./util";
import { alternativesFor, buildInvoices } from "./rules";

export const STATE_VERSION = 3;
export const SEED = 20261213;
export const WORKSPACE = "ws-aster-ridge-demo";

const FIRST = ["Aarav", "Maya", "Jordan", "Lina", "Noah", "Zara", "Ethan", "Amelia", "Kofi", "Isla", "Mateo", "Sana", "Lucas", "Nia", "Oliver", "Leila", "Arjun", "Chloe", "Daniel", "Yara", "Felix", "Hana", "Samuel", "Ivy", "Rohan", "Elena", "Theo", "Mira", "Adam", "Freya", "Kai", "Anaya", "Leo", "Rosa", "Omar", "Tara", "Hugo", "Esme", "Ravi", "Jade", "Ibrahim", "Ana", "Max", "Priya", "Luca", "Aisha", "Finn", "Clara", "Zain", "Ruby"] as const;
const LAST = ["Fernandes", "Pike", "Okoro", "Lindqvist", "Haddad", "Mensah", "Costa", "Novak", "Tanaka", "Reyes", "Byrne", "Kapoor", "Silva", "Moreau", "Adeyemi", "Kowalski", "Hassan", "Petrov", "Sato", "Quinn", "Varga", "Duarte", "Ellison", "Rahman", "Castillo", "Ito", "Murray", "Nair", "Ortiz", "Zhou", "Blake", "Iqbal", "Fischer", "Lopez", "Mwangi", "Shah"] as const;
const SCHOOLS = ["Harbourview Secondary", "Westmoor High School", "Cedar Valley Academy", "Riverside Grammar", "Kingsgate College", "Maple Court School", "Summit International School", "Old Mill High"] as const;

export function createSeed(now = new Date()): DemoState {
  const r = rng(SEED);
  const id = () => uuid(r);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const stamp = (d: Date) => d.toISOString();
  const base = (created: Date = addDays(today, -120)) => ({ id: id(), workspaceId: WORKSPACE, createdAt: stamp(created), updatedAt: stamp(created), deletedAt: null });

  /* ── Staff & personas ── */
  const mkUser = (name: string, role: Role, title: string, hue: number, extra: Partial<User> = {}): User => ({
    ...base(),
    name,
    role,
    title,
    hue,
    email: `${name.toLowerCase().replace(/^dr\.\s*/, "").replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@asterridge.example`,
    ...extra,
  });
  const admin = mkUser("Dana Whitfield", "admin", "Institution administrator", 218);
  const admissionsOfficer = mkUser("Leah Okafor", "admissions", "Admissions officer", 12);
  const coordinator = mkUser("Marcus Feld", "coordinator", "Academic coordinator", 160);
  const finance = mkUser("Owen Hartley", "finance", "Finance officer", 38);
  const counsellor = mkUser("Grace Nakamura", "counsellor", "Student counsellor", 280);
  const lecturers = [
    mkUser("Dr. Priya Raman", "lecturer", "Senior lecturer · Computing", 340),
    mkUser("Dr. Kenji Mori", "lecturer", "Lecturer · Computing", 200),
    mkUser("Dr. Tomás Alvarez", "lecturer", "Lecturer · Data", 100),
    mkUser("Hannah Brooks", "lecturer", "Lecturer · Business", 25),
    mkUser("Amara Diallo", "lecturer", "Lecturer · Business & Health", 300),
    mkUser("Dr. Sofia Lind", "lecturer", "Lecturer · Health & Statistics", 180),
    mkUser("Jonas Weber", "lecturer", "Lecturer · Design", 50),
  ];
  const [raman, mori, alvarez, brooks, diallo, lind, weber] = lecturers;

  /* ── Rooms ── */
  const room = (name: string, building: string, capacity: number, kind: Room["kind"]): Room => ({ ...base(), name, building, capacity, kind });
  const rooms: Room[] = [
    room("Hall A", "Main building", 120, "Lecture hall"),
    room("Hall B", "Main building", 80, "Lecture hall"),
    room("Lab 1", "Innovation wing", 30, "Lab"),
    room("Lab 2", "Innovation wing", 30, "Lab"),
    room("Lab 3", "Innovation wing", 24, "Lab"),
    room("Seminar 1", "Library", 20, "Seminar room"),
    room("Seminar 2", "Library", 20, "Seminar room"),
    room("Room 204", "Main building", 40, "Seminar room"),
    room("Studio 1", "Design house", 18, "Studio"),
    room("Clinical Skills Lab", "Health centre", 16, "Lab"),
  ];
  const R = Object.fromEntries(rooms.map((x) => [x.name, x])) as Record<string, Room>;

  /* ── Programs ── */
  const intakeLabel = `${today.toLocaleDateString("en-GB", { month: "long" })} ${today.getFullYear()} rolling intake`;
  const prog = (p: Omit<Program, "id" | "workspaceId" | "createdAt" | "updatedAt" | "deletedAt" | "intake">): Program => ({ ...base(addDays(today, -400)), intake: intakeLabel, ...p });
  const programs: Program[] = [
    prog({
      code: "BSC-CS",
      name: "BSc (Hons) Computer Science",
      level: "Undergraduate",
      faculty: "School of Computing",
      durationMonths: 36,
      mode: "On campus",
      seats: 40,
      minGrade: 65,
      requiredDocs: ["Transcript", "ID document", "Personal statement", "Reference letter"],
      requirements: ["Secondary school completion with an average of 65% or higher", "Mathematics at a passing grade in final secondary year", "One academic reference"],
      summary: "Software engineering, algorithms, data systems and applied AI, taught through studio projects with industry partners.",
      careers: ["Software engineer", "Data engineer", "Cloud developer", "ML engineer"],
      accent: "#3E63DD",
    }),
    prog({
      code: "BBA",
      name: "Bachelor of Business Administration",
      level: "Undergraduate",
      faculty: "School of Business",
      durationMonths: 36,
      mode: "Blended",
      seats: 50,
      minGrade: 55,
      requiredDocs: ["Transcript", "ID document", "Personal statement"],
      requirements: ["Secondary school completion with an average of 55% or higher", "Personal statement describing career goals"],
      summary: "Management, finance, marketing and operations, with a live consultancy project in the final year.",
      careers: ["Business analyst", "Operations manager", "Marketing executive", "Entrepreneur"],
      accent: "#E5734A",
    }),
    prog({
      code: "DIP-DA",
      name: "Diploma in Data Analytics",
      level: "Diploma",
      faculty: "School of Computing",
      durationMonths: 12,
      mode: "Blended",
      seats: 30,
      minGrade: 50,
      requiredDocs: ["Transcript", "ID document"],
      requirements: ["Secondary school completion with an average of 50% or higher", "Comfort with basic algebra"],
      summary: "Practical statistics, spreadsheets, SQL and dashboards for people moving into data-driven roles.",
      careers: ["Data analyst", "Reporting analyst", "BI developer"],
      accent: "#0E9F8E",
    }),
    prog({
      code: "BSC-NUR",
      name: "BSc Nursing",
      level: "Undergraduate",
      faculty: "School of Health",
      durationMonths: 48,
      mode: "On campus",
      seats: 24,
      minGrade: 70,
      requiredDocs: ["Transcript", "ID document", "Personal statement", "Reference letter", "English proficiency"],
      requirements: ["Secondary school completion with an average of 70% or higher", "Biology or chemistry in final secondary year", "English proficiency evidence", "Clinical placement health clearance before year 1 placements"],
      summary: "Evidence-based nursing practice with supervised clinical placements from the first year.",
      careers: ["Registered nurse", "Community health nurse", "Clinical educator"],
      accent: "#D6457A",
    }),
    prog({
      code: "DIP-GD",
      name: "Diploma in Graphic Design",
      level: "Diploma",
      faculty: "School of Design",
      durationMonths: 18,
      mode: "On campus",
      seats: 20,
      minGrade: 50,
      requiredDocs: ["Transcript", "ID document", "Portfolio"],
      requirements: ["Secondary school completion with an average of 50% or higher", "Portfolio of 8–12 pieces of creative work"],
      summary: "Typography, layout, branding and digital illustration in a studio-based programme.",
      careers: ["Graphic designer", "Brand designer", "Digital illustrator"],
      accent: "#9B5DE5",
    }),
    prog({
      code: "MSC-AI",
      name: "MSc Artificial Intelligence",
      level: "Postgraduate",
      faculty: "School of Computing",
      durationMonths: 12,
      mode: "Blended",
      seats: 25,
      minGrade: 60,
      requiredDocs: ["Transcript", "ID document", "Personal statement", "Reference letter"],
      requirements: ["Bachelor's degree in a quantitative field with an average of 60% or higher", "Programming experience in Python", "Two references, one academic"],
      summary: "Machine learning, deep learning and responsible AI, with a supervised research project.",
      careers: ["ML engineer", "AI product specialist", "Research engineer"],
      accent: "#F59E0B",
    }),
  ];
  const [pCS, pBBA, pDA, pNUR, pGD, pAI] = programs;

  /* ── Courses ── */
  const course = (programId: string, code: string, title: string, lecturerId: string, credits: number, summary: string, modules: string[]): Course => ({
    ...base(addDays(today, -300)),
    programId,
    code,
    title,
    credits,
    lecturerId,
    summary,
    modules: modules.map((t, i) => ({ title: t, week: i * 2 + 1 })),
  });
  const courses: Course[] = [
    course(pCS.id, "CS101", "Programming Fundamentals", raman.id, 15, "Problem solving and programming in Python: variables, control flow, functions and debugging.", ["Variables & data types", "Control flow", "Functions & scope", "Lists & dictionaries", "Debugging & testing", "Mini project"]),
    course(pCS.id, "CS120", "Data Structures & Algorithms", mori.id, 15, "Arrays, linked lists, stacks, queues, trees and the cost of algorithms.", ["Complexity & Big-O", "Linked structures", "Stacks & queues", "Trees", "Sorting", "Searching"]),
    course(pCS.id, "CS140", "Database Systems", alvarez.id, 15, "Relational modelling, SQL and transactions.", ["Relational model", "SQL basics", "Joins", "Normalisation", "Transactions", "Indexing"]),
    course(pBBA.id, "BUS101", "Principles of Management", brooks.id, 15, "How organisations plan, organise, lead and control.", ["What managers do", "Planning", "Organising", "Leading teams", "Control", "Case review"]),
    course(pBBA.id, "BUS110", "Financial Accounting", brooks.id, 15, "Recording transactions and reading financial statements.", ["Accounting equation", "Double entry", "Income statement", "Balance sheet", "Cash flow", "Ratios"]),
    course(pBBA.id, "BUS130", "Marketing Fundamentals", diallo.id, 15, "Customers, segmentation, positioning and the marketing mix.", ["Customer value", "Segmentation", "Positioning", "Product & price", "Promotion", "Campaign plan"]),
    course(pDA.id, "DA101", "Statistics for Analytics", lind.id, 10, "Descriptive statistics, distributions and hypothesis testing for business data.", ["Describing data", "Distributions", "Sampling", "Hypothesis tests", "Correlation", "Regression"]),
    course(pDA.id, "DA110", "Data Visualisation & Dashboards", alvarez.id, 10, "Choosing charts and building dashboards people can act on.", ["Chart choice", "Colour & clarity", "Dashboards", "Storytelling", "Tools", "Capstone"]),
    course(pNUR.id, "NUR101", "Anatomy & Physiology", lind.id, 20, "Body systems and how they work together.", ["Cells & tissues", "Cardiovascular", "Respiratory", "Nervous system", "Renal", "Integration"]),
    course(pNUR.id, "NUR110", "Foundations of Nursing Practice", diallo.id, 20, "Person-centred care, safety and clinical skills.", ["Person-centred care", "Infection control", "Vital signs", "Documentation", "Medication safety", "Simulation"]),
    course(pGD.id, "GD101", "Typography & Layout", weber.id, 15, "Type, grids and hierarchy across print and screen.", ["Anatomy of type", "Pairing", "Grids", "Hierarchy", "Editorial layout", "Portfolio piece"]),
    course(pGD.id, "GD110", "Digital Illustration", weber.id, 15, "Vector and raster illustration for brands and editorial.", ["Shape language", "Vector tools", "Colour", "Texture", "Characters", "Series"]),
    course(pAI.id, "AI501", "Machine Learning", mori.id, 15, "Supervised and unsupervised learning, evaluation and model selection.", ["Learning problems", "Linear models", "Trees & ensembles", "Evaluation", "Clustering", "Project"]),
    course(pAI.id, "AI510", "Responsible AI & Ethics", raman.id, 15, "Fairness, transparency, privacy and human oversight in AI systems.", ["Why it matters", "Fairness", "Transparency", "Privacy", "Human oversight", "Policy review"]),
  ];
  const C = Object.fromEntries(courses.map((c) => [c.code, c])) as Record<string, Course>;

  /* ── Approved learning materials (the learning assistant may only cite these) ── */
  const res = (code: string, title: string, kind: LearningResource["kind"], body: string, approved = true): LearningResource => ({ ...base(addDays(today, -60)), courseId: C[code].id, title, kind, approved, body });
  const resources: LearningResource[] = [
    res("CS101", "Week 1 notes — Variables and data types", "Notes", "A variable is a name that refers to a value. In Python you create one by assignment, for example count = 3. Python is dynamically typed: the type belongs to the value, not the name, so the same name can later refer to a string. The core built-in types are int (whole numbers), float (decimals), str (text), bool (True or False) and None (no value). Use type(x) to check a value's type. Converting between types is explicit: int('42') turns text into a number, str(42) turns a number into text. Dividing with / always gives a float; use // for whole-number division and % for the remainder. Name variables in lower_snake_case and choose names that explain the meaning, such as total_marks rather than t."),
    res("CS101", "Week 3 notes — Control flow: if, for and while", "Notes", "Control flow decides which lines run. An if statement runs a block only when its condition is True; elif adds further conditions and else handles everything left. Conditions use comparison operators (==, !=, <, >, <=, >=) and can be combined with and, or and not. A for loop repeats a block once for each item in a sequence, for example for name in names. range(5) produces 0 to 4, so for i in range(5) runs five times. A while loop repeats as long as its condition stays True, so make sure something inside the loop changes the condition or the loop never ends. break leaves a loop early; continue skips to the next iteration. Indentation (four spaces) defines which lines belong to each block."),
    res("CS101", "Week 5 notes — Functions and scope", "Notes", "A function packages steps you want to reuse. Define one with def, give it parameters, and use return to send a value back: def area(width, height): return width * height. Calling area(3, 4) returns 12. A function without a return statement returns None. Variables created inside a function are local: they exist only while the function runs and are invisible outside it. This is called scope. Pass values in through parameters and get results out with return, rather than relying on global variables. Default parameter values make arguments optional, for example def greet(name, greeting='Hello'). Small functions that do one thing are easier to test and debug."),
    res("CS101", "Week 9 notes — Debugging and testing", "Notes", "Debugging is the process of finding why a program behaves differently from what you expect. Read the error message from the bottom up: the last line names the error type (such as TypeError or IndexError) and the line number shows where Python noticed it. Reproduce the problem with the smallest input you can. Print intermediate values, or use a debugger to step through line by line. Common causes are off-by-one errors in loops, using = instead of ==, and mixing types such as adding a number to a string. A test is code that checks your code: assert add(2, 3) == 5 fails loudly if add is wrong. Write a test for each bug you fix so it cannot come back unnoticed."),
    res("CS101", "Draft — Week 11 recursion notes (not yet reviewed)", "Notes", "Draft material that has not been approved by the course lead.", false),
    res("CS120", "Big-O notation explained", "Notes", "Big-O notation describes how the running time or memory of an algorithm grows as the input size n grows, ignoring constant factors. O(1) is constant time, such as reading an item from an array by index. O(n) is linear, such as scanning a list once. O(n log n) is typical of efficient sorting such as merge sort. O(n^2) appears with nested loops over the same data, such as simple bubble sort. When comparing algorithms, focus on the dominant term for large n: 3n^2 + 10n is O(n^2)."),
    res("CS140", "Joins in SQL", "Slides", "A join combines rows from two tables using a related column. INNER JOIN returns only rows with a match in both tables. LEFT JOIN returns every row from the left table and the matching rows from the right, filling missing values with NULL. Join on keys, for example students.cohort_id = cohorts.id. Always check the row count after a join: an unexpected increase usually means the join condition matches more than one row."),
    res("BUS110", "The accounting equation", "Notes", "Every transaction keeps the accounting equation in balance: Assets = Liabilities + Equity. Buying equipment with cash swaps one asset for another. Taking a bank loan increases assets (cash) and liabilities (the loan) by the same amount. Profit increases equity. Double-entry bookkeeping records each transaction as a debit in one account and an equal credit in another, so the books always balance."),
    res("DA101", "Mean, median and spread", "Notes", "The mean is the sum of values divided by their count; it is pulled by extreme values. The median is the middle value when data is sorted and is more robust to outliers. Spread describes how far values sit from the centre: the range is max minus min, and the standard deviation measures typical distance from the mean. Report the median and interquartile range for skewed data such as incomes or delivery times."),
    res("NUR110", "Infection prevention basics", "Notes", "Hand hygiene is the single most important infection-control measure. Clean hands before and after patient contact, before clean or aseptic procedures, after exposure to body fluids and after touching patient surroundings. Use alcohol-based rub when hands are not visibly soiled; wash with soap and water when they are. Personal protective equipment is selected by risk assessment of the task. These notes support learning only and do not replace local clinical policy."),
    res("AI510", "Human oversight in AI systems", "Reading", "Human oversight means a person can understand, monitor and, where necessary, override an AI system's output. Effective oversight needs three things: the reviewer sees the evidence behind a recommendation, has the authority and time to disagree, and the system records decisions for audit. High-stakes decisions such as admissions, grading or medical treatment should keep a qualified human as the decision maker, with AI providing structured, explainable support."),
    res("GD101", "Building a typographic hierarchy", "Notes", "Hierarchy tells the reader what to read first. Create it with size, weight, colour and space rather than many different typefaces. A common approach is one typeface family with three or four sizes on a modular scale (for example 1.25). Keep body text between 45 and 75 characters per line. Use white space to group related elements and separate unrelated ones."),
  ];

  /* ── Cohorts ── */
  const termStart = startOfWeek(addDays(today, -70));
  const nextStart = startOfWeek(addDays(today, 7));
  const advisorFor: Record<string, User> = { [pCS.id]: raman, [pBBA.id]: brooks, [pDA.id]: alvarez, [pNUR.id]: lind, [pGD.id]: weber, [pAI.id]: mori };
  const cohorts: Cohort[] = [];
  const currentCohort: Record<string, Cohort> = {};
  const nextCohort: Record<string, Cohort> = {};
  for (const p of programs) {
    const cur: Cohort = { ...base(addDays(termStart, -30)), programId: p.id, name: `${p.code} · Autumn ${termStart.getFullYear()}`, startDate: isoDate(termStart), advisorId: advisorFor[p.id].id };
    const nxt: Cohort = { ...base(addDays(today, -20)), programId: p.id, name: `${p.code} · Spring ${nextStart.getFullYear() + (nextStart.getMonth() > 6 ? 1 : 0)}`, startDate: isoDate(nextStart), advisorId: advisorFor[p.id].id };
    cohorts.push(cur, nxt);
    currentCohort[p.id] = cur;
    nextCohort[p.id] = nxt;
  }

  /* ── Students & guardians ── */
  const students: Student[] = [];
  const guardians: Guardian[] = [];
  const enrollments: Enrollment[] = [];
  const propensity = new Map<string, { attend: number; ability: number; diligence: number }>();
  let studentSeq = 1;
  const usedNames = new Set<string>();
  const freshName = (): [string, string] => {
    for (;;) {
      const f = r.pick(FIRST);
      const l = r.pick(LAST);
      if (!usedNames.has(f + l)) {
        usedNames.add(f + l);
        return [f, l];
      }
    }
  };

  const addStudent = (p: Program, cohort: Cohort, opts: { first?: string; last?: string; status?: Student["status"]; attend?: number; ability?: number; diligence?: number; scholarship?: number; guardian?: boolean } = {}) => {
    const [f0, l0] = opts.first && opts.last ? [opts.first, opts.last] : freshName();
    usedNames.add(f0 + l0);
    const isPg = p.level === "Postgraduate";
    const age = isPg ? r.int(22, 31) : r.int(18, 21);
    const s: Student = {
      ...base(new Date(cohort.startDate)),
      studentNo: `AR${String(new Date(cohort.startDate).getFullYear()).slice(2)}-${String(studentSeq++).padStart(4, "0")}`,
      firstName: f0,
      lastName: l0,
      email: `${f0}.${l0}`.toLowerCase() + "@student.asterridge.example",
      phone: `+1 555 01${String(r.int(10, 99))} ${String(r.int(1000, 9999))}`,
      dob: isoDate(addDays(today, -age * 365 - r.int(0, 300))),
      programId: p.id,
      cohortId: cohort.id,
      status: opts.status ?? "Active",
      enrolledAt: cohort.startDate,
      guardianIds: [],
      hue: r.int(0, 359),
      scholarship: opts.scholarship ?? (r.chance(0.15) ? r.pick([10, 15, 25]) : 0),
      history: isPg
        ? [{ year: String(today.getFullYear() - 1), detail: `BSc graduate, ${r.pick(["Computer Science", "Mathematics", "Physics", "Economics"])} (${r.int(62, 84)}%)` }]
        : [{ year: String(today.getFullYear() - 1), detail: `Secondary completion, ${r.pick(SCHOOLS)} (${r.int(p.minGrade, 92)}%)` }],
    };
    students.push(s);
    propensity.set(s.id, { attend: opts.attend ?? 0.9 + r.next() * 0.09, ability: opts.ability ?? 0.55 + r.next() * 0.38, diligence: opts.diligence ?? 0.85 + r.next() * 0.14 });
    if (opts.guardian ?? !isPg) {
      const g: Guardian = {
        ...base(new Date(cohort.startDate)),
        firstName: r.pick(["Elena", "Daniel", "Grace", "Samuel", "Nadia", "Victor", "Ruth", "Paul", "Irene", "Joseph", "Mariam", "Henry"]),
        lastName: l0,
        relation: r.pick(["Mother", "Father", "Guardian"] as const),
        email: "",
        phone: `+1 555 02${String(r.int(10, 99))} ${String(r.int(1000, 9999))}`,
        studentIds: [s.id],
        notify: true,
      };
      g.email = `${g.firstName}.${g.lastName}`.toLowerCase() + "@mail.example";
      guardians.push(g);
      s.guardianIds.push(g.id);
    }
    enrollments.push({ ...base(new Date(cohort.startDate)), studentId: s.id, programId: p.id, cohortId: cohort.id, startDate: cohort.startDate, status: s.status === "Active" ? "Active" : s.status === "On leave" ? "Deferred" : "Withdrawn", applicationId: null });
    return s;
  };

  // Named personas first so the guided story is stable.
  const maya = addStudent(pCS, currentCohort[pCS.id], { first: "Maya", last: "Fernandes", attend: 0.93, ability: 0.8, diligence: 0.95, scholarship: 15 });
  const jordan = addStudent(pCS, currentCohort[pCS.id], { first: "Jordan", last: "Pike", attend: 0.66, ability: 0.45, diligence: 0.55 });
  guardians.find((g) => g.studentIds.includes(maya.id))!.firstName = "Elena";
  guardians.find((g) => g.studentIds.includes(maya.id))!.relation = "Mother";
  guardians.find((g) => g.studentIds.includes(maya.id))!.email = "elena.fernandes@mail.example";
  for (const p of programs) {
    const n = 12 - (p.id === pCS.id ? 2 : 0);
    for (let i = 0; i < n; i++) {
      const atRisk = r.chance(0.08);
      addStudent(p, currentCohort[p.id], {
        status: i === 7 && p.id === pBBA.id ? "On leave" : i === 9 && p.id === pDA.id ? "Withdrawn" : "Active",
        attend: atRisk ? 0.65 + r.next() * 0.1 : undefined,
        diligence: atRisk ? 0.6 : undefined,
      });
    }
  }

  const studentUser = mkUser("Maya Fernandes", "student", `${pCS.code} student · ${maya.studentNo}`, maya.hue, { studentId: maya.id, email: maya.email });
  const mayaGuardian = guardians.find((g) => g.studentIds.includes(maya.id))!;
  const guardianUser = mkUser("Elena Fernandes", "guardian", "Parent of Maya Fernandes", 24, { guardianId: mayaGuardian.id, email: mayaGuardian.email });
  const users: User[] = [admin, admissionsOfficer, coordinator, ...lecturers, finance, counsellor, studentUser, guardianUser];

  /* ── Timetable (conflict-free placement, then two deliberate exceptions) ── */
  const slots: TimetableSlot[] = [];
  const sizes = new Map(cohorts.map((c) => [c.id, students.filter((s) => s.cohortId === c.id && s.status === "Active").length]));
  const preferredRoom: Record<string, string[]> = {
    Lecture: ["Hall B", "Room 204", "Hall A"],
    Lab: ["Lab 1", "Lab 2", "Lab 3"],
    Tutorial: ["Seminar 1", "Seminar 2", "Room 204"],
    Studio: ["Studio 1"],
  };
  const place = (c: Course, kind: TimetableSlot["kind"], prefDay: number, prefStart: number, minutes: number, roomPref?: string) => {
    const cohort = currentCohort[c.programId];
    const draft: TimetableSlot = { ...base(addDays(termStart, -14)), courseId: c.id, cohortId: cohort.id, roomId: R[roomPref ?? preferredRoom[kind][0]].id, lecturerId: c.lecturerId, day: prefDay, start: prefStart, end: prefStart + minutes, kind };
    const allowed = rooms.filter((rm) => (roomPref ? rm.name === roomPref || rm.kind === R[roomPref].kind : preferredRoom[kind].includes(rm.name)));
    const opts = alternativesFor(draft, slots.concat(draft), allowed, sizes, 400);
    const exact = opts.find((o) => o.day === prefDay && o.start === prefStart && o.roomId === draft.roomId);
    const pick = exact ?? opts[0];
    if (pick) Object.assign(draft, { day: pick.day, start: pick.start, end: pick.start + minutes, roomId: pick.roomId });
    slots.push(draft);
    return draft;
  };
  const plan: [string, TimetableSlot["kind"], number, number, number, string?][] = [
    ["CS101", "Lecture", 0, 9 * 60, 90], ["CS101", "Lab", 2, 10 * 60, 120, "Lab 2"],
    ["CS120", "Lecture", 1, 9 * 60, 90], ["CS120", "Tutorial", 3, 14 * 60, 60],
    ["CS140", "Lecture", 0, 13 * 60, 90], ["CS140", "Lab", 3, 10 * 60, 120, "Lab 1"],
    ["BUS101", "Lecture", 0, 10 * 60, 90], ["BUS101", "Tutorial", 2, 14 * 60, 60],
    ["BUS110", "Lecture", 1, 11 * 60, 90], ["BUS110", "Tutorial", 3, 9 * 60, 60],
    ["BUS130", "Lecture", 2, 9 * 60, 90], ["BUS130", "Tutorial", 4, 10 * 60, 60],
    ["DA101", "Lecture", 1, 13 * 60, 90], ["DA101", "Lab", 3, 13 * 60, 120, "Lab 3"],
    ["DA110", "Lecture", 2, 13 * 60, 90], ["DA110", "Lab", 4, 9 * 60, 120, "Lab 3"],
    ["NUR101", "Lecture", 0, 9 * 60, 120, "Hall A"], ["NUR101", "Tutorial", 2, 11 * 60, 60],
    ["NUR110", "Lab", 1, 9 * 60, 180, "Clinical Skills Lab"], ["NUR110", "Lecture", 3, 11 * 60, 90],
    ["GD101", "Studio", 0, 13 * 60, 180, "Studio 1"], ["GD101", "Lecture", 3, 9 * 60, 60],
    ["GD110", "Studio", 2, 9 * 60, 180, "Studio 1"], ["GD110", "Tutorial", 4, 13 * 60, 60],
    ["AI501", "Lecture", 1, 17 * 60, 90, "Room 204"], ["AI501", "Lab", 3, 16 * 60, 120, "Lab 1"],
    ["AI510", "Lecture", 0, 16 * 60, 90, "Room 204"], ["AI510", "Tutorial", 2, 16 * 60, 60],
  ];
  for (const [code, kind, day, start, mins, rp] of plan) place(C[code], kind, day, start, mins, rp);

  // Exception 1: DA110 lab moved into Lab 2 on Wednesday 10:00 — clashes with the CS101 lab (room double-booked).
  const cs101Lab = slots.find((s) => s.courseId === C.CS101.id && s.kind === "Lab")!;
  const da110Lab = slots.find((s) => s.courseId === C.DA110.id && s.kind === "Lab")!;
  Object.assign(da110Lab, { day: cs101Lab.day, start: cs101Lab.start + 30, end: cs101Lab.start + 150, roomId: cs101Lab.roomId });
  // Exception 2: AI501 tutorial-style lab placed while Dr. Mori teaches CS120 (lecturer clash).
  const cs120Tut = slots.find((s) => s.courseId === C.CS120.id && s.kind === "Tutorial")!;
  const ai501Lab = slots.find((s) => s.courseId === C.AI501.id && s.kind === "Lab")!;
  Object.assign(ai501Lab, { day: cs120Tut.day, start: cs120Tut.start, end: cs120Tut.start + 120 });

  /* ── Attendance history (last 5 teaching weeks) ── */
  const attendance: AttendanceRecord[] = [];
  const reasons = ["Medical appointment", "Family matter", "Transport delay", "Unwell", ""];
  const thisMonday = startOfWeek(today);
  const pendingRegister = new Set<string>([slots.find((s) => s.courseId === C.CS101.id && s.kind === "Lecture")!.id]);
  for (const slot of slots) {
    const roster = students.filter((s) => s.cohortId === slot.cohortId && s.status === "Active");
    for (let w = 5; w >= 0; w--) {
      const date = addDays(thisMonday, -7 * w + slot.day);
      if (date >= today && w === 0) continue; // not yet happened
      // The most recent past occurrence of the CS101 lecture is left for the lecturer to record live.
      if (pendingRegister.has(slot.id) && isoDate(date) === isoDate(addDays(thisMonday, slot.day + (addDays(thisMonday, slot.day) < today ? 0 : -7)))) continue;
      const ds = isoDate(date);
      for (const st of roster) {
        const p = propensity.get(st.id)!;
        const x = r.next();
        const status: AttendanceStatus = x < p.attend ? (r.chance(0.06) ? "Late" : "Present") : r.chance(0.3) ? "Excused" : "Absent";
        attendance.push({
          id: id(),
          workspaceId: WORKSPACE,
          createdAt: stamp(addDays(date, 0)),
          updatedAt: stamp(addDays(date, 0)),
          slotId: slot.id,
          date: ds,
          studentId: st.id,
          status,
          reason: status === "Excused" ? r.pick(reasons.slice(0, 4)) : status === "Absent" ? "" : "",
          recordedBy: slot.lecturerId,
        });
      }
    }
  }

  /* ── Assignments, submissions, assessments, grades ── */
  const assignments: Assignment[] = [];
  const submissions: Submission[] = [];
  const assessments: Assessment[] = [];
  const grades: Grade[] = [];
  const rubric = (focus: string) => [
    { criterion: `${focus} — correctness`, points: 40 },
    { criterion: "Structure & clarity", points: 30 },
    { criterion: "Use of evidence / testing", points: 20 },
    { criterion: "Presentation", points: 10 },
  ];
  for (const c of courses) {
    const roster = students.filter((s) => s.cohortId === currentCohort[c.programId].id && s.status === "Active");
    const a1: Assignment = { ...base(addDays(today, -40)), courseId: c.id, title: `${c.modules[1].title} — practical task`, brief: `Apply the ideas from "${c.modules[1].title}" to a short practical problem and explain your approach.`, dueDate: isoDate(addDays(today, -12)), maxScore: 100, rubric: rubric(c.modules[1].title) };
    const a2: Assignment = { ...base(addDays(today, -10)), courseId: c.id, title: `${c.modules[3].title} — coursework`, brief: `Produce a short piece of work demonstrating "${c.modules[3].title}". Include a one-paragraph reflection.`, dueDate: isoDate(addDays(today, 6)), maxScore: 100, rubric: rubric(c.modules[3].title) };
    assignments.push(a1, a2);
    for (const st of roster) {
      const p = propensity.get(st.id)!;
      const submitted = r.next() < p.diligence;
      const late = submitted && r.chance(0.12);
      const score = Math.max(18, Math.min(98, Math.round((p.ability * 100 + r.int(-10, 10)) * (late ? 0.9 : 1))));
      submissions.push({ ...base(addDays(today, -12)), assignmentId: a1.id, studentId: st.id, submittedAt: submitted ? stamp(addDays(today, late ? -10 : -13)) : null, status: submitted ? "Graded" : "Missing", score: submitted ? score : null, feedback: submitted ? (score >= 70 ? "Clear, well-structured work. Extend the testing section next time." : "Good start. Review the week's notes on structure and add evidence for each claim.") : "", text: submitted ? "Submitted work (synthetic)." : "" });
      if (r.next() < 0.45 * p.diligence) submissions.push({ ...base(addDays(today, -2)), assignmentId: a2.id, studentId: st.id, submittedAt: stamp(addDays(today, -r.int(0, 3))), status: "Submitted", score: null, feedback: "", text: "Early submission (synthetic)." });
    }
    const quiz: Assessment = { ...base(addDays(today, -50)), courseId: c.id, title: "Quiz 1", kind: "Quiz", weight: 15, maxScore: 20, date: isoDate(addDays(today, -35)) };
    const mid: Assessment = { ...base(addDays(today, -30)), courseId: c.id, title: "Midterm", kind: c.code.startsWith("GD") ? "Project" : "Exam", weight: 35, maxScore: 100, date: isoDate(addDays(today, -14)) };
    const fin: Assessment = { ...base(addDays(today, -30)), courseId: c.id, title: "Final assessment", kind: c.code.startsWith("GD") ? "Project" : "Exam", weight: 50, maxScore: 100, date: isoDate(addDays(today, 38)) };
    assessments.push(quiz, mid, fin);
    for (const st of roster) {
      const p = propensity.get(st.id)!;
      grades.push({ ...base(new Date(quiz.date)), assessmentId: quiz.id, studentId: st.id, score: Math.max(4, Math.min(20, Math.round(p.ability * 20 + r.int(-3, 2)))), recordedBy: c.lecturerId });
      // Leave Dr. Raman's CS101 midterm marks for two students unrecorded — the lecturer enters them live.
      if (c.code === "CS101" && (st.id === maya.id || st.id === jordan.id)) continue;
      grades.push({ ...base(new Date(mid.date)), assessmentId: mid.id, studentId: st.id, score: Math.max(12, Math.min(99, Math.round(p.ability * 100 + r.int(-12, 8)))), recordedBy: c.lecturerId });
    }
  }

  /* ── Fees ── */
  const feePlans: FeePlan[] = programs.map((p) => ({
    ...base(addDays(today, -400)),
    programId: p.id,
    name: `${p.code} standard plan`,
    tuition: { [pCS.id]: 9600, [pBBA.id]: 8400, [pDA.id]: 5200, [pNUR.id]: 10400, [pGD.id]: 6200, [pAI.id]: 14500 }[p.id]!,
    registration: 250,
    installments: [
      { label: "Tuition — instalment 1 of 3", share: 0.4, dueOffsetDays: 0 },
      { label: "Tuition — instalment 2 of 3", share: 0.3, dueOffsetDays: 90 },
      { label: "Tuition — instalment 3 of 3", share: 0.3, dueOffsetDays: 180 },
    ],
  }));
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  let invNo = 26001;
  const methods = ["Card", "Bank transfer", "Sponsor", "Card", "Bank transfer"] as const;
  for (const st of students) {
    const planFor = feePlans.find((f) => f.programId === st.programId)!;
    const cohort = cohorts.find((c) => c.id === st.cohortId)!;
    const built = buildInvoices(planFor, st.id, cohort.startDate, st.scholarship, invNo);
    invNo += built.length;
    built.forEach((b, i) => {
      const inv: Invoice = { ...base(addDays(cohort.startDate, -20)), ...b, issuedAt: stamp(addDays(cohort.startDate, -20)), cancelled: st.status === "Withdrawn" && i > 1 };
      invoices.push(inv);
      const due = inv.amount - inv.discount;
      const pastDue = inv.dueDate <= isoDate(today);
      const p = propensity.get(st.id)!;
      if (inv.cancelled) return;
      let paidAmount = 0;
      if (i === 0) paidAmount = due;
      else if (pastDue) paidAmount = st.id === jordan.id ? Math.round(due * 0.5) : r.next() < 0.86 * p.diligence + 0.1 ? due : r.chance(0.5) ? Math.round(due * 0.5) : 0;
      else if (i === 2 && r.chance(0.25)) paidAmount = due; // paid early
      if (paidAmount > 0)
        payments.push({ ...base(addDays(inv.dueDate, -r.int(0, 6))), invoiceId: inv.id, studentId: st.id, amount: paidAmount, method: r.pick(methods), reference: `PAY-${r.int(100000, 999999)}`, paidAt: stamp(addDays(inv.dueDate, -r.int(0, 6))), recordedBy: finance.id });
    });
  }

  /* ── Applications for the rolling intake ── */
  const applications: Application[] = [];
  const documents: ApplicationDocument[] = [];
  let appSeq = 1041;
  const mkApp = (p: Program, status: ApplicationStatus, daysAgo: number, opts: { average?: number; missing?: DocType[]; rejectedDoc?: DocType; first?: string; last?: string; source?: Application["source"] } = {}) => {
    const [f, l] = opts.first && opts.last ? [opts.first, opts.last] : freshName();
    const created = addDays(today, -daysAgo - 2);
    const submitted = status === "Draft" ? null : stamp(addDays(today, -daysAgo));
    const average = opts.average ?? r.int(p.minGrade - 2, 94);
    const app: Application = {
      ...base(created),
      ref: `APP-${appSeq++}`,
      programId: p.id,
      applicant: {
        firstName: f,
        lastName: l,
        email: `${f}.${l}`.toLowerCase() + "@mail.example",
        phone: `+1 555 03${String(r.int(10, 99))} ${String(r.int(1000, 9999))}`,
        dob: isoDate(addDays(today, -(p.level === "Postgraduate" ? r.int(22, 30) : r.int(17, 20)) * 365)),
        previousSchool: p.level === "Postgraduate" ? r.pick(["Northfield University", "Lakeshore Institute", "Eastgate University"]) : r.pick(SCHOOLS),
        previousAverage: average,
        statement:
          status === "Draft"
            ? ""
            : `I want to study ${p.name} because ${r.pick(["I enjoy solving practical problems", "I have volunteered in my community and want to build a career from it", "I have been building small projects in my spare time", "I want to grow the family business"])}. ${r.pick(["During my final year I led a group project and learned how much I enjoy working with others.", "I have completed online courses to prepare and I am ready for the challenge.", "My teachers encouraged me to apply after a strong final year."])}`,
      },
      status,
      submittedAt: submitted,
      decidedAt: ["Offer made", "Accepted", "Enrolled", "Rejected"].includes(status) ? stamp(addDays(today, -Math.max(0, daysAgo - 4))) : null,
      reviewerId: status === "Submitted" || status === "Draft" ? null : admissionsOfficer.id,
      decisionNote: status === "Rejected" ? (average < p.minGrade ? "Does not meet the minimum entry grade." : "Programme full for this intake; invited to apply for the next intake.") : "",
      source: opts.source ?? r.pick(["Website", "Website", "Website", "Agent", "Referral", "Walk-in"] as const),
      scholarship: ["Offer made", "Accepted", "Enrolled"].includes(status) && average >= 88 ? 25 : 0,
      studentId: null,
    };
    applications.push(app);
    for (const type of p.requiredDocs) {
      const missing = opts.missing?.includes(type) || status === "Draft";
      const verified = ["Offer made", "Accepted", "Enrolled"].includes(status) || (status === "Under review" && r.chance(0.5));
      const docStatus = missing ? "Missing" : opts.rejectedDoc === type ? "Rejected" : verified ? "Verified" : "Uploaded";
      documents.push({ ...base(created), applicationId: app.id, type, fileName: missing ? null : `${l.toLowerCase()}_${type.toLowerCase().replace(/\s+/g, "_")}.pdf`, status: docStatus, note: docStatus === "Rejected" ? "Scan is unreadable — please upload a clearer copy." : "" });
    }
    return app;
  };
  const progCycle = [pCS, pBBA, pDA, pNUR, pGD, pAI];
  (["Submitted", "Submitted", "Submitted", "Submitted", "Submitted", "Submitted"] as const).forEach((s, i) => mkApp(progCycle[i % 6], s, r.int(0, 4)));
  (["Under review", "Under review", "Under review", "Under review", "Under review"] as const).forEach((s, i) => mkApp(progCycle[(i + 1) % 6], s, r.int(5, 12)));
  // Exception scenario: an incomplete CS application (missing transcript + reference) under review.
  mkApp(pCS, "Under review", 6, { first: "Kai", last: "Rahman", average: 78, missing: ["Transcript", "Reference letter"], source: "Website" });
  // Below the minimum grade for Nursing.
  mkApp(pNUR, "Under review", 8, { first: "Ivy", last: "Castillo", average: 64 });
  mkApp(pGD, "Docs requested", 10, { missing: ["Portfolio"] });
  mkApp(pBBA, "Docs requested", 11, { rejectedDoc: "ID document" });
  mkApp(pAI, "Docs requested", 13, { missing: ["Reference letter"] });
  (["Offer made", "Offer made", "Offer made", "Offer made", "Offer made"] as const).forEach((s, i) => mkApp(progCycle[(i + 2) % 6], s, r.int(9, 18), { average: r.int(70, 93) }));
  (["Accepted", "Accepted", "Accepted"] as const).forEach((s, i) => mkApp(progCycle[(i + 3) % 6], s, r.int(15, 24), { average: r.int(70, 90) }));
  mkApp(pNUR, "Rejected", 20, { average: 61 });
  mkApp(pBBA, "Rejected", 22, { average: 72 });
  mkApp(pDA, "Withdrawn", 19);
  (["Draft", "Draft", "Draft"] as const).forEach((s, i) => mkApp(progCycle[(i + 4) % 6], s, 1));
  // Enrolled applicants become Spring cohort students.
  for (const p of [pCS, pBBA, pDA]) {
    const app = mkApp(p, "Enrolled", r.int(22, 30), { average: r.int(72, 90) });
    const st = addStudent(p, nextCohort[p.id], { first: app.applicant.firstName, last: app.applicant.lastName });
    app.studentId = st.id;
    enrollments[enrollments.length - 1].applicationId = app.id;
    const planFor = feePlans.find((f) => f.programId === p.id)!;
    for (const b of buildInvoices(planFor, st.id, nextCohort[p.id].startDate, 0, invNo)) {
      const inv: Invoice = { ...base(addDays(today, -5)), ...b, issuedAt: stamp(addDays(today, -5)) };
      invoices.push(inv);
      if (b.label === "Registration fee") payments.push({ ...base(addDays(today, -3)), invoiceId: inv.id, studentId: st.id, amount: inv.amount, method: "Card", reference: `PAY-${r.int(100000, 999999)}`, paidAt: stamp(addDays(today, -3)), recordedBy: finance.id });
      invNo++;
    }
  }

  /* ── Support cases & appointments ── */
  let caseSeq = 310;
  const cases: SupportCase[] = [];
  const mkCase = (studentId: string | null, category: SupportCase["category"], subject: string, description: string, status: SupportCase["status"], priority: SupportCase["priority"], assigneeId: string | null, confidential: boolean, daysAgo: number, notes: string[] = []) => {
    const created = addDays(today, -daysAgo);
    cases.push({ ...base(created), ref: `CASE-${caseSeq++}`, studentId, category, subject, description, status, priority, assigneeId, confidential, notes: notes.map((t, i) => ({ at: stamp(addDays(created, i + 1)), by: assigneeId ?? counsellor.id, text: t })) });
  };
  const pickStudent = () => r.pick(students.filter((s) => s.status === "Active" && s.cohortId !== nextCohort[s.programId].id));
  mkCase(jordan.id, "Academic", "Struggling to keep up in CS120", "Jordan asked for help with data structures after missing several labs.", "Open", "High", coordinator.id, false, 3);
  mkCase(jordan.id, "Wellbeing", "Referral from academic advisor", "Advisor referral following a conversation about stress and sleep. Details restricted to student support.", "In progress", "High", counsellor.id, true, 5, ["Initial call completed; follow-up session booked."]);
  mkCase(pickStudent().id, "Financial", "Instalment plan request", "Student asked to split instalment 2 into two payments.", "Waiting on student", "Normal", finance.id, false, 6, ["Sent payment plan options."]);
  mkCase(pickStudent().id, "Accommodation", "Exam access arrangement", "Requests extra time in exams; evidence provided.", "In progress", "Normal", coordinator.id, false, 9);
  mkCase(pickStudent().id, "Technical", "Cannot access learning workspace", "Login loop on the learning workspace from a tablet.", "Resolved", "Low", admin.id, false, 12, ["Cleared session; student confirmed access."]);
  mkCase(pickStudent().id, "Wellbeing", "Bereavement support", "Confidential — managed by student support.", "In progress", "Urgent", counsellor.id, true, 2);
  mkCase(pickStudent().id, "Academic", "Extension request — DA101 coursework", "Medical evidence attached.", "Open", "Normal", coordinator.id, false, 1);
  mkCase(pickStudent().id, "Financial", "Sponsor payment pending", "Sponsor confirmed payment next week.", "Open", "Normal", finance.id, false, 4);
  mkCase(pickStudent().id, "Wellbeing", "Settling-in check", "Confidential — first-year transition support.", "Resolved", "Low", counsellor.id, true, 20, ["Two sessions completed; closed."]);
  mkCase(pickStudent().id, "Academic", "Change of elective", "Wants to change elective in week 11.", "Waiting on student", "Low", coordinator.id, false, 7);
  mkCase(null, "Admissions", "Recognition of overseas qualification", "Applicant asked how prior study abroad is assessed.", "Open", "Normal", admissionsOfficer.id, false, 2);
  const appointments: Appointment[] = [
    { ...base(addDays(today, -2)), studentId: jordan.id, staffId: counsellor.id, caseId: cases[1].id, start: stamp(new Date(addDays(today, 1).setHours(11, 0))), minutes: 45, kind: "Wellbeing", status: "Booked" },
    { ...base(addDays(today, -2)), studentId: jordan.id, staffId: raman.id, caseId: cases[0].id, start: stamp(new Date(addDays(today, 2).setHours(15, 0))), minutes: 30, kind: "Academic", status: "Booked" },
    { ...base(addDays(today, -5)), studentId: maya.id, staffId: raman.id, caseId: null, start: stamp(new Date(addDays(today, -4).setHours(14, 0))), minutes: 30, kind: "Advising", status: "Completed" },
    { ...base(addDays(today, -3)), studentId: cases[2].studentId!, staffId: finance.id, caseId: cases[2].id, start: stamp(new Date(addDays(today, 3).setHours(10, 0))), minutes: 20, kind: "Finance", status: "Booked" },
  ];

  /* ── Notifications & audit trail ── */
  const notifications: Notification[] = [
    { ...base(addDays(today, -1)), channel: "Email", to: mayaGuardian.email, subject: "Weekly attendance summary", body: `Maya attended all scheduled classes this week.`, related: "attendance", status: "Simulated" },
    { ...base(addDays(today, -2)), channel: "SMS", to: "+1 555 02xx xxxx", subject: "Absence notice", body: "Jordan Pike was marked absent from CS120 Tutorial.", related: "attendance", status: "Simulated" },
    { ...base(addDays(today, -3)), channel: "Email", to: "applicant", subject: "Your offer from Aster Ridge College", body: "Congratulations — you have received an offer.", related: "admissions", status: "Simulated" },
  ];
  const audit: AuditEvent[] = [
    { ...base(addDays(today, -1)), actorId: admissionsOfficer.id, action: "application.offer", entity: "application", entityId: applications.find((a) => a.status === "Offer made")!.id, detail: "Offer made" },
    { ...base(addDays(today, -1)), actorId: finance.id, action: "payment.record", entity: "payment", entityId: payments[payments.length - 1].id, detail: "Recorded registration payment" },
    { ...base(addDays(today, -2)), actorId: raman.id, action: "attendance.record", entity: "attendance", entityId: null, detail: "CS101 Lab register saved" },
    { ...base(addDays(today, -3)), actorId: admin.id, action: "demo.reset", entity: "workspace", entityId: null, detail: "Workspace seeded with synthetic data" },
  ];

  return {
    version: STATE_VERSION,
    seededAt: stamp(now),
    workspaceId: WORKSPACE,
    settings: { institution: "Aster Ridge College", shortName: "Aster Ridge", primary: "#3E63DD", accent: "#FF6B57", currency: "USD", poweredBy: true },
    users,
    programs,
    courses,
    resources,
    applications,
    documents,
    students,
    guardians,
    cohorts,
    enrollments,
    rooms,
    slots,
    attendance,
    assignments,
    submissions,
    assessments,
    grades,
    feePlans,
    invoices,
    payments,
    cases,
    appointments,
    notifications,
    audit,
    aiRuns: [],
  };
}

export const PERSONA_ORDER: Role[] = ["admin", "admissions", "coordinator", "lecturer", "finance", "counsellor", "student", "guardian"];
