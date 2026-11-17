import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/sora';
import { PreferencesProvider } from '@portfolio/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { createQueryClient } from './api/hooks';
import { AuthProvider } from './auth/AuthProvider';
import './index.css';
import { routes } from './routes';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

// The admin is English only but shares the theme and palette system with the public site.
createRoot(root).render(
  <StrictMode>
    <PreferencesProvider lockLocale="en">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </PreferencesProvider>
  </StrictMode>,
);
