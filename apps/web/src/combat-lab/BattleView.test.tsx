import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CombatLabView } from '@warwrit/protocol';
import { BattleView } from './BattleView.js';
import { BattleHeading } from './BattleHeading.js';
import { portraitForUnit } from './sprite-art.js';
import { Portrait, UnitCard } from './BattleUnitCard.js';
import { battlefieldGateLabels } from './battle-hud-format.js';
import { fromCombatLabView } from './battle-presentation.js';

const view: CombatLabView = {
  version: 1,
  sessionId: 'session',
  battleId: 'battle',
  scenarioId: 'sprite-6v6-v1',
  ruleHints: {
    hit: {
      shakenMoraleThreshold: 25,
      shakenPenalty: 10,
      lowStaminaThresholdPercent: 25,
      lowStaminaPenalty: 10,
    },
    weapons: [],
    defend: { actionPointCost: 2, staminaCost: 8 },
    recovery: { staminaPerActivation: 18 },
  },
  battle: {
    version: 1,
    name: 'Тесный двор',
    seed: 41,
    map: { name: 'Старая мельница', tiles: [] },
    units: [],
  },
  controlledSideId: 'human',
  viewRevision: 7,
  status: 'active',
  round: 2,
  map: {
    name: 'Старая мельница',
    hexes: [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ],
    blocked: [],
    tiles: [
      { q: 0, r: 0, height: 0, terrain: 'plain', blocked: false },
      { q: 1, r: 0, height: 1, terrain: 'fire', blocked: false },
    ],
  },
  movementPreview: [
    {
      to: { q: 1, r: 0 },
      path: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
      actionPointCost: 2,
      staminaCost: 3,
    },
  ],
  attackPreview: [{ targetId: 'B001', hitChance: 68, actionPointCost: 2, staminaCost: 1 }],
  sides: [{ id: 'human', retreatHexes: [{ q: 0, r: 0 }] }],
  units: [
    {
      id: 'W01',
      profileId: 'W01',
      name: 'Щитник',
      sideId: 'human',
      weaponId: 'sword-shield',
      position: { q: 0, r: 0 },
      status: 'active',
      guarding: false,
      initiative: 18,
      pools: {
        health: { current: 9, maximum: 31 },
        armor: { current: 4, maximum: 11 },
        stamina: { current: 12, maximum: 40 },
        morale: { current: 70, maximum: 90 },
      },
      wounds: [],
    },
    {
      id: 'B001',
      profileId: 'B001',
      name: 'Волк',
      sideId: 'opponent',
      weaponId: 'raider',
      position: { q: 1, r: 0 },
      status: 'active',
      guarding: false,
      initiative: 13,
      pools: {
        health: { current: 22, maximum: 31 },
        armor: { current: 0, maximum: 11 },
        stamina: { current: 38, maximum: 40 },
        morale: { current: 80, maximum: 90 },
      },
      wounds: [],
    },
  ],
  initiativeOrder: ['W01', 'B001'],
  turnIndex: 0,
  activation: { id: 'activation', actorId: 'W01', actionPoints: { current: 3, maximum: 4 } },
  events: [
    {
      id: 'event',
      revision: 7,
      ordinal: 0,
      type: 'attack.resolved',
      unitId: 'W01',
      targetId: 'B001',
      hit: true,
      healthDamage: 3,
      armorDamage: 0,
    },
  ],
  omittedEventPrefix: 0,
  outcome: null,
};

const render = (observation = view, startsAtNight = false) =>
  renderToStaticMarkup(
    <BattleView
      view={startsAtNight ? { ...fromCombatLabView(observation), startsAtNight } : observation}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );

it('labels control by the permitted fighters rather than an allied side id', () => {
  const base = fromCombatLabView(view);
  const sharedView = {
    ...base,
    controlledUnitIds: ['W01'],
    activation: { ...base.activation!, actorId: 'B001' },
    units: base.units.map((unit) =>
      unit.id === 'B001' ? { ...unit, sideId: 'another-company' } : unit,
    ),
  };
  const actor = sharedView.units.find((unit) => unit.id === 'B001');
  const card = renderToStaticMarkup(<UnitCard unit={actor} actor view={sharedView} />);
  const heading = renderToStaticMarkup(<BattleHeading view={sharedView} />);

  expect(card).toContain('Ход другого участника');
  expect(card).not.toContain('Ход противника');
  expect(heading).toContain('Под вашим управлением: 1');
  expect(heading).toContain('остальные участники: 1');
});

