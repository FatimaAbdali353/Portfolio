import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/sora';
import { Button, PaletteSwitcher, PreferencesProvider, ThemeToggle } from '@portfolio/ui';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

// Admin is English only but shares the theme and palette system with the public site.
createRoot(root).render(
  <StrictMode>
    <PreferencesProvider lockLocale="en">
      <main className="mx-auto max-w-3xl space-y-4 p-8">
        <h1 className="font-display text-3xl font-bold">Portfolio Admin</h1>
        <p className="text-muted">
          Foundation placeholder. The dashboard is built in a later phase.
        </p>
        <div className="flex items-center gap-3">
          <PaletteSwitcher
            labels={{
              group: 'Color palette',
              options: { 'purple-pink': 'Purple and pink', 'amber-orange': 'Amber and orange' },
            }}
          />
          <ThemeToggle
            labels={{ switchToLight: 'Switch to light mode', switchToDark: 'Switch to dark mode' }}
          />
          <Button>Primary</Button>
        </div>
      </main>
    </PreferencesProvider>
  </StrictMode>,
);
