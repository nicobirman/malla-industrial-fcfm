import type { Course, CourseStatus } from '../types/curriculum';

export interface CourseGraphIndex {
  byId: Map<string, Course>;
  directDependents: Map<string, string[]>;
  allAncestors: Map<string, Set<string>>;
  allDescendants: Map<string, Set<string>>;
}

export function buildCourseGraph(courses: Course[]): CourseGraphIndex {
  const byId = new Map<string, Course>();
  const directDependents = new Map<string, string[]>();

  for (const c of courses) {
    byId.set(c.id, c);
    directDependents.set(c.id, []);
  }

  for (const c of courses) {
    for (const prereqId of c.prerequisites) {
      const list = directDependents.get(prereqId);
      if (list) {
        list.push(c.id);
      }
    }
  }

  const allAncestors = new Map<string, Set<string>>();
  const getAncestors = (id: string): Set<string> => {
    const cached = allAncestors.get(id);
    if (cached) return cached;
    const result = new Set<string>();
    const course = byId.get(id);
    if (course) {
      for (const p of course.prerequisites) {
        result.add(p);
        for (const anc of getAncestors(p)) {
          result.add(anc);
        }
      }
    }
    allAncestors.set(id, result);
    return result;
  };

  const allDescendants = new Map<string, Set<string>>();
  const getDescendants = (id: string): Set<string> => {
    const cached = allDescendants.get(id);
    if (cached) return cached;
    const result = new Set<string>();
    const deps = directDependents.get(id) ?? [];
    for (const d of deps) {
      result.add(d);
      for (const desc of getDescendants(d)) {
        result.add(desc);
      }
    }
    allDescendants.set(id, result);
    return result;
  };

  for (const c of courses) {
    getAncestors(c.id);
    getDescendants(c.id);
  }

  return { byId, directDependents, allAncestors, allDescendants };
}

export function computeApprovedCredits(courses: Course[], approvedSet: Set<string>): number {
  let total = 0;
  for (const c of courses) {
    if (approvedSet.has(c.id)) {
      total += c.credits;
    }
  }
  return total;
}

export function isCourseUnlocked(
  course: Course,
  approvedSet: Set<string>,
  approvedCredits: number
): boolean {
  if (course.minCreditsRequired && approvedCredits < course.minCreditsRequired) {
    return false;
  }
  return course.prerequisites.every((prereqId) => approvedSet.has(prereqId));
}

export function getCourseStatus(
  course: Course,
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  approvedCredits: number
): CourseStatus {
  if (approvedSet.has(course.id)) return 'approved';
  if (inProgressSet.has(course.id)) return 'in_progress';
  return isCourseUnlocked(course, approvedSet, approvedCredits) ? 'available' : 'locked';
}

export function getImmediateUnlocksIfApproved(
  courseId: string,
  courses: Course[],
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  approvedCredits: number
): string[] {
  if (approvedSet.has(courseId)) return [];
  const targetCourse = graph.byId.get(courseId);
  if (!targetCourse) return [];

  const simulatedApproved = new Set(approvedSet);
  simulatedApproved.add(courseId);
  const simulatedCredits = approvedCredits + targetCourse.credits;

  const newlyUnlocked: string[] = [];

  for (const candidate of courses) {
    if (candidate.id === courseId || approvedSet.has(candidate.id)) continue;
    const wasUnlocked = isCourseUnlocked(candidate, approvedSet, approvedCredits);
    const nowUnlocked = isCourseUnlocked(candidate, simulatedApproved, simulatedCredits);
    if (!wasUnlocked && nowUnlocked) {
      newlyUnlocked.push(candidate.id);
    }
  }

  return newlyUnlocked;
}

export function getSimulatedUnlocksAfterCurrentSemester(
  courses: Course[],
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  approvedCredits: number
): string[] {
  if (inProgressSet.size === 0) return [];
  const simulatedApproved = new Set(approvedSet);
  let simulatedCredits = approvedCredits;
  for (const c of courses) {
    if (inProgressSet.has(c.id) && !approvedSet.has(c.id)) {
      simulatedApproved.add(c.id);
      simulatedCredits += c.credits;
    }
  }

  const newlyUnlocked: string[] = [];
  for (const candidate of courses) {
    if (approvedSet.has(candidate.id) || inProgressSet.has(candidate.id)) continue;
    const wasUnlocked = isCourseUnlocked(candidate, approvedSet, approvedCredits);
    const nowUnlocked = isCourseUnlocked(candidate, simulatedApproved, simulatedCredits);
    if (!wasUnlocked && nowUnlocked) {
      newlyUnlocked.push(candidate.id);
    }
  }
  return newlyUnlocked;
}

