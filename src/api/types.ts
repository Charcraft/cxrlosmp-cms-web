// Modelos del contrato cms-core-api (ver cms-api/docs/openapi.json).

export type ContentType = 'DEV_BLOG' | 'LANDING_PAGE' | 'LANDING_CV';
export type DocStatus = 'BORRADOR' | 'EN_REVISION' | 'PUBLICADO' | 'ARCHIVADO';
export type BlockType = 'HEADING' | 'PARAGRAPH' | 'CODE' | 'IMAGE' | 'QUOTE' | 'LIST' | 'SECTION';
export type ExpectedType = 'STRING' | 'INT' | 'BOOLEAN' | 'URL';
export type ProjectKind = 'NEGOCIO' | 'PROYECTO';
export type ProjectStatus = 'IDEA' | 'EN_DESARROLLO' | 'DESPLEGADO' | 'PAUSADO';

export interface ContractField {
  field_key: string;
  expected_type: ExpectedType;
  is_required: boolean;
}

export interface Template {
  template_id: string;
  name: string;
  target_type: ContentType;
  is_default: boolean;
  allow_published_edit: boolean;
  metadata_contract: ContractField[];
  layout_structure: Record<string, unknown>;
  created_at: string;
}

export interface CanvasBlock {
  block_id?: string;
  block_type: BlockType;
  order_index: number;
  content_payload: Record<string, any>;
  style_config?: Record<string, unknown> | null;
}

export interface ReviewFinding {
  block_id?: string | null;
  line?: number | null;
  severity: string;
  issue: string;
}

export interface LatestReview {
  report_id: string;
  findings: ReviewFinding[];
  audited_at: string;
}

export type MetadataValues = Record<string, string | number | boolean>;

export interface DocumentFull {
  document_id: string;
  title: string;
  slug: string;
  content_type: ContentType;
  status: DocStatus;
  template_id: string;
  frozen_template?: { allow_published_edit: boolean; metadata_contract: ContractField[]; name?: string } | null;
  metadata_values: MetadataValues;
  canvas_blocks: CanvasBlock[];
  latest_review?: LatestReview | null;
  updated_at: string;
  published_at?: string | null;
}

export type DocumentSummary = Pick<DocumentFull, 'document_id' | 'title' | 'slug' | 'content_type' | 'status' | 'updated_at' | 'published_at'>;

export interface Metrics {
  document_id: string;
  metric_reference_id: string;
  views_total: number;
  unique_visitors: number;
  avg_dwell_time_sec: number;
  bounce_rate_bp: number;
  conversion_rate_bp: number;
  ad_impressions: number;
  post_lifecycle_stage: string;
}

export interface Project {
  project_id: string;
  name: string;
  slug: string;
  kind: ProjectKind;
  status: ProjectStatus;
  summary: string;
  url: string | null;
  repo_url: string | null;
  stack: string[];
  featured_on_landing: boolean;
  sort_order: number;
  updated_at: string;
}

export type ProjectInput = Omit<Project, 'project_id' | 'updated_at'>;

export interface Dashboard {
  documents_by_status: Partial<Record<DocStatus, number>>;
  documents_by_type: Partial<Record<ContentType, number>>;
  projects_by_status: Partial<Record<ProjectStatus, number>>;
  featured_projects: number;
  recent: DocumentSummary[];
}

/** Lo que el pipeline estático entrega al blog y a la landing. */
export interface PublishedDocument {
  document_id: string;
  title: string;
  slug: string;
  content_type: ContentType;
  metadata_values: MetadataValues;
  canvas_blocks: CanvasBlock[];
  published_at: string | null;
}

export interface Snapshot {
  generated_at: string;
  documents: PublishedDocument[];
  projects: Project[];
}

export const TYPE_LABEL: Record<ContentType, string> = {
  DEV_BLOG: 'Blog',
  LANDING_PAGE: 'Landing',
  LANDING_CV: 'Currículum',
};

export const STATUS_LABEL: Record<DocStatus, string> = {
  BORRADOR: 'Borrador',
  EN_REVISION: 'En revisión',
  PUBLICADO: 'Publicado',
  ARCHIVADO: 'Archivado',
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  IDEA: 'Idea',
  EN_DESARROLLO: 'En desarrollo',
  DESPLEGADO: 'Desplegado',
  PAUSADO: 'Pausado',
};
