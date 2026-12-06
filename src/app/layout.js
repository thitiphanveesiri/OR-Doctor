import './globals.css';

export const metadata = { title: 'Medical & OR', robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (<html lang="th"><body>{children}</body></html>);
}
