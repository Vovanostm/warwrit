import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Production distribution: existing Vite toolchain removes unreachable debug
// registrations and their executable modules; source/tsc builds remain for dev.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  define: { WARWRIT_PRODUCTION_BUILD: 'true' },
  ssr: { external: ['@warwrit/game-core', '@warwrit/protocol'] },
  build: {
    ssr: true,
    target: 'node24',
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      // The image carries the migration runner, so deployment needs no tsx.
      input: ['src/index.ts', 'src/db/migrate.ts'],
      output: {
        entryFileNames: '[name].js',
        preserveModules: true,
        preserveModulesRoot: fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