it('labels the active fighter’s party by its order within its side', () => {
  const base = fromCombatLabView(view);
  const actor = { ...base.units[0]!, partyId: 'player-party-b' };
  const battle = {
    ...base,
    sides: [{ id: 'human' }, { id: 'middle' }, { id: 'south' }],
    parties: [
      { id: 'player-party-a', sideId: 'human', kind: 'player' as const },
      { id: 'middle-party', sideId: 'middle', kind: 'npc' as const },
      { id: 'player-party-b', sideId: 'human', kind: 'player' as const },
    ],
  };
  const html = renderToStaticMarkup(<UnitCard unit={actor} actor view={battle} />);
  expect(html).toContain('Сторона 1 · Отряд 2');
  expect(html).not.toContain('player-party-b');
});

it('labels named gates from actual retreat cells in a three-side battle', () => {
  const base = fromCombatLabView(view);
  const fieldExits = {
    human: {
      name: 'Мостки перевозчика',
      hexes: [
        { q: 0, r: 5 },
        { q: 0, r: 6 },
      ],
    },
    opponent: { name: 'Тропа в камышах', hexes: [{ q: 14, r: 5 }] },
  };
  const gates = battlefieldGateLabels({
    ...base,
    fieldExits,
    sides: [
      { id: 'human', retreatHexes: [{ q: 7, r: 5 }] },
      { id: 'middle', retreatHexes: [{ q: 0, r: 6 }] },
      { id: 'south', retreatHexes: [{ q: 14, r: 4 }] },
    ],
  });
  expect(gates.map(({ label }) => label)).toEqual([
    'Сторона 2 · Мостки перевозчика',
    'Тропа в камышах',
  ]);
});

