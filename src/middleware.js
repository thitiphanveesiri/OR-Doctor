import { NextResponse } from 'next/server';

// Per-request CSP nonce: only scripts we ship (and Next's own) can run.
export function middleware(req) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "worker-src 'self'",
    "font-src 'self'",
    `connect-src 'self'${process.env.DRIVE_ROOT_FOLDER_ID ? ' https://www.googleapis.com' : ''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}

// api/media is excluded: it sends its own stricter CSP (sandbox)
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api/media).*)']  };