export function getMissingPrerequisites(
  course: Course,
  approvedSet: Set<string>
): string[] {
  return course.prerequisites.filter((id) => !approvedSet.has(id));
}

export interface PlannedSemester {
  stepIndex: number; // 1-based future semester number
  termIndex: number; // year * 2 + (0 = Otoño, 1 = Primavera)
  term: 'Otoño' | 'Primavera';
  year: number;
  label: string;
  isCurrentInProgress: boolean;
  courses: Course[];
  totalCredits: number;
}

export interface GraduationProjection {
  completedSemestersEquiv: number;
  completedYears: number;
  nominalSemesters: number;
  nominalYears: number;
  remainingSemesters: number;
  remainingYears: number;
  graduationTerm: 'Otoño' | 'Primavera';
  graduationYear: number;
  totalDurationSemesters: number;
  totalDurationYears: number;
  delayVsNominalYears: number;
  isGraduated: boolean;
  roadmap: PlannedSemester[];
  criticalCourseIds: Set<string>;
}

export interface CourseFailureImpact {
  courseId: string;
  delaySemesters: number;
  delayYears: number;
  newGraduationLabel: string;
  baseGraduationLabel: string;
  blockedCourses: Course[];
}

function getDownstreamChainLength(
  courseId: string,
  graph: CourseGraphIndex,
  memo: Map<string, number>
): number {
  const cached = memo.get(courseId);
  if (cached !== undefined) return cached;
  const deps = graph.directDependents.get(courseId) ?? [];
  let maxChild = 0;
  for (const d of deps) {
    maxChild = Math.max(maxChild, getDownstreamChainLength(d, graph, memo));
  }
  const len = 1 + maxChild;
  memo.set(courseId, len);
  return len;
}

/**
 * Simulates the remaining degree semester-by-semester (1 semestre = 0,5 años) using
 * critical-path priority scheduling, respecting prerequisites, CR300, IN4191 summer practice,
 * active `inProgressSet` courses, and optional `simulatedFailedIds` (courses failed/delayed by 1 semester).
 */
