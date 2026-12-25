import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const workspaceSource = fileURLToPath(new URL('./packages/', import.meta.url));

const sharedNavigation = fileURLToPath(new URL('./scripts/shared-navigation.ts', import.meta.url));

/**
 * The server compiles its map on import, and Vitest imports it anew for every file. Tests share
 * one compiled map; a test that imports game-core itself still gets the real compiler.
 */
function shareNavigation() {
  return {
    name: 'warwrit:share-navigation',
    enforce: 'pre' as const,
    resolveId(source: string, importer = '') {
      const isCore =
        source === '@warwrit/game-core' || source === `${workspaceSource}game-core/src/index.ts`;
      const isServer = /\/(apps\/server\/src|scripts\/world-map)\//u.test(importer);
      return isCore && isServer && !importer.includes('.test.') ? sharedNavigation : undefined;
    },
  };
}

function integrationHooks(mode: string) {
  return mode === 'integration'
    ? { sequence: { hooks: 'stack' as const } }
    : { globalSetup: ['./scripts/navigation-fields-setup.ts'], setupFiles: [] };
}

export default defineConfig(({ mode }) => ({
  plugins: [shareNavigation()],
  resolve: {
    // Coverage runs: resolve each library's public entry to its source so
    // one instrumented copy exists. Normal runs keep testing built exports.
    alias:
      mode === 'coverage' || process.argv.includes('--coverage')
        ? [
            {
              find: /^@warwrit\/(game-core|protocol|testkit)$/u,
              replacement: `${workspaceSource}$1/src/index.ts`,
            },
          ]
        : [],
  },
  test: {
    environment: 'node',
    // Literal paths keep static tooling aware of both lifecycle entry points.
    // Other modes need no database and override them below.
    globalSetup: ['./scripts/integration-global-setup.ts', './scripts/navigation-fields-setup.ts'],
    setupFiles: ['./scripts/integration-file-setup.ts'],
    ...integrationHooks(mode),
    // V8 measurement competes with geometry/raster work; preserve test deadlines.
    // Ordinary runs still use the two-core target's existing two workers.
    maxWorkers: mode === 'coverage' ? 1 : 2,
    include: [
      'apps/**/*.{test,spec}.{ts,tsx}',
      'packages/**/*.{test,spec}.{ts,tsx}',
      'scripts/world-map/*.test.ts',
      'scripts/tests/*.test.ts',
    ],
    // Rules over the whole map take 2 s on a Mac and more than the default 5 s on a CI runner.
    testTimeout: 20_000,
    passWithNoTests: false,
    restoreMocks: true,
    coverage: {
      // Preserve failed-run coverage for diagnostics and explicit local audits.
      // A coverage report does not turn a failing test into a pass.
      reportOnFailure: true,
      // `pnpm test:coverage` evidence for `fallow health --coverage`.
      // No percentage threshold: AGENTS.md sets no coverage targets.
      provider: 'v8',
      include: [
        'apps/*/src/**/*.{ts,tsx}',
        'packages/*/src/**/*.{ts,tsx}',
        'scripts/world-map/*.ts',
        'scripts/world-map/fog-design/*.ts',
      ],
      exclude: ['**/*.test.{ts,tsx}'],
      reporter: ['json', 'text-summary'],
      reportsDirectory: 'coverage',
    },
  },
}));
