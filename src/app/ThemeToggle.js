'use client';
// Light is the default; the choice is remembered per browser. The matching attribute is set before paint by the script in layout.js.
export function toggleTheme() {
  const dark = document.documentElement.dataset.theme !== 'dark';
  if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  try { localStorage.theme = dark ? 'dark' : 'light'; } catch {}
}

export default function ThemeToggle({ fixed }) {
  return (
    <button type="button" id="theme" className={fixed ? 'tg tg-fixed' : 'tg'} onClick={toggleTheme} aria-label="สลับโหมดสว่าง/มืด" title="สลับโหมดสว่าง/มืด">
      <svg className="sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      <svg className="moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
    </button>
  );
}
