import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
const query = '(prefers-color-scheme: dark)';

function stored(): Theme | null {
  const t = document.documentElement.dataset.theme;
  return t === 'light' || t === 'dark' ? t : null;
}

export function ThemeToggle() {
  const [chosen, setChosen] = useState<boolean>(() => stored() !== null);
  const [theme, setTheme] = useState<Theme>(() => stored() ?? (window.matchMedia(query).matches ? 'dark' : 'light'));

  // Until the person makes a choice, follow the system setting.
  useEffect(() => {
    if (chosen) return;
    const mq = window.matchMedia(query);
    const onChange = () => setTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [chosen]);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setChosen(true);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* storage unavailable: the choice lasts for this visit only */
    }
  }

  return (
    <button type="button" className="btn" onClick={toggle}>
      {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
    </button>
  );
}