it('reads the observed log across revisions in order and names the fallen fighter consistently', () => {
  const events = (['battle.started', 'round.started', 'unit.died', 'battle.resolved'] as const).map(
    (type, index) => ({
      type,
      id: String(index),
      revision: Math.floor(index / 2),
      ordinal: index % 2,
      unitId: type === 'unit.died' ? 'W01' : null,
      targetId: null,
      hit: null,
      healthDamage: null,
      armorDamage: null,
    }),
  );
  const base = fromCombatLabView(view);
  const html = renderToStaticMarkup(
    <BattleView
      view={{
        ...base,
        eventLog: { events, omittedEventPrefix: 0 },
        units: base.units.map((unit) =>
          unit.id === 'W01' ? { ...unit, sex: 'female', name: 'Мора', status: 'dead' } : unit,
        ),
      }}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain(
    '<li>Бой начался</li><li>Новый раунд</li><li>Упала · Мора</li><li>Бой завершён</li>',
  );
  expect(html).toContain('Мора · Упала');
});

it('shows the approved command desk from observed resources and server attack previews', () => {
  const html = render();
  for (const text of [
    'Щитник',
    'Волк',
    'Здоровье',
    'ОД 3/4',
    'Шанс попадания 68%',
    'События боя (1)',
    'попадание',
  ])
    expect(html).toContain(text);
  expect(html).toContain('15 × 11 гексов');
  expect(html).not.toContain('hidden-seed');
  expect(html.match(/class="initiative-unit(?: [^"]*)?"/g)).toHaveLength(2);
  expect(html).not.toContain('Предварительный порядок');
  expect(html).toContain('урон недоступен');
});

it('places canonical health, armor and morale bars under each full portrait', () => {
  const zeroArmorView: CombatLabView = {
    ...view,
    units: view.units.map((unit) =>
      unit.id === 'B001'
        ? { ...unit, pools: { ...unit.pools, armor: { current: 0, maximum: 0 } } }
        : unit,
    ),
  };
  const html = render(zeroArmorView);
  const portraitIndex = html.indexOf('class="battle-portrait"');
  const firstVitalsIndex = html.indexOf('class="unit-vitals"', portraitIndex);
  const sideMarkIndex = html.indexOf('class="battle-side-mark battle-field-key"', firstVitalsIndex);
  const firstVitalResources = html.slice(firstVitalsIndex, sideMarkIndex);
  const healthIndex = firstVitalResources.indexOf('data-resource="health"');
  const armorIndex = firstVitalResources.indexOf('data-resource="armor"');
  const moraleIndex = firstVitalResources.indexOf('data-resource="morale"');
  expect(portraitIndex).toBeGreaterThanOrEqual(0);
  expect(firstVitalsIndex).toBeGreaterThan(portraitIndex);
  expect(sideMarkIndex).toBeGreaterThan(firstVitalsIndex);
  expect(healthIndex).toBeGreaterThanOrEqual(0);
  expect(armorIndex).toBeGreaterThan(healthIndex);
  expect(moraleIndex).toBeGreaterThan(armorIndex);
  expect(html.match(/class="unit-vital" data-resource=/g)).toHaveLength(6);
  expect(html).toContain('title="Здоровье: 9/31"');
  expect(html).toContain('title="Броня: 4/11"');
  expect(html).toContain('title="Мораль: 70/90"');
  expect(html).toContain('title="Броня: 0/0"');
  expect(html).toContain('style="width:0%"');
});

it('keeps field identity distinct from the changing activation order', () => {
  const html = render({ ...view, turnIndex: 1 });
  expect(html).toContain('class="battle-side-mark battle-field-key"');
  expect(html).toContain('Метка B');
  expect(html).toMatch(/class="battle-side-mark battle-field-key"[^>]*>B<\/span>/);
  expect(html).toContain('class="battle-order-number">1</b>');
});

it('retains fallback inspection, utilities and honestly unavailable ability slots', () => {
  const html = render();
  expect(html).toContain('<canvas');
  expect(html).toContain('aria-label="Поле боя с выбором бойца или клетки"');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain('Ночная сцена');
  expect(html).toContain('Нет изученных приёмов');
  expect(html).not.toContain('class="battle-ability-slot"');
});

it('opens a night hunt with the night field and the daylight control', () => {
  const html = render(view, true);
  expect(html).toContain('battle-view battle-night');
  expect(html).toContain('aria-label="Дневной свет"');
  expect(html).not.toContain('aria-label="Ночная сцена"');
});

it('keeps inspection available without inviting a panicked fighter to attack', () => {
  const html = render({
    ...view,
    units: [{ ...view.units[0]!, panicking: true }, view.units[1]!],
    attackPreview: [],
    movementPreview: [],
  });
  expect(html).toContain('При бегстве боец сам выбирает путь.');
  expect(html).toContain('ЛКМ закрепляет осмотр.');
  expect(html).not.toContain('Наведите на противника');
  expect(render()).toContain('Наведите на противника');
});

it('does not claim a winner absent a server outcome', () => {
  expect(render()).not.toContain('Победа:');
});

it('does not show active stances or a future round after battle resolution', () => {
  const html = render({
    ...view,
    status: 'resolved',
    activation: null,
    units: [
      view.units[0]!,
      {
        ...view.units[1]!,
        status: 'dead',
        guarding: true,
        panicking: true,
        threat: {
          targetId: 'W01',
          targetHex: { q: 0, r: 0 },
          range: 2,
          damage: { minimum: 20, maximum: 30 },
          retargeted: false,
          responseReceived: true,
        },
      },
    ],
  });
  expect(html).not.toContain('aria-label="Приказы действующему бойцу"');
  expect(html).not.toContain('Готовит тяжёлый удар');
  expect(html).not.toContain('aria-label="Паника"');
  expect(html).not.toContain('до следующего хода');
  expect(html).not.toContain('ПОРЯДОК НЕИЗВЕСТЕН');
});

it('exposes the declared cell and fresh response warning from canonical threat state', () => {
  const html = render({
    ...view,
    rulesetId: 'sprite-prototype-v2',
    units: [
      view.units[0]!,
      {
        ...view.units[1]!,
        threat: {
          targetId: 'W01',
          targetHex: { q: 0, r: 0 },
          range: 2,
          damage: { minimum: 20, maximum: 30 },
          retargeted: true,
          responseReceived: false,
        },
      },
    ],
  });
  expect(html).toContain('Объявленные угрозы');
  expect(html).toContain('Удар 20–30 до брони · клетка 0, 0');
  expect(html).toContain('больше не сменит цель');
  expect(html).toContain('До удара — ваш ответный ход');
  // Both regions must share the one measured stack, including a newly announced threat.
  const bandStart = html.indexOf('class="battle-top-band"');
  const threatEnd = html.indexOf('</aside>', html.indexOf('class="battle-threat-strip"'));
  const stack = html.slice(bandStart, threatEnd + '</aside>'.length);
  expect(stack).toContain('class="battle-initiative"');
  expect(stack).toContain('class="battle-threat-strip"');
  expect(html.slice(threatEnd + '</aside>'.length)).toMatch(/^<\/div>/);
});

it('distinguishes surrendered from dead and shows a visible terminal result with restart', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={{
        ...view,
        status: 'resolved',
        activation: null,
        outcome: { reason: 'last-side-standing', winnerSideId: 'human' },
        sides: [...view.sides, { id: 'opponent', retreatHexes: [] }],
        units: [view.units[0]!, { ...view.units[1]!, status: 'surrendered' }],
      }}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
      onRestart={() => {}}
      onEditor={() => {}}
      onContinue={() => {}}
    />,
  );
  expect(html).toContain('aria-label="Результат боя"');
  expect(html).toContain('<h2>Победа</h2>');
  expect(html).toContain('У противника не осталось бойцов в строю.');
  expect(html).not.toContain('aria-label="Действующий боец"');
  expect(html).not.toContain('aria-label="Состояние: Волк"');
  expect(html).toContain('Сдались <b>1</b>');
  expect(html).toContain('Начать заново');
  expect(html).toContain('К редактору');
  expect(html).toContain('Вернуться к отряду');
  expect(html).not.toContain('data-attackable="true"');
});

