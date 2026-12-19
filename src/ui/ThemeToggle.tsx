import { useLab } from '../state/LabContext.tsx';
import styles from './Layout.module.css';

export function ThemeToggle() {
  const { theme, toggleTheme } = useLab();

  return (
    <button
      type="button"
      className={styles.themeButton}
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      aria-pressed={theme === 'dark'}
    >
      {theme === 'light' ? 'Dark mode' : 'Light mode'}
    </button>
  );
}
