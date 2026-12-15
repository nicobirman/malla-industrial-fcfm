import React, { useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCheck,
  Clock,
  Download,
  GitBranch,
  Moon,
  RotateCcw,
  Search,
  Sun,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { STAGE_METADATA, TOTAL_DEGREE_CREDITS } from '../data/curriculum';
import type { CourseStatus, StageId } from '../types/curriculum';
import type { GraduationProjection } from '../utils/graph';

export type ClickActionMode = 'approve' | 'in_progress' | 'inspect';
export type StatusFilter = 'all' | CourseStatus;

interface StatsHeaderProps {
  approvedCredits: number;
  approvedCount: number;
  totalCoursesCount: number;
  inProgressCredits: number;
  inProgressCount: number;
  simulatedUnlocksCount: number;
  stageCredits: Record<StageId, number>;
  entryYear: number;
  creditsPerSemester: number;
  projection: GraduationProjection;
  searchQuery: string;
  statusFilter: StatusFilter;
  clickMode: ClickActionMode;
  showAllConnections: boolean;
  darkMode: boolean;
  onEntryYearChange: (year: number) => void;
  onCreditsPerSemesterChange: (cr: number) => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (f: StatusFilter) => void;
  onClickModeChange: (m: ClickActionMode) => void;
  onToggleShowAllConnections: () => void;
  onToggleDarkMode: () => void;
  onApproveInProgressSemester: () => void;
  onClearInProgress: () => void;
  onOpenRoadmap: () => void;
  onOpenGuide: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetAll: () => void;
}

const ENTRY_YEARS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];
const LOAD_OPTIONS = [18, 24, 30, 36, 42];