it('groups a terminal notice with the outcome and keeps it out of active combat', () => {
  const props = {
    selectedUnitId: null,
    selectedHex: null,
    onSelectUnit: () => {},
    onSelectHex: () => {},
    terminalNotice: <aside>Глава компании погиб</aside>,
  };
  const resolved = renderToStaticMarkup(
    <BattleView
      {...props}
      view={{
        ...view,
        status: 'resolved',
        activation: null,
        outcome: { reason: 'last-side-standing', winnerSideId: 'opponent' },
      }}
    />,
  );
  expect(resolved).toMatch(
    /<div class="battle-terminal-overlays"><aside>Глава компании погиб<\/aside>\s*<section class="battle-outcome-panel"/u,
  );
  expect(renderToStaticMarkup(<BattleView {...props} view={view} />)).not.toContain(
    'Глава компании погиб',
  );
});

it('explains defeat from the controlled side while enemies remain active', () => {
  const html = render({
    ...view,
    status: 'resolved',
    activation: null,
    outcome: { reason: 'last-side-standing', winnerSideId: 'opponent' },
    units: [{ ...view.units[0]!, status: 'retreated' }, view.units[1]!],
  });
  expect(html).toContain('<h2>Поражение</h2>');
  expect(html).toContain('В вашем отряде не осталось бойцов в строю.');
  expect(html).not.toContain('У противника не осталось бойцов в строю.');
});

it('marks a resolved hunt unfinished without changing the tactical victory', () => {
  const resolved = {
    ...fromCombatLabView(view),
    status: 'resolved' as const,
    activation: null,
    outcome: { reason: 'last-side-standing' as const, winnerSideId: 'human' },
    returnToHunt: true,
    huntUnfinished: true as const,
    outcomeNote: 'Не все враги погибли. Трофея нет.',
  };
  const html = renderToStaticMarkup(
    <BattleView
      view={resolved}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('<h2>Победа · охота не завершена</h2>');
  expect(html).toContain('Не все враги погибли. Трофея нет.');
});

it('counts people under protection apart from the fighters', () => {
  const resolved = {
    ...fromCombatLabView(view),
    status: 'resolved' as const,
    activation: null,
    outcome: { reason: 'last-side-standing' as const, winnerSideId: 'human' },
    returnToHunt: true,
    viewerSideKnown: true,
  };
  const outcome = (escortedUnitIds: readonly string[]) => {
    const html = renderToStaticMarkup(
      <BattleView
        view={{ ...resolved, escortedUnitIds }}
        selectedUnitId={null}
        selectedHex={null}
        onSelectUnit={() => {}}
        onSelectHex={() => {}}
      />,
    );
    return html.slice(html.indexOf('class="battle-outcome-panel"'));
  };
  const own = resolved.units.filter(({ sideId }) => sideId === 'human');
  expect(outcome([])).toContain(`Ваш отряд</strong><span>В строю <b>${own.length}</b>`);
  expect(outcome([])).not.toContain('Под вашей охраной');
  const guarded = outcome([own[0]!.id]);
  expect(guarded).toContain(`Ваш отряд</strong><span>В строю <b>${own.length - 1}</b>`);
  expect(guarded).toContain('Под вашей охраной');
});

it('does not infer an unfinished hunt from a combat-lab retreat', () => {
  const resolved = {
    ...view,
    status: 'resolved' as const,
    activation: null,
    outcome: { reason: 'last-side-standing' as const, winnerSideId: 'human' },
    units: view.units.map((unit) =>
      unit.sideId === 'opponent' ? { ...unit, status: 'retreated' as const } : unit,
    ),
  };
  const html = render(resolved);
  expect(html).toContain('<h2>Победа</h2>');
  expect(html).not.toContain('охота не завершена');
  expect(html).not.toContain('Трофея нет');
});

it('keeps terminal outcome neutral when the viewer side is not known', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={{
        ...fromCombatLabView(view),
        status: 'resolved',
        activation: null,
        controlledSideId: '',
        viewerSideKnown: false,
        outcome: { reason: 'last-side-standing', winnerSideId: 'opponent' },
      }}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('<h2>Бой завершён</h2>');
  expect(html).toContain(
    'Победившая сторона определена; принадлежность вашей компании неизвестна.',
  );
  expect(html).not.toContain('<h2>Поражение</h2>');
  expect(html).not.toContain('В вашем отряде не осталось бойцов в строю.');
});

