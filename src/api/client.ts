// Cliente HTTP de la consola. Guarda el JWT en sessionStorage (se borra al cerrar la pestaña)
// y manda Idempotency-Key en las mutaciones de estado, como pide el contrato.
import type {
  ActivityItem, AgentEvent, AgentStatus, BusinessStats, CanvasBlock, ChatMessage, Dashboard, DocumentFull, DocumentSummary,
  LatestReview, McpToken, MetadataValues, Metrics, Movement, Project, ProjectInput, RepoStats, Scope, SiteStatus, Task, Template,
  TrafficStats,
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

  business: (days: number, projectId: string) =>
    request<BusinessStats>(`/api/v1/insights/business?${new URLSearchParams({ days: String(days), ...(projectId && { project_id: projectId }) })}`),
  traffic: (days: number, site: string) =>
    request<TrafficStats>(`/api/v1/insights/traffic?${new URLSearchParams({ days: String(days), ...(site && { site }) })}`),
  sites: () => request<{ sitios: SiteStatus[]; repositorios: RepoStats[] }>('/api/v1/insights/sites'),
  checkSites: () => request('/api/v1/insights/sites/check', { method: 'POST' }),
  movements: (projectId: string) => request<Movement[]>(`/api/v1/movements${projectId ? `?project_id=${projectId}` : ''}`),
  createMovement: (body: Pick<Movement, 'project_id' | 'kind' | 'amount' | 'day' | 'concept'>) =>
    request<Movement>('/api/v1/movements', { method: 'POST', body: json(body) }),
  deleteMovement: (id: string) => request(`/api/v1/movements/${id}`, { method: 'DELETE' }),

  tasks: (done: boolean) => request<Task[]>(`/api/v1/tasks?done=${done}`),
  createTask: (body: { title: string; project_id: string | null; due: string | null }) =>
    request<Task>('/api/v1/tasks', { method: 'POST', body: json(body) }),
  setTaskDone: (id: string, done: boolean) => request<Task>(`/api/v1/tasks/${id}`, { method: 'PATCH', body: json({ done }) }),
  deleteTask: (id: string) => request(`/api/v1/tasks/${id}`, { method: 'DELETE' }),

  agent: () => request<AgentStatus>('/api/v1/agent'),
  warmAgent: () => request('/api/v1/agent/warm', { method: 'POST' }),
  tokens: () => request<McpToken[]>('/api/v1/tokens'),
  createToken: (name: string, scope: Scope) => request<McpToken>('/api/v1/tokens', { method: 'POST', body: json({ name, scope }) }),
  revokeToken: (id: string) => request(`/api/v1/tokens/${id}`, { method: 'DELETE' }),
  activity: () => request<ActivityItem[]>('/api/v1/activity'),
  mcpUrl: `${API_URL}/mcp`,

  exportAll: () => request<Record<string, unknown>>('/api/v1/export'),

  /** Conversación con el agente: la respuesta llega como un evento JSON por línea. */
  async chat(messages: ChatMessage[], decisions: Record<string, boolean>, onEvent: (e: AgentEvent) => void, signal: AbortSignal) {
    const res = await fetch(`${API_URL}/api/v1/agent/chat`, {
      method: 'POST', signal, body: json({ messages, decisions }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    });
    if (res.status === 401) {
      session.clear();
      window.dispatchEvent(new Event('cms:logout'));
    }
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(res.status, typeof data.detail === 'string' ? data.detail : 'El agente no respondió.');
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      buffer += value ?? '';
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as AgentEvent);
      if (done) return;
    }
  },

  livePreviewUrl: (id: string) =>
    `${API_URL.replace(/^http/, 'ws')}/api/v1/documents/${id}/live-preview?token=${encodeURIComponent(session.token ?? '')}`,
};
