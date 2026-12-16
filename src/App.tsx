import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Columns3,
  Info,
  LayoutList,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import { ConnectionsOverlay } from './components/ConnectionsOverlay';
import { CourseCard, type HighlightRole } from './components/CourseCard';
import { CourseDetailDrawer } from './components/CourseDetailDrawer';
import { DiiGuideModal } from './components/DiiGuideModal';
import { RoadmapModal } from './components/RoadmapModal';
import { TutorialModal } from './components/TutorialModal';
import {
  StatsHeader,
  type ClickActionMode,
  type StatusFilter,
} from './components/StatsHeader';
import {
  CATEGORY_LABELS,
  COURSES,
  SEMESTER_ROMAN,
  STAGE_METADATA,
} from './data/curriculum';
import type {
  Course,
  CourseCategory,
  CurriculumState,
  CustomCourseOverride,
  StageId,
} from './types/curriculum';
import { CATEGORY_STYLES } from './utils/categoryStyles';
import {
  buildCourseGraph,
  computeApprovedCredits,
  getCourseStatus,
  getImmediateUnlocksIfApproved,
  getMissingPrerequisites,
  getSimulatedUnlocksAfterCurrentSemester,
  simulateAcademicRoadmap,
} from './utils/graph';

const STORAGE_KEY = 'malla-industrial-fcfm-v1';
const THEME_KEY = 'malla-industrial-fcfm-theme';
const TUTORIAL_SEEN_KEY = 'malla-industrial-fcfm-tutorial-seen-v1';

interface ToastMessage {
  id: number;
  text: string;
  subtext?: string;
  tone: 'success' | 'info' | 'warning';
  canUndo?: boolean;
}

const DEFAULT_STATE: CurriculumState = {
  approvedIds: [],
  inProgressIds: [],
  customOverrides: {},
  customSemesters: {},
  customOrder: {},
  showAllConnections: false,
  entryYear: 2024,
  creditsPerSemester: 30,
};

function sanitizeCustomSemesters(
  raw: unknown,
  validIds: Set<string>
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [id, sem] of Object.entries(raw as Record<string, unknown>)) {
    if (validIds.has(id) && typeof sem === 'number' && sem >= 1 && sem <= 11) {
      result[id] = Math.round(sem);
    }
  }
  return result;
}

function sanitizeCustomOrder(
  raw: unknown,
  validIds: Set<string>
): Record<number, string[]> {
  const result: Record<number, string[]> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
    const sem = Number(key);
    if (sem >= 1 && sem <= 11 && Array.isArray(list)) {
      result[sem] = list.filter((id): id is string => typeof id === 'string' && validIds.has(id));
    }
  }
  return result;
}

