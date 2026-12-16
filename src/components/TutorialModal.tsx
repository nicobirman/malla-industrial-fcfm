import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  X,
} from 'lucide-react';

interface TutorialStep {
  id: string;
  target?: string; // matches [data-tour="..."] on the visible element
  badge: string;
  title: string;
  description: string;
  tip?: string;
}

const TOUR_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    badge: 'Bienvenida',
    title: '¡Bienvenido Industrial!',
    description:
      'Esta es tu malla interactiva de Ingeniería Civil Industrial (FCFM – U. de Chile). En 6 pasos rápidos te mostramos dónde está cada herramienta sobre la misma página.',
    tip: 'Puedes avanzar con "Siguiente" o con las flechas del teclado (← →).',
  },
  {
    id: 'semester',
    target: 'semester-col',
    badge: 'Semestres y ramos',
    title: 'Marca tus ramos aprobados y cursando',
    description:
      'Haz clic en cualquier ramo para aprobarlo, o clic derecho (o el ícono de reloj) para marcarlo como "Cursando". Usa el botón ✓ en el encabezado del semestre para aprobarlo completo en un clic.',
    tip: 'Pasa el cursor sobre cualquier ramo para ver las flechas de prerrequisitos y qué desbloquea.',
  },
  {
    id: 'electives',
    target: 'elective-slot',
    badge: 'Electivos y detalles',
    title: 'Elige entre los 3.326 ramos oficiales de U-Campus',
    description:
      'En cualquier bloque de Electivo, Formación Integral o Especialización, toca el ícono (i) para abrir el catálogo oficial de U-Campus, buscar por código o departamento y asignar el ramo con sus créditos reales.',
    tip: 'En PC también puedes arrastrar un ramo a otro semestre o soltarlo encima de otro para intercambiarlos.',
  },
  {
    id: 'progress',
    target: 'progress-bar',
    badge: 'Avance de carrera',
    title: 'Sigue tus créditos por etapa y CR300',
    description:
      'Aquí ves tu porcentaje total y tu avance separado en Plan Común (azul), Licenciatura y Especialidad (rojo DII), además de cuántos créditos te faltan para desbloquear Proyecto de Título (CR300).',
  },
  {
    id: 'graduation',
    target: 'graduation-bar',
    badge: 'Tiempos y simulador',
    title: 'Calcula cuándo egresas y simula reprobaciones',
    description:
      'Configura tu año de ingreso y carga (de 18 a 42 cr/sem). Haz clic en "Proyección / Simular reprobación" para ver tu ruta semestre a semestre (1 sem = 0,5 años) y probar qué pasa si te echas algún ramo.',
  },
  {
    id: 'controls',
    target: 'controls-bar',
    badge: 'Buscador y filtros',
    title: 'Busca por apodo DII, filtra y muestra flechas',
    description:
      'Busca ramos por código, nombre o apodo (ej. "Opti", "Proba", "Evalua"), filtra solo los "Disponibles", cambia qué hace el clic izquierdo o activa "Flechas" para ver todas las conexiones.',
  },
  {
    id: 'utilities',
    target: 'top-utilities',
    badge: 'Guía DII, respaldo y tema',
    title: 'Guarda tu avance y cambia a modo oscuro',
    description:
      'Tu progreso se guarda solo en este navegador. Usa Exportar / Importar JSON para llevarlo del PC al celular, abre la Guía DII para ver contactos y reglas, y alterna entre Claro y Oscuro.',
    tip: 'Puedes volver a ver este recorrido cuando quieras en el botón morado "Tutorial de uso".',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

function findVisibleTarget(targetName: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${targetName}"]`);
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1200, height: 800 });
  const [cardHeight, setCardHeight] = useState(290);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Reset to step 0 whenever opened
  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (!open) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (cardRef.current) {
      setCardHeight(cardRef.current.offsetHeight);
    }

    if (!currentStep.target) {
      setTargetRect(null);
      return;
    }

    const el = findVisibleTarget(currentStep.target);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 6;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [open, currentStep.target]);

  // Scroll target into view gently and measure
  useLayoutEffect(() => {
    if (!open) return;
    if (currentStep.target) {
      const el = findVisibleTarget(currentStep.target);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    }
    measureTarget();
    const t1 = window.setTimeout(measureTarget, 180);
    const t2 = window.setTimeout(measureTarget, 400);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, stepIndex, currentStep.target, measureTarget]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (isLast) onClose();
        else setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isLast, onClose]);

  if (!open) return null;

  // Compute safe popover card position relative to spotlighted target using actual card height
  const cardWidth = Math.min(390, viewport.width - 24);
  const measuredCardHeight = Math.max(240, cardHeight);
  let cardStyle: React.CSSProperties;

  if (!targetRect) {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: Math.min(440, viewport.width - 24),
      maxHeight: 'calc(100dvh - 24px)',
    };
  } else {
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.width - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    let top = targetRect.top + targetRect.height + 14;
    let left = targetRect.left + targetRect.width / 2 - cardWidth / 2;

    if (spaceBelow >= measuredCardHeight + 16) {
      top = targetRect.top + targetRect.height + 14;
    } else if (spaceAbove >= measuredCardHeight + 16) {
      top = targetRect.top - measuredCardHeight - 14;
    } else if (spaceRight >= cardWidth + 20) {
      left = targetRect.left + targetRect.width + 16;
      top = Math.max(16, Math.min(targetRect.top + 20, viewport.height - measuredCardHeight - 16));
    } else if (spaceLeft >= cardWidth + 20) {
      left = targetRect.left - cardWidth - 16;
      top = Math.max(16, Math.min(targetRect.top + 20, viewport.height - measuredCardHeight - 16));
    } else {
      top = Math.max(12, viewport.height - measuredCardHeight - 14);
    }

    left = Math.max(12, Math.min(left, viewport.width - cardWidth - 12));
    top = Math.max(12, Math.min(top, viewport.height - measuredCardHeight - 14));

    cardStyle = {
      top: `${top}px`,
      left: `${left}px`,
      width: `${cardWidth}px`,
      maxHeight: 'calc(100dvh - 24px)',
    };
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={currentStep.title}>
      {/* Backdrop: either full dim (welcome step) or click-blocking layer around spotlight */}
      <div
        className={`fixed inset-0 transition-opacity duration-200 ${
          targetRect ? 'bg-transparent' : 'bg-black/65 backdrop-blur-[2px]'
        }`}
        onClick={onClose}
      />

      {/* Live Spotlight Cutout around target element */}
      {targetRect && (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-[#8B5CF6] transition-all duration-300 ease-out"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            boxShadow: '0 0 0 9999px rgba(10, 13, 20, 0.68), 0 0 0 4px rgba(139, 92, 246, 0.28)',
          }}
        />
      )}

      {/* Floating Guided Tour Card */}
      <div
        ref={cardRef}
        className="fixed z-50 rounded-xl border border-[#DCDFE4] dark:border-[#2E3442] bg-white dark:bg-[#14171D] shadow-2xl overflow-y-auto transition-all duration-200"
        style={cardStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top purple/DII accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D32C2C]" />

        <div className="p-4 sm:p-5 space-y-3">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {isFirst && (
                <span className="w-8 h-8 rounded-lg bg-[#F3EEFF] dark:bg-[#24163D] text-[#7C3AED] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </span>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#F3EEFF] dark:bg-[#24163D] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] dark:text-[#C4B5FD]">
                    {currentStep.badge}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[#7A8494]">
                    {stepIndex + 1} / {TOUR_STEPS.length}
                  </span>
                </div>
                <h2
                  className={`mt-1 font-extrabold tracking-tight text-[#1E242B] dark:text-white leading-snug ${
                    isFirst ? 'text-lg' : 'text-sm sm:text-base'
                  }`}
                >
                  {currentStep.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Omitir tutorial"
              className="p-1 rounded-md text-[#7A8494] hover:bg-[#F3F4F6] dark:hover:bg-[#232833] hover:text-[#1E242B] dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Description */}
          <p className="text-xs leading-relaxed text-[#4B5565] dark:text-[#CBD2DC]">
            {currentStep.description}
          </p>

          {currentStep.tip && (
            <p className="rounded-md bg-[#F5F3FF] dark:bg-[#1E1630] border border-[#7C3AED]/20 px-2.5 py-1.5 text-[11px] leading-snug text-[#5B21B6] dark:text-[#D8B4FE]">
              {currentStep.tip}
            </p>
          )}

          {/* Step progress dots */}
          <div className="flex items-center gap-1 pt-0.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Ir al paso ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-[#7C3AED]'
                    : idx < stepIndex
                    ? 'w-2 bg-[#7C3AED]/45'
                    : 'w-2 bg-[#DCDFE4] dark:bg-[#2E3442]'
                }`}
              />
            ))}
          </div>

          {/* Navigation buttons */}
          <div className="pt-2 border-t border-[#EAECEF] dark:border-[#262B35] flex items-center justify-between gap-2">
            {isFirst ? (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-[#6E7889] hover:text-[#1E242B] dark:hover:text-white px-1 py-1"
              >
                Omitir
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCDFE4] dark:border-[#2E3442] bg-white dark:bg-[#191D25] hover:bg-[#F5F6F8] dark:hover:bg-[#232833] px-2.5 py-1.5 text-xs font-semibold text-[#3B4452] dark:text-[#E5E7EB] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Anterior
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIndex((i) => i + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-3.5 py-1.5 text-xs font-bold shadow-xs transition-colors"
            >
              {isFirst ? (
                <>
                  Empezar recorrido
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  ¡Listo, empezar!
                </>
              ) : (
                <>
                  Siguiente
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
