import { expect, it } from 'vitest';
import {
  encounterUnitLabel,
  escortedNames,
  lostPeopleText,
  recognizedWolfPackId,
} from './unit-label.js';

const uuid = '9434760c-5462-4f7f-9862-a3c1001c0001';

it('keeps company names, hides UUID-valued fixture names, and labels others truthfully', () => {
  expect(encounterUnitLabel({ id: 'owned-1', sideId: 'companies' }, { 'owned-1': 'Ратибор' })).toBe(
    'Ратибор',
  );
  expect(
    encounterUnitLabel(
      { id: 'owned-2', sideId: 'companies' },
      {
        'owned-1': uuid,
        'owned-2': uuid,
        'owned-3': uuid,
      },
    ),
  ).toBe('Боец вашей компании 2');
  expect(encounterUnitLabel({ id: 'ally-1', sideId: 'first-hunt-companies' }, {})).toBe(
    'Боец второй компании',
  );
  expect(encounterUnitLabel({ id: 'unknown-1', sideId: uuid }, {})).toBe(
    'Участник без открытого имени',
  );
});

it('names the people whom a company protects by what they are', () => {
  const id = 'escort.driver.merchant-severny-dvor-kamenny-brod.12.2';
  expect(encounterUnitLabel({ id, sideId: 'first-hunt-companies' }, {})).toBe('Работник');
  const refugees = [1, 2, 3].map((n) => `escort.refugee.refugees-bereznyak-severny-dvor.7.${n}`);
  expect(escortedNames(refugees)).toBe('трое беженцев');
  expect(lostPeopleText([id])).toBe('Погиб работник.');
  expect(lostPeopleText(refugees.slice(1))).toBe('Погибли двое беженцев.');
});

it.each([
  ['world.raider.toll-post.front.01', 'Налётчик с топором'],
  ['world.raider.river-camp.heavy.01', 'Налётчик с двуручником'],
  ['world.raider.raid-camp.front.02', 'Налётчик с топором'],
  ['world.raider.raid-camp.heavy.01', 'Налётчик с двуручником'],
  ['world.raider.river-camp.bow.02', 'Налётчик-лучник'],
  ['world.wolf.krivonos.leader.01', 'Вожак с рваным ухом'],
  ['world.wolf.krivonos.02', 'Волк'],
  ['world.wolf.bereznyak.leader.01', 'Вожак волков'],
  ['world.wolf.sheepfold.leader.01', 'Вожак волков'],
  ['world.wolf.unknown.leader.01', 'Вожак волков'],
  ['world.wolf.unknown.01', 'Волк'],
  ['world.wolf.lair-pack.12.4', 'Волк'],
  ['world.raider.lair-landing.front.0.1', 'Налётчик с топором'],
  ['world.raider.lair-ferry.heavy.120.2', 'Налётчик с двуручником'],
  ['world.raider.lair-gate.bow.7.2', 'Налётчик-лучник'],
  ['world.raider.lair-gate.veteran.7.3', 'Ветеран налётчиков'],
  ['world.raider.lair-mill.front.7.2', 'Налётчик с топором'],
  ['world.raider.lair-mill.deserter.7.1', 'Дезертир'],
  ['world.raider.war-z-dvor.deserter.22.1', 'Солдат в кольчуге'],
  ['world.raider.war-p-gat.captain.26.1', 'Сотник'],
  ['world.raider.lair-mill.deserter-archer.7.3', 'Дезертир-лучник'],
  ['world.raider.lair-mill.captain.120.4', 'Главарь банды'],
  ['world.wolf.lair-graves.12.6', 'Волк'],
  ['world.raider.lair-tollhouse.captain.12.4', 'Главарь банды'],
  ['world.raider.band-mill-road-tollhouse.deserter.12.1', 'Дезертир'],
  ['world.raider.band-river-road-ferry.bow.12.3', 'Налётчик-лучник'],
  ['world.wolf.band-grey-pack-stray.12.1', 'Волк'],
])('names the known threat %s', (id, label) => {
  expect(encounterUnitLabel({ id, sideId: 'first-hunt-hostiles' }, {})).toBe(label);
});

it.each([
  ['world.wolf.bereznyak.leader.01', 'bereznyak'],
  ['world.wolf.bereznyak.02', 'bereznyak'],
  ['world.wolf.krivonos.03', 'krivonos'],
  ['world.wolf.tikhaya-gat.06', 'tikhaya-gat'],
  ['world.wolf.sheepfold.04', 'sheepfold'],
  ['world.wolf.sheepfold.303', 'sheepfold'],
  ['world.wolf.bereznyak.102', 'bereznyak'],
] as const)('recognizes authored pack member %s', (id, packId) => {
  expect(recognizedWolfPackId(id)).toBe(packId);
});

it.each([
  'world.wolf.bereznyak.04',
  'world.wolf.bereznyak.06',
  'world.wolf.krivonos.04',
  'world.wolf.tikhaya-gat.07',
  'world.wolf.sheepfold.05',
  'world.wolf.unknown.01',
  'world.wolf.bereznyak.bereznyak.02',
])('does not recognize non-pack wolf ID %s', (id) => {
  expect(recognizedWolfPackId(id)).toBeUndefined();
});
