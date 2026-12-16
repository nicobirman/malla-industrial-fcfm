export type StageId = 'plan_comun' | 'licenciatura' | 'especialidad';

export type CourseCategory =
  | 'obligatorio_pc'
  | 'obligatorio_dii'
  | 'formacion_integral'
  | 'electivo_licenciatura'
  | 'electivo_especialidad'
  | 'especializacion'
  | 'practica'
  | 'ingles'
  | 'titulacion';

export type CourseStatus = 'approved' | 'in_progress' | 'available' | 'locked';

export interface Course {
  id: string;
  code: string;
  name: string;
  nickname?: string;
  credits: number;
  semester: number; // 1 to 11
  stage: StageId;
  category: CourseCategory;
  prerequisites: string[]; // Course IDs
  minCreditsRequired?: number; // e.g., 300 for IN6193
  requiresAuthorization?: boolean;
  isCustomizable?: boolean;
  customizableType?: 'especializacion' | 'electivo' | 'formacion_integral';
  allowedFITypes?: string;
  guideNote?: string;
  description?: string;
}

export interface SpecializationOption {
  code: string;
  name: string;
  area: string;
}

export type ElectiveCatalogKey =
  | 'formacion_integral_pc'
  | 'formacion_integral_lic'
  | 'electivo_licenciatura'
  | 'especializacion'
  | 'electivo_especialidad';

export interface CatalogCourseOption {
  code: string;
  name: string;
  credits: number;
  prefix: string;
}

export interface CustomCourseOverride {
  customCode?: string;
  customName?: string;
  customCredits?: number;
}

export interface CurriculumState {
  approvedIds: string[];
  inProgressIds: string[];
  customOverrides: Record<string, CustomCourseOverride>;
  customSemesters: Record<string, number>;
  customOrder: Record<number, string[]>;
  showAllConnections: boolean;
  entryYear: number;
  creditsPerSemester: number;
}
