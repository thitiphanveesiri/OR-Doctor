'use client';
import { useEffect } from 'react';

// Loads the vanilla-JS app only AFTER React has finished hydrating the page.
// If it ran earlier, it would fill <div id="app"> while React still expects it to be empty (hydration error).
export default function AppLoader({ nonce }) {
  useEffect(() => {
    if (window.__clinicLoaded) return; // React StrictMode runs effects twice in dev
    window.__clinicLoaded = true;
    const s = document.createElement('script');
    s.src = '/app/app.js';
    if (nonce) s.nonce = nonce;
    document.body.append(s);
  }, [nonce]);
  return null;
}
