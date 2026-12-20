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

type Move = NonNullable<BattlePresentationView['movementPreview']>[number];

function renderTerrainForecast(options: {
  readonly tiles: NonNullable<BattlePresentationView['map']['tiles']>;
  readonly path: readonly CombatLabHex[];
  readonly to: CombatLabHex;
  readonly reactionCount?: number;
  readonly attackAffordableAfter?: boolean;
  readonly fireDamage?: number;
  readonly reactions?: Move['reactions'];
}) {
  const view = {
    status: 'active',
    activation: null,
    units: [actor],
    map: { tiles: options.tiles },
  } as unknown as BattlePresentationView;
  const forecastMove = {
    to: options.to,
    path: options.path,
    actionPointCost: 2,
    staminaCost: 8,
    ...(options.attackAffordableAfter !== undefined && {
      attackAffordableAfter: options.attackAffordableAfter,
    }),
    ...(options.fireDamage !== undefined && { fireDamage: options.fireDamage }),
    ...(options.reactionCount !== undefined && { reactionCount: options.reactionCount }),
    ...(options.reactions && { reactions: options.reactions }),
  } satisfies Move;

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

const step = { tiles: [], path: [{ q: 1, r: 0 }], to: { q: 1, r: 0 } };

it('distinguishes attack resources from a guaranteed target or safe arrival', () => {
  const enough = renderTerrainForecast({ ...step, attackAffordableAfter: true, reactionCount: 1 });
  expect(enough).toContain('На удар хватит ОД и сил.');
  expect(enough).toContain('Свободных ударов при отходе — 1');
  expect(renderTerrainForecast({ ...step, attackAffordableAfter: false })).toContain(
    'После перехода удар недоступен.',
  );
  expect(renderTerrainForecast(step)).not.toMatch(/На удар хватит|удар недоступен/);
  const lethal = renderTerrainForecast({ ...step, attackAffordableAfter: true, fireDamage: 30 });
  expect(lethal).not.toContain('На удар хватит');
  expect(lethal).toContain('Боец погибнет на пути');
});

it('warns about the campaign reaction count beside the cost without guessing attack details', () => {
  const html = renderTerrainForecast({ ...step, reactionCount: 3 });
  expect(html).toContain('2 ОД · 8 сил');
  expect(html).toContain('Свободных ударов при отходе — 3');
  expect(html).not.toContain('%');
  expect(html).not.toContain('Щитник');
});

it('omits the warning when there are no quoted reactions', () => {
  expect(renderTerrainForecast(step)).not.toContain('battle-danger-warning');
  expect(renderTerrainForecast({ ...step, reactionCount: 0 })).not.toContain(
    'battle-danger-warning',
  );
});

it('shows detailed lab reactions once when available', () => {
  const damage = { health: { minimum: 2, maximum: 3 }, armor: { minimum: 4, maximum: 4 } };
  const html = renderTerrainForecast({
    ...step,
    reactionCount: 1,
    reactions: [{ attackerId: actor.id, hitChance: 64, damage }],
  });
  expect(html.match(/battle-danger-warning/g)).toHaveLength(1);
  expect(html).toContain('Щитник: 64% · здоровье 2–3 / броня 4');
});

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

it.each([true, false])('keeps chance and costs with damage supplied = %s', (supplied) => {
  const view: BattlePresentationView = {
    sceneKey: 'forecast',
    label: 'Бой',
    controlledSideId: 'company',
    controlledUnitIds: [actor.id],
    status: 'active',
    viewRevision: 1,
    round: 1,
    activation: null,
    units: [actor],
    map: { hexes: [], blocked: [] },
  };
  const damage = { health: { minimum: 3, maximum: 7 }, armor: { minimum: 2, maximum: 2 } };
  const hitChance = supplied ? 72 : 0;
  const html = renderToStaticMarkup(
    <BattleForecast
      view={view}
      blockedCell={undefined}
      selectedSkillId={null}
      forecastSkill={undefined}
      forecastAttack={{
        targetId: 'enemy',
        hitChance,
        actionPointCost: 1,
        staminaCost: 6,
        ...(supplied && { damage }),
      }}
      forecastMove={undefined}
      target={{ ...actor, id: 'enemy', name: 'Волк', pools: { armor: { current: 0 } } }}
      attackId="enemy"
      remainingAP={1}
      activeActor={actor}
    />,
  );
  expect(html).toContain('Обычная атака · Волк');
  expect(html).toContain(`Шанс попадания ${hitChance}%`);
  expect(html).toContain('1 ОД · 6 сил');
  if (supplied) {
    expect(html).toContain('aria-label="Урон при попадании"');
    expect(html).toContain('Здоровье</th><td>—</td><td><strong>3–7</strong>');
    expect(html).toContain('Броня</th><td>0</td><td><strong>2</strong>');
  } else {
    expect(html).toContain('урон недоступен');
    expect(html).not.toContain('battle-damage-channels');
  }
});