it('keeps acting authority independent of the inspected enemy and accepts parent commands/menu', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={view}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
      menu={<button>Меню боя</button>}
    >
      <button disabled>Приказ ожидает ответа</button>
    </BattleView>,
  );
  const actor = html.slice(
    html.indexOf('aria-label="Действующий боец"'),
    html.indexOf('class="battle-dock-orders"'),
  );
  expect(actor).toContain('Щитник');
  expect(actor).not.toContain('Волк');
  expect(actor).toContain('Очки действий: 3 из 4');
  expect(actor.match(/data-filled="true"/g)).toHaveLength(3);
  expect(actor.match(/data-filled="false"/g)).toHaveLength(1);
  expect(html).toContain('Меню боя');
  expect(html).toContain('Приказ ожидает ответа');
  expect(html).toContain('Состояние: Волк');
});

it('marks a pack leader in the queue before inspection, independently of attack range', () => {
  const base = fromCombatLabView(view);
  const html = renderToStaticMarkup(
    <BattleView
      view={{
        ...base,
        attackPreview: [],
        units: base.units.map((unit) =>
          unit.id === 'B001' ? { ...unit, packLeader: true, name: 'Вожак с рваным ухом' } : unit,
        ),
      }}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html.match(/class="battle-pack-leader"/g)).toHaveLength(1);
  expect(html).toContain('Вожак с рваным ухом');
  expect(html).not.toContain('data-attackable="true"');
  expect(render()).not.toContain('battle-pack-leader');
});

it('marks only server-preview enemies attackable while keeping all units inspectable', () => {
  expect(render().match(/data-attackable="true"/g)).toHaveLength(1);
  expect(render({ ...view, attackPreview: [] })).not.toContain('data-attackable="true"');
  expect(render({ ...view, activation: { ...view.activation!, actorId: 'B001' } })).not.toContain(
    'data-attackable="true"',
  );
});

it('renders path cost, remaining AP and lethal fire only from movement observations', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={{ ...view, movementPreview: [{ ...view.movementPreview![0]!, fireDamage: 9 }] }}
      selectedUnitId={null}
      selectedHex={{ q: 1, r: 0 }}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('2 клетки');
  expect(html).toContain('Будет потрачено 2 ОД, останется 1 из 4');
  expect(html.match(/data-ap="spent"/g)).toHaveLength(2);
  expect(html.match(/data-ap="remaining"/g)).toHaveLength(1);
  expect(html.match(/data-ap="empty"/g)).toHaveLength(1);
  expect(html).toContain('Путь');
  expect(html).toContain('останется');
  expect(html).toContain('2 ОД · 3 силы');
  expect(html).toContain('Боец погибнет на пути и не достигнет клетки.');
});

it('previews the selected path while retaining an enemy inspection card', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={view}
      selectedUnitId="B001"
      selectedHex={{ q: 1, r: 0 }}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('ПКМ — идти');
  expect(html).toContain('Будет потрачено 2 ОД, останется 1 из 4');
  expect(html).not.toContain('Шанс попадания 68%');
  expect(html).toContain('Состояние: Волк');
});

it('shows canonical guarding and wounds without inventing demonstration effects', () => {
  const html = render({
    ...view,
    units: [{ ...view.units[0]!, guarding: true, wounds: ['severe'] }, view.units[1]!],
  });
  expect(html).toContain('Защита');
  expect(html).toContain('Ранений: 1');
  expect(html).toContain('тяжёлое');
  const braced = render({
    ...view,
    units: [
      { ...view.units[0]!, guarding: true, shieldBraceRank: 3, guardDamageReductionPercent: 50 },
      view.units[1]!,
    ],
  });
  expect(braced).toContain('Упор щитом · ранг 3');
  expect(braced).toContain('−50%');
  for (const invented of ['Отравлен', 'Горит', 'Готовит приём', 'Агрессия', 'Испуган'])
    expect(html).not.toContain(invented);
});

