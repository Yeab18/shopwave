'use client';

import { useEffect, useState } from 'react';
import { Button } from '@shopwave/ui';

const THEME_STORAGE_KEY = 'shopwave-theme';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    const shouldBeDark =
      stored === 'dark' ||
      (!stored && document.documentElement.classList.contains('dark'));
    document.documentElement.classList.toggle('dark', shouldBeDark);
    setDark(shouldBeDark);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={toggleTheme}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="font-mono"
    >
      {dark ? 'LIGHT' : 'DARK'}
    </Button>
  );
}
