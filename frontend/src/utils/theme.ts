export const THEME_STORAGE_KEY = 'gema_val_theme';

export function getInitialDarkMode(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

export function applyThemeToDom(darkMode: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', darkMode);
  root.classList.toggle('light', !darkMode);
  root.style.colorScheme = darkMode ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
  } catch {
    // ignore storage errors
  }
}
