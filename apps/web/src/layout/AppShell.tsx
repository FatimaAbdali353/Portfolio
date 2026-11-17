import { SkipLink } from '@portfolio/ui';
import type { ComponentType } from 'react';
import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { useSiteSettings } from '../api/siteSettings';
import { CustomCursor } from '../effects/CustomCursor';
import { ParticleBackground } from '../effects/ParticleBackground';
import { ErrorBoundary } from '../errors/ErrorBoundary';
import { useDictionary } from '../i18n';
import { NotFound } from '../pages/NotFound';
import { ContentCheck } from '../pages/ContentCheck';
import { CrashTest } from '../pages/CrashTest';
import { AboutPage } from '../pages/AboutPage';
import { CertificatesPage } from '../pages/CertificatesPage';
import { ContactPage } from '../pages/ContactPage';
import { EducationPage } from '../pages/EducationPage';
import { ExperiencePage } from '../pages/ExperiencePage';
import { HomePage } from '../pages/HomePage';
import { MaintenancePage } from '../pages/MaintenancePage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { ProjectsPage } from '../pages/ProjectsPage';
import { SkillsPage } from '../pages/SkillsPage';
import { StyleGuide } from '../pages/StyleGuide';
import type { RouteKey } from '../routes';
import { APP_ROUTES } from '../routes';
import { BackToTop } from './BackToTop';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { PageTransition } from './PageTransition';
import { SideNav } from './SideNav';

/** Pages that are built; the others show a placeholder until their turn. */
const REAL_PAGES: Partial<Record<RouteKey, ComponentType>> = {
  home: HomePage,
  about: AboutPage,
  projects: ProjectsPage,
  experience: ExperiencePage,
  education: EducationPage,
  certificates: CertificatesPage,
  skills: SkillsPage,
  contact: ContactPage,
};

const SHOW_STYLEGUIDE = import.meta.env.DEV || import.meta.env.VITE_ENABLE_STYLEGUIDE === 'true';

/** Everything that stays on screen while pages change: background, navigation, cursor, Back to Top. */
export function AppShell() {
  const t = useDictionary();
  const { maintenance } = useSiteSettings();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // After a page change: start at the top and put keyboard/screen-reader focus on the new page.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  // Maintenance mode replaces the whole website (the dashboard and the API keep working).
  if (maintenance.on) {
    return (
      <>
        <CustomCursor />
        <MaintenancePage message={maintenance.message} />
      </>
    );
  }

  return (
    <>
      <SkipLink label={t.skipToContent} />
      <ParticleBackground />
      <CustomCursor />
      <SideNav />
      <BottomNav />
      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className="min-h-dvh overflow-x-clip px-4 pt-20 pb-32 outline-none sm:px-8 lg:ps-28 lg:pe-12 lg:pt-12 lg:pb-12"
      >
        <ErrorBoundary resetKey={pathname}>
          <PageTransition
            render={(location) => (
              <Routes location={location}>
                {APP_ROUTES.map(({ key, path }) => {
                  const Page = REAL_PAGES[key];
                  return (
                    <Route
                      key={key}
                      path={path}
                      element={Page ? <Page /> : <PlaceholderPage routeKey={key} />}
                    />
                  );
                })}
                {SHOW_STYLEGUIDE ? <Route path="/styleguide" element={<StyleGuide />} /> : null}
                {SHOW_STYLEGUIDE ? <Route path="/crash-test" element={<CrashTest />} /> : null}
                {SHOW_STYLEGUIDE ? (
                  <Route path="/content-check" element={<ContentCheck />} />
                ) : null}
                <Route path="*" element={<NotFound />} />
              </Routes>
            )}
          />
        </ErrorBoundary>
        <Footer />
      </main>
      <BackToTop />
    </>
  );
}
