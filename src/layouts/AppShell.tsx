import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MobileAppBar } from '../components/layout/MobileAppBar';
import { BottomTabBar } from '../components/layout/BottomTabBar';
import { resolveRouteMeta, sectionOf } from '../lib/routeMeta';

/**
 * Masaüstündə (`lg+`) sayt header-i və footer-i; kiçik ekranlarda mobil tətbiqin
 * görünüşü — app bar və alt tab bar (daxili səhifələrdə də).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { meta } = resolveRouteMeta(pathname);
  // Alt menyu hər yerdədir; yalnız gedən sınaqda gizlənir ki, təsadüfən çıxılmasın.
  const showTabs = !meta.noBack;

  return (
    <div className="flex min-h-screen flex-col">
      <div className="hidden lg:contents">
        <Header />
      </div>
      <MobileAppBar />

      <main
        className={`flex-1 ${
          showTabs ? 'pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0' : ''
        }`}
      >
        {children}
      </main>

      <div className="hidden lg:block">
        <Footer />
      </div>
      {showTabs && <BottomTabBar active={sectionOf(pathname, meta)} />}
    </div>
  );
}
