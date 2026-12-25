import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LocalSightings } from './LocalSightings.js';

const wolf = (entityId: string) => ({
  entityId,
  siteId: 'tikhaya-gat',
  weaponItemId: 'wolf-fangs',
  wounded: false,
});

it('links a lair to its own card, not to the story fought on the same ground', () => {
  const html = renderToStaticMarkup(
    <LocalSightings
      observed={[
        wolf('world.wolf.lair-pack.12.1'),
        wolf('world.wolf.lair-pack.12.2'),
        wolf('world.wolf.tikhaya-gat.leader.01'),
        { ...wolf('world.raider.lair-mill.deserter-archer.9.3'), weaponItemId: 'war-bow' },
      ]}
      localHunts={new Set(['ci.m1.lair-pack.12.4', 'ci.m1.whose-wolves.01', 'ci.m1.lair-mill.9.2'])}
      onOpen={vi.fn()}
    />,
  );
  expect(html).toContain('<strong>У мостков</strong> 2 волка');
  expect(html).toContain('«Волки у сетей» →');
  expect(html).toContain('«Чьи волки» →');
  expect(html).toContain('<strong>Во дворе мельницы</strong> дезертир-лучник');
  expect(html).toContain('«Сапоги на продажу» →');
});

it('counts five foes of one lair and calls each kind by its name', () => {
  const foe = (role: string, number: number) => ({
    ...wolf(`world.raider.lair-ruin.${role}.12.${number}`),
    weaponItemId: 'axe',
  });
  const html = renderToStaticMarkup(
    <LocalSightings
      observed={[
        ...[1, 2, 3].map((number) => foe('front', number)),
        foe('bow', 4),
        foe('heavy', 5),
        { ...foe('deserter', 1), entityId: 'world.raider.lair-tollhouse.deserter.9.1' },
        { ...foe('deserter', 3), entityId: 'world.raider.lair-tollhouse.deserter.9.3' },
      ]}
      localHunts={new Set(['ci.m1.lair-ruin.12.3'])}
      onOpen={vi.fn()}
    />,
  );
  expect(html).toContain('<strong>У разрушенного моста</strong> 5 налётчиков');
  expect(html).toContain('Топорники · 3');
  expect(html).toContain('«Босиком из Вязова» →');
  expect(html).toContain('<strong>На дороге у будки</strong> 2 врага');
  expect(html).toContain('Дезертиры · 2');
});

it('counts beasts by their own name and leads to their lair', () => {
  const html = renderToStaticMarkup(
    <LocalSightings
      observed={[
        wolf('world.boar.lair-oats.12.1'),
        wolf('world.boar.lair-oats.12.2'),
        wolf('world.bear.lair-hives.12.1'),
      ]}
      localHunts={new Set(['ci.m1.lair-oats.12.2'])}
      onOpen={vi.fn()}
    />,
  );
  expect(html).toContain('<strong>В овсе за лугом</strong> 2 вепря');
  expect(html).toContain('«Вепри в овсе» →');
  expect(html).toContain('<strong>У ульев за овчарней</strong> медведь');
});
