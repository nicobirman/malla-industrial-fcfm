import type { CourseCategory } from '../types/curriculum';

export interface CategoryStyle {
  topBar: string;
  headerBg: string;
  headerText: string;
  badgeBg: string;
  badgeText: string;
  legendDot: string;
  approvedBg: string;
  approvedBorder: string;
}

export const CATEGORY_STYLES: Record<CourseCategory, CategoryStyle> = {
  // Plan Común: Azul FCFM
  obligatorio_pc: {
    topBar: 'bg-[#1B4D89] dark:bg-[#3B7DD8]',
    headerBg: 'bg-[#EEF4FB] dark:bg-[#142236]',
    headerText: 'text-[#133866] dark:text-[#A9C9F5]',
    badgeBg: 'bg-[#DCE8F7] dark:bg-[#1B3352]',
    badgeText: 'text-[#133866] dark:text-[#C5DCFA]',
    legendDot: 'bg-[#1B4D89]',
    approvedBg: 'bg-[#F3F7FC] dark:bg-[#121D2B]',
    approvedBorder: 'border-[#1B4D89]/45 dark:border-[#3B7DD8]/55',
  },
  // Obligatorios DII: Rojo oficial DII (#D32C2C / #E02627)
  obligatorio_dii: {
    topBar: 'bg-[#D32C2C] dark:bg-[#E04343]',
    headerBg: 'bg-[#FCF0F0] dark:bg-[#311517]',
    headerText: 'text-[#9B1C1E] dark:text-[#F8B4B4]',
    badgeBg: 'bg-[#F8DFDF] dark:bg-[#4A1C1F]',
    badgeText: 'text-[#9B1C1E] dark:text-[#FCD1D1]',
    legendDot: 'bg-[#D32C2C]',
    approvedBg: 'bg-[#FDF6F6] dark:bg-[#241315]',
    approvedBorder: 'border-[#D32C2C]/45 dark:border-[#E04343]/55',
  },
  // Formación Integral: Café cálido / espresso
  formacion_integral: {
    topBar: 'bg-[#85522B] dark:bg-[#B47846]',
    headerBg: 'bg-[#F6EFE9] dark:bg-[#2B1E14]',
    headerText: 'text-[#613A1D] dark:text-[#E5C1A1]',
    badgeBg: 'bg-[#EBDCCF] dark:bg-[#3F2B1C]',
    badgeText: 'text-[#613A1D] dark:text-[#F0D6BE]',
    legendDot: 'bg-[#85522B]',
    approvedBg: 'bg-[#FAF6F2] dark:bg-[#211811]',
    approvedBorder: 'border-[#85522B]/45 dark:border-[#B47846]/55',
  },
  // Electivos de Licenciatura: Verde salvia sobrio
  electivo_licenciatura: {
    topBar: 'bg-[#5A7D3B] dark:bg-[#7BA654]',
    headerBg: 'bg-[#F2F6EE] dark:bg-[#1D2816]',
    headerText: 'text-[#3C5625] dark:text-[#C5E0AC]',
    badgeBg: 'bg-[#E2ECD8] dark:bg-[#2A3B1F]',
    badgeText: 'text-[#3C5625] dark:text-[#D6EBC3]',
    legendDot: 'bg-[#5A7D3B]',
    approvedBg: 'bg-[#F7FAF4] dark:bg-[#172013]',
    approvedBorder: 'border-[#5A7D3B]/45 dark:border-[#7BA654]/55',
  },
  // Electivos de Especialidad: Verde bosque medio
  electivo_especialidad: {
    topBar: 'bg-[#2E7454] dark:bg-[#459B73]',
    headerBg: 'bg-[#EEF6F2] dark:bg-[#132920]',
    headerText: 'text-[#1E523A] dark:text-[#A8DFC4]',
    badgeBg: 'bg-[#DAEBE3] dark:bg-[#1C3D2F]',
    badgeText: 'text-[#1E523A] dark:text-[#C3EBD8]',
    legendDot: 'bg-[#2E7454]',
    approvedBg: 'bg-[#F4FAF7] dark:bg-[#102019]',
    approvedBorder: 'border-[#2E7454]/45 dark:border-[#459B73]/55',
  },
  // Especialización: Verde pino profundo
  especializacion: {
    topBar: 'bg-[#1F563F] dark:bg-[#348564]',
    headerBg: 'bg-[#EAF3EF] dark:bg-[#10241C]',
    headerText: 'text-[#143D2C] dark:text-[#98D6BC]',
    badgeBg: 'bg-[#D3E6DD] dark:bg-[#18382B]',
    badgeText: 'text-[#143D2C] dark:text-[#B8E6D3]',
    legendDot: 'bg-[#1F563F]',
    approvedBg: 'bg-[#F2F8F5] dark:bg-[#0D1C16]',
    approvedBorder: 'border-[#1F563F]/45 dark:border-[#348564]/55',
  },
  // Prácticas Profesionales: Ocre / dorado editorial
  practica: {
    topBar: 'bg-[#C0811A] dark:bg-[#DE9F35]',
    headerBg: 'bg-[#FBF5E9] dark:bg-[#2E220F]',
    headerText: 'text-[#84550C] dark:text-[#F3CE8A]',
    badgeBg: 'bg-[#F4E6CA] dark:bg-[#443214]',
    badgeText: 'text-[#84550C] dark:text-[#F8DFAF]',
    legendDot: 'bg-[#C0811A]',
    approvedBg: 'bg-[#FDF9F1] dark:bg-[#231B0E]',
    approvedBorder: 'border-[#C0811A]/45 dark:border-[#DE9F35]/55',
  },
  // Exámenes de Suficiencia en Inglés: Rosado
  ingles: {
    topBar: 'bg-[#D64B82] dark:bg-[#E66D9D]',
    headerBg: 'bg-[#FDF0F5] dark:bg-[#321523]',
    headerText: 'text-[#9C2556] dark:text-[#F7B6D1]',
    badgeBg: 'bg-[#F8DCE8] dark:bg-[#4A1E33]',
    badgeText: 'text-[#9C2556] dark:text-[#FCD1E3]',
    legendDot: 'bg-[#D64B82]',
    approvedBg: 'bg-[#FEF6F9] dark:bg-[#24121B]',
    approvedBorder: 'border-[#D64B82]/45 dark:border-[#E66D9D]/55',
  },
  // Proyecto de Título: Ciruela / borgoña académico
  titulacion: {
    topBar: 'bg-[#6F2F5E] dark:bg-[#A65890]',
    headerBg: 'bg-[#F6EFF4] dark:bg-[#2A1625]',
    headerText: 'text-[#501E43] dark:text-[#E2B5D6]',
    badgeBg: 'bg-[#E9DAE5] dark:bg-[#3E2036]',
    badgeText: 'text-[#501E43] dark:text-[#EFCEE6]',
    legendDot: 'bg-[#6F2F5E]',
    approvedBg: 'bg-[#FAF5F9] dark:bg-[#20121C]',
    approvedBorder: 'border-[#6F2F5E]/45 dark:border-[#A65890]/55',
  },
};
