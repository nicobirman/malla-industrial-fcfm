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
  note?: string;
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

function getRemainingChainLength(
  courseId: string,
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  memo: Map<string, number>
): number {
  if (approvedSet.has(courseId)) return 0;
  const cached = memo.get(courseId);
  if (cached !== undefined) return cached;
  const deps = graph.directDependents.get(courseId) ?? [];
  let maxChild = 0;
  for (const d of deps) {
    if (!approvedSet.has(d)) {
      maxChild = Math.max(maxChild, getRemainingChainLength(d, graph, approvedSet, memo));
    }
  }
  // IN4191 is taken in summer right after prerequisites, so it adds 0 regular semester steps if other courses run alongside
  const selfWeight = courseId === 'IN4191' ? 0 : 1;
  const len = selfWeight + maxChild;
  memo.set(courseId, len);
  return len;
}

/**
 * Simulates the remaining degree semester-by-semester (1 semestre = 0,5 años) using
 * curriculum-ordered critical-path scheduling, respecting:
 * - Prerequisites & CR300
 * - User's custom semester placement (`customSemesters`)
 * - IN4191 summer practice (7 cr outside regular 30 cr cap)
 * - Smart bin-packing: avoids wasting 3-credit slots (e.g., pairs two 3-cr courses, and allows
 *   one 3-cr Formación Integral to flex a 30-cr semester to 33 cr when doing so saves an entire extra semester)
 * - Active `inProgressSet` courses and optional `simulatedFailedIds`
 */
