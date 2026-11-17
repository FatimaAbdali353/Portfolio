import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Placeholder } from '@portfolio/ui';

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    <Placeholder title="Portfolio admin (foundation)" />
  </StrictMode>,
);
