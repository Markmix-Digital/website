// Builds the Markmix dashboard as one file that ctrl.lordbismark.me can load at /md (see src/embed/md.tsx).
// Output: public/embed/md.js, md.css and hashed chunks/assets — served by Astro like any public file.
// Runs automatically before `astro build` (npm run build).
import { defineConfig } from 'vite';

const env = (k, fallback = '') => JSON.stringify(process.env[k] ?? fallback);

export default defineConfig({
  publicDir: false,
  logLevel: 'warn',
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  resolve: { alias: { react: 'preact/compat', 'react-dom': 'preact/compat' } },
  define: {
    // The embedded dashboard uses the host's database connection; these are only fallbacks.
    'import.meta.env.PUBLIC_SUPABASE_URL': env('PUBLIC_SUPABASE_URL'),
    'import.meta.env.PUBLIC_SUPABASE_ANON_KEY': env('PUBLIC_SUPABASE_ANON_KEY'),
    'import.meta.env.PUBLIC_GITHUB_LOGIN': env('PUBLIC_GITHUB_LOGIN'),
    'import.meta.env.PUBLIC_TURNSTILE_SITE_KEY': env('PUBLIC_TURNSTILE_SITE_KEY'),
    'import.meta.env.SITE': env('SITE_URL'),
    'import.meta.env.DEV': 'false',
  },
  build: {
    outDir: 'public/embed',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    minify: true,
    lib: { entry: 'src/embed/md.tsx', formats: ['es'], fileName: () => 'md.js', cssFileName: 'md' },
    rollupOptions: {
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
        // md.css keeps a fixed name so md.js can load it; everything else is fingerprinted.
        assetFileNames: (a) => ((a.names ?? [a.name]).some((n) => n?.endsWith('.css')) ? 'md.css' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
});
