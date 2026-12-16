import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  GripVertical,
  Info,
  Lock,
  Unlock,
} from 'lucide-react';
import type { Course, CourseStatus, CustomCourseOverride } from '../types/curriculum';
import { CATEGORY_STYLES } from '../utils/categoryStyles';

export type HighlightRole =
  | 'none'
  | 'focused'
  | 'direct_prereq'
  | 'ancestor_prereq'
  | 'direct_unlock'
  | 'descendant_unlock'
  | 'dimmed';

interface CourseCardProps {
  course: Course;
  status: CourseStatus;
  highlightRole: HighlightRole;
  isSelected: boolean;
  isSearchMatch: boolean;
  isSimulatedUnlock: boolean;
  isMoved?: boolean;
  hasPrereqOrderWarning?: boolean;
  isDragging?: boolean;
  isSwapTarget?: boolean;
  enableDrag?: boolean;
  immediateUnlockCount: number;
  missingPrereqCount: number;
  approvedCredits: number;
  customOverride?: CustomCourseOverride;
  registerRef: (id: string, el: HTMLDivElement | null) => void;
  onCardClick: (course: Course) => void;
  onToggleInProgress: (course: Course, e: React.MouseEvent) => void;
  onOpenDetail: (course: Course, e: React.MouseEvent) => void;
  onHoverStart: (id: string) => void;
  onHoverEnd: () => void;
  onDragStart?: (courseId: string, e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDragOverCard?: (courseId: string, e: React.DragEvent) => void;
  onDragLeaveCard?: (courseId: string) => void;
  onDropOnCard?: (targetCourseId: string, e: React.DragEvent) => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({
  course,
  status,
  highlightRole,
  isSelected,
  isSearchMatch,
  isSimulatedUnlock,
  isMoved = false,
  hasPrereqOrderWarning = false,
  isDragging = false,
  isSwapTarget = false,
  enableDrag = false,
  immediateUnlockCount,
  missingPrereqCount,
  approvedCredits,
  customOverride,
  registerRef,
  onCardClick,
  onToggleInProgress,
  onOpenDetail,
  onHoverStart,
  onHoverEnd,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDragLeaveCard,
  onDropOnCard,
}) => {
  const catStyle = CATEGORY_STYLES[course.category];
  const displayCode = customOverride?.customCode?.trim() || course.code;
  const displayName = customOverride?.customName?.trim() || course.name;
  const displayCredits = customOverride?.customCredits ?? course.credits;

  let ringClasses = 'border-[#DDE0E5] dark:border-[#2A303C]';
  let opacityClass = 'opacity-100';
  let bgClass = 'bg-white dark:bg-[#181C24]';

  if (status === 'approved') {
    bgClass = catStyle.approvedBg;
    ringClasses = catStyle.approvedBorder;
  } else if (status === 'in_progress') {
    bgClass = 'bg-[#FFFDF7] dark:bg-[#231D12]';
    ringClasses = 'border-[#C0811A] dark:border-[#DE9F35] ring-1 ring-[#C0811A]/35';
  } else if (status === 'available') {
    bgClass = 'bg-white dark:bg-[#1A1E27]';
    ringClasses = 'border-[#CFD4DC] dark:border-[#343B4A] shadow-[0_1px_2px_rgba(16,24,40,0.04)]';
  } else if (status === 'locked') {
    bgClass = 'bg-[#F5F6F8] dark:bg-[#13161C]';
    ringClasses = 'border-[#E5E7EB] dark:border-[#222731]';
    opacityClass = isSimulatedUnlock ? 'opacity-95' : 'opacity-60 hover:opacity-95';
  }

  if (highlightRole === 'focused' || isSelected) {
    ringClasses = 'border-[#1E242B] dark:border-white ring-2 ring-[#D32C2C]/45 shadow-md z-20';
    opacityClass = 'opacity-100';
  } else if (highlightRole === 'direct_prereq') {
    ringClasses =
      status === 'approved'
        ? 'border-[#1F7A4D] ring-2 ring-[#1F7A4D]/35 shadow-sm z-10'
        : 'border-[#C0811A] ring-2 ring-[#C0811A]/40 shadow-sm z-10';
    opacityClass = 'opacity-100';
  } else if (highlightRole === 'ancestor_prereq') {
    ringClasses = 'border-[#C0811A]/60 ring-1 ring-[#C0811A]/30 z-10';
    opacityClass = 'opacity-95';
  } else if (highlightRole === 'direct_unlock') {
    ringClasses = 'border-[#1B4D89] dark:border-[#5594E6] ring-2 ring-[#1B4D89]/40 shadow-sm z-10';
    opacityClass = 'opacity-100';
  } else if (highlightRole === 'descendant_unlock') {
    ringClasses = 'border-[#1B4D89]/55 dark:border-[#5594E6]/55 ring-1 ring-[#1B4D89]/25 z-10';
    opacityClass = 'opacity-90';
  } else if (highlightRole === 'dimmed') {
    opacityClass = 'opacity-20';
  }

  if (isSearchMatch) {
    ringClasses = 'border-[#D32C2C] ring-2 ring-[#D32C2C]/40 shadow-md z-20';
    opacityClass = 'opacity-100';
  }

  if (isSwapTarget) {
    ringClasses =
      'border-[#D32C2C] ring-2 ring-[#D32C2C] shadow-lg scale-[1.02] z-30';
    opacityClass = 'opacity-100';
  }

  if (isDragging) {
    opacityClass = 'opacity-35 scale-[0.98]';
  }

  const missingCredits =
    course.minCreditsRequired && approvedCredits < course.minCreditsRequired
      ? course.minCreditsRequired - approvedCredits
      : 0;

  return (
    <div
      ref={(el) => registerRef(course.id, el)}
      role="button"
      tabIndex={0}
      draggable={enableDrag}
      onDragStart={enableDrag && onDragStart ? (e) => onDragStart(course.id, e) : undefined}
      onDragEnd={enableDrag && onDragEnd ? () => onDragEnd() : undefined}
      onDragOver={
        enableDrag && onDragOverCard
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              onDragOverCard(course.id, e);
            }
          : undefined
      }
      onDragLeave={
        enableDrag && onDragLeaveCard ? () => onDragLeaveCard(course.id) : undefined
      }
      onDrop={
        enableDrag && onDropOnCard
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              onDropOnCard(course.id, e);
            }
          : undefined
      }
      onClick={() => onCardClick(course)}
      onContextMenu={(e) => {
        e.preventDefault();
        onToggleInProgress(course, e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCardClick(course);
        }
      }}
      onMouseEnter={() => onHoverStart(course.id)}
      onMouseLeave={onHoverEnd}
      className={`course-card group relative flex flex-col rounded-lg border overflow-hidden select-none ${
        enableDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${bgClass} ${ringClasses} ${opacityClass}`}
      aria-label={`${displayCode} ${displayName}`}
    >
      {/* Swap target overlay indicator */}
      {isSwapTarget && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#D32C2C]/15 dark:bg-[#D32C2C]/25 backdrop-blur-[1px]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#D32C2C] px-2 py-1 text-[10.5px] font-bold text-white shadow-md">
            <ArrowLeftRight className="w-3 h-3" />
            Intercambiar
          </span>
        </div>
      )}

