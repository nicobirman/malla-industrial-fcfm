import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  COURSES,
  SEMESTER_ROMAN,
  SPECIALIZATION_OPTIONS,
  STAGE_METADATA,
} from '../data/curriculum';
import type { Course, CourseStatus, CustomCourseOverride } from '../types/curriculum';
import { CATEGORY_STYLES } from '../utils/categoryStyles';
import {
  getMissingPrerequisites,
  isCourseUnlocked,
  simulateCourseFailureImpact,
  type CourseGraphIndex,
  type GraduationProjection,
} from '../utils/graph';

interface CourseDetailDrawerProps {
  course: Course | null;
  status: CourseStatus | null;
  graph: CourseGraphIndex;
  approvedSet: Set<string>;
  inProgressSet: Set<string>;
  approvedCredits: number;
  entryYear: number;
  creditsPerSemester: number;
  baseProjection: GraduationProjection;
  customOverrides: Record<string, CustomCourseOverride>;
  assignedSemester: number;
  onClose: () => void;
  onSelectCourse: (id: string) => void;
  onSetStatus: (courseId: string, next: 'approved' | 'in_progress' | 'pending') => void;
  onApproveWithAncestors: (courseId: string) => void;
  onUpdateCustomOverride: (courseId: string, override: CustomCourseOverride | null) => void;
  onMoveCourseToSemester: (courseId: string, targetSemester: number) => void;
}

