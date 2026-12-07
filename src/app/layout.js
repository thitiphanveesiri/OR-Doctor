import './globals.css';
import { headers } from 'next/headers';

// Every page is rendered per request so Next can stamp the CSP nonce on its scripts (static pages would be blocked by the CSP)
export const dynamic = 'force-dynamic';

export const metadata = { title: 'BEQ D&R Report', robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }) {
  const nonce = (await headers()).get('x-nonce') || '';
  // Light unless this browser saved dark; runs before paint so there is no flash
  const init = "try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch(e){}";
  return (<html lang="th" suppressHydrationWarning><head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: init }} /></head><body>{children}</body></html>);
}
