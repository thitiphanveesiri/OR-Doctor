import './globals.css';

// Every page is rendered per request so Next can stamp the CSP nonce on its scripts (static pages would be blocked by the CSP)
export const dynamic = 'force-dynamic';

export const metadata = { title: 'Medical & OR', robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (<html lang="th"><body>{children}</body></html>);
}