export function simulateAcademicRoadmap(
  courses: Course[],
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  entryYear: number,
  creditsPerSemester: number,
  options?: {
    customSemesters?: Record<string, number>;
    simulatedFailedIds?: Set<string>;
    referenceDate?: Date;
    computeCriticalSet?: boolean;
  }
): GraduationProjection {
  const nominalSemesters = 11;
  const nominalYears = 5.5; // 11 * 0.5
  const referenceDate = options?.referenceDate ?? new Date();
  const failedSet = options?.simulatedFailedIds ?? new Set<string>();
  const customSemesters = options?.customSemesters ?? {};
  const safeLoad = Math.max(12, creditsPerSemester);

  const getEffSem = (c: Course): number => customSemesters[c.id] ?? c.semester;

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
  const firstPlannedTermIndex = hasActiveInProgress
    ? Math.max(currentSemIndex, entrySemIndex)
    : Math.max(currentSemIndex + 1, entrySemIndex + Math.round(completedSemestersEquiv));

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

  // Determine whether allowing a single +3 cr flex for a pending 3-credit Formación Integral
  // avoids forcing a whole extra 0.5-year semester solely for 3 leftover credits (e.g. 153 cr at 30 cr/sem).
  const remainingRegularCreditsTotal = remainingCourses
    .filter((c) => c.id !== 'IN4191')
    .reduce((sum, c) => sum + c.credits, 0);
  const hasUnapproved3CrFI = remainingCourses.some(
    (c) => c.category === 'formacion_integral' && c.credits <= 3 && !inProgressSet.has(c.id)
  );
  const remainderOverLoad = remainingRegularCreditsTotal % safeLoad;
  // Only flex by +3 cr when at standard load (>= 30) and leftover is strictly 1..3 cr with a pending FI <= 3 cr
  let flex3CrAvailable =
    safeLoad >= 30 &&
    safeLoad < 42 &&
    hasUnapproved3CrFI &&
    remainderOverLoad > 0 &&
    remainderOverLoad <= 3 &&
    remainingRegularCreditsTotal > safeLoad;

  const simApproved = new Set<string>(approvedSet);
  let simCredits = approvedCredits;
  const roadmap: PlannedSemester[] = [];
  let termCursor = firstPlannedTermIndex;

  // Step 1: If user has active "Cursando" courses, simulate that semester first
  if (hasActiveInProgress) {
    const activeCourses = courses
      .filter((c) => inProgressSet.has(c.id) && !simApproved.has(c.id))
      .sort((a, b) => getEffSem(a) - getEffSem(b));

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

    for (const c of activeCourses) {
      if (!failedSet.has(c.id)) {
        simApproved.add(c.id);
        simCredits += c.credits;
      }
    }
    termCursor++;
  }

  // Subsequent semesters: curriculum-faithful critical-path packing
  const MAX_SEMESTERS = 24;
  let stepCounter = 0;

  while (simApproved.size < courses.length && stepCounter < MAX_SEMESTERS) {
    stepCounter++;
    const unapproved = courses.filter((c) => !simApproved.has(c.id));
    if (unapproved.length === 0) break;

    const eligible = unapproved.filter((c) => isCourseUnlocked(c, simApproved, simCredits));
    if (eligible.length === 0) break;

    // Recompute remaining chain length dynamically from current unapproved set
    const chainMemo = new Map<string, number>();
    let maxRemainingChain = 1;
    for (const c of unapproved) {
      const len = getRemainingChainLength(c.id, graph, simApproved, chainMemo);
      if (len > maxRemainingChain) maxRemainingChain = len;
    }

    const remRegCredits = unapproved
      .filter((c) => c.id !== 'IN4191')
      .reduce((s, c) => s + c.credits, 0);
    const estRemainingSems = Math.max(1, Math.ceil(remRegCredits / safeLoad));

    // Sort eligible courses:
    // 1. In step 1 (without Cursando), ensure simulated failed courses are attempted in step 1
    // 2. Truly urgent critical-path courses (chain length >= estimated remaining semesters) go first!
    // 3. Otherwise, respect the user's effective curriculum semester (`customSemesters` or official `semester`)
    //    so Sem VII comes before Sem VIII, Sem VIII before Sem IX, etc.!
    // 4. Tiebreak by longer downstream chain, then more direct dependents, then credits desc
    const sorted = [...eligible].sort((a, b) => {
      if (!hasActiveInProgress && stepCounter === 1) {
        const failA = failedSet.has(a.id) ? 1 : 0;
        const failB = failedSet.has(b.id) ? 1 : 0;
        if (failB !== failA) return failB - failA;
      }

      const chainA = chainMemo.get(a.id) ?? 1;
      const chainB = chainMemo.get(b.id) ?? 1;
      const urgentA = chainA >= estRemainingSems && chainA >= 2 ? 1 : 0;
      const urgentB = chainB >= estRemainingSems && chainB >= 2 ? 1 : 0;
      if (urgentB !== urgentA) return urgentB - urgentA;

      const semA = getEffSem(a);
      const semB = getEffSem(b);
      if (semA !== semB) return semA - semB;

      if (chainB !== chainA) return chainB - chainA;

      const depA = (graph.directDependents.get(a.id) ?? []).filter((d) => !simApproved.has(d)).length;
      const depB = (graph.directDependents.get(b.id) ?? []).filter((d) => !simApproved.has(d)).length;
      if (depB !== depA) return depB - depA;

      return b.credits - a.credits;
    });

    const picked: Course[] = [];
    const pickedIds = new Set<string>();
    let regularCreditsUsed = 0;
    let stepNote: string | undefined;

    // Special check: if only IN6193(15) + IN6192(15) + 0-cr exams are left and both are eligible, pack them together
    const regularCandidates = sorted.filter((c) => c.id !== 'IN4191' && c.credits > 0);
    const freeCandidates = sorted.filter((c) => c.id === 'IN4191' || c.credits === 0);

    // Defer a lonely <=3 cr Formación Integral until after packing regular 6-cr courses,
    // so we either fill safeLoad cleanly (30/30) or add the 3-cr FI on top via flex3CrAvailable (33 cr).
    const available3Cr = regularCandidates.filter((c) => c.credits <= 3);
    const deferSingleFI =
      available3Cr.length === 1 &&
      available3Cr[0].category === 'formacion_integral' &&
      regularCandidates.filter((c) => c.credits === 6).length * 6 >= safeLoad;

    const orderedCandidates = deferSingleFI
      ? [
          ...regularCandidates.filter((c) => c.id !== available3Cr[0].id),
          available3Cr[0],
        ]
      : regularCandidates;

    for (const c of orderedCandidates) {
      if (regularCreditsUsed + c.credits <= safeLoad || picked.length === 0) {
        picked.push(c);
        pickedIds.add(c.id);
        regularCreditsUsed += c.credits;
      }
    }

    // Apply single +3 cr Formación Integral flex if we still have room to absorb an unpicked <=3 cr FI
    // to prevent adding an entire extra 0.5-year semester solely for 3 leftover credits.
    if (flex3CrAvailable) {
      const fiFlexCandidate = orderedCandidates.find(
        (c) =>
          !pickedIds.has(c.id) &&
          c.category === 'formacion_integral' &&
          c.credits <= 3 &&
          regularCreditsUsed + c.credits <= safeLoad + 3
      );
      if (fiFlexCandidate) {
        picked.push(fiFlexCandidate);
        pickedIds.add(fiFlexCandidate.id);
        regularCreditsUsed += fiFlexCandidate.credits;
        flex3CrAvailable = false;
        stepNote = `Incluye ${fiFlexCandidate.code} (${fiFlexCandidate.credits} cr) para no atrasar 1 semestre por ${fiFlexCandidate.credits} cr`;
      }
    }

    // Add summer practice IN4191 & 0-cr English exams (only place EI1090 / EI2090 at or after their effective semester step)
    const maxPickedEffSem = picked.reduce((m, c) => Math.max(m, getEffSem(c)), 0);
    for (const c of freeCandidates) {
      if (c.id === 'IN4191') {
        picked.push(c);
        pickedIds.add(c.id);
      } else if (c.credits === 0) {
        // Place 0-cr English exams around their nominal semester (or in the last semester)
        if (getEffSem(c) <= maxPickedEffSem || regularCandidates.length <= picked.length) {
          picked.push(c);
          pickedIds.add(c.id);
        }
      }
    }

    // If only 0-cr courses remained in the entire degree
    if (picked.length === 0 && freeCandidates.length > 0) {
      for (const c of freeCandidates) {
        picked.push(c);
        pickedIds.add(c.id);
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
      note: stepNote,
    });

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
          customSemesters,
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

export function simulateCourseFailureImpact(
  courseId: string,
  courses: Course[],
  graph: CourseGraphIndex,
  approvedSet: Set<string>,
  inProgressSet: Set<string>,
  entryYear: number,
  creditsPerSemester: number,
  baseProjection: GraduationProjection,
  customSemesters?: Record<string, number>
): CourseFailureImpact {
  const failSim = simulateAcademicRoadmap(
    courses,
    graph,
    approvedSet,
    inProgressSet,
    entryYear,
    creditsPerSemester,
    {
      customSemesters,
      simulatedFailedIds: new Set([courseId]),
      computeCriticalSet: false,
    }
  );

  const delaySemesters = Math.max(
    0,
    failSim.remainingSemesters - baseProjection.remainingSemesters
  );
  const delayYears = delaySemesters * 0.5;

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
