import type { RouteObject } from 'react-router';
import { LoginPage } from './auth/LoginPage';
import { ResetPasswordPage } from './auth/ResetPasswordPage';
import { AdminShell } from './layout/AdminShell';
import { ContentListPage } from './pages/ContentListPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AssistantPage } from './pages/AssistantPage';
import { AuthorizePage } from './pages/AuthorizePage';
import { DashboardPage } from './pages/DashboardPage';
import { DeploymentsPage } from './pages/DeploymentsPage';
import { EditorPage } from './pages/EditorPage';
import { ErrorsPage } from './pages/ErrorsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrashPage } from './pages/TrashPage';

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    element: <AdminShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'content/:slug', element: <ContentListPage /> },
      { path: 'content/:slug/:id', element: <EditorPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/:key', element: <EditorPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'assistant', element: <AssistantPage /> },
      { path: 'authorize', element: <AuthorizePage /> },
      { path: 'deployments', element: <DeploymentsPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'errors', element: <ErrorsPage /> },
      { path: 'trash', element: <TrashPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
