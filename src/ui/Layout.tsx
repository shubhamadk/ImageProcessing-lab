import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ThemeToggle } from './ThemeToggle.tsx';
import styles from './Layout.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/lab', label: 'Lab', end: false },
  { to: '/theory', label: 'Theory', end: false },
  { to: '/practice', label: 'Practice', end: false },
  { to: '/about', label: 'About', end: false },
] as const;

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to main content
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandGroup}>
            <NavLink to="/" className={styles.brand}>
              Image Processing Lab
            </NavLink>
            <span className={styles.courseTag}>CSC321</span>
          </div>

          <nav className={styles.nav} aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <ThemeToggle />
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>Image Processing Lab — interactive learning workspace for CSC321.</span>
          <span>All processing runs locally in your browser; uploaded images never leave your device.</span>
        </div>
      </footer>
    </div>
  );
}
