import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  RotateCcw,
  TrendingUp,
  X,
} from 'lucide-react';
import { COURSES } from '../data/curriculum';
import type { Course, CustomCourseOverride } from '../types/curriculum';
import { CATEGORY_STYLES } from '../utils/categoryStyles';
import {
  simulateAcademicRoadmap,
  type CourseGraphIndex,
  type GraduationProjection,
} from '../utils/graph';

interface RoadmapModalProps {
  open: boolean;
  onClose: () => void;
  graph: CourseGraphIndex;
  approvedSet: Set<string>;
  inProgressSet: Set<string>;
  entryYear: number;
  creditsPerSemester: number;
  baseProjection: GraduationProjection;
  customOverrides: Record<string, CustomCourseOverride>;
  customSemesters: Record<string, number>;
  onEntryYearChange: (year: number) => void;
  onCreditsPerSemesterChange: (cr: number) => void;
}

const ENTRY_YEARS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];
const LOAD_OPTIONS = [18, 24, 30, 33, 36, 42];

function formatYears(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  open,
  onClose,
  graph,
  approvedSet,
  inProgressSet,
  entryYear,
  creditsPerSemester,
  baseProjection,
  customOverrides,
  customSemesters,
  onEntryYearChange,
  onCreditsPerSemesterChange,
}) => {
  const [simulatedFailedIds, setSimulatedFailedIds] = useState<string[]>([]);

  const failedSet = useMemo(() => new Set(simulatedFailedIds), [simulatedFailedIds]);

  const activeProjection = useMemo(() => {
    if (simulatedFailedIds.length === 0) return baseProjection;
    return simulateAcademicRoadmap(
      COURSES,
      graph,
      approvedSet,
      inProgressSet,
      entryYear,
      creditsPerSemester,
      {
        customSemesters,
        simulatedFailedIds: failedSet,
        computeCriticalSet: false,
      }
    );
  }, [
    simulatedFailedIds.length,
    baseProjection,
    graph,
    approvedSet,
    inProgressSet,
    entryYear,
    creditsPerSemester,
    customSemesters,
    failedSet,
  ]);

  if (!open) return null;

  const delaySemesters = Math.max(
    0,
    activeProjection.remainingSemesters - baseProjection.remainingSemesters
  );
  const delayYears = delaySemesters * 0.5;

  const firstSemesterCourses: Course[] = baseProjection.roadmap[0]?.courses ?? [];

  const toggleSimulatedFail = (courseId: string) => {
    setSimulatedFailedIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Proyección semestre a semestre y simulador de reprobación"
        className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-[#DCDFE4] dark:border-[#262B35] bg-white dark:bg-[#14171D] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-[#D32C2C]" />

        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E3E5E8] dark:border-[#262B35] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-[#FCF0F0] dark:bg-[#311517] text-[#D32C2C] dark:text-[#F06565]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1E242B] dark:text-white">
                Proyección Semestre a Semestre (1 semestre = 0,5 años)
              </h2>
              <p className="text-xs text-[#5C6778] dark:text-[#98A2B3]">
                Calcula tu ruta óptima según prerrequisitos y simula qué pasa si te echas algún ramo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyección"
            className="p-1.5 rounded-md text-[#7A8494] hover:bg-[#F3F4F6] dark:hover:bg-[#232833] hover:text-[#1E242B] dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary & Controls Strip */}
        <div className="px-6 py-3 border-b border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[#4B5565] dark:text-[#CBD2DC]">Ingreso:</span>
              <select
                value={entryYear}
                onChange={(e) => onEntryYearChange(Number(e.target.value))}
                className="rounded border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2 py-1 text-xs font-bold tabular-nums text-[#1E242B] dark:text-white"
              >
                {ENTRY_YEARS.map((y) => (
                  <option key={y} value={y}>
                    Otoño {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[#4B5565] dark:text-[#CBD2DC]">Carga máx.:</span>
              <select
                value={creditsPerSemester}
                onChange={(e) => onCreditsPerSemesterChange(Number(e.target.value))}
                className="rounded border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2 py-1 text-xs font-bold tabular-nums text-[#1E242B] dark:text-white"
              >
                {LOAD_OPTIONS.map((cr) => (
                  <option key={cr} value={cr}>
                    {cr} cr / semestre
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4 flex-wrap tabular-nums">
            <div>
              <span className="text-[#5C6778] dark:text-[#98A2B3]">Restante: </span>
              <strong className="text-[#1E242B] dark:text-white">
                {formatYears(activeProjection.remainingYears)} años ({activeProjection.remainingSemesters} sem.)
              </strong>
            </div>
            <div>
              <span className="text-[#5C6778] dark:text-[#98A2B3]">Egreso: </span>
              <strong className="text-[#D32C2C] dark:text-[#F26666]">
                {activeProjection.isGraduated
                  ? '¡Completada!'
                  : `${activeProjection.graduationTerm} ${activeProjection.graduationYear}`}
              </strong>
              {!activeProjection.isGraduated && (
                <span className="text-[#7A8494] ml-1">
                  ({formatYears(activeProjection.totalDurationYears)} años totales)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {activeProjection.isGraduated ? (
            <div className="rounded-lg border border-[#1F7A4D]/35 bg-[#F2FAF5] dark:bg-[#12261C] p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#1F7A4D] mx-auto mb-2" />
              <h3 className="text-sm font-bold text-[#1A653F] dark:text-[#8BDAB0]">
                ¡Felicitaciones! Ya completaste toda la malla curricular (337 cr · 5,5 años).
              </h3>
            </div>
          ) : (
            <>
              {/* Interactive Failure Simulator for Next / Current Semester */}
              {firstSemesterCourses.length > 0 && (
                <section className="rounded-lg border border-[#C0811A]/35 bg-[#FBF5E9]/70 dark:bg-[#2A2010]/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#C0811A] shrink-0" />
                      <h3 className="text-xs font-bold text-[#6E4709] dark:text-[#F4D59A]">
                        Simulador: ¿Qué pasa si te echas un ramo en {baseProjection.roadmap[0].label}?
                      </h3>
                    </div>
                    {simulatedFailedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSimulatedFailedIds([])}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A61E22] dark:text-[#F8B4B4] hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Limpiar simulación ({simulatedFailedIds.length})
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-[#7A5416] dark:text-[#E5C58A]">
                    Haz clic en uno o más ramos de tu{' '}
                    {baseProjection.roadmap[0].isCurrentInProgress
                      ? 'semestre en curso'
                      : 'próximo semestre'}{' '}
                    para simular reprobación y ver cómo cambian tus semestres siguientes y tu fecha de egreso:
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {firstSemesterCourses.map((c) => {
                      const isSimFailed = failedSet.has(c.id);
                      const isCritical = baseProjection.criticalCourseIds.has(c.id);
                      const override = customOverrides[c.id];
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleSimulatedFail(c.id)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isSimFailed
                              ? 'border-[#D32C2C] bg-[#D32C2C] text-white'
                              : 'border-[#DCDFE4] dark:border-[#3A3122] bg-white dark:bg-[#191D25] text-[#222831] dark:text-[#E5E7EB] hover:border-[#D32C2C]'
                          }`}
                        >
                          <span className="tabular-nums font-bold">
                            {override?.customCode?.trim() || c.code}
                          </span>
                          <span className="truncate max-w-[140px]">
                            {override?.customName?.trim() || c.name}
                          </span>
                          {isCritical && !isSimFailed && (
                            <span
                              className="rounded bg-[#FCF0F0] dark:bg-[#3A1618] px-1 py-[1px] text-[9.5px] font-bold text-[#B82223] dark:text-[#F8B4B4]"
                              title="Ramo crítico: reprobarlo atrasa tu egreso en al menos 0,5 años"
                            >
                              Crítico
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {simulatedFailedIds.length > 0 && (
                    <div
                      className={`rounded-md px-3 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
                        delaySemesters > 0
                          ? 'bg-[#FCF0F0] dark:bg-[#331517] text-[#9B1C1E] dark:text-[#F8B4B4] border border-[#D32C2C]/30'
                          : 'bg-[#F2FAF5] dark:bg-[#12261C] text-[#1A653F] dark:text-[#8BDAB0] border border-[#1F7A4D]/30'
                      }`}
                    >
                      <span>
                        {delaySemesters > 0
                          ? `Impacto: atrasa tu egreso en +${formatYears(delayYears)} años (+${delaySemesters} semestre${delaySemesters === 1 ? '' : 's'}) → nuevo egreso ${activeProjection.graduationTerm} ${activeProjection.graduationYear}.`
                          : `Sin atraso en egreso: mantienes ${activeProjection.graduationTerm} ${activeProjection.graduationYear} (tienes holgura en la malla), pero reordena tus próximos semestres abajo.`}
                      </span>
                    </div>
                  )}
                </section>
              )}

              {/* Semester-by-Semester Grid */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C6778] dark:text-[#98A2B3] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#1B4D89] dark:text-[#6AA2EB]" />
                    Ruta proyectada ({activeProjection.roadmap.length} semestres ={' '}
                    {formatYears(activeProjection.remainingYears)} años)
                  </h3>
                  <span className="text-[11px] text-[#7A8494]">
                    Prioriza automáticamente la ruta crítica de prerrequisitos
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {activeProjection.roadmap.map((sem) => (
                    <div
                      key={`${sem.termIndex}-${sem.stepIndex}`}
                      className={`rounded-lg border p-3 flex flex-col gap-2 ${
                        sem.isCurrentInProgress
                          ? 'border-[#C0811A]/50 bg-[#FFFDF7] dark:bg-[#231D12]'
                          : 'border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E7EB] dark:border-[#2A303C]">
                        <div>
                          <div className="text-xs font-bold text-[#1E242B] dark:text-white flex items-center gap-1.5">
                            <span>{sem.label}</span>
                            {sem.isCurrentInProgress && (
                              <span className="rounded bg-[#F4E6CA] dark:bg-[#443214] px-1.5 py-0.5 text-[9.5px] font-bold text-[#84550C] dark:text-[#F3CE8A]">
                                Cursando
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-[#7A8494] tabular-nums">
                            +{formatYears(sem.stepIndex * 0.5)} años acum.
                          </div>
                        </div>
                        <span className="rounded bg-white dark:bg-[#14171D] border border-[#E3E5E8] dark:border-[#2C323E] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#222831] dark:text-[#E5E7EB]">
                          {sem.totalCredits} cr
                        </span>
                      </div>

                      {sem.note && (
                        <p className="text-[10.5px] leading-snug text-[#1B4D89] dark:text-[#9BC4F5] bg-[#EEF4FB] dark:bg-[#132033] rounded px-2 py-1">
                          {sem.note}
                        </p>
                      )}

                      {sem.courses.length === 0 ? (
                        <p className="text-[11px] italic text-[#7A8494] py-2">
                          Semestre retrasado por reprobación simulada.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {sem.courses.map((c) => {
                            const style = CATEGORY_STYLES[c.category];
                            const override = customOverrides[c.id];
                            const isFailedHere = sem.stepIndex === 1 && failedSet.has(c.id);
                            return (
                              <li
                                key={c.id}
                                className={`flex items-center justify-between gap-2 text-[11px] rounded px-2 py-1 border ${
                                  isFailedHere
                                    ? 'border-[#D32C2C]/45 bg-[#FCF0F0] dark:bg-[#331517] line-through opacity-80'
                                    : 'border-black/[0.05] dark:border-white/[0.06] bg-white dark:bg-[#14171D]'
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`w-2 h-2 rounded-xs shrink-0 ${style.legendDot}`}
                                  />
                                  <span className="tabular-nums font-bold text-[#1E242B] dark:text-[#F0F2F5] shrink-0">
                                    {override?.customCode?.trim() || c.code}
                                  </span>
                                  <span className="truncate text-[#4B5565] dark:text-[#CBD2DC]">
                                    {override?.customName?.trim() || c.name}
                                  </span>
                                </div>
                                <span className="tabular-nums text-[10px] font-semibold text-[#7A8494] shrink-0">
                                  {c.credits} cr
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
