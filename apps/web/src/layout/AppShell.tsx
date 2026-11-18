import { SkipLink } from '@portfolio/ui';
import type { ComponentType, ReactNode } from 'react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { useSiteSettings } from '../api/siteSettings';
import { usePageViews } from '../analytics/usePageViews';
import { ErrorBoundary } from '../errors/ErrorBoundary';
import { useDictionary } from '../i18n';
import { NotFound } from '../pages/NotFound';
import { HomePage } from '../pages/HomePage';
import { MaintenancePage } from '../pages/MaintenancePage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import type { RouteKey } from '../routes';
import { APP_ROUTES } from '../routes';
import { BackToTop } from './BackToTop';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { PageTransition } from './PageTransition';
import { loadPage } from './loadPage';
import { SideNav } from './SideNav';

/**
 * Every page except Home is loaded on demand, so a visitor only downloads the code of the pages they open.
 * The decoration (animated background and custom cursor) is also loaded separately, after the page has been drawn.
 */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => loadPage(load, name));
const AboutPage = page(() => import('../pages/AboutPage'), 'AboutPage');
const CertificatesPage = page(() => import('../pages/CertificatesPage'), 'CertificatesPage');
const ContactPage = page(() => import('../pages/ContactPage'), 'ContactPage');
const EducationPage = page(() => import('../pages/EducationPage'), 'EducationPage');
const ExperiencePage = page(() => import('../pages/ExperiencePage'), 'ExperiencePage');
const ProjectsPage = page(() => import('../pages/ProjectsPage'), 'ProjectsPage');
const SkillsPage = page(() => import('../pages/SkillsPage'), 'SkillsPage');
const StyleGuide = page(() => import('../pages/StyleGuide'), 'StyleGuide');
const CrashTest = page(() => import('../pages/CrashTest'), 'CrashTest');
const ContentCheck = page(() => import('../pages/ContentCheck'), 'ContentCheck');
const ParticleBackground = page(
  () => import('../effects/ParticleBackground'),
  'ParticleBackground',
);
const CustomCursor = page(() => import('../effects/CustomCursor'), 'CustomCursor');

/** Shows its content only once the browser has had time to draw the page (background effects are decoration). */
function AfterFirstPaint({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(
        () => {
          setReady(true);
        },
        { timeout: 1500 },
      );
      return () => {
        cancelIdleCallback(id);
      };
    }
    const id = setTimeout(() => {
      setReady(true);
    }, 200);
    return () => {
      clearTimeout(id);
    };
  }, []);
  return ready ? <Suspense fallback={null}>{children}</Suspense> : null;
}

/** A calm placeholder while a page's code arrives. */
function PageLoading() {
  const t = useDictionary();
  return (
    <div role="status" aria-busy="true" className="mx-auto max-w-6xl py-10">
      <span className="sr-only">{t.content.loading}</span>
      <div
        aria-hidden="true"
        className="h-10 w-48 rounded-2xl bg-surface motion-safe:animate-pulse"
      />
    </div>
  );
}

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
  const { maintenance, query: settingsQuery } = useSiteSettings();
  const { pathname } = useLocation();
  // Counted once the settings are known, so a visit to the maintenance page is never counted.
  usePageViews(!settingsQuery.isPending && !maintenance.on);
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
        <AfterFirstPaint>
          <CustomCursor />
        </AfterFirstPaint>
        <MaintenancePage message={maintenance.message} />
      </>
    );
  }

  return (
    <>
      <SkipLink label={t.skipToContent} />
      <AfterFirstPaint>
        <ParticleBackground />
        <CustomCursor />
      </AfterFirstPaint>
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
              <Suspense fallback={<PageLoading />}>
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
              </Suspense>
            )}
          />
        </ErrorBoundary>
        <Footer />
      </main>
      <BackToTop />
    </>
  );
}