it('uses canonical shaken and low-stamina boundaries without inferring aggression', () => {
  const low = {
    ...view.units[0]!,
    pools: {
      ...view.units[0]!.pools,
      morale: { current: 25, maximum: 90 },
      stamina: { current: 10, maximum: 40 },
    },
  };
  const html = render({ ...view, units: [low, view.units[1]!] });
  expect(html).toContain('Дрогнул: точность и защита');
  expect(html).toContain('Истощён: точность');
  const recovered = render({
    ...view,
    units: [
      {
        ...low,
        pools: {
          ...low.pools,
          morale: { current: 26, maximum: 90 },
          stamina: { current: 11, maximum: 40 },
        },
      },
      view.units[1]!,
    ],
  });
  expect(recovered).not.toContain('Дрогнул');
  expect(recovered).not.toContain('Истощён');
  const historical = { ...view };
  delete historical.ruleHints;
  expect(render({ ...historical, units: [low, view.units[1]!] })).not.toContain('Дрогнул');
});

it('renders learned skills with ranks and canonical costs, plus overflow instead of a four-skill cap', () => {
  const skillIds = [
    'shield-brace',
    'armor-pressure',
    'reach-thrust',
    'aimed-shot',
    'rally',
  ] as const;
  const skills = skillIds.map((skillId) => ({
    skillId,
    name: skillId,
    rank: 2 as const,
    target: 'enemy' as const,
    minimumRange: 1,
    maximumRange: 2,
    actionPointCost: 2,
    staminaCost: 7,
    duration: 'instant' as const,
    description: 'Описание приёма',
    equipmentAvailable: true,
  }));
  const html = renderToStaticMarkup(
    <BattleView
      view={{
        ...view,
        skills,
        skillPreview: skills.map((skill) => ({
          ...skill,
          rulesetId: 'sprite-prototype-v3',
          revision: 7,
          activationId: 'activation',
          actorId: 'W01',
          targetId: 'B001',
          legal: true,
        })),
      }}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('shield-brace · ранг 2');
  expect(html).toContain('2 ОД · 7 сил');
  expect(html).toContain('Ещё +1');
  expect(html).not.toContain('ещё не реализован');
});

it('explains unavailable equipment and absent skill targets without blaming the inspected unit', () => {
  const skill = {
    skillId: 'aimed-shot' as const,
    name: 'Прицельный выстрел',
    rank: 1 as const,
    target: 'enemy' as const,
    minimumRange: 2,
    maximumRange: 4,
    actionPointCost: 4,
    staminaCost: 24,
    duration: 'instant' as const,
    description: 'Прицельный выстрел из лука',
    equipmentAvailable: true,
  };
  const preview = {
    ...skill,
    rulesetId: 'sprite-prototype-v3' as const,
    revision: view.viewRevision,
    activationId: 'activation',
    actorId: 'W01',
    targetId: 'W01',
    legal: false,
    reason: 'INVALID_TARGET',
  };
  const observation = {
    ...view,
    skills: [skill],
    skillPreview: [preview, { ...preview, targetId: 'B001', reason: 'OUT_OF_RANGE' }],
  };
  expect(render(observation)).toContain('Нет подходящей цели в зоне приёма · дальность 2–4.');
  expect(render({ ...observation, skills: [{ ...skill, equipmentAvailable: false }] })).toContain(
    'Текущее снаряжение не подходит для этого приёма.',
  );
  expect(
    render({
      ...observation,
      skillPreview: [
        preview,
        { ...preview, targetId: 'B001', reason: 'INSUFFICIENT_ACTION_POINTS' },
      ],
    }),
  ).toContain('Не хватает очков действий.');
});

it('identifies the selected blocked hex without offering a move forecast', () => {
  const blocked = { q: 2, r: 0 };
  const html = renderToStaticMarkup(
    <BattleView
      view={{ ...view, map: { ...view.map, blocked: [blocked] } }}
      selectedUnitId={null}
      selectedHex={blocked}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('aria-label="Непроходимая клетка"');
  expect(html).toContain('Завал · клетка 2, 0');
  expect(html).toContain('Непроходимо');
  expect(html).not.toContain('aria-label="Предпросмотр действия"');
});

it('distinguishes a screened target from distance and exhausted attack actions', () => {
  const atRange = (q: number, clear: boolean) =>
    render({
      ...view,
      attackPreview: [],
      units: view.units.map((unit) =>
        unit.id === 'W01'
          ? {
              ...unit,
              weaponId: 'spear' as const,
              weaponReach: { minimumRange: 1, maximumRange: 2, cells: clear ? [{ q, r: 0 }] : [] },
            }
          : { ...unit, position: { q, r: 0 } },
      ),
    });
  const blocked = atRange(2, false);
  expect(blocked).toContain('Линия до цели перекрыта. Смените позицию.');
  expect(blocked).not.toContain('ПКМ — атаковать');
  expect(atRange(3, false)).toContain('Слишком далеко. Подойдите ближе.');
  expect(atRange(2, true)).not.toContain('Почему нельзя атаковать');
});

it('keeps the approach tied to the selected enemy even while comparing another forecast', () => {
  const panel = (busy: boolean) =>
    renderToStaticMarkup(
      <BattleView
        view={{ ...view, attackPreview: [] }}
        selectedUnitId="B001"
        selectedHex={null}
        approachHex={{ q: 1, r: 0 }}
        busy={busy}
        onSelectUnit={() => {}}
        onSelectHex={() => {}}
      />,
    );
  const html = panel(false);
  expect(html).toContain('Показать путь · Волк');
  expect(html.indexOf('Показать путь')).toBeLessThan(html.indexOf('battle-inspected-unit'));
  expect(panel(true)).not.toContain('Показать путь');
});

it('labels pinned weapon reach as inspection without changing the active fighter', () => {
  const inspected = {
    ...view,
    units: view.units.map((unit) => ({
      ...unit,
      weaponReach: { minimumRange: 1, maximumRange: unit.id === 'B001' ? 2 : 1, cells: [] },
    })),
  };
  const html = renderToStaticMarkup(
    <BattleView
      view={inspected}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('Дальность выбранного оружия');
  expect(html).toContain('Волк · дальность атаки 1–2 клетки');
  expect(html).toContain(' · осмотр');
  expect(html).toContain('Ход: Щитник');
});

it('retains weapon reach with an explicit AP warning instead of implying a legal attack', () => {
  const spent = {
    ...view,
    ruleHints: {
      ...view.ruleHints!,
      weapons: [{ id: 'sword-shield' as const, actionPointCost: 3, staminaCost: 12 }],
    },
    activation: { ...view.activation!, actionPoints: { current: 0, maximum: 4 } },
    attackPreview: [],
    units: view.units.map((unit) => ({
      ...unit,
      weaponReach: { minimumRange: 1, maximumRange: 1, cells: [] },
    })),
  };
  const html = renderToStaticMarkup(
    <BattleView
      view={spent}
      selectedUnitId="W01"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('Дальность выбранного оружия');
  expect(html).toContain('не хватает ОД');
  expect(html).not.toContain('Можно атаковать');
});

it('dims acted portraits in the received order and highlights the current fighter', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={{ ...view, turnIndex: 1, activation: { ...view.activation!, actorId: 'B001' } }}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toMatch(/data-unit-id="W01"[^>]*data-past="true"/);
  expect(html.indexOf('data-unit-id="W01"')).toBeLessThan(html.indexOf('data-unit-id="B001"'));
  expect(html).toContain('aria-current="step"');
  expect(html).not.toContain('ПОРЯДОК НЕИЗВЕСТЕН');
});

it('uses the canonical forecast order and never sorts it in the browser', () => {
  const before = render({ ...view, nextRoundInitiative: { round: 3, unitIds: ['B001', 'W01'] } });
  const nextQueue = before.slice(before.indexOf('aria-label="Прогноз следующего раунда"'));
  expect(nextQueue.indexOf('data-unit-id="B001"')).toBeLessThan(
    nextQueue.indexOf('data-unit-id="W01"'),
  );
  expect(before.match(/aria-current="step"/g)).toHaveLength(1);
  expect(before).not.toContain('ПОРЯДОК НЕИЗВЕСТЕН');
  const after = render({ ...view, nextRoundInitiative: { round: 3, unitIds: ['W01', 'B001'] } });
  const changedQueue = after.slice(after.indexOf('aria-label="Прогноз следующего раунда"'));
  expect(changedQueue.indexOf('data-unit-id="W01"')).toBeLessThan(
    changedQueue.indexOf('data-unit-id="B001"'),
  );
});

it('does not show an unavailable forecast or departed combatant in the live queue', () => {
  const html = render({
    ...view,
    units: view.units.map((unit) =>
      unit.id === 'B001' ? { ...unit, status: 'retreated' as const } : unit,
    ),
  });
  expect(html).not.toContain('data-unit-id="B001"');
  expect(html).not.toContain('aria-label="Прогноз следующего раунда"');
});

it('compares the selected wolf’s current pools with damage before the full inspection', () => {
  const html = render({
    ...view,
    attackPreview: [
      {
        targetId: 'B001',
        hitChance: 68,
        actionPointCost: 2,
        staminaCost: 1,
        damage: { health: { minimum: 3, maximum: 7 }, armor: { minimum: 0, maximum: 0 } },
      },
    ],
  });
  const forecast = html.slice(
    html.indexOf('aria-label="Предпросмотр действия"'),
    html.indexOf('aria-label="Состояние: Волк"'),
  );
  expect(forecast).toContain('Шанс попадания 68%');
  expect(forecast).toContain('Здоровье</th><td>22</td><td><strong>3–7</strong>');
  expect(forecast).toContain('Броня</th><td>0</td><td><strong>0</strong>');
  expect(forecast).toContain('2 ОД · 1 сила');
});

it('shows one actor card without a duplicate inspection or neutral terrain badge', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={view}
      selectedUnitId="W01"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  expect(html).toContain('aria-label="Действующий боец"');
  expect(html).not.toContain('aria-label="Состояние: Щитник"');
  expect(html).not.toContain('Высота +0');
  expect(html).not.toContain('ЛКМ — осмотр');
  const actorStart = html.indexOf('aria-label="Действующий боец"');
  const actorCard = html.slice(actorStart, html.indexOf('</section>', actorStart));
  expect(actorCard).toContain('data-resource="health"');
  expect(actorCard).toContain('data-resource="armor"');
  const other = render();
  expect(other).toContain('aria-label="Состояние: Волк"');
  expect(other).toContain('↓ Ресурсы и состояния ниже');
  expect(other).toContain('Высота +1');
  expect(other).toContain('Огонь');
});

it('offers a separate accessible field overview without conflating the grid toggle', () => {
  const html = render();
  expect(html).toContain('aria-label="Обзор поля"');
  expect(html).toContain('Обзор поля (Home)');
  expect(html).toContain('aria-label="Показать всю сетку"');
});

it('puts the campaign command status in the inspection surface outside the field and orders', () => {
  const markup = renderToStaticMarkup(
    <BattleView
      view={view}
      selectedUnitId="B001"
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
      statusNotice={<p role="status">Команда принята сервером.</p>}
    />,
  );

  expect(markup).toContain(
    '<section class="battle-information-surface" aria-label="Прогноз и осмотр" tabindex="0"><p role="status">Команда принята сервером.</p>',
  );
  expect(markup.match(/Команда принята сервером\./gu)).toHaveLength(1);
});

it('keeps queue and inspection facing tied to the viewer side, independent of order rights', () => {
  const base = fromCombatLabView(view);
  const wolf = base.units[1]!;
  const bear = { ...wolf, profileId: 'B002', id: 'bear', sideId: 'third' };
  const battle = {
    ...base,
    sides: [{ id: 'human' }, { id: 'opponent' }, { id: 'third' }],
    units: [...base.units, bear],
    initiativeOrder: [...view.initiativeOrder, bear.id],
    controlledUnitIds: [],
  };
  const html = renderToStaticMarkup(
    <BattleView
      view={battle}
      selectedUnitId={bear.id}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
    />,
  );
  const [x, , width] = portraitForUnit(bear).visibleBounds;
  const transform = `translate(${2 * x + width} 0) scale(-1 1)`;
  expect(html.split(transform).length - 1).toBeGreaterThanOrEqual(2);
  const swapped = { ...battle, controlledSideId: wolf.sideId };
  expect(renderToStaticMarkup(<Portrait unit={wolf} view={swapped} />)).toContain('scale(-1 1)');
  expect(renderToStaticMarkup(<Portrait unit={base.units[0]!} view={swapped} />)).toContain(
    'scale(-1 1)',
  );
  expect(
    renderToStaticMarkup(<Portrait unit={bear} view={{ ...battle, viewerSideKnown: false }} />),
  ).not.toContain('scale(-1 1)');
  expect(
    renderToStaticMarkup(<Portrait unit={{ ...bear, visualKind: 'unknown' }} view={battle} />),
  ).not.toContain('scale(-1 1)');
});

it('replaces an empty technique strip in playable battles with an order reference', () => {
  const html = renderToStaticMarkup(
    <BattleView
      view={view}
      selectedUnitId={null}
      selectedHex={null}
      onSelectUnit={() => {}}
      onSelectHex={() => {}}
      onAct={() => {}}
    />,
  );
  expect(html).toContain('Как отдать приказ');
  expect(html).not.toContain('Нет изученных приёмов');
  for (const icon of ['attack', 'move', 'defend', 'wait', 'retreat'])
    expect(html).toContain(`data-icon="${icon}"`);
});
