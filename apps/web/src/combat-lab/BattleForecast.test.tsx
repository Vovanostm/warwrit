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
  readonly afterBrace?: BattlePresentationView['afterBrace'];
}) {
  const view = {
    status: 'active',
    activation: null,
    afterBrace: options.afterBrace,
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

it('explains a missed thrust before and after the step and names reachable targets without authorizing one', () => {
  const enemy = {
    ...actor,
    id: 'enemy',
    name: 'Волк 1',
    sideId: 'hostile',
    status: 'active' as const,
    position: { q: 2, r: 0 },
  };
  const second = { ...enemy, id: 'second', name: 'Волк 2' };
  const render = (ap: number, stamina: number, moving: boolean, targets?: readonly string[]) => {
    const active = {
      ...actor,
      sideId: 'allies',
      weaponId: 'spear' as const,
      pools: { ...actor.pools, stamina: { current: stamina } },
      weaponReach: { minimumRange: 1, maximumRange: 2, cells: [enemy.position] },
    };
    const view = {
      status: 'active',
      activation: { actorId: actor.id, id: 'turn', actionPoints: { current: ap } },
      ordinaryAttackCost: { actionPointCost: 3, staminaCost: 14 },
      defendCost: { actionPointCost: 2, staminaCost: 8 },
      controlledUnitIds: [actor.id],
      units: [active, enemy, second],
      attackPreview: [],
      map: { tiles: [] },
    } as unknown as BattlePresentationView;
    return renderToStaticMarkup(
      <BattleForecast
        view={view}
        activeActor={active}
        target={moving ? undefined : enemy}
        blockedCell={undefined}
        selectedSkillId={null}
        forecastSkill={undefined}
        forecastAttack={undefined}
        forecastMove={
          moving
            ? {
                to: step.to,
                path: step.path,
                actionPointCost: 1,
                staminaCost: 4,
                reactionCount: 1,
                attackAffordableAfter: !!targets,
                ...(targets && { attackTargetIdsAfter: targets }),
              }
            : undefined
        }
        remainingAP={moving ? ap - 1 : ap}
        attackId={enemy.id}
      />,
    );
  };
  expect(render(4, 17, true)).toContain('Для удара нужно 14 сил. Останется 13 сил.');
  expect(render(3, 13, false)).toContain('Для удара нужно 14 сил. Есть 13 сил.');
  expect(render(3, 18, true)).toContain('Для удара нужно 3 ОД. Останется 2 ОД.');
  expect(render(3, 17, true)).toContain('Для удара нужно 3 ОД и 14 сил.');
  expect(render(4, 18, true, [])).toContain('С этой клетки врага не достать.');
  expect(render(4, 18, true, [])).toContain('На защиту хватит.');
  expect(render(3, 12, true)).toContain('На защиту хватит.');
  expect(render(3, 11, true)).toContain('На защиту не хватит сил.');
  expect(render(2, 12, true)).toContain('На защиту не хватит ОД.');
  expect(render(2, 11, true)).toContain('На защиту не хватит ОД и сил.');
  const forecast = render(4, 18, true, [enemy.id, second.id]);
  expect(forecast).not.toContain('На защиту');
  expect(forecast).toContain('В пределах удара —');
  expect(forecast).toContain('aria-label="Метка B">B</span>Волк 1');
  expect(forecast).toContain('aria-label="Метка C">C</span>Волк 2');
  const reversed = render(4, 18, true, [second.id, enemy.id]);
  expect(reversed.indexOf('Метка C')).toBeLessThan(reversed.indexOf('Метка B'));
  expect(reversed).toContain('aria-label="Метка C">C</span>Волк 2');
  const missing = render(4, 18, true, ['unknown']);
  expect(missing).toContain('На удар хватит ОД и сил.');
  expect(missing).not.toContain('Метка');
  expect(forecast).toContain('Свободных ударов при отходе — 1');
  expect(forecast.indexOf('Свободных ударов')).toBeLessThan(forecast.indexOf('В пределах удара'));
  expect(forecast.indexOf('В пределах удара')).toBeLessThan(forecast.indexOf('клетка'));
  expect(forecast).not.toContain('ПКМ — атаковать');
});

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

it('offers a brace before departure only when the quoted route still fits', () => {
  const damage = { health: { minimum: 2, maximum: 3 }, armor: { minimum: 4, maximum: 4 } };
  const exposed = {
    ...step,
    reactions: [{ attackerId: actor.id, hitChance: 74, damage }],
    attackAffordableAfter: false,
  };
  const afterBrace = { actionPoints: 2, stamina: 8 };
  const html = renderTerrainForecast({ ...exposed, afterBrace });
  expect(html).toContain('«Упор щитом» до шага');
  expect(html.indexOf('74%')).toBeLessThan(html.indexOf('Упор щитом'));
  expect(html).toContain('Без приёма');
  for (const route of [
    exposed,
    { ...exposed, afterBrace: { actionPoints: 1, stamina: 8 } },
    { ...exposed, afterBrace: { actionPoints: 2, stamina: 7 } },
    { ...step, afterBrace, fireDamage: 2 },
    { ...exposed, afterBrace, fireDamage: 30 },
    {
      ...exposed,
      afterBrace,
      fireDamage: 28,
      reactions: [{ ...exposed.reactions[0]!, hitChance: 100 }],
    },
  ]) {
    expect(renderTerrainForecast(route)).not.toMatch(/Упор щитом|Без приёма/);
  }
});

it('withholds follow-up advice only when the minimum unavoidable loss is fatal', () => {
  const render = (chance: number, minimum: number) =>
    renderTerrainForecast({
      ...step,
      attackAffordableAfter: true,
      fireDamage: 5,
      reactions: [
        {
          attackerId: 'guard',
          hitChance: chance,
          damage: { health: { minimum, maximum: 30 }, armor: { minimum: 0, maximum: 0 } },
        },
      ],
    });
  expect(render(100, 25)).toContain('Боец погибнет на пути');
  expect(render(100, 25)).not.toMatch(/На удар хватит|продолжит путь/);
  expect(render(99, 25)).toContain('На удар хватит');
  expect(render(100, 24)).toContain('На удар хватит');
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
  expect(html).toContain('Свободный удар');
  expect(html).toContain('aria-label="Метка A">A</span>Щитник</span> · 64%');
  expect(html).toContain('Здоровье −2–3');
  expect(html).toContain('Броня −4');
  expect(html).toContain('Урон указан при попадании');
  expect(html).not.toContain('≈');
});

it('marks later chances as estimates and keeps the risk ahead of follow-up advice', () => {
  const damage = { health: { minimum: 1, maximum: 3 }, armor: { minimum: 0, maximum: 2 } };
  const html = renderTerrainForecast({
    ...step,
    reactionCount: 2,
    fireDamage: 5,
    reactions: [
      { attackerId: actor.id, hitChance: 60, damage },
      { attackerId: 'unavailable-name', hitChance: 50, damage },
    ],
    attackAffordableAfter: true,
  });
  expect(html).toContain('Огонь: −5 здоровья.');
  expect(html).toContain('Удары при отходе · 2');
  expect(html).toContain('Урон при попадании');
  expect(html.match(/Здоровье −1–3/g)).toHaveLength(2);
  expect(html).not.toContain('unavailable-name');
  expect(html).toContain('Щитник</span> · 60%');
  expect(html.match(/Метка A/g)).toHaveLength(2);
  expect(html).not.toContain('Метка 0');
  expect(html).toContain('Противник · ≈50%');
  expect(html.indexOf('60%')).toBeLessThan(html.indexOf('≈50%'));
  expect(html.indexOf('≈50%')).toBeLessThan(html.indexOf('На удар хватит'));
  expect(html).toContain('может измениться шанс попадания');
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
