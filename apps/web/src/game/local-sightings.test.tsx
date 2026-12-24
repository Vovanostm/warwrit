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
