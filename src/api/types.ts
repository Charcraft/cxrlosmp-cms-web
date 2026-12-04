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

/** Visitas medidas de una entrada. Nulo = todavía no hay dato. */
export interface Metrics {
  document_id: string;
  views_total: number;
  unique_visitors: number;
  median_dwell_time_sec: number | null;
  first_view_at: string | null;
  top_sources: { source: string; views: number }[];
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
  attention: Attention[];
}

export interface Attention { nivel: 'error' | 'aviso' | 'info'; texto: string; ruta: string }

/* ---------- estadísticas (cantidades de dinero en centavos) ---------- */
export type Unit = 'dia' | 'semana' | 'mes';

export interface BusinessStats {
  desde: string;
  hasta: string;
  primer_registro: string | null;
  ingresos: number;
  gastos: number;
  neto: number;
  ingresos_periodo_anterior: number | null;
  hay_gastos: boolean;
  pedidos: number;
  ticket_promedio: number | null;
  dias_entrega_mediana: number | null;
  por_cobrar: number;
  pedidos_por_cobrar: number;
  unidad: Unit;
  serie: { inicio: string; ingresos: number; gastos: number }[];
  por_negocio: { project_id: string; nombre: string; ingresos: number; gastos: number }[];
  por_servicio: { servicio: string; pedidos: number; vendido: number }[];
  integraciones: { fuente: string; negocio: string | null; actualizado: string }[];
}

export interface TrafficStats {
  primera_visita: string | null;
  visitas: number;
  visitantes_dia: number | null;
  segundos_lectura_mediana: number | null;
  unidad: Unit;
  serie: { inicio: string; visitas: number }[];
  paginas: { sitio: string; pagina: string; visitas: number }[];
  origenes: { origen: string; visitas: number }[];
  sitios: string[];
}

export interface SiteStatus {
  project_id: string;
  nombre: string;
  url: string;
  en_linea: boolean | null;
  error: string | null;
  revisado: string | null;
  revisiones: number;
  disponibilidad: number | null;
  ms_mediana: number | null;
}

export interface RepoStats { project_id: string; nombre: string; repo_url: string; commits: number; semanas: number[]; actualizado: string }

export interface Movement {
  movement_id: string;
  project_id: string;
  project: string | null;
  kind: 'INGRESO' | 'GASTO';
  amount: number;
  day: string;
  concept: string;
  source: string;
}

export interface Task {
  task_id: string;
  title: string;
  project_id: string | null;
  project: string | null;
  due: string | null;
  done_at: string | null;
  overdue: boolean;
}

/* ---------- agente y MCP ---------- */
export type Scope = 'lectura' | 'edicion' | 'total';
export interface ToolInfo { name: string; title: string; description: string; scope: Scope }
export interface AgentStatus { configured: boolean; provider: string | null; model: string | null; tools: ToolInfo[] }
export interface ToolCall { id: string; name: string; args: Record<string, unknown>; title?: string }
export interface ChatMessage { role: 'user' | 'assistant' | 'tool'; content: string; tool_calls?: ToolCall[]; tool_call_id?: string; name?: string }
export type AgentEvent =
  | { type: 'delta'; text: string }
  | { type: 'tool'; id: string; name: string; title: string; args: Record<string, unknown>; ok: boolean; result: string }
  | { type: 'approval'; calls: ToolCall[] }
  | { type: 'error'; text: string }
  | { type: 'done'; messages: ChatMessage[] };
export interface McpToken { token_id: string; name: string; scope: Scope; created_at: string; last_used_at: string | null; token?: string }
export interface ActivityItem { activity_id: string; actor: string; tool: string; title: string; detail: string; at: string }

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