function formatYears(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export const CourseDetailDrawer: React.FC<CourseDetailDrawerProps> = ({
  course,
  status,
  graph,
  approvedSet,
  inProgressSet,
  approvedCredits,
  entryYear,
  creditsPerSemester,
  baseProjection,
  customOverrides,
  assignedSemester,
  onClose,
  onSelectCourse,
  onSetStatus,
  onApproveWithAncestors,
  onUpdateCustomOverride,
  onMoveCourseToSemester,
}) => {
  const failureImpact = useMemo(() => {
    if (!course || !status || status === 'approved' || status === 'locked') return null;
    return simulateCourseFailureImpact(
      course.id,
      COURSES,
      graph,
      approvedSet,
      inProgressSet,
      entryYear,
      creditsPerSemester,
      baseProjection
    );
  }, [
    course,
    status,
    graph,
    approvedSet,
    inProgressSet,
    entryYear,
    creditsPerSemester,
    baseProjection,
  ]);

  if (!course || !status) return null;

  const catStyle = CATEGORY_STYLES[course.category];
  const override = customOverrides[course.id];
  const displayCode = override?.customCode?.trim() || course.code;
  const displayName = override?.customName?.trim() || course.name;

  const directDependents = (graph.directDependents.get(course.id) ?? [])
    .map((id) => graph.byId.get(id))
    .filter((c): c is Course => Boolean(c));

  const allDescendants = graph.allDescendants.get(course.id) ?? new Set<string>();
  const allAncestors = graph.allAncestors.get(course.id) ?? new Set<string>();
  const missingAncestorsCount = Array.from(allAncestors).filter((id) => !approvedSet.has(id)).length;

  const simulatedApproved = new Set(approvedSet);
  simulatedApproved.add(course.id);
  const simulatedCredits = approvedSet.has(course.id)
    ? approvedCredits
    : approvedCredits + course.credits;

  const usedSpecCodes = new Set(
    Object.entries(customOverrides)
      .filter(([id]) => id !== course.id)
      .map(([, v]) => v.customCode)
      .filter(Boolean)
  );

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white dark:bg-[#14171D] border-l border-[#DCDFE4] dark:border-[#262B35] shadow-2xl flex flex-col">
      <div className={`h-1.5 w-full ${catStyle.topBar}`} />

      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E3E5E8] dark:border-[#262B35] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`tabular-nums text-xs font-bold px-2 py-0.5 rounded ${catStyle.badgeBg} ${catStyle.badgeText}`}
            >
              {displayCode}
            </span>
            <span className="text-xs font-semibold text-[#5C6778] dark:text-[#98A2B3]">
              {SEMESTER_ROMAN[assignedSemester]} Semestre
              {assignedSemester !== course.semester ? ` (orig. ${SEMESTER_ROMAN[course.semester]})` : ''} ·{' '}
              {STAGE_METADATA[course.stage].shortLabel}
            </span>
            <span className="tabular-nums text-xs font-bold text-[#222831] dark:text-[#E5E7EB] bg-[#F1F3F5] dark:bg-[#222630] px-2 py-0.5 rounded">
              {course.credits} cr
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold text-[#1E242B] dark:text-white leading-snug">
            {displayName}
          </h2>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-[#5C6778] dark:text-[#9AA3B2]">
              {CATEGORY_LABELS[course.category]}
            </span>
            {course.nickname && (
              <span className="text-xs font-semibold text-[#9B1C1E] dark:text-[#F8B4B4] bg-[#FCF0F0] dark:bg-[#311517] px-2 py-0.5 rounded">
                DII: “{course.nickname}”
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-[#7A8494] hover:text-[#1E242B] hover:bg-[#F3F4F6] dark:hover:text-white dark:hover:bg-[#232833] transition-colors"
          aria-label="Cerrar panel de detalle"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Status actions */}
        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5C6778] dark:text-[#98A2B3] mb-2">
            Estado del ramo
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onSetStatus(course.id, 'approved')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold border transition-colors ${
                status === 'approved'
                  ? 'bg-[#1F7A4D] text-white border-[#1F7A4D]'
                  : 'bg-white dark:bg-[#1B1F28] text-[#222831] dark:text-[#E5E7EB] border-[#DCDFE4] dark:border-[#2E3442] hover:border-[#1F7A4D] hover:text-[#1F7A4D]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Aprobado
            </button>

            <button
              type="button"
              onClick={() => onSetStatus(course.id, 'in_progress')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold border transition-colors ${
                status === 'in_progress'
                  ? 'bg-[#C0811A] text-white border-[#C0811A]'
                  : 'bg-white dark:bg-[#1B1F28] text-[#222831] dark:text-[#E5E7EB] border-[#DCDFE4] dark:border-[#2E3442] hover:border-[#C0811A] hover:text-[#A46B12]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Cursando
            </button>

            <button
              type="button"
              onClick={() => onSetStatus(course.id, 'pending')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold border transition-colors ${
                status === 'available' || status === 'locked'
                  ? 'bg-[#222831] dark:bg-[#E5E7EB] text-white dark:text-[#14171D] border-[#222831] dark:border-[#E5E7EB]'
                  : 'bg-white dark:bg-[#1B1F28] text-[#222831] dark:text-[#E5E7EB] border-[#DCDFE4] dark:border-[#2E3442] hover:border-[#5C6778]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Pendiente
            </button>
          </div>

          {status === 'locked' && missingAncestorsCount > 0 && !course.minCreditsRequired && (
            <button
              type="button"
              onClick={() => onApproveWithAncestors(course.id)}
              className="mt-2.5 w-full flex items-center justify-center gap-2 rounded-md bg-[#FCF0F0] dark:bg-[#311517] hover:bg-[#F8DFDF] dark:hover:bg-[#3F1C1F] border border-[#D32C2C]/35 px-3 py-2 text-xs font-semibold text-[#9B1C1E] dark:text-[#F8B4B4] transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              Aprobar este ramo y sus {missingAncestorsCount} prerrequisito(s) pendientes
            </button>
          )}
        </section>

        {/* Move to another semester (great on both mobile and desktop) */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5C6778] dark:text-[#98A2B3]">
              Semestre en tu malla
            </h3>
            {assignedSemester !== course.semester && (
              <button
                type="button"
                onClick={() => onMoveCourseToSemester(course.id, course.semester)}
                className="text-[11px] font-semibold text-[#D32C2C] hover:underline"
              >
                Volver a Sem {SEMESTER_ROMAN[course.semester]}
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 11 }, (_, idx) => idx + 1).map((sem) => {
              const isCurrent = assignedSemester === sem;
              const isOriginal = course.semester === sem;
              return (
                <button
                  key={sem}
                  type="button"
                  onClick={() => onMoveCourseToSemester(course.id, sem)}
                  className={`rounded-md border py-1.5 text-xs font-bold tabular-nums transition-colors ${
                    isCurrent
                      ? sem <= 4
                        ? 'border-[#1B4D89] bg-[#1B4D89] text-white'
                        : 'border-[#D32C2C] bg-[#D32C2C] text-white'
                      : isOriginal
                      ? 'border-[#5C6778]/50 bg-[#F5F6F8] dark:bg-[#1E232D] text-[#1E242B] dark:text-white'
                      : 'border-[#E3E5E8] dark:border-[#262B35] bg-white dark:bg-[#191D25] text-[#5C6778] dark:text-[#98A2B3] hover:border-[#1E242B] dark:hover:border-white'
                  }`}
                  title={
                    isOriginal
                      ? `${SEMESTER_ROMAN[sem]} Semestre (semestre oficial)`
                      : `Mover a ${SEMESTER_ROMAN[sem]} Semestre`
                  }
                >
                  {SEMESTER_ROMAN[sem]}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-[#7A8494]">
            En PC también puedes arrastrar el ramo a otro semestre o soltarlo encima de otro ramo para intercambiarlos.
          </p>
        </section>

        {/* Failure Impact Simulator Card */}
        {failureImpact && (
          <section
            className={`rounded-lg border p-3.5 space-y-1.5 ${
              failureImpact.delaySemesters > 0
                ? 'border-[#D32C2C]/35 bg-[#FCF4F4] dark:bg-[#2B1416]'
                : 'border-[#1F7A4D]/30 bg-[#F3FAF6] dark:bg-[#12241B]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  failureImpact.delaySemesters > 0
                    ? 'text-[#D32C2C] dark:text-[#F06565]'
                    : 'text-[#1F7A4D] dark:text-[#6EE7A8]'
                }`}
              />
              <span
                className={
                  failureImpact.delaySemesters > 0
                    ? 'text-[#9B1C1E] dark:text-[#F8B4B4]'
                    : 'text-[#1A653F] dark:text-[#8BDAB0]'
                }
              >
                ¿Qué pasa si te echas o postergas este ramo?
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#374151] dark:text-[#D1D5DB] tabular-nums">
              {failureImpact.delaySemesters > 0 ? (
                <>
                  <strong>Ramo crítico:</strong> atrasaría tu egreso en{' '}
                  <strong className="text-[#B82223] dark:text-[#F8B4B4]">
                    +{formatYears(failureImpact.delayYears)} años (+{failureImpact.delaySemesters}{' '}
                    semestre{failureImpact.delaySemesters === 1 ? '' : 's'})
                  </strong>
                  , pasando de <strong>{failureImpact.baseGraduationLabel}</strong> a{' '}
                  <strong>{failureImpact.newGraduationLabel}</strong>.
                </>
              ) : (
                <>
                  <strong>Con holgura:</strong> postergarlo 1 semestre no atrasaría tu egreso
                  estimado (<strong>{failureImpact.baseGraduationLabel}</strong>), siempre que
                  apruebes tu ruta crítica.
                </>
              )}
            </p>
            {failureImpact.blockedCourses.length > 0 && (
              <p className="text-[11px] text-[#5C6778] dark:text-[#98A2B3]">
                Retrasaría para el próximo semestre:{' '}
                <strong className="text-[#1E242B] dark:text-[#E5E7EB]">
                  {failureImpact.blockedCourses.map((c) => c.code).join(', ')}
                </strong>
                .
              </p>
            )}
          </section>
        )}

        {/* Prerequisites */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5C6778] dark:text-[#98A2B3]">
              Prerrequisitos
            </h3>
            {course.prerequisites.length > 0 && (
              <span className="text-[11px] tabular-nums text-[#5C6778] dark:text-[#98A2B3]">
                {course.prerequisites.filter((p) => approvedSet.has(p)).length}/
                {course.prerequisites.length} cumplidos
              </span>
            )}
          </div>

          {course.prerequisites.length === 0 && !course.minCreditsRequired && !course.requiresAuthorization ? (
            <div className="rounded-md border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] px-3 py-2.5 text-xs text-[#5C6778] dark:text-[#9AA3B2] flex items-center gap-2">
              <Unlock className="w-4 h-4 text-[#1F7A4D] shrink-0" />
              Sin prerrequisitos académicos.
            </div>
          ) : (
            <div className="space-y-2">
              {course.minCreditsRequired && (
                <div className="rounded-md border border-[#6F2F5E]/35 dark:border-[#A65890]/40 bg-[#F6EFF4] dark:bg-[#2A1625] p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#501E43] dark:text-[#E2B5D6] flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Requisito CR{course.minCreditsRequired}
                    </span>
                    <span className="tabular-nums text-[#501E43] dark:text-[#EFCEE6]">
                      {approvedCredits} / {course.minCreditsRequired} cr
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-[#E5D2E0] dark:bg-[#43223A] overflow-hidden">
                    <div
                      className="h-full bg-[#6F2F5E] dark:bg-[#B86BA2] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (approvedCredits / course.minCreditsRequired) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {course.requiresAuthorization && (
                <div className="rounded-md border border-[#C0811A]/35 bg-[#FBF5E9] dark:bg-[#2E220F] px-3 py-2 text-xs text-[#84550C] dark:text-[#F3CE8A] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#C0811A]" />
                  Requiere autorización formal del Departamento (Autor.).
                </div>
              )}

              {course.prerequisites.map((prereqId) => {
                const prereq = graph.byId.get(prereqId);
                if (!prereq) return null;
                const isDone = approvedSet.has(prereqId);
                const isTaking = inProgressSet.has(prereqId);

                return (
                  <button
                    key={prereqId}
                    type="button"
                    onClick={() => onSelectCourse(prereqId)}
                    className={`w-full flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                      isDone
                        ? 'border-[#1F7A4D]/35 bg-[#F2FAF5] dark:bg-[#12261C] hover:bg-[#E6F4EC] dark:hover:bg-[#173225]'
                        : isTaking
                        ? 'border-[#C0811A]/40 bg-[#FBF5E9] dark:bg-[#2A2010] hover:bg-[#F5E8CE]'
                        : 'border-[#E3E5E8] dark:border-[#262B35] bg-white dark:bg-[#191D25] hover:bg-[#F5F6F8] dark:hover:bg-[#212630]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1F7A4D] dark:text-[#6EE7A8] shrink-0" />
                      ) : isTaking ? (
                        <Clock className="w-4 h-4 text-[#C0811A] dark:text-[#DE9F35] shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-[#8A94A6] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="tabular-nums text-xs font-bold text-[#1E242B] dark:text-[#F0F2F5]">
                            {prereq.code}
                          </span>
                          <span className="text-[10px] text-[#7A8494]">
                            Sem {SEMESTER_ROMAN[prereq.semester]}
                          </span>
                        </div>
                        <p className="text-xs text-[#4B5565] dark:text-[#CBD2DC] truncate">
                          {prereq.name}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8A94A6] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* What this course unlocks */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5C6778] dark:text-[#98A2B3]">
              Qué desbloquea este ramo
            </h3>
            {allDescendants.size > 0 && (
              <span className="text-[11px] tabular-nums font-semibold text-[#1B4D89] dark:text-[#A9C9F5] bg-[#EEF4FB] dark:bg-[#142236] px-2 py-0.5 rounded">
                {directDependents.length} directo{directDependents.length === 1 ? '' : 's'} ·{' '}
                {allDescendants.size} en cadena
              </span>
            )}
          </div>

          {directDependents.length === 0 ? (
            <div className="rounded-md border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] px-3 py-2.5 text-xs text-[#5C6778] dark:text-[#9AA3B2]">
              No es prerrequisito directo de otros cursos (sus créditos suman para avanzar y cumplir CR300).
            </div>
          ) : (
            <div className="space-y-2">
              {directDependents.map((dep) => {
                const depApproved = approvedSet.has(dep.id);
                const wouldUnlockImmediately =
                  !depApproved &&
                  !isCourseUnlocked(dep, approvedSet, approvedCredits) &&
                  isCourseUnlocked(dep, simulatedApproved, simulatedCredits);
                const otherMissing = getMissingPrerequisites(dep, simulatedApproved);

                return (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => onSelectCourse(dep.id)}
                    className="w-full flex items-center justify-between gap-2 rounded-md border border-[#1B4D89]/25 dark:border-[#3B7DD8]/30 bg-[#F5F9FE] dark:bg-[#131E2E] hover:bg-[#EAF2FC] dark:hover:bg-[#18273B] px-3 py-2 text-left transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="tabular-nums text-xs font-bold text-[#1E242B] dark:text-[#F0F2F5]">
                          {dep.code}
                        </span>
                        <span className="text-[10px] text-[#7A8494]">
                          Sem {SEMESTER_ROMAN[dep.semester]}
                        </span>
                        {depApproved ? (
                          <span className="text-[10px] font-semibold text-[#1A653F] dark:text-[#8BDAB0] bg-[#E6F4EC] dark:bg-[#143323] px-1.5 py-0.5 rounded">
                            Aprobado
                          </span>
                        ) : wouldUnlockImmediately ? (
                          <span className="text-[10px] font-semibold text-[#133866] dark:text-[#C5DCFA] bg-[#DCE8F7] dark:bg-[#1B3352] px-1.5 py-0.5 rounded">
                            Se desbloquea al aprobar este
                          </span>
                        ) : otherMissing.length > 0 ? (
                          <span className="text-[10px] text-[#5C6778] dark:text-[#98A2B3]">
                            También pide: {otherMissing.join(', ')}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-[#1B4D89] dark:text-[#8BBBF5]">
                            Ya desbloqueado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#374151] dark:text-[#D1D5DB] truncate mt-0.5">
                        {dep.name}
                      </p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#1B4D89] dark:text-[#6AA2EB] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Customization */}
        {course.isCustomizable && (
          <section className="rounded-lg border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5565] dark:text-[#CBD2DC]">
                {course.customizableType === 'especializacion'
                  ? 'Elegir curso de Especialización (4 de 9)'
                  : 'Personalizar este espacio'}
              </h3>
              {(override?.customCode || override?.customName) && (
                <button
                  type="button"
                  onClick={() => onUpdateCustomOverride(course.id, null)}
                  className="text-[11px] font-semibold text-[#D32C2C] hover:underline"
                >
                  Restablecer
                </button>
              )}
            </div>

            {course.customizableType === 'especializacion' ? (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {SPECIALIZATION_OPTIONS.map((opt) => {
                  const isChosenHere = override?.customCode === opt.code;
                  const isUsedElsewhere = usedSpecCodes.has(opt.code);
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      disabled={isUsedElsewhere}
                      onClick={() =>
                        onUpdateCustomOverride(course.id, {
                          customCode: opt.code,
                          customName: opt.name,
                        })
                      }
                      className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                        isChosenHere
                          ? 'border-[#1F563F] bg-[#EAF3EF] dark:bg-[#10241C] text-[#143D2C] dark:text-[#B8E6D3]'
                          : isUsedElsewhere
                          ? 'border-[#E3E5E8] dark:border-[#262B35] bg-[#F3F4F6] dark:bg-[#13161C] text-[#9AA3B2] cursor-not-allowed'
                          : 'border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] hover:border-[#1F563F]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="tabular-nums font-bold mr-1.5">{opt.code}</span>
                        <span className="font-medium">{opt.name}</span>
                      </div>
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-[#F1F3F5] dark:bg-[#232833] text-[#5C6778] dark:text-[#98A2B3]">
                        {isUsedElsewhere ? 'Ya elegido' : opt.area}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] mb-1">
                    Código del ramo (opcional)
                  </label>
                  <input
                    type="text"
                    value={override?.customCode ?? ''}
                    onChange={(e) =>
                      onUpdateCustomOverride(course.id, {
                        customCode: e.target.value,
                        customName: override?.customName ?? '',
                      })
                    }
                    placeholder={
                      course.customizableType === 'formacion_integral'
                        ? 'Ej: EH2801 o FG1201'
                        : 'Ej: CC3001 o IN5602'
                    }
                    className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-3 py-1.5 text-xs tabular-nums text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] mb-1">
                    Nombre del ramo
                  </label>
                  <input
                    type="text"
                    value={override?.customName ?? ''}
                    onChange={(e) =>
                      onUpdateCustomOverride(course.id, {
                        customCode: override?.customCode ?? '',
                        customName: e.target.value,
                      })
                    }
                    placeholder={
                      course.customizableType === 'formacion_integral'
                        ? 'Ej: Historia Económica de Chile'
                        : 'Ej: Algoritmos y Estructuras de Datos'
                    }
                    className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-3 py-1.5 text-xs text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {/* DII Guide Note */}
        {course.guideNote && (
          <section className="rounded-lg border border-[#D32C2C]/25 dark:border-[#E04343]/30 bg-[#FCF6F6] dark:bg-[#251517] p-3.5">
            <div className="flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-[#D32C2C] dark:text-[#F06565] shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-[#9B1C1E] dark:text-[#F8B4B4]">
                  Nota Guía DII 2026
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#4B2C2D] dark:text-[#E5C5C6]">
                  {course.guideNote}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
};
