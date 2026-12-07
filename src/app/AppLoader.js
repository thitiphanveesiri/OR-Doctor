'use client';
import { useEffect } from 'react';

// Loads the vanilla-JS app only AFTER React has finished hydrating the page.
// If it ran earlier, it would fill <div id="app"> while React still expects it to be empty (hydration error).
export default function AppLoader({ nonce }) {
  useEffect(() => {
    if (window.__clinicLoaded) return; // React StrictMode runs effects twice in dev
    window.__clinicLoaded = true;
    for (const src of ['/app/logic.js', '/app/app.js']) {
      const s = document.createElement('script');
      s.src = src;
      s.async = false; // keep this order
      if (nonce) s.nonce = nonce;
      document.body.append(s);
    }
  }, [nonce]);
  return null;
}