export function simulateAcademicRoadmap(
  courses: Course[],
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  entryYear: number,
  creditsPerSemester: number,
  options?: {
    simulatedFailedIds?: Set<string>;
    referenceDate?: Date;
    computeCriticalSet?: boolean;
  }
): GraduationProjection {
  const nominalSemesters = 11;
  const nominalYears = 5.5; // 11 * 0.5
  const referenceDate = options?.referenceDate ?? new Date();
  const failedSet = options?.simulatedFailedIds ?? new Set<string>();
  const safeLoad = Math.max(12, creditsPerSemester);

  const approvedCredits = computeApprovedCredits(courses, approvedSet);
  const regularApprovedCredits =
    approvedCredits - (approvedSet.has('IN4191') ? 7 : 0);
  // 1 semester = 30 regular credits = 0.5 years
  const completedSemestersEquiv = Math.min(
    nominalSemesters,
    Math.round((Math.max(0, regularApprovedCredits) / 30) * 10) / 10
  );
  const completedYears = Math.min(
    nominalYears,
    Math.round(completedSemestersEquiv * 0.5 * 10) / 10
  );

  // Anchor next semester index (even = Otoño, odd = Primavera)
  const currentYear = referenceDate.getFullYear();
  const currentTermOffset = referenceDate.getMonth() >= 7 ? 1 : 0;
  const currentSemIndex = currentYear * 2 + currentTermOffset;
  const entrySemIndex = entryYear * 2; // Otoño of entryYear

  const hasActiveInProgress = Array.from(inProgressSet).some((id) => !approvedSet.has(id));
  // If student has courses marked as "Cursando", step 1 starts at current term (or entry term if future);
  // otherwise step 1 is the next upcoming semester.
  const firstPlannedTermIndex = hasActiveInProgress
    ? Math.max(currentSemIndex, entrySemIndex)
    : Math.max(currentSemIndex + 1, entrySemIndex + Math.floor(completedSemestersEquiv));

  const remainingCourses = courses.filter((c) => !approvedSet.has(c.id));

  if (remainingCourses.length === 0) {
    const gradTerm: 'Otoño' | 'Primavera' = currentTermOffset === 0 ? 'Otoño' : 'Primavera';
    const elapsedSems = Math.max(nominalSemesters, currentSemIndex - entrySemIndex + 1);
    return {
      completedSemestersEquiv: nominalSemesters,
      completedYears: nominalYears,
      nominalSemesters,
      nominalYears,
      remainingSemesters: 0,
      remainingYears: 0,
      graduationTerm: gradTerm,
      graduationYear: currentYear,
      totalDurationSemesters: elapsedSems,
      totalDurationYears: elapsedSems * 0.5,
      delayVsNominalYears: Math.max(0, (elapsedSems - nominalSemesters) * 0.5),
      isGraduated: true,
      roadmap: [],
      criticalCourseIds: new Set<string>(),
    };
  }

  // Precompute downstream chain lengths for critical-path priority
  const chainMemo = new Map<string, number>();
  for (const c of courses) {
    getDownstreamChainLength(c.id, graph, chainMemo);
  }

  const simApproved = new Set<string>(approvedSet);
  let simCredits = approvedCredits;
  const roadmap: PlannedSemester[] = [];
  let termCursor = firstPlannedTermIndex;

  // Step 1: If user has active "Cursando" courses, simulate that semester first
  if (hasActiveInProgress) {
    const activeCourses = courses
      .filter((c) => inProgressSet.has(c.id) && !simApproved.has(c.id))
      .sort((a, b) => a.semester - b.semester);

    const stepTotalCredits = activeCourses.reduce((s, c) => s + c.credits, 0);
    const term: 'Otoño' | 'Primavera' = termCursor % 2 === 0 ? 'Otoño' : 'Primavera';
    const year = Math.floor(termCursor / 2);

    roadmap.push({
      stepIndex: roadmap.length + 1,
      termIndex: termCursor,
      term,
      year,
      label: `${term} ${year}`,
      isCurrentInProgress: true,
      courses: activeCourses,
      totalCredits: stepTotalCredits,
    });

    // Courses in Cursando that are NOT simulated as failed get approved after this semester
    for (const c of activeCourses) {
      if (!failedSet.has(c.id)) {
        simApproved.add(c.id);
        simCredits += c.credits;
      }
    }
    termCursor++;
  }

  // Subsequent semesters: critical-path greedy packing
  const MAX_SEMESTERS = 24;
  let stepCounter = 0;

  while (simApproved.size < courses.length && stepCounter < MAX_SEMESTERS) {
    stepCounter++;
    const unapproved = courses.filter((c) => !simApproved.has(c.id));
    if (unapproved.length === 0) break;

    // Eligible courses whose prerequisites & CR300 are satisfied right now
    let eligible = unapproved.filter((c) => isCourseUnlocked(c, simApproved, simCredits));

    // Safety guard if circular or unfulfillable state
    if (eligible.length === 0) break;

    // Sort by:
    // 1. Official curriculum semester early-bias combined with longest downstream critical path
    // 2. Direct dependents count
    // 3. Credits
    eligible = eligible.sort((a, b) => {
      // In step 1 (when no active Cursando), ensure any simulated failed eligible course is actually attempted in step 1
      if (!hasActiveInProgress && stepCounter === 1) {
        const failA = failedSet.has(a.id) ? 1 : 0;
        const failB = failedSet.has(b.id) ? 1 : 0;
        if (failB !== failA) return failB - failA;
      }
      const chainA = chainMemo.get(a.id) ?? 1;
      const chainB = chainMemo.get(b.id) ?? 1;
      const scoreA = chainA * 3 - a.semester;
      const scoreB = chainB * 3 - b.semester;
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (a.semester !== b.semester) return a.semester - b.semester;
      const depA = (graph.directDependents.get(a.id) ?? []).length;
      const depB = (graph.directDependents.get(b.id) ?? []).length;
      if (depB !== depA) return depB - depA;
      return b.credits - a.credits;
    });

    const picked: Course[] = [];
    let regularCreditsUsed = 0;

    for (const c of eligible) {
      // IN4191 (7 cr) is a summer practice: doesn't consume the regular semester credit cap
      if (c.id === 'IN4191') {
        picked.push(c);
        continue;
      }
      // 0-credit English exams always fit alongside regular load
      if (c.credits === 0) {
        picked.push(c);
        continue;
      }
      if (regularCreditsUsed + c.credits <= safeLoad || picked.length === 0) {
        picked.push(c);
        regularCreditsUsed += c.credits;
      }
    }

    const term: 'Otoño' | 'Primavera' = termCursor % 2 === 0 ? 'Otoño' : 'Primavera';
    const year = Math.floor(termCursor / 2);
    const totalStepCredits = picked.reduce((s, c) => s + c.credits, 0);

    roadmap.push({
      stepIndex: roadmap.length + 1,
      termIndex: termCursor,
      term,
      year,
      label: `${term} ${year}`,
      isCurrentInProgress: false,
      courses: picked,
      totalCredits: totalStepCredits,
    });

    // Courses attempted in step 1 that are in failedSet are NOT approved (they consumed the semester slot and must be retaken)
    for (const c of picked) {
      if (!hasActiveInProgress && stepCounter === 1 && failedSet.has(c.id)) {
        continue;
      }
      simApproved.add(c.id);
      simCredits += c.credits;
    }

    termCursor++;
  }

  const remainingSemesters = roadmap.length;
  const remainingYears = remainingSemesters * 0.5;
  const lastStep = roadmap[roadmap.length - 1];
  const graduationTermIndex = lastStep ? lastStep.termIndex : firstPlannedTermIndex;
  const graduationYear = Math.floor(graduationTermIndex / 2);
  const graduationTerm: 'Otoño' | 'Primavera' =
    graduationTermIndex % 2 === 0 ? 'Otoño' : 'Primavera';

  const totalDurationSemesters = Math.max(
    remainingSemesters,
    graduationTermIndex - entrySemIndex + 1
  );
  const totalDurationYears = totalDurationSemesters * 0.5;
  const delayVsNominalYears = Math.max(
    0,
    Math.round((totalDurationYears - nominalYears) * 10) / 10
  );

  // Optionally identify which courses in the very first upcoming/current semester are "critical"
  // (failing them increases remainingSemesters by >= 1, i.e., >= +0.5 years).
  const criticalCourseIds = new Set<string>();
  if (options?.computeCriticalSet && roadmap.length > 0) {
    const firstStepCourses = roadmap[0].courses;
    for (const c of firstStepCourses) {
      if (c.credits === 0) continue;
      const failSim = simulateAcademicRoadmap(
        courses,
        graph,
        approvedSet,
        inProgressSet,
        entryYear,
        creditsPerSemester,
        {
          simulatedFailedIds: new Set([c.id]),
          referenceDate,
          computeCriticalSet: false,
        }
      );
      if (failSim.remainingSemesters > remainingSemesters) {
        criticalCourseIds.add(c.id);
      }
    }
  }

  return {
    completedSemestersEquiv,
    completedYears,
    nominalSemesters,
    nominalYears,
    remainingSemesters,
    remainingYears,
    graduationTerm,
    graduationYear,
    totalDurationSemesters,
    totalDurationYears,
    delayVsNominalYears,
    isGraduated: false,
    roadmap,
    criticalCourseIds,
  };
}