      {/* Slim category top rule */}
      <div className={`h-[3px] w-full ${catStyle.topBar}`} />

      {/* Compact Header: Grip + Code + Credits */}
      <div
        className={`flex items-center justify-between gap-1 px-2 py-1 border-b border-black/[0.05] dark:border-white/[0.05] ${catStyle.headerBg}`}
      >
        <div className="flex items-center gap-1 min-w-0">
          {enableDrag && (
            <GripVertical className="hidden lg:block w-3 h-3 shrink-0 text-black/25 dark:text-white/25 group-hover:text-black/50 dark:group-hover:text-white/50 -ml-0.5" />
          )}
          {status === 'approved' && (
            <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#1F7A4D] text-white shrink-0">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
          {status === 'in_progress' && (
            <Clock className="w-3 h-3 shrink-0 text-[#C0811A] dark:text-[#DE9F35]" />
          )}
          {status === 'locked' && (
            <Lock className="w-2.5 h-2.5 shrink-0 text-[#8A94A6] dark:text-[#636C7B]" />
          )}
          {status === 'available' && (
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${catStyle.topBar}`}
              title="Disponible para inscribir"
            />
          )}
          <span
            className={`tabular-nums text-[11px] font-bold tracking-tight truncate ${catStyle.headerText}`}
          >
            {displayCode}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasPrereqOrderWarning && (
            <span
              title="Este ramo quedó ubicado en un semestre igual o anterior a uno de sus prerrequisitos"
              className="text-[#C0811A] dark:text-[#F0BA58]"
            >
              <AlertTriangle className="w-3 h-3" />
            </span>
          )}
          <span
            className={`rounded px-1.5 py-[1px] tabular-nums text-[10.5px] font-semibold leading-tight ${catStyle.badgeBg} ${catStyle.badgeText}`}
          >
            {displayCredits} cr
          </span>
        </div>
      </div>

      {/* Compact Body */}
      <div className="flex-1 px-2 py-1.5 flex flex-col justify-between gap-1 min-h-[54px]">
        <div className="min-w-0">
          <p
            className={`text-[11.5px] leading-[1.28] font-semibold line-clamp-2 ${
              status === 'approved'
                ? 'text-[#374151] dark:text-[#D1D5DB]'
                : status === 'locked'
                ? 'text-[#6B7280] dark:text-[#868F9E]'
                : 'text-[#1E242B] dark:text-[#F3F4F6]'
            }`}
            title={displayName}
          >
            {displayName}
          </p>

          {course.allowedFITypes && !customOverride?.customName && (
            <span className="block mt-0.5 tabular-nums text-[9.5px] font-medium text-[#7C4D25] dark:text-[#D7AF8B]">
              {course.allowedFITypes}
            </span>
          )}
        </div>

        {/* Clean, low-noise bottom bar */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="flex items-center gap-1 min-w-0">
            {highlightRole === 'direct_prereq' ? (
              <span
                className={`inline-flex items-center rounded px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide ${
                  status === 'approved'
                    ? 'bg-[#E6F4EC] text-[#1A653F] dark:bg-[#143323] dark:text-[#8BDAB0]'
                    : 'bg-[#FBF0DA] text-[#8A5A0B] dark:bg-[#3A280D] dark:text-[#F4CB7D]'
                }`}
              >
                {status === 'approved' ? 'Req. OK' : 'Req. falta'}
              </span>
            ) : highlightRole === 'direct_unlock' ? (
              <span className="inline-flex items-center gap-0.5 rounded bg-[#E7F0FA] dark:bg-[#172B45] px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide text-[#133866] dark:text-[#A9C9F5]">
                <Unlock className="w-2.5 h-2.5" />
                Desbloquea
              </span>
            ) : status === 'approved' ? (
              <span className="text-[10px] font-semibold text-[#1F7A4D] dark:text-[#6EE7A8]">
                Aprobado{isMoved ? ' · Movido' : ''}
              </span>
            ) : status === 'in_progress' ? (
              <span className="text-[10px] font-semibold text-[#A46B12] dark:text-[#F0BA58]">
                Cursando
              </span>
            ) : status === 'available' ? (
              immediateUnlockCount > 0 ? (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#1B4D89] dark:text-[#8BBBF5]"
                  title={`Aprobar este ramo desbloquea inmediatamente ${immediateUnlockCount} ramo(s)`}
                >
                  <ArrowUpRight className="w-3 h-3" />
                  Abre {immediateUnlockCount}
                </span>
              ) : (
                <span className="text-[10px] font-medium text-[#5C6778] dark:text-[#9AA3B2]">
                  {isMoved ? 'Movido' : 'Disponible'}
                </span>
              )
            ) : isSimulatedUnlock ? (
              <span
                className="inline-flex items-center gap-0.5 rounded bg-[#FBF0DA] dark:bg-[#3A280D] px-1 py-[1px] text-[9.5px] font-semibold text-[#8A5A0B] dark:text-[#F4CB7D]"
                title="Se desbloqueará si apruebas los ramos marcados como Cursando"
              >
                <Unlock className="w-2.5 h-2.5" />
                Próx. sem.
              </span>
            ) : (
              <span className="text-[10px] text-[#838D9C] dark:text-[#737C8C] truncate">
                {missingCredits > 0
                  ? `Faltan ${missingCredits} cr`
                  : `Falta${missingPrereqCount === 1 ? '' : 'n'} ${missingPrereqCount} req.`}
              </span>
            )}
          </div>

          {/* Action buttons: always visible on mobile/touch, fade in on hover on desktop */}
          <div
            className={`flex items-center gap-1 lg:gap-0.5 transition-opacity ${
              status === 'in_progress' || isSelected
                ? 'opacity-100'
                : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100'
            }`}
          >
            {status !== 'approved' && (
              <button
                type="button"
                onClick={(e) => onToggleInProgress(course, e)}
                title={
                  status === 'in_progress'
                    ? 'Quitar de Cursando'
                    : 'Marcar como Cursando (clic derecho)'
                }
                aria-label={
                  status === 'in_progress'
                    ? `Quitar ${displayCode} de Cursando`
                    : `Marcar ${displayCode} como Cursando`
                }
                className={`p-1.5 lg:p-0.5 rounded transition-colors ${
                  status === 'in_progress'
                    ? 'bg-[#F4E6CA] text-[#84550C] dark:bg-[#443214] dark:text-[#F3CE8A]'
                    : 'text-[#6E7889] lg:text-[#8A94A6] hover:bg-[#FBF0DA] hover:text-[#84550C] dark:hover:bg-[#3A280D] dark:hover:text-[#F3CE8A]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => onOpenDetail(course, e)}
              title="Ver detalle, prerrequisitos y mover de semestre"
              aria-label={`Ver detalle de ${displayCode}`}
              className="p-1.5 lg:p-0.5 rounded text-[#6E7889] lg:text-[#8A94A6] hover:bg-black/[0.06] hover:text-[#1E242B] dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
            >
              <Info className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
