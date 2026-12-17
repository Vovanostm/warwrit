import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CombatLabHex } from '@warwrit/protocol';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
import { BattleForecast } from './BattleForecast.js';

const actor = {
  id: 'W01',
  name: 'Щитник',
  position: { q: 0, r: 0 },
  pools: { health: { current: 30, maximum: 30 } },
} as Unit;

function renderTerrainForecast(options: {
  readonly tiles: NonNullable<BattlePresentationView['map']['tiles']>;
  readonly path: readonly CombatLabHex[];
  readonly to: CombatLabHex;
}) {
  const view = {
    status: 'active',
    activation: null,
    units: [],
    map: { tiles: options.tiles },
  } as unknown as BattlePresentationView;
  const forecastMove = {
    to: options.to,
    path: options.path,
    actionPointCost: 2,
    staminaCost: 8,
  } as NonNullable<BattlePresentationView['movementPreview']>[number];

  return renderToStaticMarkup(
    <BattleForecast
      view={view}
      blockedCell={undefined}
      selectedSkillId={null}
      forecastSkill={undefined}
      forecastAttack={undefined}
      forecastMove={forecastMove}
      target={undefined}
      attackId={null}
      remainingAP={2}
      activeActor={actor}
    />,
  );
}

it('shows destination height, climbs and mud from the quoted path', () => {
  const html = renderTerrainForecast({
    tiles: [
      { q: 0, r: 0, height: 0, terrain: 'plain', blocked: false },
      { q: 1, r: 0, height: 1, terrain: 'mud', blocked: false },
      { q: 1, r: -1, height: 2, terrain: 'plain', blocked: false },
    ],
    path: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 1, r: -1 },
    ],
    to: { q: 1, r: -1 },
  });

  expect(html).toContain('Высота 2 · подъёмы ×2 · грязь ×1');
});

it('keeps flat routes free of terrain readout noise', () => {
  const html = renderTerrainForecast({
    tiles: [
      { q: 0, r: 0, height: 0, terrain: 'plain', blocked: false },
      { q: 1, r: 0, height: 0, terrain: 'plain', blocked: false },
    ],
    path: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ],
    to: { q: 1, r: 0 },
  });

  expect(html).not.toContain('Высота');
});