function loadInitialState(): CurriculumState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CurriculumState>;
    const validIds = new Set(COURSES.map((c) => c.id));
    return {
      approvedIds: Array.isArray(parsed.approvedIds)
        ? parsed.approvedIds.filter((id) => validIds.has(id))
        : [],
      inProgressIds: Array.isArray(parsed.inProgressIds)
        ? parsed.inProgressIds.filter((id) => validIds.has(id))
        : [],
      customOverrides:
        parsed.customOverrides && typeof parsed.customOverrides === 'object'
          ? parsed.customOverrides
          : {},
      customSemesters: sanitizeCustomSemesters(parsed.customSemesters, validIds),
      customOrder: sanitizeCustomOrder(parsed.customOrder, validIds),
      showAllConnections:
        typeof parsed.showAllConnections === 'boolean' ? parsed.showAllConnections : false,
      entryYear:
        typeof parsed.entryYear === 'number' && parsed.entryYear >= 2015 && parsed.entryYear <= 2030
          ? parsed.entryYear
          : 2024,
      creditsPerSemester:
        typeof parsed.creditsPerSemester === 'number' &&
        parsed.creditsPerSemester >= 12 &&
        parsed.creditsPerSemester <= 42
          ? parsed.creditsPerSemester
          : 30,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export const App: React.FC = () => {
  const [state, setState] = useState<CurriculumState>(loadInitialState);
  const [previousState, setPreviousState] = useState<CurriculumState | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [hoveredCourseId, setHoveredCourseId] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [clickMode, setClickMode] = useState<ClickActionMode>('approve');
  const [guideOpen, setGuideOpen] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TUTORIAL_SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const handleCloseTutorial = useCallback(() => {
    setTutorialOpen(false);
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [mobileViewMode, setMobileViewMode] = useState<'list' | 'board'>('list');
  const [mobileSelectedSemester, setMobileSelectedSemester] = useState<number | 'all'>('all');

  // Drag & Drop state
  const [draggedCourseId, setDraggedCourseId] = useState<string | null>(null);
  const [dragOverSemester, setDragOverSemester] = useState<number | null>(null);
  const [swapTargetCourseId, setSwapTargetCourseId] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const graph = useMemo(() => buildCourseGraph(COURSES), []);

  const handleHoverStart = useCallback((id: string) => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches) {
      setHoveredCourseId(id);
    }
  }, []);

  const handleHoverEnd = useCallback(() => {
    setHoveredCourseId(null);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const showToast = useCallback(
    (text: string, options?: { subtext?: string; tone?: ToastMessage['tone']; canUndo?: boolean }) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        text,
        subtext: options?.subtext,
        tone: options?.tone ?? 'info',
        canUndo: options?.canUndo,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 5000);
    },
    []
  );

  const approvedSet = useMemo(() => new Set(state.approvedIds), [state.approvedIds]);
  const inProgressSet = useMemo(() => new Set(state.inProgressIds), [state.inProgressIds]);

  const getEffectiveSemester = useCallback(
    (courseId: string): number => {
      const custom = state.customSemesters[courseId];
      if (custom && custom >= 1 && custom <= 11) return custom;
      return graph.byId.get(courseId)?.semester ?? 1;
    },
    [state.customSemesters, graph]
  );

  const effectiveCourses = useMemo<Course[]>(
    () =>
      COURSES.map((c) => {
        const customCredits = state.customOverrides[c.id]?.customCredits;
        return typeof customCredits === 'number' && customCredits >= 0
          ? { ...c, credits: customCredits }
          : c;
      }),
    [state.customOverrides]
  );

  const approvedCredits = useMemo(
    () => computeApprovedCredits(effectiveCourses, approvedSet),
    [effectiveCourses, approvedSet]
  );

  const inProgressCredits = useMemo(() => {
    let total = 0;
    for (const c of effectiveCourses) {
      if (inProgressSet.has(c.id) && !approvedSet.has(c.id)) {
        total += c.credits;
      }
    }
    return total;
  }, [effectiveCourses, inProgressSet, approvedSet]);

  const stageCredits = useMemo(() => {
    const result: Record<StageId, number> = {
      plan_comun: 0,
      licenciatura: 0,
      especialidad: 0,
    };
    for (const c of effectiveCourses) {
      if (approvedSet.has(c.id)) {
        result[c.stage] += c.credits;
      }
    }
    return result;
  }, [effectiveCourses, approvedSet]);

  const simulatedUnlocks = useMemo(
    () =>
      new Set(
        getSimulatedUnlocksAfterCurrentSemester(
          effectiveCourses,
          approvedSet,
          inProgressSet,
          approvedCredits
        )
      ),
    [effectiveCourses, approvedSet, inProgressSet, approvedCredits]
  );

  const graduationProjection = useMemo(
    () =>
      simulateAcademicRoadmap(
        effectiveCourses,
        graph,
        approvedSet,
        inProgressSet,
        state.entryYear,
        state.creditsPerSemester,
        { customSemesters: state.customSemesters, computeCriticalSet: true }
      ),
    [
      effectiveCourses,
      graph,
      approvedSet,
      inProgressSet,
      state.entryYear,
      state.creditsPerSemester,
      state.customSemesters,
    ]
  );

  // Courses grouped by effective semester and custom slot order
  const coursesBySemester = useMemo(() => {
    const map = new Map<number, Course[]>();
    for (let s = 1; s <= 11; s++) {
      map.set(s, []);
    }
    for (const c of effectiveCourses) {
      const sem = state.customSemesters[c.id] ?? c.semester;
      map.get(sem)?.push(c);
    }
    for (let s = 1; s <= 11; s++) {
      const list = map.get(s) ?? [];
      const order = state.customOrder[s];
      if (order && order.length > 0) {
        const idxMap = new Map(order.map((id, i) => [id, i]));
        list.sort((a, b) => {
          const ia = idxMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
          const ib = idxMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
          return ia - ib;
        });
      }
    }
    return map;
  }, [effectiveCourses, state.customSemesters, state.customOrder]);

  // Detect any moved course placed at or before one of its prerequisites
  const prereqOrderWarnings = useMemo(() => {
    const warnings = new Set<string>();
    for (const c of COURSES) {
      const mySem = state.customSemesters[c.id] ?? c.semester;
      for (const prereqId of c.prerequisites) {
        const prereqCourse = graph.byId.get(prereqId);
        if (!prereqCourse) continue;
        const prereqSem = state.customSemesters[prereqId] ?? prereqCourse.semester;
        if (mySem <= prereqSem) {
          warnings.add(c.id);
          break;
        }
      }
    }
    return warnings;
  }, [state.customSemesters, graph]);

  const hasCustomLayout =
    Object.keys(state.customSemesters).length > 0 || Object.keys(state.customOrder).length > 0;

  const registerCardRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      cardRefs.current.set(id, el);
    } else {
      cardRefs.current.delete(id);
    }
  }, []);

  useEffect(() => {
    setLayoutVersion((v) => v + 1);
  }, [
    statusFilter,
    state.inProgressIds.length,
    selectedCourseId,
    state.customSemesters,
    state.customOrder,
    mobileViewMode,
  ]);

  const commitState = useCallback(
    (updater: (prev: CurriculumState) => CurriculumState, saveUndo = true) => {
      setState((prev) => {
        if (saveUndo) setPreviousState(prev);
        return updater(prev);
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (!previousState) return;
    setState(previousState);
    setPreviousState(null);
    setToast(null);
  }, [previousState]);

  const handleMoveCourseToSemester = useCallback(
    (courseId: string, targetSemester: number) => {
      const course = graph.byId.get(courseId);
      if (!course || targetSemester < 1 || targetSemester > 11) return;
      const currentSem = state.customSemesters[courseId] ?? course.semester;
      if (currentSem === targetSemester) return;

      // Check prerequisite order conflicts for friendly warning
      const conflictingPrereqs = course.prerequisites
        .map((pid) => graph.byId.get(pid))
        .filter((p): p is Course => Boolean(p))
        .filter((p) => (state.customSemesters[p.id] ?? p.semester) >= targetSemester);

      commitState((prev) => {
        const nextCustomSemesters = { ...prev.customSemesters };
        if (targetSemester === course.semester) {
          delete nextCustomSemesters[courseId];
        } else {
          nextCustomSemesters[courseId] = targetSemester;
        }

        const nextCustomOrder: Record<number, string[]> = { ...prev.customOrder };
        const oldList = (coursesBySemester.get(currentSem) ?? [])
          .map((c) => c.id)
          .filter((id) => id !== courseId);
        const newList = [
          ...(coursesBySemester.get(targetSemester) ?? [])
            .map((c) => c.id)
            .filter((id) => id !== courseId),
          courseId,
        ];
        nextCustomOrder[currentSem] = oldList;
        nextCustomOrder[targetSemester] = newList;

        return {
          ...prev,
          customSemesters: nextCustomSemesters,
          customOrder: nextCustomOrder,
        };
      });

      if (conflictingPrereqs.length > 0) {
        showToast(
          `Moviste ${course.code} al ${SEMESTER_ROMAN[targetSemester]} Semestre`,
          {
            subtext: `Ojo: quedó antes o junto a su requisito ${conflictingPrereqs.map((p) => p.code).join(', ')}.`,
            tone: 'warning',
            canUndo: true,
          }
        );
      } else {
        showToast(
          `Moviste ${course.code} al ${SEMESTER_ROMAN[targetSemester]} Semestre`,
          {
            subtext: `Antes estaba en ${SEMESTER_ROMAN[currentSem]} Semestre.`,
            tone: 'info',
            canUndo: true,
          }
        );
      }
    },
    [graph, state.customSemesters, coursesBySemester, commitState, showToast]
  );

  const handleSwapCourses = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      const sourceCourse = graph.byId.get(sourceId);
      const targetCourse = graph.byId.get(targetId);
      if (!sourceCourse || !targetCourse) return;

      const sourceSem = state.customSemesters[sourceId] ?? sourceCourse.semester;
      const targetSem = state.customSemesters[targetId] ?? targetCourse.semester;

      commitState((prev) => {
        const nextCustomSemesters = { ...prev.customSemesters };
        const nextCustomOrder: Record<number, string[]> = { ...prev.customOrder };

        if (sourceSem === targetSem) {
          // Swap positions within the same semester
          const list = (coursesBySemester.get(sourceSem) ?? []).map((c) => c.id);
          const idxA = list.indexOf(sourceId);
          const idxB = list.indexOf(targetId);
          if (idxA !== -1 && idxB !== -1) {
            [list[idxA], list[idxB]] = [list[idxB], list[idxA]];
            nextCustomOrder[sourceSem] = list;
          }
        } else {
          // Swap semesters & exact slot indices
          if (targetSem === sourceCourse.semester) {
            delete nextCustomSemesters[sourceId];
          } else {
            nextCustomSemesters[sourceId] = targetSem;
          }
          if (sourceSem === targetCourse.semester) {
            delete nextCustomSemesters[targetId];
          } else {
            nextCustomSemesters[targetId] = sourceSem;
          }

          const sourceList = (coursesBySemester.get(sourceSem) ?? []).map((c) => c.id);
          const targetList = (coursesBySemester.get(targetSem) ?? []).map((c) => c.id);
          const idxA = sourceList.indexOf(sourceId);
          const idxB = targetList.indexOf(targetId);
          if (idxA !== -1) sourceList[idxA] = targetId;
          if (idxB !== -1) targetList[idxB] = sourceId;
          nextCustomOrder[sourceSem] = sourceList;
          nextCustomOrder[targetSem] = targetList;
        }

        return {
          ...prev,
          customSemesters: nextCustomSemesters,
          customOrder: nextCustomOrder,
        };
      });

      if (sourceSem === targetSem) {
        showToast(`Reordenaste ${sourceCourse.code} ↔ ${targetCourse.code}`, {
          subtext: `Dentro del ${SEMESTER_ROMAN[sourceSem]} Semestre.`,
          tone: 'info',
          canUndo: true,
        });
      } else {
        showToast(`Intercambiaste ${sourceCourse.code} ↔ ${targetCourse.code}`, {
          subtext: `${sourceCourse.code} pasó a Sem ${SEMESTER_ROMAN[targetSem]} y ${targetCourse.code} a Sem ${SEMESTER_ROMAN[sourceSem]}.`,
          tone: 'success',
          canUndo: true,
        });
      }
    },
    [graph, state.customSemesters, coursesBySemester, commitState, showToast]
  );

  const handleResetLayout = useCallback(() => {
    if (!hasCustomLayout) return;
    commitState((prev) => ({
      ...prev,
      customSemesters: {},
      customOrder: {},
    }));
    showToast('Se restauró el orden oficial de la malla', {
      subtext: 'Tus ramos aprobados se mantuvieron intactos.',
      tone: 'info',
      canUndo: true,
    });
  }, [hasCustomLayout, commitState, showToast]);

  // HTML5 Drag & Drop handlers
  const handleDragStart = useCallback((courseId: string, e: React.DragEvent) => {
    setDraggedCourseId(courseId);
    setHoveredCourseId(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', courseId);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedCourseId(null);
    setDragOverSemester(null);
    setSwapTargetCourseId(null);
  }, []);

  const handleDragOverCard = useCallback(
    (targetCourseId: string, e: React.DragEvent) => {
      if (!draggedCourseId || draggedCourseId === targetCourseId) return;
      e.dataTransfer.dropEffect = 'move';
      setSwapTargetCourseId(targetCourseId);
      setDragOverSemester(null);
    },
    [draggedCourseId]
  );

  const handleDragLeaveCard = useCallback((targetCourseId: string) => {
    setSwapTargetCourseId((prev) => (prev === targetCourseId ? null : prev));
  }, []);

  const handleDropOnCard = useCallback(
    (targetCourseId: string, e: React.DragEvent) => {
      const sourceId = draggedCourseId || e.dataTransfer.getData('text/plain');
      setDraggedCourseId(null);
      setDragOverSemester(null);
      setSwapTargetCourseId(null);
      if (sourceId && sourceId !== targetCourseId) {
        handleSwapCourses(sourceId, targetCourseId);
      }
    },
    [draggedCourseId, handleSwapCourses]
  );

  const handleDragOverSemester = useCallback(
    (semester: number, e: React.DragEvent) => {
      if (!draggedCourseId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOverSemester(semester);
      setSwapTargetCourseId(null);
    },
    [draggedCourseId]
  );

  const handleDropOnSemester = useCallback(
    (semester: number, e: React.DragEvent) => {
      e.preventDefault();
      const sourceId = draggedCourseId || e.dataTransfer.getData('text/plain');
      setDraggedCourseId(null);
      setDragOverSemester(null);
      setSwapTargetCourseId(null);
      if (sourceId) {
        handleMoveCourseToSemester(sourceId, semester);
      }
    },
    [draggedCourseId, handleMoveCourseToSemester]
  );

  const applyCourseStatus = useCallback(
    (courseId: string, nextStatus: 'approved' | 'in_progress' | 'pending') => {
      const course = graph.byId.get(courseId);
      if (!course) return;

      if (nextStatus === 'approved') {
        const newlyUnlocked = getImmediateUnlocksIfApproved(
          courseId,
          COURSES,
          graph,
          approvedSet,
          approvedCredits
        );

        commitState((prev) => {
          const nextApproved = new Set(prev.approvedIds);
          nextApproved.add(courseId);
          const nextInProgress = prev.inProgressIds.filter((id) => id !== courseId);
          return {
            ...prev,
            approvedIds: Array.from(nextApproved),
            inProgressIds: nextInProgress,
          };
        });

        if (newlyUnlocked.length > 0) {
          const previewCodes = newlyUnlocked
            .slice(0, 4)
            .map((id) => graph.byId.get(id)?.code ?? id)
            .join(', ');
          const extra = newlyUnlocked.length > 4 ? ` y ${newlyUnlocked.length - 4} más` : '';
          showToast(`Aprobaste ${course.code} (${course.name})`, {
            subtext: `Desbloqueaste ${newlyUnlocked.length} ramo${newlyUnlocked.length === 1 ? '' : 's'}: ${previewCodes}${extra}`,
            tone: 'success',
          });
        }
      } else if (nextStatus === 'in_progress') {
        commitState((prev) => {
          const nextApproved = prev.approvedIds.filter((id) => id !== courseId);
          const nextInProgress = new Set(prev.inProgressIds);
          nextInProgress.add(courseId);
          return {
            ...prev,
            approvedIds: nextApproved,
            inProgressIds: Array.from(nextInProgress),
          };
        });
      } else {
        commitState((prev) => ({
          ...prev,
          approvedIds: prev.approvedIds.filter((id) => id !== courseId),
          inProgressIds: prev.inProgressIds.filter((id) => id !== courseId),
        }));
      }
    },
    [graph, approvedSet, approvedCredits, commitState, showToast]
  );

  const handleApproveWithAncestors = useCallback(
    (courseId: string) => {
      const course = graph.byId.get(courseId);
      if (!course) return;
      const ancestors = graph.allAncestors.get(courseId) ?? new Set<string>();
      const toAdd = [courseId, ...Array.from(ancestors)];
      let addedCount = 0;

      commitState((prev) => {
        const nextApproved = new Set(prev.approvedIds);
        for (const id of toAdd) {
          if (!nextApproved.has(id)) {
            nextApproved.add(id);
            addedCount++;
          }
        }
        return {
          ...prev,
          approvedIds: Array.from(nextApproved),
          inProgressIds: prev.inProgressIds.filter((id) => !nextApproved.has(id)),
        };
      });

      showToast(`Cadena aprobada hasta ${course.code}`, {
        subtext: `Se marcaron ${addedCount} ramo(s) como aprobados.`,
        tone: 'success',
        canUndo: true,
      });
    },
    [graph, commitState, showToast]
  );

  const handleCardClick = useCallback(
    (course: Course) => {
      if (clickMode === 'inspect') {
        setSelectedCourseId((prev) => (prev === course.id ? null : course.id));
        return;
      }

      if (clickMode === 'in_progress') {
        if (inProgressSet.has(course.id)) {
          applyCourseStatus(course.id, 'pending');
        } else {
          applyCourseStatus(course.id, 'in_progress');
        }
        return;
      }

      if (approvedSet.has(course.id)) {
        applyCourseStatus(course.id, 'pending');
      } else {
        applyCourseStatus(course.id, 'approved');
      }
    },
    [clickMode, approvedSet, inProgressSet, applyCourseStatus]
  );

  const handleToggleInProgress = useCallback(
    (course: Course, e: React.MouseEvent) => {
      e.stopPropagation();
      if (inProgressSet.has(course.id)) {
        applyCourseStatus(course.id, 'pending');
      } else {
        applyCourseStatus(course.id, 'in_progress');
      }
    },
    [inProgressSet, applyCourseStatus]
  );

  const handleOpenDetail = useCallback((course: Course, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCourseId(course.id);
  }, []);

  const handleToggleSemester = useCallback(
    (semester: number) => {
      const semCourses = coursesBySemester.get(semester) ?? [];
      if (semCourses.length === 0) return;

      const allApproved = semCourses.every((c) => approvedSet.has(c.id));

      if (allApproved) {
        commitState((prev) => {
          const semIds = new Set(semCourses.map((c) => c.id));
          return {
            ...prev,
            approvedIds: prev.approvedIds.filter((id) => !semIds.has(id)),
          };
        });
        showToast(`Semestre ${SEMESTER_ROMAN[semester]} desmarcado`, {
          tone: 'info',
          canUndo: true,
        });
      } else {
        commitState((prev) => {
          const nextApproved = new Set(prev.approvedIds);
          for (const c of semCourses) {
            nextApproved.add(c.id);
          }
          return {
            ...prev,
            approvedIds: Array.from(nextApproved),
            inProgressIds: prev.inProgressIds.filter((id) => !nextApproved.has(id)),
          };
        });
        showToast(`Semestre ${SEMESTER_ROMAN[semester]} marcado como aprobado`, {
          tone: 'success',
          canUndo: true,
        });
      }
    },
    [coursesBySemester, approvedSet, commitState, showToast]
  );

  const handleApproveInProgressSemester = useCallback(() => {
    if (state.inProgressIds.length === 0) return;
    const count = state.inProgressIds.length;
    const unlocksCount = simulatedUnlocks.size;

    commitState((prev) => {
      const nextApproved = new Set(prev.approvedIds);
      for (const id of prev.inProgressIds) {
        nextApproved.add(id);
      }
      return {
        ...prev,
        approvedIds: Array.from(nextApproved),
        inProgressIds: [],
      };
    });

    showToast(`Semestre aprobado (${count} ramos)`, {
      subtext:
        unlocksCount > 0
          ? `Se desbloquearon ${unlocksCount} ramo(s) nuevo(s) en tu malla.`
          : undefined,
      tone: 'success',
      canUndo: true,
    });
  }, [state.inProgressIds, simulatedUnlocks.size, commitState, showToast]);

  const handleClearInProgress = useCallback(() => {
    commitState((prev) => ({ ...prev, inProgressIds: [] }));
  }, [commitState]);

  const handleUpdateCustomOverride = useCallback(
    (courseId: string, override: CustomCourseOverride | null) => {
      commitState((prev) => {
        const nextOverrides = { ...prev.customOverrides };
        if (!override || (!override.customCode?.trim() && !override.customName?.trim())) {
          delete nextOverrides[courseId];
        } else {
          nextOverrides[courseId] = override;
        }
        return { ...prev, customOverrides: nextOverrides };
      }, false);
    },
    [commitState]
  );

  const handleExportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `malla-industrial-fcfm-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Avance exportado en JSON', { tone: 'success' });
  }, [state, showToast]);

  const handleImportJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<CurriculumState>;
          const validIds = new Set(COURSES.map((c) => c.id));
          commitState(() => ({
            approvedIds: Array.isArray(parsed.approvedIds)
              ? parsed.approvedIds.filter((id) => validIds.has(id))
              : [],
            inProgressIds: Array.isArray(parsed.inProgressIds)
              ? parsed.inProgressIds.filter((id) => validIds.has(id))
              : [],
            customOverrides:
              parsed.customOverrides && typeof parsed.customOverrides === 'object'
                ? parsed.customOverrides
                : {},
            customSemesters: sanitizeCustomSemesters(parsed.customSemesters, validIds),
            customOrder: sanitizeCustomOrder(parsed.customOrder, validIds),
            showAllConnections:
              typeof parsed.showAllConnections === 'boolean' ? parsed.showAllConnections : false,
            entryYear:
              typeof parsed.entryYear === 'number' ? parsed.entryYear : DEFAULT_STATE.entryYear,
            creditsPerSemester:
              typeof parsed.creditsPerSemester === 'number'
                ? parsed.creditsPerSemester
                : DEFAULT_STATE.creditsPerSemester,
          }));
          showToast('Avance importado correctamente', { tone: 'success', canUndo: true });
        } catch {
          showToast('El archivo JSON no es válido', { tone: 'warning' });
        }
      };
      reader.readAsText(file);
    },
    [commitState, showToast]
  );

  const handleResetAll = useCallback(() => {
    if (
      state.approvedIds.length === 0 &&
      state.inProgressIds.length === 0 &&
      Object.keys(state.customOverrides).length === 0 &&
      !hasCustomLayout
    ) {
      return;
    }
    commitState((prev) => ({
      ...DEFAULT_STATE,
      showAllConnections: prev.showAllConnections,
      entryYear: prev.entryYear,
      creditsPerSemester: prev.creditsPerSemester,
    }));
    setSelectedCourseId(null);
    showToast('Se reinició la malla curricular', {
      subtext: 'Puedes revertir esta acción con Deshacer.',
      tone: 'info',
      canUndo: true,
    });
  }, [state, hasCustomLayout, commitState, showToast]);

  const activeFocusId = draggedCourseId ? null : hoveredCourseId ?? selectedCourseId;

  const activeHighlights = useMemo(() => {
    const roles = new Map<string, HighlightRole>();
    if (!activeFocusId) return roles;

    const focusCourse = graph.byId.get(activeFocusId);
    if (!focusCourse) return roles;

    const directPrereqs = new Set(focusCourse.prerequisites);
    const ancestors = graph.allAncestors.get(activeFocusId) ?? new Set<string>();
    const directDeps = new Set(graph.directDependents.get(activeFocusId) ?? []);
    const descendants = graph.allDescendants.get(activeFocusId) ?? new Set<string>();

    for (const c of COURSES) {
      if (c.id === activeFocusId) {
        roles.set(c.id, 'focused');
      } else if (directPrereqs.has(c.id)) {
        roles.set(c.id, 'direct_prereq');
      } else if (directDeps.has(c.id)) {
        roles.set(c.id, 'direct_unlock');
      } else if (ancestors.has(c.id)) {
        roles.set(c.id, 'ancestor_prereq');
      } else if (descendants.has(c.id)) {
        roles.set(c.id, 'descendant_unlock');
      } else {
        roles.set(c.id, 'dimmed');
      }
    }
    return roles;
  }, [activeFocusId, graph]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = useCallback(
    (course: Course): boolean => {
      if (!normalizedQuery) return false;
      const override = state.customOverrides[course.id];
      const haystack = [
        course.code,
        course.name,
        course.nickname ?? '',
        override?.customCode ?? '',
        override?.customName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    },
    [normalizedQuery, state.customOverrides]
  );

  const selectedCourse = selectedCourseId ? graph.byId.get(selectedCourseId) ?? null : null;
  const selectedStatus = selectedCourse
    ? getCourseStatus(selectedCourse, approvedSet, inProgressSet, approvedCredits)
    : null;

  const stagesOrder: StageId[] = ['plan_comun', 'licenciatura', 'especialidad'];

  const getSemesterHeaderClasses = (stageId: StageId): string => {
    if (stageId === 'plan_comun') {
      return 'bg-[#1B4D89] dark:bg-[#183C6B] text-white';
    }
    if (stageId === 'licenciatura') {
      return 'bg-[#D32C2C] dark:bg-[#A62123] text-white';
    }
    return 'bg-[#9B1C1E] dark:bg-[#7A1618] text-white';
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F4] dark:bg-[#0F1115] text-[#222831] dark:text-[#ECEEF2] transition-colors">
      <StatsHeader
        approvedCredits={approvedCredits}
        approvedCount={state.approvedIds.length}
        totalCoursesCount={COURSES.length}
        inProgressCredits={inProgressCredits}
        inProgressCount={state.inProgressIds.length}
        simulatedUnlocksCount={simulatedUnlocks.size}
        stageCredits={stageCredits}
        entryYear={state.entryYear}
        creditsPerSemester={state.creditsPerSemester}
        projection={graduationProjection}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        clickMode={clickMode}
        showAllConnections={state.showAllConnections}
        darkMode={darkMode}
        onEntryYearChange={(year) =>
          setState((prev) => ({ ...prev, entryYear: year }))
        }
        onCreditsPerSemesterChange={(cr) =>
          setState((prev) => ({ ...prev, creditsPerSemester: cr }))
        }
        onSearchChange={setSearchQuery}
        onStatusFilterChange={setStatusFilter}
        onClickModeChange={setClickMode}
        onToggleShowAllConnections={() =>
          setState((prev) => ({ ...prev, showAllConnections: !prev.showAllConnections }))
        }
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onApproveInProgressSemester={handleApproveInProgressSemester}
        onClearInProgress={handleClearInProgress}
        onOpenRoadmap={() => setRoadmapOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenTutorial={() => setTutorialOpen(true)}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetAll={handleResetAll}
      />

      {/* Main Board */}
      <main className="flex-1 w-full max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-7 py-3 lg:py-5">
        {/* ==================== MOBILE SEMESTER BAR & VIEW SWITCH (< lg) ==================== */}
        <div className="lg:hidden mb-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#5C6778] dark:text-[#98A2B3]">
              Toca un ramo para{' '}
              {clickMode === 'approve'
                ? 'aprobarlo'
                : clickMode === 'in_progress'
                ? 'marcar cursando'
                : 'ver detalle'}{' '}
              · <strong>(i)</strong> para mover o ver requisitos
            </span>
            <div className="inline-flex items-center rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#191D25] p-0.5 text-[11px] font-semibold shrink-0">
              <button
                type="button"
                onClick={() => setMobileViewMode('list')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  mobileViewMode === 'list'
                    ? 'bg-[#1E242B] dark:bg-white text-white dark:text-[#14171D]'
                    : 'text-[#5C6778] dark:text-[#98A2B3]'
                }`}
              >
                <LayoutList className="w-3 h-3" />
                Lista
              </button>
              <button
                type="button"
                onClick={() => setMobileViewMode('board')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  mobileViewMode === 'board'
                    ? 'bg-[#1E242B] dark:bg-white text-white dark:text-[#14171D]'
                    : 'text-[#5C6778] dark:text-[#98A2B3]'
                }`}
              >
                <Columns3 className="w-3 h-3" />
                Malla
              </button>
            </div>
          </div>

          {hasCustomLayout && (
            <div className="flex items-center justify-between rounded-md border border-[#1B4D89]/25 bg-[#EEF4FB] dark:bg-[#142236] px-2.5 py-1.5 text-[11px]">
              <span className="font-semibold text-[#133866] dark:text-[#A9C9F5]">
                Tienes ramos reubicados en tu malla personalizada
              </span>
              <button
                type="button"
                onClick={handleResetLayout}
                className="inline-flex items-center gap-1 font-bold text-[#D32C2C] dark:text-[#F8B4B4] shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Restaurar orden
              </button>
            </div>
          )}

          {mobileViewMode === 'list' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setMobileSelectedSemester('all')}
                className={`shrink-0 px-2.5 py-1.5 rounded-md border text-[11px] font-bold transition-colors ${
                  mobileSelectedSemester === 'all'
                    ? 'border-[#1E242B] dark:border-white bg-[#1E242B] dark:bg-white text-white dark:text-[#14171D]'
                    : 'border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#191D25] text-[#4B5565] dark:text-[#CBD2DC]'
                }`}
              >
                Todos (I–XI)
              </button>
              {Array.from({ length: 11 }, (_, idx) => idx + 1).map((sem) => {
                const isPC = sem <= 4;
                const semCourses = coursesBySemester.get(sem) ?? [];
                const doneCount = semCourses.filter((c) => approvedSet.has(c.id)).length;
                const isActive = mobileSelectedSemester === sem;
                return (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setMobileSelectedSemester(sem)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-md border text-[11px] font-bold tabular-nums transition-colors ${
                      isActive
                        ? isPC
                          ? 'border-[#1B4D89] bg-[#1B4D89] text-white'
                          : 'border-[#D32C2C] bg-[#D32C2C] text-white'
                        : 'border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#191D25] text-[#3B4452] dark:text-[#CBD2DC]'
                    }`}
                  >
                    {SEMESTER_ROMAN[sem]}{' '}
                    <span
                      className={
                        isActive ? 'text-white/80 font-medium' : 'text-[#7A8494] font-medium'
                      }
                    >
                      ({doneCount}/{semCourses.length})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ==================== MOBILE VERTICAL LIST VIEW (< lg & list mode) ==================== */}
        {mobileViewMode === 'list' && (
          <div className="lg:hidden space-y-4">
            {stagesOrder.map((stageId) => {
              const stageMeta = STAGE_METADATA[stageId];
              const isPlanComun = stageId === 'plan_comun';
              const visibleSemesters = stageMeta.semesters.filter(
                (s) => mobileSelectedSemester === 'all' || mobileSelectedSemester === s
              );
              if (visibleSemesters.length === 0) return null;

              return (
                <section key={`mobile-${stageId}`} className="space-y-2.5">
                  <div
                    className={`rounded-lg px-3 py-2 border flex items-center justify-between gap-2 ${
                      isPlanComun
                        ? 'border-[#1B4D89]/25 dark:border-[#3B7DD8]/35 bg-[#EEF4FB] dark:bg-[#132033]'
                        : 'border-[#D32C2C]/25 dark:border-[#E04343]/35 bg-[#FCF0F0] dark:bg-[#2B1416]'
                    }`}
                  >
                    <span
                      className={`text-xs font-extrabold uppercase tracking-[0.08em] ${
                        isPlanComun
                          ? 'text-[#133866] dark:text-[#B4D1F7]'
                          : 'text-[#9B1C1E] dark:text-[#F8B4B4]'
                      }`}
                    >
                      {stageMeta.label}
                    </span>
                    <span
                      className={`tabular-nums text-[11px] font-bold ${
                        isPlanComun
                          ? 'text-[#1B4D89] dark:text-[#8BBBF5]'
                          : 'text-[#B82223] dark:text-[#F08A8A]'
                      }`}
                    >
                      {stageCredits[stageId]} / {stageMeta.totalCredits} cr
                    </span>
                  </div>

                  {visibleSemesters.map((semester) => {
                    const semCourses = coursesBySemester.get(semester) ?? [];
                    const semTotalCredits = semCourses.reduce((s, c) => s + c.credits, 0);
                    const semApprovedCredits = semCourses
                      .filter((c) => approvedSet.has(c.id))
                      .reduce((s, c) => s + c.credits, 0);
                    const allSemApproved =
                      semCourses.length > 0 && semCourses.every((c) => approvedSet.has(c.id));

                    const filteredCourses = semCourses.filter((course) => {
                      const status = getCourseStatus(
                        course,
                        approvedSet,
                        inProgressSet,
                        approvedCredits
                      );
                      const matchesFilter = statusFilter === 'all' || status === statusFilter;
                      const matchesText = !normalizedQuery || matchesSearch(course);
                      return matchesFilter && matchesText;
                    });

                    if (
                      filteredCourses.length === 0 &&
                      (statusFilter !== 'all' || Boolean(normalizedQuery))
                    ) {
                      return null;
                    }

                    return (
                      <div
                        key={`mobile-sem-${semester}`}
                        data-tour={semester === 1 ? 'semester-col' : undefined}
                        className="rounded-xl border border-[#E2E4E8] dark:border-[#242934] bg-white dark:bg-[#14171D] overflow-hidden"
                      >
                        <div
                          className={`px-3 py-2 flex items-center justify-between gap-2 ${getSemesterHeaderClasses(
                            stageId
                          )}`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold">
                              {SEMESTER_ROMAN[semester]} Semestre
                            </span>
                            <span className="tabular-nums text-[11px] text-white/85">
                              {semApprovedCredits}/{semTotalCredits} cr
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSemester(semester)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                              allSemApproved
                                ? 'bg-white text-[#1F7A4D]'
                                : 'bg-white/15 text-white'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {allSemApproved ? 'Aprobado' : 'Aprobar todo'}
                          </button>
                        </div>

                        <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {filteredCourses.length === 0 ? (
                            <p className="text-xs italic text-[#7A8494] py-2">
                              Sin ramos asignados en este semestre.
                            </p>
                          ) : (
                            filteredCourses.map((course) => {
                              const status = getCourseStatus(
                                course,
                                approvedSet,
                                inProgressSet,
                                approvedCredits
                              );
                              const isSearchHit = matchesSearch(course);
                              const immediateUnlockCount =
                                status === 'available' || status === 'in_progress'
                                  ? getImmediateUnlocksIfApproved(
                                      course.id,
                                      COURSES,
                                      graph,
                                      approvedSet,
                                      approvedCredits
                                    ).length
                                  : 0;
                              const missingPrereqCount = getMissingPrerequisites(
                                course,
                                approvedSet
                              ).length;

                              return (
                                <div
                                  key={`m-${course.id}`}
                                  data-tour={course.id === 'FI-PC1' ? 'elective-slot' : undefined}
                                >
                                  <CourseCard
                                    course={course}
                                  status={status}
                                  highlightRole={
                                    selectedCourseId === course.id ? 'focused' : 'none'
                                  }
                                  isSelected={selectedCourseId === course.id}
                                  isSearchMatch={isSearchHit}
                                  isSimulatedUnlock={simulatedUnlocks.has(course.id)}
                                  isMoved={
                                    Boolean(state.customSemesters[course.id]) &&
                                    state.customSemesters[course.id] !== course.semester
                                  }
                                  hasPrereqOrderWarning={prereqOrderWarnings.has(course.id)}
                                  immediateUnlockCount={immediateUnlockCount}
                                  missingPrereqCount={missingPrereqCount}
                                  approvedCredits={approvedCredits}
                                  customOverride={state.customOverrides[course.id]}
                                  registerRef={() => {}}
                                  onCardClick={handleCardClick}
                                  onToggleInProgress={handleToggleInProgress}
                                  onOpenDetail={handleOpenDetail}
                                    onHoverStart={handleHoverStart}
                                    onHoverEnd={handleHoverEnd}
                                  />
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        )}

        {/* ==================== DESKTOP 11-COLUMN BOARD (lg+, or mobile when 'board' selected) ==================== */}
        <div className={mobileViewMode === 'board' ? 'block' : 'hidden lg:block'}>
          {/* Connection Legend & Drag Hint Strip */}
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C6778] dark:text-[#98A2B3]">
            <div className="flex items-center gap-3.5 flex-wrap">
              <span className="font-semibold text-[#222831] dark:text-[#E5E7EB]">
                Conexiones al pasar el cursor:
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-0.5 bg-[#1F7A4D] inline-block" />
                Requisito aprobado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-0.5 border-b-2 border-dashed border-[#C0811A] inline-block" />
                Requisito pendiente
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-0.5 bg-[#1B4D89] dark:bg-[#5594E6] inline-block" />
                Ramo que desbloquea
              </span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {hasCustomLayout && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D32C2C]/35 bg-[#FCF0F0] dark:bg-[#2F1618] hover:bg-[#F8DFDF] px-2 py-0.5 text-[11px] font-semibold text-[#9B1C1E] dark:text-[#F8B4B4] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar orden oficial
                </button>
              )}
              <div className="hidden md:flex items-center gap-2 text-[#7A8494]">
                <span>Arrastra un ramo para moverlo o intercambiarlo</span>
                <span>·</span>
                <span>Clic der: Cursando</span>
              </div>
            </div>
          </div>

          {/* Scrollable Board with SVG Overlay */}
          <div
            ref={boardRef}
            className="relative overflow-x-auto pb-6 rounded-xl border border-[#E2E4E8] dark:border-[#242934] bg-white dark:bg-[#14171D] p-3 lg:p-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
          >
            <ConnectionsOverlay
              containerRef={boardRef}
              cardRefs={cardRefs}
              courses={COURSES}
              graph={graph}
              activeCourseId={activeFocusId}
              approvedSet={approvedSet}
              showAllConnections={state.showAllConnections}
              layoutVersion={layoutVersion}
            />

            <div className="relative z-10 flex gap-7 min-w-max">
              {stagesOrder.map((stageId) => {
                const stageMeta = STAGE_METADATA[stageId];
                const isPlanComun = stageId === 'plan_comun';

                return (
                  <section key={stageId} className="flex flex-col gap-3">
                    {/* Stage Header Banner */}
                    <div
                      className={`rounded-lg px-4 py-2 border flex items-center justify-between gap-4 ${
                        isPlanComun
                          ? 'border-[#1B4D89]/25 dark:border-[#3B7DD8]/35 bg-[#EEF4FB] dark:bg-[#132033]'
                          : 'border-[#D32C2C]/25 dark:border-[#E04343]/35 bg-[#FCF0F0] dark:bg-[#2B1416]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: stageMeta.accent }}
                        />
                        <span
                          className={`text-xs font-extrabold uppercase tracking-[0.09em] ${
                            isPlanComun
                              ? 'text-[#133866] dark:text-[#B4D1F7]'
                              : 'text-[#9B1C1E] dark:text-[#F8B4B4]'
                          }`}
                        >
                          {stageMeta.label}
                        </span>
                      </div>
                      <span
                        className={`tabular-nums text-[11px] font-bold ${
                          isPlanComun
                            ? 'text-[#1B4D89] dark:text-[#8BBBF5]'
                            : 'text-[#B82223] dark:text-[#F08A8A]'
                        }`}
                      >
                        {stageCredits[stageId]} / {stageMeta.totalCredits} cr
                      </span>
                    </div>

                    {/* Semesters inside Stage (Drop targets!) */}
                    <div className="flex gap-3.5 items-stretch">
                      {stageMeta.semesters.map((semester) => {
                        const semCourses = coursesBySemester.get(semester) ?? [];
                        const semTotalCredits = semCourses.reduce((s, c) => s + c.credits, 0);
                        const semApprovedCredits = semCourses
                          .filter((c) => approvedSet.has(c.id))
                          .reduce((s, c) => s + c.credits, 0);
                        const allSemApproved =
                          semCourses.length > 0 && semCourses.every((c) => approvedSet.has(c.id));
                        const isDropHighlighted =
                          draggedCourseId !== null && dragOverSemester === semester;

                        return (
                          <div
                            key={semester}
                            data-tour={semester === 1 ? 'semester-col' : undefined}
                            onDragOver={(e) => handleDragOverSemester(semester, e)}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                setDragOverSemester((prev) => (prev === semester ? null : prev));
                              }
                            }}
                            onDrop={(e) => handleDropOnSemester(semester, e)}
                            className={`w-[170px] shrink-0 flex flex-col gap-2 rounded-xl p-1 -m-1 transition-all ${
                              isDropHighlighted
                                ? isPlanComun
                                  ? 'bg-[#EEF4FB]/85 dark:bg-[#132033]/85 ring-2 ring-dashed ring-[#1B4D89]'
                                  : 'bg-[#FCF0F0]/85 dark:bg-[#2B1416]/85 ring-2 ring-dashed ring-[#D32C2C]'
                                : ''
                            }`}
                          >
                            {/* Semester Column Header (also accepts direct drops to move course into this semester) */}
                            <div
                              onDragOver={(e) => {
                                e.stopPropagation();
                                handleDragOverSemester(semester, e);
                              }}
                              onDrop={(e) => {
                                e.stopPropagation();
                                handleDropOnSemester(semester, e);
                              }}
                              className={`rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-1 transition-all ${getSemesterHeaderClasses(
                                stageId
                              )} ${isDropHighlighted ? 'ring-2 ring-white/90 shadow-md' : ''}`}
                            >
                              <div>
                                <div className="text-xs font-bold tracking-tight leading-tight">
                                  {SEMESTER_ROMAN[semester]} Semestre
                                </div>
                                <div className="tabular-nums text-[10.5px] text-white/85">
                                  {semApprovedCredits}/{semTotalCredits} cr
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleSemester(semester)}
                                title={
                                  allSemApproved
                                    ? `Desmarcar todo el ${SEMESTER_ROMAN[semester]} Semestre`
                                    : `Marcar todo el ${SEMESTER_ROMAN[semester]} Semestre como aprobado`
                                }
                                className={`p-1 rounded-md transition-colors ${
                                  allSemApproved
                                    ? 'bg-white text-[#1F7A4D]'
                                    : 'bg-white/15 text-white hover:bg-white/25'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Course Cards */}
                            <div className="flex-1 flex flex-col gap-2 min-h-[120px]">
                              {semCourses.map((course) => {
                                const status = getCourseStatus(
                                  course,
                                  approvedSet,
                                  inProgressSet,
                                  approvedCredits
                                );
                                const isSearchHit = matchesSearch(course);
                                const matchesFilter =
                                  statusFilter === 'all' || status === statusFilter;

                                let highlightRole: HighlightRole =
                                  activeHighlights.get(course.id) ?? 'none';

                                if (!matchesFilter && highlightRole === 'none') {
                                  highlightRole = 'dimmed';
                                } else if (
                                  normalizedQuery &&
                                  !isSearchHit &&
                                  highlightRole === 'none'
                                ) {
                                  highlightRole = 'dimmed';
                                }

                                const immediateUnlockCount =
                                  status === 'available' || status === 'in_progress'
                                    ? getImmediateUnlocksIfApproved(
                                        course.id,
                                        COURSES,
                                        graph,
                                        approvedSet,
                                        approvedCredits
                                      ).length
                                    : 0;

                                const missingPrereqCount = getMissingPrerequisites(
                                  course,
                                  approvedSet
                                ).length;

                                return (
                                  <div
                                    key={course.id}
                                    data-tour={course.id === 'FI-PC1' ? 'elective-slot' : undefined}
                                  >
                                    <CourseCard
                                      course={course}
                                    status={status}
                                    highlightRole={highlightRole}
                                    isSelected={selectedCourseId === course.id}
                                    isSearchMatch={isSearchHit}
                                    isSimulatedUnlock={simulatedUnlocks.has(course.id)}
                                    isMoved={
                                      Boolean(state.customSemesters[course.id]) &&
                                      state.customSemesters[course.id] !== course.semester
                                    }
                                    hasPrereqOrderWarning={prereqOrderWarnings.has(course.id)}
                                    isDragging={draggedCourseId === course.id}
                                    isSwapTarget={swapTargetCourseId === course.id}
                                    enableDrag={true}
                                    immediateUnlockCount={immediateUnlockCount}
                                    missingPrereqCount={missingPrereqCount}
                                    approvedCredits={approvedCredits}
                                    customOverride={state.customOverrides[course.id]}
                                    registerRef={registerCardRef}
                                    onCardClick={handleCardClick}
                                    onToggleInProgress={handleToggleInProgress}
                                    onOpenDetail={handleOpenDetail}
                                    onHoverStart={handleHoverStart}
                                    onHoverEnd={handleHoverEnd}
                                    onDragStart={handleDragStart}
                                    onDragEnd={handleDragEnd}
                                    onDragOverCard={handleDragOverCard}
                                    onDragLeaveCard={handleDragLeaveCard}
                                      onDropOnCard={handleDropOnCard}
                                    />
                                  </div>
                                );
                              })}

                              {/* Visual Drop Zone Hint while dragging */}
                              {draggedCourseId && (
                                <div
                                  className={`mt-auto rounded-lg border-2 border-dashed py-2.5 text-center text-[10.5px] font-semibold transition-colors ${
                                    isDropHighlighted
                                      ? isPlanComun
                                        ? 'border-[#1B4D89] bg-[#DCE8F7]/60 dark:bg-[#1B3352]/60 text-[#133866] dark:text-[#C5DCFA]'
                                        : 'border-[#D32C2C] bg-[#F8DFDF]/60 dark:bg-[#4A1C1F]/60 text-[#9B1C1E] dark:text-[#FCD1D1]'
                                      : 'border-[#DCDFE4] dark:border-[#2C323E] text-[#8A94A6]'
                                  }`}
                                >
                                  Soltar en Sem {SEMESTER_ROMAN[semester]}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Color Legend */}
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E4E8] dark:border-[#242934] bg-white dark:bg-[#14171D] px-4 py-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {(Object.keys(CATEGORY_LABELS) as CourseCategory[]).map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 text-[#4B5565] dark:text-[#CBD2DC] font-medium"
              >
                <span className={`w-2.5 h-2.5 rounded-xs ${CATEGORY_STYLES[cat].legendDot}`} />
                {CATEGORY_LABELS[cat]}
              </span>
            ))}
          </div>
          <span className="text-[#7A8494] dark:text-[#7E8796]">
            Departamento de Ingeniería Industrial · FCFM Universidad de Chile
          </span>
        </footer>
      </main>

      {/* Course Detail Slide-Over Drawer */}
      <CourseDetailDrawer
        course={selectedCourse}
        status={selectedStatus}
        graph={graph}
        approvedSet={approvedSet}
        inProgressSet={inProgressSet}
        approvedCredits={approvedCredits}
        entryYear={state.entryYear}
        creditsPerSemester={state.creditsPerSemester}
        baseProjection={graduationProjection}
        customOverrides={state.customOverrides}
        customSemesters={state.customSemesters}
        assignedSemester={selectedCourse ? getEffectiveSemester(selectedCourse.id) : 1}
        onClose={() => setSelectedCourseId(null)}
        onSelectCourse={(id) => setSelectedCourseId(id)}
        onSetStatus={applyCourseStatus}
        onApproveWithAncestors={handleApproveWithAncestors}
        onUpdateCustomOverride={handleUpdateCustomOverride}
        onMoveCourseToSemester={handleMoveCourseToSemester}
      />

      {/* Semester-by-Semester Roadmap & Failure Simulator Modal */}
      <RoadmapModal
        open={roadmapOpen}
        onClose={() => setRoadmapOpen(false)}
        graph={graph}
        approvedSet={approvedSet}
        inProgressSet={inProgressSet}
        entryYear={state.entryYear}
        creditsPerSemester={state.creditsPerSemester}
        baseProjection={graduationProjection}
        customOverrides={state.customOverrides}
        customSemesters={state.customSemesters}
        onEntryYearChange={(year) =>
          setState((prev) => ({ ...prev, entryYear: year }))
        }
        onCreditsPerSemesterChange={(cr) =>
          setState((prev) => ({ ...prev, creditsPerSemester: cr }))
        }
      />

      {/* DII Guide Summary Modal */}
      <DiiGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Welcome & Usage Tutorial Modal */}
      <TutorialModal open={tutorialOpen} onClose={handleCloseTutorial} />

      {/* Editorial Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-lg">
          <div
            className={`rounded-lg border shadow-xl px-4 py-3 flex items-center justify-between gap-3 ${
              toast.tone === 'success'
                ? 'bg-[#16271F] border-[#1F7A4D] text-[#F0FDF4]'
                : toast.tone === 'warning'
                ? 'bg-[#2B1F0E] border-[#C0811A] text-[#FFFBEB]'
                : 'bg-[#1C2028] border-[#394150] text-[#F3F4F6]'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {toast.tone === 'success' ? (
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#6EE7A8]" />
              ) : (
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#F4CB7D]" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold leading-snug">{toast.text}</p>
                {toast.subtext && (
                  <p className="text-[11px] opacity-85 mt-0.5 leading-snug">{toast.subtext}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.canUndo && previousState && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 rounded bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold transition-colors"
                >
                  <Undo2 className="w-3 h-3" />
                  Deshacer
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 rounded hover:bg-white/15 transition-colors"
                aria-label="Cerrar notificación"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
