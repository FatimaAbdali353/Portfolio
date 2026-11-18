import { BrowserRouter } from 'react-router';
import { AppShell } from './layout/AppShell';

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
