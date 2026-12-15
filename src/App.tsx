import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Info, Undo2, X } from 'lucide-react';
import { ConnectionsOverlay } from './components/ConnectionsOverlay';
import { CourseCard, type HighlightRole } from './components/CourseCard';
import { CourseDetailDrawer } from './components/CourseDetailDrawer';
import { DiiGuideModal } from './components/DiiGuideModal';
import { RoadmapModal } from './components/RoadmapModal';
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
  showAllConnections: false,
  entryYear: 2024,
  creditsPerSemester: 30,
};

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
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const graph = useMemo(() => buildCourseGraph(COURSES), []);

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

  const approvedCredits = useMemo(
    () => computeApprovedCredits(COURSES, approvedSet),
    [approvedSet]
  );

  const inProgressCredits = useMemo(() => {
    let total = 0;
    for (const c of COURSES) {
      if (inProgressSet.has(c.id) && !approvedSet.has(c.id)) {
        total += c.credits;
      }
    }
    return total;
  }, [inProgressSet, approvedSet]);

  const stageCredits = useMemo(() => {
    const result: Record<StageId, number> = {
      plan_comun: 0,
      licenciatura: 0,
      especialidad: 0,
    };
    for (const c of COURSES) {
      if (approvedSet.has(c.id)) {
        result[c.stage] += c.credits;
      }
    }
    return result;
  }, [approvedSet]);

  const simulatedUnlocks = useMemo(
    () =>
      new Set(
        getSimulatedUnlocksAfterCurrentSemester(
          COURSES,
          approvedSet,
          inProgressSet,
          approvedCredits
        )
      ),
    [approvedSet, inProgressSet, approvedCredits]
  );

  const graduationProjection = useMemo(
    () =>
      simulateAcademicRoadmap(
        COURSES,
        graph,
        approvedSet,
        inProgressSet,
        state.entryYear,
        state.creditsPerSemester,
        { computeCriticalSet: true }
      ),
    [graph, approvedSet, inProgressSet, state.entryYear, state.creditsPerSemester]
  );

  const coursesBySemester = useMemo(() => {
    const map = new Map<number, Course[]>();
    for (let s = 1; s <= 11; s++) {
      map.set(s, []);
    }
    for (const c of COURSES) {
      map.get(c.semester)?.push(c);
    }
    return map;
  }, []);

  const registerCardRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      cardRefs.current.set(id, el);
    } else {
      cardRefs.current.delete(id);
    }
  }, []);

  useEffect(() => {
    setLayoutVersion((v) => v + 1);
  }, [statusFilter, state.inProgressIds.length, selectedCourseId]);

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
      Object.keys(state.customOverrides).length === 0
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
  }, [state, commitState, showToast]);

  const activeFocusId = hoveredCourseId ?? selectedCourseId;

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
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetAll={handleResetAll}
      />

      {/* Main Board */}
      <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 lg:px-7 py-5">
        {/* Connection Legend Strip */}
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
          <div className="hidden md:flex items-center gap-2.5 text-[#7A8494]">
            <span>Clic izq: Aprobar</span>
            <span>·</span>
            <span>Clic der: Cursando</span>
            <span>·</span>
            <span>Ícono (i): Detalle</span>
          </div>
        </div>

        {/* Scrollable Board with SVG Overlay */}
        <div
          ref={boardRef}
          className="relative overflow-x-auto pb-6 rounded-xl border border-[#E2E4E8] dark:border-[#242934] bg-white dark:bg-[#14171D] p-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)]"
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

                  {/* Semesters inside Stage */}
                  <div className="flex gap-3.5 items-start">
                    {stageMeta.semesters.map((semester) => {
                      const semCourses = coursesBySemester.get(semester) ?? [];
                      const semTotalCredits = semCourses.reduce((s, c) => s + c.credits, 0);
                      const semApprovedCredits = semCourses
                        .filter((c) => approvedSet.has(c.id))
                        .reduce((s, c) => s + c.credits, 0);
                      const allSemApproved =
                        semCourses.length > 0 && semCourses.every((c) => approvedSet.has(c.id));

                      return (
                        <div key={semester} className="w-[170px] shrink-0 flex flex-col gap-2">
                          {/* Semester Column Header */}
                          <div
                            className={`rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-1 ${getSemesterHeaderClasses(
                              stageId
                            )}`}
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
                          <div className="flex flex-col gap-2">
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
                              } else if (normalizedQuery && !isSearchHit && highlightRole === 'none') {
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
                                <CourseCard
                                  key={course.id}
                                  course={course}
                                  status={status}
                                  highlightRole={highlightRole}
                                  isSelected={selectedCourseId === course.id}
                                  isSearchMatch={isSearchHit}
                                  isSimulatedUnlock={simulatedUnlocks.has(course.id)}
                                  immediateUnlockCount={immediateUnlockCount}
                                  missingPrereqCount={missingPrereqCount}
                                  approvedCredits={approvedCredits}
                                  customOverride={state.customOverrides[course.id]}
                                  registerRef={registerCardRef}
                                  onCardClick={handleCardClick}
                                  onToggleInProgress={handleToggleInProgress}
                                  onOpenDetail={handleOpenDetail}
                                  onHoverStart={setHoveredCourseId}
                                  onHoverEnd={() => setHoveredCourseId(null)}
                                />
                              );
                            })}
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
        onClose={() => setSelectedCourseId(null)}
        onSelectCourse={(id) => setSelectedCourseId(id)}
        onSetStatus={applyCourseStatus}
        onApproveWithAncestors={handleApproveWithAncestors}
        onUpdateCustomOverride={handleUpdateCustomOverride}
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
        onEntryYearChange={(year) =>
          setState((prev) => ({ ...prev, entryYear: year }))
        }
        onCreditsPerSemesterChange={(cr) =>
          setState((prev) => ({ ...prev, creditsPerSemester: cr }))
        }
      />

      {/* DII Guide Summary Modal */}
      <DiiGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Editorial Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-lg">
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
