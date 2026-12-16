import Header from "./Header";
import Footer from "./Footer";
import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

export default function MainLayout() {
  const { pathname, hash } = useLocation();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const changed = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (changed && !hash && pathname !== "/auth") {
      main.current?.focus({ preventScroll: true });
    }
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col ">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-content focus:px-4 focus:py-2 focus:text-primary"
      >
        דלג לתוכן הראשי
      </a>
      <Header />

      <main ref={main} id="main-content" tabIndex={-1} className="bg-primary">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
