import React from 'react';
import { BookOpen, Briefcase, GraduationCap, Mail, X } from 'lucide-react';
import { DII_CONTACTS, SPECIALIZATION_OPTIONS } from '../data/curriculum';

interface DiiGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const DiiGuideModal: React.FC<DiiGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resumen Guía DII — Ingeniería Civil Industrial"
        className="w-full max-w-3xl max-h-[92dvh] rounded-xl border border-[#DCDFE4] dark:border-[#262B35] bg-white dark:bg-[#14171D] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-[#D32C2C]" />
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E3E5E8] dark:border-[#262B35] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-[#FCF0F0] dark:bg-[#311517] text-[#D32C2C] dark:text-[#F06565]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1E242B] dark:text-white">
                Guía DII — Ingeniería Civil Industrial (2026)
              </h2>
              <p className="text-xs text-[#5C6778] dark:text-[#98A2B3]">
                Requisitos de créditos, cursos de especialización, prácticas y contactos oficiales
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Guía DII"
            className="p-1.5 rounded-md text-[#7A8494] hover:bg-[#F3F4F6] dark:hover:bg-[#232833] hover:text-[#1E242B] dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-xs text-[#4B5565] dark:text-[#CBD2DC]">
          {/* Credits Summary */}
          <section>
            <h3 className="text-sm font-bold text-[#1E242B] dark:text-white flex items-center gap-2 mb-3">
              <GraduationCap className="w-4 h-4 text-[#D32C2C]" />
              Requisitos de Electivos y Formación Integral
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#85522B]/30 bg-[#F6EFE9]/70 dark:bg-[#2B1E14]/60 p-3.5">
                <div className="font-bold text-[#613A1D] dark:text-[#E5C1A1]">
                  12 créditos de Formación Integral
                </div>
                <p className="mt-1 leading-relaxed">
                  <strong>6 cr en Plan Común:</strong> DR, EH, FG, EI o FT.
                  <br />
                  <strong>6 cr en Licenciatura:</strong> solo cursos <strong>EH</strong> y{' '}
                  <strong>FG</strong> (DR e EI no cuentan para Licenciatura).
                </p>
              </div>
              <div className="rounded-lg border border-[#5A7D3B]/30 bg-[#F2F6EE]/70 dark:bg-[#1D2816]/60 p-3.5">
                <div className="font-bold text-[#3C5625] dark:text-[#C5E0AC]">
                  30 créditos de Electivos de Licenciatura
                </div>
                <p className="mt-1 leading-relaxed">
                  5 ramos de 6 créditos. Pueden elegirse entre cursos de cualquier departamento de
                  la facultad, excepto obligatorios de Industrial.
                </p>
              </div>
              <div className="rounded-lg border border-[#1F563F]/30 bg-[#EAF3EF]/70 dark:bg-[#10241C]/60 p-3.5">
                <div className="font-bold text-[#143D2C] dark:text-[#98D6BC]">
                  24 créditos de Especialización (4 de 9)
                </div>
                <p className="mt-1 leading-relaxed">
                  En IX y X semestre se eligen 4 de los 9 cursos de Especialización del DII. Puedes
                  asignarlos desde el panel de detalle de cada bloque.
                </p>
              </div>
              <div className="rounded-lg border border-[#2E7454]/30 bg-[#EEF6F2]/70 dark:bg-[#132920]/60 p-3.5">
                <div className="font-bold text-[#1E523A] dark:text-[#A8DFC4]">
                  24 créditos de Electivos de Especialidad
                </div>
                <p className="mt-1 leading-relaxed">
                  4 ramos de 6 créditos, mayoritariamente de código <code>INXXXX</code> o cursos de
                  Magíster dictados por el DII (MAGCEA, MBE, MGO, MGPP, MCD, MIE, MIT).
                </p>
              </div>
            </div>
          </section>

          {/* 9 Specialization Courses */}
          <section>
            <h3 className="text-sm font-bold text-[#1E242B] dark:text-white mb-2.5">
              Los 9 Cursos de Especialización (elegir 4)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {SPECIALIZATION_OPTIONS.map((opt) => (
                <div
                  key={opt.code}
                  className="rounded-md border border-[#E3E5E8] dark:border-[#262B35] bg-[#FAFAFA] dark:bg-[#191D25] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-[#1F563F] dark:text-[#98D6BC]">
                      {opt.code}
                    </span>
                    <span className="text-[10px] text-[#7A8494]">{opt.area}</span>
                  </div>
                  <p className="mt-0.5 font-medium text-[#1E242B] dark:text-[#E5E7EB]">
                    {opt.name}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Practices */}
          <section className="rounded-lg border border-[#C0811A]/35 bg-[#FBF5E9]/70 dark:bg-[#2E220F]/60 p-4">
            <h3 className="text-sm font-bold text-[#84550C] dark:text-[#F3CE8A] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#C0811A]" />
              Práctica Profesional I (IN4191) y Práctica Extendida (IN6192)
            </h3>
            <ul className="mt-2 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                <strong>Requisitos Práctica I (Guía 2026):</strong> <code>FI2002</code>,{' '}
                <code>FI2004/IQ2212</code>, <code>IN3101</code>, <code>IN3171</code>,{' '}
                <code>IN3242</code>, <code>IN3301</code> y el taller <code>IN4192</code>{' '}
                (Decisiones bajo Incertidumbre ya no es requisito).
              </li>
              <li>
                <strong>Ejecución (Verano):</strong> Mínimo <strong>180 horas</strong> (20 días
                hábiles full-time o 40 part-time) en empresa, U. de Chile o emprendimiento.
              </li>
              <li>
                <strong>Evaluación (Otoño):</strong> Inscribir <code>IN4191</code>, entregar
                portafolio de evidencias, asistir a charla obligatoria y presentación oral.
              </li>
            </ul>
          </section>

          {/* Contacts */}
          <section>
            <h3 className="text-sm font-bold text-[#1E242B] dark:text-white flex items-center gap-2 mb-2.5">
              <Mail className="w-4 h-4 text-[#D32C2C]" />
              Agenda de Contactos DII
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DII_CONTACTS.map((c) => (
                <div
                  key={c.email}
                  className="flex items-center justify-between gap-2 rounded-md border border-[#E3E5E8] dark:border-[#262B35] px-3 py-2"
                >
                  <div>
                    <div className="font-semibold text-[#1E242B] dark:text-[#F0F2F5]">{c.role}</div>
                    <div className="text-[11px] text-[#7A8494]">{c.person}</div>
                  </div>
                  <a
                    href={`mailto:${c.email}`}
                    className="font-mono text-[11px] text-[#D32C2C] dark:text-[#F26666] hover:underline shrink-0"
                  >
                    {c.email}
                  </a>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
