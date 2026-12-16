import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Edit3, Search, X } from 'lucide-react';
import type {
  CatalogCourseOption,
  Course,
  CustomCourseOverride,
  ElectiveCatalogKey,
} from '../types/curriculum';

type ElectivesCatalogMap = Record<ElectiveCatalogKey, CatalogCourseOption[]>;

let catalogCache: ElectivesCatalogMap | null = null;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function getCatalogKeyForCourse(course: Course): ElectiveCatalogKey | null {
  if (!course.isCustomizable) return null;
  if (course.category === 'especializacion') return 'especializacion';
  if (course.category === 'electivo_licenciatura') return 'electivo_licenciatura';
  if (course.category === 'electivo_especialidad') return 'electivo_especialidad';
  if (course.category === 'formacion_integral') {
    return course.stage === 'plan_comun'
      ? 'formacion_integral_pc'
      : 'formacion_integral_lic';
  }
  return null;
}

const CATALOG_TITLES: Record<ElectiveCatalogKey, string> = {
  formacion_integral_pc: 'Formación Integral · Plan Común',
  formacion_integral_lic: 'Formación Integral · Licenciatura',
  electivo_licenciatura: 'Electivos de Licenciatura',
  especializacion: 'Especialización DII (elegir 4 de 9)',
  electivo_especialidad: 'Electivos de Especialidad',
};

interface ElectiveSelectorProps {
  course: Course;
  override?: CustomCourseOverride;
  usedCodesElsewhere: Set<string>;
  onSelect: (override: CustomCourseOverride | null) => void;
}

const PAGE_SIZE = 40;

