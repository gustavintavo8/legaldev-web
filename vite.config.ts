/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import vercel from './vercel.json';

// `vite preview` serves the security headers Vercel serves (vercel.json), so a
// local preview of the build shows anything the CSP would block in production.
// Not on the dev server: React Fast Refresh needs an inline script the CSP forbids.
const securityHeaders = Object.fromEntries(
  vercel.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

export default defineConfig({
  plugins: [react()],
  preview: { headers: securityHeaders },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
