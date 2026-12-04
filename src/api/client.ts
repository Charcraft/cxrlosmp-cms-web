// Cliente HTTP de la consola. Guarda el JWT en sessionStorage (se borra al cerrar la pestaña)
// y manda Idempotency-Key en las mutaciones de estado, como pide el contrato.
import type {
  CanvasBlock, Dashboard, DocumentFull, DocumentSummary, LatestReview, MetadataValues, Metrics, Project,
  ProjectInput, Template,
} from './types';

// VITE_API_URL puede ser una URL completa o una ruta del mismo sitio ('/cms').
const configured = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000';
export const API_URL = configured.startsWith('/') ? location.origin + configured : configured;
const TOKEN_KEY = 'cms.token';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const session = {
  get token() {
    return sessionStorage.getItem(TOKEN_KEY);
  },
  set(token: string) {
    sessionStorage.setItem(TOKEN_KEY, token);
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
  },
};

const newKey = () => crypto.randomUUID();

async function request<T>(path: string, init: RequestInit & { idempotent?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (session.token) headers.set('Authorization', `Bearer ${session.token}`);
  if (init.idempotent) headers.set('Idempotency-Key', newKey());
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'No hay conexión con la API. ¿Está encendida?');
  }
  if (res.status === 401 && path !== '/api/v1/auth/login') {
    session.clear();
    window.dispatchEvent(new Event('cms:logout'));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, typeof data.detail === 'string' ? data.detail : 'Algo salió mal.');
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export interface DocumentInput {
  title: string;
  slug: string;
  template_id: string;
  metadata_values: MetadataValues;
  canvas_blocks: CanvasBlock[];
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string }>('/api/v1/auth/login', { method: 'POST', body: json({ email, password }) }),
  dashboard: () => request<Dashboard>('/api/v1/dashboard'),

  templates: () => request<{ items: Template[] }>('/api/v1/templates?limit=100').then((r) => r.items),

  documents: (params: Record<string, string> = {}) =>
    request<{ items: DocumentSummary[] }>(`/api/v1/documents?${new URLSearchParams({ limit: '100', ...params })}`).then((r) => r.items),
  document: (id: string) => request<DocumentFull>(`/api/v1/documents/${id}`),
  createDocument: (body: DocumentInput & { content_type: string }) =>
    request<{ document_id: string }>('/api/v1/documents', { method: 'POST', body: json(body), idempotent: true }),
  updateDocument: (id: string, body: DocumentInput) =>
    request<{ status: string; recompilation_triggered: boolean }>(`/api/v1/documents/${id}`, { method: 'PUT', body: json(body) }),
  submitReview: (id: string) =>
    request<{ latest_review: LatestReview | null }>(`/api/v1/documents/${id}/submit-review`, { method: 'POST', idempotent: true }),
  publish: (id: string, override = false) =>
    request<{ published_at: string }>(`/api/v1/documents/${id}/publish`, {
      method: 'POST', body: json({ override_review_warnings: override }), idempotent: true,
    }),
  archive: (id: string) => request(`/api/v1/documents/${id}/archive`, { method: 'POST', idempotent: true }),
  deleteDocument: (id: string) => request(`/api/v1/documents/${id}`, { method: 'DELETE' }),
  metrics: (id: string) => request<Metrics>(`/api/v1/documents/${id}/metrics`),

  projects: () => request<Project[]>('/api/v1/projects'),
  createProject: (body: ProjectInput) => request<Project>('/api/v1/projects', { method: 'POST', body: json(body) }),
  updateProject: (id: string, body: ProjectInput) => request<Project>(`/api/v1/projects/${id}`, { method: 'PUT', body: json(body) }),
  deleteProject: (id: string) => request(`/api/v1/projects/${id}`, { method: 'DELETE' }),

  livePreviewUrl: (id: string) =>
    `${API_URL.replace(/^http/, 'ws')}/api/v1/documents/${id}/live-preview?token=${encodeURIComponent(session.token ?? '')}`,
};