export const ElectiveSelector: React.FC<ElectiveSelectorProps> = ({
  course,
  override,
  usedCodesElsewhere,
  onSelect,
}) => {
  const catalogKey = getCatalogKeyForCourse(course);
  const [catalog, setCatalog] = useState<ElectivesCatalogMap | null>(catalogCache);
  const [search, setSearch] = useState('');
  const [selectedPrefix, setSelectedPrefix] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [manualMode, setManualMode] = useState(false);

  // Lazy load the official U-Campus catalog JSON on demand
  useEffect(() => {
    if (catalogCache) {
      setCatalog(catalogCache);
      return;
    }
    let active = true;
    import('../data/electivesCatalog.json').then((mod) => {
      const data = mod.default as ElectivesCatalogMap;
      catalogCache = data;
      if (active) setCatalog(data);
    });
    return () => {
      active = false;
    };
  }, []);

  // Reset filters when switching to another course slot
  useEffect(() => {
    setSearch('');
    setSelectedPrefix('ALL');
    setVisibleCount(PAGE_SIZE);
    setManualMode(false);
  }, [course.id]);

  const candidates = useMemo<CatalogCourseOption[]>(() => {
    if (!catalog || !catalogKey) return [];
    return catalog[catalogKey] ?? [];
  }, [catalog, catalogKey]);

  const prefixCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of candidates) {
      counts.set(c.prefix, (counts.get(c.prefix) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [candidates]);

  const filtered = useMemo(() => {
    const q = normalizeText(search.trim());
    return candidates.filter((item) => {
      if (selectedPrefix !== 'ALL' && item.prefix !== selectedPrefix) return false;
      if (!q) return true;
      return (
        normalizeText(item.code).includes(q) || normalizeText(item.name).includes(q)
      );
    });
  }, [candidates, selectedPrefix, search]);

  if (!catalogKey) return null;

  const displayed = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;
  const hasSelection = Boolean(override?.customCode?.trim() || override?.customName?.trim());

  return (
    <section className="rounded-lg border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] p-3.5 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5565] dark:text-[#CBD2DC]">
            {CATALOG_TITLES[catalogKey]}
          </h3>
          <p className="text-[10.5px] text-[#7A8494] mt-0.5 tabular-nums">
            Catálogo oficial U-Campus · {candidates.length.toLocaleString('es-CL')} ramos candidatos
          </p>
        </div>
        {hasSelection && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-[11px] font-semibold text-[#D32C2C] hover:underline shrink-0"
          >
            Quitar
          </button>
        )}
      </div>

      {/* Currently chosen pill */}
      {hasSelection && (
        <div className="rounded-md border border-[#1F7A4D]/35 bg-[#F2FAF5] dark:bg-[#12261C] px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#1F7A4D] dark:text-[#6EE7A8] shrink-0" />
              <span className="tabular-nums font-bold text-[#1A653F] dark:text-[#8BDAB0]">
                {override?.customCode || course.code}
              </span>
              {override?.customCredits !== undefined && (
                <span className="tabular-nums text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E0F2E8] dark:bg-[#193B29] text-[#1A653F] dark:text-[#8BDAB0]">
                  {override.customCredits} cr
                </span>
              )}
            </div>
            <p className="text-[#222831] dark:text-[#E5E7EB] font-medium truncate mt-0.5">
              {override?.customName}
            </p>
          </div>
        </div>
      )}

      {/* Search + Department Prefix Filter */}
      {!manualMode ? (
        <>
          {candidates.length > 12 && (
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#7A8494] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Buscar por código o nombre..."
                  className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] pl-8 pr-7 py-1.5 text-xs text-[#1E242B] dark:text-white placeholder:text-[#8A94A6] focus:outline-none focus:border-[#D32C2C]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpiar búsqueda de catálogo"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7A8494]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {prefixCounts.length > 1 && (
                <select
                  aria-label="Filtrar por prefijo o departamento"
                  value={selectedPrefix}
                  onChange={(e) => {
                    setSelectedPrefix(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2 py-1.5 text-xs font-semibold tabular-nums text-[#222831] dark:text-[#E5E7EB] max-w-[116px] focus:outline-none focus:border-[#D32C2C]"
                >
                  <option value="ALL">Todos ({candidates.length})</option>
                  {prefixCounts.map(([prefix, count]) => (
                    <option key={prefix} value={prefix}>
                      {prefix} ({count})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Candidate List */}
          {!catalog ? (
            <p className="text-xs text-[#7A8494] py-3 text-center">
              Cargando catálogo oficial U-Campus...
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-xs text-[#7A8494] py-3 text-center">
              No se encontraron cursos con “{search}”.
            </p>
          ) : (
            <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
              {displayed.map((opt) => {
                const isChosenHere = override?.customCode === opt.code;
                const isUsedElsewhere = usedCodesElsewhere.has(opt.code);
                return (
                  <button
                    key={opt.code}
                    type="button"
                    disabled={isUsedElsewhere}
                    onClick={() =>
                      onSelect({
                        customCode: opt.code,
                        customName: opt.name,
                        customCredits: opt.credits,
                      })
                    }
                    className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isChosenHere
                        ? 'border-[#1F7A4D] bg-[#EAF6EF] dark:bg-[#122B1E] text-[#14472C] dark:text-[#B8EBD0]'
                        : isUsedElsewhere
                        ? 'border-[#E5E7EB] dark:border-[#242934] bg-[#F3F4F6] dark:bg-[#13161C] text-[#9AA3B2] cursor-not-allowed'
                        : 'border-[#E3E5E8] dark:border-[#2A303C] bg-white dark:bg-[#14171D] hover:border-[#D32C2C] text-[#1E242B] dark:text-[#ECEEF2]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="tabular-nums font-bold mr-1.5">{opt.code}</span>
                      <span className="font-medium break-words">{opt.name}</span>
                    </div>
                    <span className="shrink-0 text-[10px] tabular-nums font-semibold px-1.5 py-0.5 rounded bg-[#F1F3F5] dark:bg-[#232833] text-[#5C6778] dark:text-[#98A2B3]">
                      {isUsedElsewhere ? 'Ya elegido' : `${opt.credits} cr`}
                    </span>
                  </button>
                );
              })}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="w-full mt-1 inline-flex items-center justify-center gap-1 rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] hover:bg-[#F5F6F8] dark:hover:bg-[#232833] py-1.5 text-[11px] font-semibold text-[#4B5565] dark:text-[#CBD2DC]"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Mostrar más ({filtered.length - visibleCount} restantes)
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] mb-1">
                Código (opcional)
              </label>
              <input
                type="text"
                value={override?.customCode ?? ''}
                onChange={(e) =>
                  onSelect({
                    customCode: e.target.value,
                    customName: override?.customName ?? '',
                    customCredits: override?.customCredits,
                  })
                }
                placeholder="Ej: CC3001"
                className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2.5 py-1.5 text-xs tabular-nums text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] mb-1">
                Créditos
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={override?.customCredits ?? course.credits}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onSelect({
                    customCode: override?.customCode ?? '',
                    customName: override?.customName ?? '',
                    customCredits: Number.isFinite(val) && val >= 0 ? val : course.credits,
                  });
                }}
                className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2.5 py-1.5 text-xs tabular-nums text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] mb-1">
              Nombre del ramo
            </label>
            <input
              type="text"
              value={override?.customName ?? ''}
              onChange={(e) =>
                onSelect({
                  customCode: override?.customCode ?? '',
                  customName: e.target.value,
                  customCredits: override?.customCredits,
                })
              }
              placeholder="Ej: Curso convalidado / intercambio"
              className="w-full rounded-md border border-[#DCDFE4] dark:border-[#2C323E] bg-white dark:bg-[#14171D] px-2.5 py-1.5 text-xs text-[#1E242B] dark:text-white focus:outline-none focus:border-[#D32C2C]"
            />
          </div>
        </div>
      )}

      {/* Subtle switch between Official Catalog and Manual entry */}
      {catalogKey !== 'especializacion' && (
        <div className="pt-1 border-t border-[#E5E7EB] dark:border-[#2A303C] flex justify-end">
          <button
            type="button"
            onClick={() => setManualMode((m) => !m)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C6778] dark:text-[#98A2B3] hover:text-[#1E242B] dark:hover:text-white"
          >
            <Edit3 className="w-3 h-3" />
            {manualMode ? 'Volver al catálogo U-Campus' : 'Ingresar otro ramo manualmente'}
          </button>
        </div>
      )}
    </section>
  );
};