function formatYears(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export const StatsHeader: React.FC<StatsHeaderProps> = ({
  approvedCredits,
  approvedCount,
  totalCoursesCount,
  inProgressCredits,
  inProgressCount,
  simulatedUnlocksCount,
  stageCredits,
  entryYear,
  creditsPerSemester,
  projection,
  searchQuery,
  statusFilter,
  clickMode,
  showAllConnections,
  darkMode,
  onEntryYearChange,
  onCreditsPerSemesterChange,
  onSearchChange,
  onStatusFilterChange,
  onClickModeChange,
  onToggleShowAllConnections,
  onToggleDarkMode,
  onApproveInProgressSemester,
  onClearInProgress,
  onOpenRoadmap,
  onOpenGuide,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const progressPct = Math.round((approvedCredits / TOTAL_DEGREE_CREDITS) * 100);
  const reachedCR300 = approvedCredits >= 300;

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-[#14171D] border-b border-[#E3E5E8] dark:border-[#262B35]">
      {/* Official DII Crimson top bar */}
      <div className="h-1 w-full bg-[#D32C2C]" />

      <div className="max-w-[1920px] mx-auto px-4 lg:px-7 py-2.5 space-y-2.5">
        {/* Top Masthead Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Official DII Universidad de Chile Transparent Logo (Light & Dark variants) */}
          <div className="flex items-center gap-4">
            <div className="flex items-center shrink-0">
              <img
                src="./logo-dii-uchile.png"
                alt="Ingeniería Industrial — Universidad de Chile"
                className="h-9 sm:h-10 w-auto object-contain select-none dark:hidden"
              />
              <img
                src="./logo-dii-uchile-dark.png"
                alt="Ingeniería Industrial — Universidad de Chile"
                className="h-9 sm:h-10 w-auto object-contain select-none hidden dark:block"
              />
            </div>
            <div className="hidden sm:block border-l border-[#DCDFE4] dark:border-[#2C323E] pl-4">
              <h1 className="text-[14px] font-bold tracking-tight text-[#1E242B] dark:text-[#F3F4F6] leading-tight">
                Malla Curricular Interactiva
              </h1>
              <p className="text-[11.5px] text-[#5C6778] dark:text-[#9AA3B2] mt-0.5">
                Haz clic para aprobar ramos · Pasa el cursor para ver prerrequisitos y desbloqueos
              </p>
            </div>
          </div>

          {/* Utility Actions + Light/Dark Switch */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D32C2C]/30 dark:border-[#E04343]/40 bg-[#FCF0F0] dark:bg-[#2F1618] hover:bg-[#F8DFDF] dark:hover:bg-[#3F1C1F] px-2.5 py-1.5 text-xs font-semibold text-[#A61E22] dark:text-[#F8B4B4] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Guía DII
            </button>

            <div className="inline-flex items-center rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#1A1E26] overflow-hidden divide-x divide-[#DCDFE4] dark:divide-[#2C323E]">
              <button
                type="button"
                onClick={onExportJson}
                title="Exportar tu avance en JSON"
                className="inline-flex items-center gap-1.5 hover:bg-[#F5F6F8] dark:hover:bg-[#232833] px-2.5 py-1.5 text-xs font-medium text-[#465060] dark:text-[#CBD2DC] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Exportar</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Importar avance desde JSON"
                className="inline-flex items-center gap-1.5 hover:bg-[#F5F6F8] dark:hover:bg-[#232833] px-2.5 py-1.5 text-xs font-medium text-[#465060] dark:text-[#CBD2DC] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Importar</span>
              </button>

              <button
                type="button"
                onClick={onResetAll}
                title="Reiniciar toda la malla"
                className="inline-flex items-center gap-1.5 hover:bg-[#FCF0F0] hover:text-[#B82223] dark:hover:bg-[#311517] dark:hover:text-[#F8B4B4] px-2.5 py-1.5 text-xs font-medium text-[#5C6778] dark:text-[#A3ACB9] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Reiniciar</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJson(file);
                  e.target.value = '';
                }
              }}
            />

            <div
              role="group"
              aria-label="Selector de tema claro u oscuro"
              className="inline-flex items-center rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-[#F3F4F6] dark:bg-[#0F1115] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => {
                  if (darkMode) onToggleDarkMode();
                }}
                aria-pressed={!darkMode}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 transition-colors ${
                  !darkMode
                    ? 'bg-white text-[#1E242B] shadow-2xs'
                    : 'text-[#8B95A5] hover:text-[#E2E6EC]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Claro
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!darkMode) onToggleDarkMode();
                }}
                aria-pressed={darkMode}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 transition-colors ${
                  darkMode
                    ? 'bg-[#232833] text-white shadow-2xs'
                    : 'text-[#5C6778] hover:text-[#1E242B]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Oscuro
              </button>
            </div>
          </div>
        </div>

        {/* Middle Row: Progress + Stage Counters */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch">
          {/* Overall Progress */}
          <div className="xl:col-span-4 rounded-lg border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] px-3 py-1.5 flex flex-col justify-center">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-bold text-[#222831] dark:text-[#F0F2F5]">
                Avance Total
              </span>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-[11px] text-[#5C6778] dark:text-[#98A2B3]">
                  {approvedCount}/{totalCoursesCount} ramos
                </span>
                <span className="font-bold text-[#1E242B] dark:text-white">
                  {approvedCredits}/{TOTAL_DEGREE_CREDITS} cr
                </span>
                <span className="font-bold text-[#D32C2C] dark:text-[#F26666]">
                  {progressPct}%
                </span>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#2A303C] overflow-hidden flex">
              <div
                className="h-full bg-[#D32C2C] dark:bg-[#E04343] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
              {inProgressCredits > 0 && (
                <div
                  className="h-full bg-[#C0811A] dark:bg-[#DE9F35] transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100 - progressPct,
                      Math.round((inProgressCredits / TOTAL_DEGREE_CREDITS) * 100)
                    )}%`,
                  }}
                />
              )}
            </div>
          </div>

          {/* Stage Progress Bars + CR300 */}
          <div className="xl:col-span-8 flex items-stretch gap-2 flex-wrap">
            {(['plan_comun', 'licenciatura', 'especialidad'] as StageId[]).map((stageId) => {
              const meta = STAGE_METADATA[stageId];
              const earned = stageCredits[stageId];
              const pct = Math.round((earned / meta.totalCredits) * 100);
              return (
                <div
                  key={stageId}
                  className="flex-1 min-w-[140px] rounded-lg border border-[#E3E5E8] dark:border-[#262B35] bg-white dark:bg-[#191D25] px-3 py-1.5 flex flex-col justify-center"
                >
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="font-semibold text-[#4B5565] dark:text-[#CBD2DC] flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: meta.accent }}
                      />
                      {meta.shortLabel}
                    </span>
                    <span className="tabular-nums font-bold text-[#222831] dark:text-[#F0F2F5] shrink-0">
                      {earned}/{meta.totalCredits} cr
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-[#EAECEF] dark:bg-[#2A303C] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.accent }}
                    />
                  </div>
                </div>
              );
            })}

            <div
              className={`rounded-lg border px-3 py-1.5 text-[11px] flex flex-col justify-center shrink-0 min-w-[96px] ${
                reachedCR300
                  ? 'border-[#6F2F5E]/40 dark:border-[#A65890]/50 bg-[#F6EFF4] dark:bg-[#2A1625] text-[#501E43] dark:text-[#E2B5D6]'
                  : 'border-[#E3E5E8] dark:border-[#262B35] bg-white dark:bg-[#191D25] text-[#5C6778] dark:text-[#98A2B3]'
              }`}
              title="Requisito de 300 créditos aprobados para Proyecto de Título (IN6193)"
            >
              <span className="font-bold tabular-nums leading-tight">CR300</span>
              <span className="text-[10.5px] tabular-nums">
                {reachedCR300 ? 'Cumplido' : `Faltan ${300 - approvedCredits} cr`}
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Slim Bar: Graduation, 0.5-Year Counter & Semester Roadmap Button */}
        <div className="rounded-lg border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#D32C2C] dark:text-[#F06565] shrink-0" />
              <label
                htmlFor="entry-year-select"
                className="font-semibold text-[#4B5565] dark:text-[#CBD2DC]"
              >
                Ingreso:
              </label>
              <select
                id="entry-year-select"
                value={entryYear}
                onChange={(e) => onEntryYearChange(Number(e.target.value))}
                className="rounded border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2 py-0.5 text-xs font-bold tabular-nums text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
              >
                {ENTRY_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#5C6778] dark:text-[#98A2B3]">Carga:</span>
              <select
                aria-label="Créditos promedio por semestre"
                value={creditsPerSemester}
                onChange={(e) => onCreditsPerSemesterChange(Number(e.target.value))}
                className="rounded border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#222831] dark:text-[#E5E7EB] focus:outline-none focus:border-[#D32C2C]"
              >
                {LOAD_OPTIONS.map((cr) => (
                  <option key={cr} value={cr}>
                    {cr} cr / sem
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {projection.isGraduated ? (
              <div className="font-bold text-[#1F7A4D] dark:text-[#6EE7A8] tabular-nums">
                Malla completada · 5,5 / 5,5 años
              </div>
            ) : (
              <div className="flex items-center gap-3 flex-wrap tabular-nums">
                <div
                  className="flex items-center gap-1.5"
                  title="1 semestre = 0,5 años académicos (11 semestres = 5,5 años)"
                >
                  <span className="text-[#5C6778] dark:text-[#98A2B3]">Avance:</span>
                  <span className="font-bold text-[#1E242B] dark:text-[#F0F2F5]">
                    {formatYears(projection.completedYears)} / 5,5 años
                  </span>
                </div>

                <span className="hidden sm:inline text-[#DCDFE4] dark:text-[#2C323E]">|</span>

                <div className="flex items-center gap-1.5">
                  <span className="text-[#5C6778] dark:text-[#98A2B3]">Te faltan:</span>
                  <span className="font-bold text-[#1E242B] dark:text-[#F0F2F5]">
                    {formatYears(projection.remainingYears)} años ({projection.remainingSemesters}{' '}
                    sem.)
                  </span>
                </div>

                <span className="hidden sm:inline text-[#DCDFE4] dark:text-[#2C323E]">|</span>

                <div className="flex items-center gap-1.5">
                  <span className="text-[#5C6778] dark:text-[#98A2B3]">Egreso est.:</span>
                  <span className="font-bold text-[#D32C2C] dark:text-[#F26666]">
                    {projection.graduationTerm} {projection.graduationYear}
                  </span>
                  <span className="text-[11px] text-[#7A8494] dark:text-[#8E97A7]">
                    ({formatYears(projection.totalDurationYears)} a.)
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenRoadmap}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1B4D89]/30 dark:border-[#4A8BE0]/40 bg-[#EEF4FB] dark:bg-[#142236] hover:bg-[#DCE8F7] dark:hover:bg-[#1B3352] px-2.5 py-1 text-[11px] font-semibold text-[#133866] dark:text-[#A9C9F5] transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Proyección / Simular reprobación
            </button>
          </div>
        </div>

        {/* Active Semester Banner */}
        {inProgressCount > 0 && (
          <div className="rounded-lg border border-[#C0811A]/40 dark:border-[#DE9F35]/40 bg-[#FBF5E9] dark:bg-[#2A2010] px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 flex-wrap text-[#6E4709] dark:text-[#F4D59A]">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Clock className="w-3.5 h-3.5 text-[#C0811A] dark:text-[#DE9F35]" />
                Semestre en curso:
              </span>
              <span className="tabular-nums font-bold bg-[#F3E2C0] dark:bg-[#3F2E14] px-2 py-0.5 rounded">
                {inProgressCount} ramo{inProgressCount === 1 ? '' : 's'} · {inProgressCredits} cr
              </span>
              {simulatedUnlocksCount > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#1B4D89] dark:text-[#9BC4F5]">
                  <ArrowRight className="w-3.5 h-3.5" />
                  Desbloquearía {simulatedUnlocksCount} ramo
                  {simulatedUnlocksCount === 1 ? '' : 's'} nuevo
                  {simulatedUnlocksCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onApproveInProgressSemester}
                className="inline-flex items-center gap-1 rounded-md bg-[#1F6E4A] hover:bg-[#175539] text-white px-2.5 py-1 text-xs font-semibold transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Aprobar semestre ({inProgressCount})
              </button>
              <button
                type="button"
                onClick={onClearInProgress}
                className="inline-flex items-center gap-1 rounded-md border border-[#C0811A]/40 hover:bg-[#F3E2C0] dark:hover:bg-[#3F2E14] px-2 py-1 text-xs font-medium text-[#6E4709] dark:text-[#F4D59A] transition-colors"
              >
                Limpiar
              </button>
            </div>
          </div>
        )}

        {/* Controls Row: Search, Filters, Modes */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-xs min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#7A8494] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar código, ramo o apodo (Opti, Proba)..."
                className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-[#FAFAFA] dark:bg-[#191D25] pl-8 pr-7 py-1 text-xs text-[#1E242B] dark:text-[#F0F2F5] placeholder:text-[#8A94A6] focus:outline-none focus:border-[#D32C2C] dark:focus:border-[#E04343] focus:bg-white dark:focus:bg-[#14171D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7A8494] hover:text-[#222831] dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex items-center rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-[#F3F4F6] dark:bg-[#0F1115] p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'available', label: 'Disponibles' },
                  { id: 'in_progress', label: 'Cursando' },
                  { id: 'approved', label: 'Aprobados' },
                  { id: 'locked', label: 'Bloqueados' },
                ] as { id: StatusFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onStatusFilterChange(tab.id)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#232833] text-[#1E242B] dark:text-white shadow-2xs'
                      : 'text-[#5C6778] dark:text-[#8E97A7] hover:text-[#1E242B] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div
              className="inline-flex items-center rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-[#F3F4F6] dark:bg-[#0F1115] p-0.5 text-[11px] font-semibold"
              title="Acción al hacer clic izquierdo sobre un ramo"
            >
              <span className="px-2 text-[#6B7585] dark:text-[#8A94A6] hidden sm:inline">
                Clic:
              </span>
              {(
                [
                  { id: 'approve', label: 'Aprobar' },
                  { id: 'in_progress', label: 'Cursando' },
                  { id: 'inspect', label: 'Detalle' },
                ] as { id: ClickActionMode; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onClickModeChange(mode.id)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    clickMode === mode.id
                      ? 'bg-[#D32C2C] text-white'
                      : 'text-[#5C6778] dark:text-[#9BA4B4] hover:text-[#1E242B] dark:hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleShowAllConnections}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                showAllConnections
                  ? 'border-[#1B4D89] dark:border-[#4A8BE0] bg-[#EEF4FB] dark:bg-[#142236] text-[#133866] dark:text-[#A9C9F5]'
                  : 'border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#1A1E26] text-[#5C6778] dark:text-[#B0B8C5] hover:bg-[#F5F6F8] dark:hover:bg-[#232833]'
              }`}
              title="Mostrar todas las conexiones de fondo"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Flechas
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