/**
 * Evaluates the exact impact of failing / postponing a specific course by 1 semester:
 * - Extra semesters & years (0.5 years per semester) added to graduation
 * - Which courses would be blocked for the following semester
 */
export function simulateCourseFailureImpact(
  courseId: string,
  courses: Course[],
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  entryYear: number,
  creditsPerSemester: number,
  baseProjection: GraduationProjection
): CourseFailureImpact {
  const failSim = simulateAcademicRoadmap(
    courses,
    graph,
    approvedSet,
    inProgressSet,
    entryYear,
    creditsPerSemester,
    {
      simulatedFailedIds: new Set([courseId]),
      computeCriticalSet: false,
    }
  );

  const delaySemesters = Math.max(
    0,
    failSim.remainingSemesters - baseProjection.remainingSemesters
  );
  const delayYears = delaySemesters * 0.5;

  // Courses directly unlocked by this course that are not yet approved
  const blockedCourses = (graph.directDependents.get(courseId) ?? [])
    .filter((id) => !approvedSet.has(id))
    .map((id) => graph.byId.get(id))
    .filter((c): c is Course => Boolean(c));

  return {
    courseId,
    delaySemesters,
    delayYears,
    baseGraduationLabel: `${baseProjection.graduationTerm} ${baseProjection.graduationYear}`,
    newGraduationLabel: `${failSim.graduationTerm} ${failSim.graduationYear}`,
    blockedCourses,
  };
}
