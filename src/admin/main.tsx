import { BASE } from '../shared/base';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createRoutesFromElements, Navigate, Route, RouterProvider } from 'react-router-dom';
import '../shared/tokens.css';
import '../render/sns.css';
import '../render/landing.css';
import '../blog/blog.css';
import './admin.css';
import { Layout, RequireSession } from './Layout';
import { ToastProvider } from './ui';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { DocumentEditorPage } from './pages/DocumentEditorPage';
import { DocumentPreviewPage } from './pages/DocumentPreviewPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectFormPage } from './pages/ProjectFormPage';
import { TemplatesPage } from './pages/TemplatesPage';

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireSession />}>
        <Route path="/documentos/:id/vista-previa" element={<DocumentPreviewPage />} />
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/documentos" element={<DocumentsPage />} />
          <Route path="/documentos/nuevo" element={<DocumentEditorPage />} />
          <Route path="/documentos/:id/editar" element={<DocumentEditorPage />} />
          <Route path="/proyectos" element={<ProjectsPage />} />
          <Route path="/proyectos/nuevo" element={<ProjectFormPage />} />
          <Route path="/proyectos/:id" element={<ProjectFormPage />} />
          <Route path="/plantillas" element={<TemplatesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </>,
  ),
  { basename: BASE.replace(/\/$/, '') || '/' },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </StrictMode>,
);
