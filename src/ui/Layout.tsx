import { NavLink, Outlet } from 'react-router-dom';
import { ThemeToggle } from './ThemeToggle';
import styles from './Layout.module.css';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/lab', label: 'Lab' },
  { to: '/theory', label: 'Theory' },
  { to: '/practice', label: 'Practice' },
  { to: '/about', label: 'About' },
];

export function Layout() {
  return (
    <>
      <a className={styles.skip} href="#main">Skip to content</a>
      <header className={styles.header}>
        <span className={styles.brand}>Image Processing Lab</span>
        <nav aria-label="Main" className={styles.nav}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
