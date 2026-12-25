// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PlaceScene } from './PlaceScene.js';
import { placeBuildings } from './place-buildings.js';

it('offers the local chapel quote and the wound panel without offering a purchase in the scene', () => {
  const scene = renderToStaticMarkup(
    <PlaceScene
      siteId="kamenny-brod"
      name="Каменный Брод"
      kind="CITY"
      night={false}
      canEnter
      inside="chapel"
      onInside={() => {}}
      onMap={() => {}}
      onEquipment={() => {}}
      onContracts={() => {}}
      chapel={{ priceQ: '10000000', onCare: () => {} }}
    />,
  );
  expect(scene).toContain('Перевязка — 10 кр.');
  expect(scene).toContain('Уход за ранами →');
  expect(scene).not.toMatch(/Службы пока недоступны|Заплатить/);
});

it('keeps the exiled herbalist’s door inspectable without promising entry or a conversation', () => {
  const scene = renderToStaticMarkup(
    <PlaceScene
      siteId="bereznyak"
      name="Березняк"
      kind="VILLAGE"
      night={false}
      canEnter
      inside="herbalist"
      onInside={() => {}}
      onMap={() => {}}
      onEquipment={() => {}}
      onContracts={() => {}}
      facts={[
        {
          instanceId: 'well',
          siteId: 'bereznyak',
          closedBuilding: 'herbalist',
          text: 'У двери доски.',
        },
      ]}
    />,
  );
  expect(scene).toContain('Осмотреть: Травник (закрыто)');
  expect(scene).toContain('У двери доски.');
  expect(scene).not.toMatch(/Войти: Травник|Поручения и действия|Входы доступны/);
});

it.each([
  ['staraya-melnitsa', 'LANDMARK', 'mill', 1536 / 640, '← Во двор'],
  ['tikhaya-gat', 'VILLAGE', 'forge', 1536 / 1024, '← На площадь'],
] as const)(
  'preserves the source proportions and authored crop inside %s',
  (siteId, kind, inside, aspect, exit) => {
    const view = document.createElement('div');
    view.innerHTML = renderToStaticMarkup(
      <PlaceScene
        siteId={siteId}
        name={siteId}
        kind={kind}
        night={false}
        canEnter
        inside={inside}
        onInside={() => {}}
        onMap={() => {}}
        onContracts={() => {}}
        onEquipment={() => {}}
      />,
    );
    const svg = view.querySelector('.place-detail')!;
    const image = svg.querySelector('image')!;
    const w = Number(image.getAttribute('width'));
    const h = Number(image.getAttribute('height'));
    expect(w / h).toBeCloseTo(aspect);
    const crop = placeBuildings(siteId, kind).buildings.find((b) => b.type === inside)!.crop;
    const bounds = svg.getAttribute('viewBox')!.split(' ').map(Number);
    crop.forEach((value, i) => expect((bounds[i]! * 100) / (i % 2 ? h : w)).toBeCloseTo(value));
    expect(view.querySelector('.place-interior .action-quiet')?.textContent).toBe(exit);
  },
);
