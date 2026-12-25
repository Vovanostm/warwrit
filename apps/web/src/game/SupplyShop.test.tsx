// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { SupplyShop } from './SupplyShop.js';
import { readSupplyPurchaseAttempt } from './supply-purchase-attempt.js';

it('removes kits from an open market on exile and keeps rations available', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const read = vi.fn(async () =>
    Response.json({
      siteId: 'bereznyak',
      revision: '2',
      rations: 300,
      herbalistMedicalUnits: 12,
      medicalUnitPriceQ: '5000000',
      repairUnits: 0,
      repairUnitPriceQ: '2000000',
      rationPriceQ: '4000000',
      availableCashQ: '100000000',
    }),
  );
  vi.stubGlobal('fetch', read);
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = (herbsRemoved: boolean, hungryDays?: number) =>
    root.render(
      <SupplyShop
        siteId="bereznyak"
        venueName="Базар"
        herbsRemoved={herbsRemoved}
        company={{
          companyId: 'one',
          revision: '2',
          companyPresentation: null,
          leaderId: 'mora',
          runStatus: 'ACTIVE',
          characters: [],
        }}
        travelFoodPersons={2}
        holdings={{
          cashQ: '100000000',
          wallets: [],
          fieldCamp: false,
          wagesOwedQ: '0',
          wagesDueQ: '0',
          people: [],
          items: [],
          supplies: {
            people: 2,
            days: 14.81,
            rations: hungryDays ? 0 : 28,
            ...(hungryDays && { hungryDays }),
          },
        }}
        onPurchased={vi.fn()}
      />,
    );
  try {
    await act(async () => render(false));
    expect(container.textContent).toContain('В пути со спасёнными — 7,4 дн.');
    expect(container.textContent).toContain(
      'Прибавка на 2 чел. — 5 дн. В пути со спасёнными — 2,5 дн.',
    );
    const goods = container.querySelector('select')!;
    const buy = container.querySelector('button')!;
    function select(value: string) {
      goods.value = value;
      goods.dispatchEvent(new Event('change', { bubbles: true }));
    }
    act(() => select('MEDICAL_UNIT'));
    expect(buy.disabled).toBe(false);
    expect(buy.textContent).toContain('5 кр.');
    act(() => render(true));
    expect(goods.selectedOptions[0]?.disabled).toBe(true);
    expect(buy.disabled).toBe(true);
    expect(container.textContent).toContain('Ищите их на базаре Каменного Брода.');
    expect(container.textContent).not.toContain('Итого');
    act(() => select('RATION'));
    expect(buy.disabled).toBe(false);
    expect(buy.textContent).toContain('1 рацион · 4 кр.');
    act(() => render(true, 2.5));
    expect(buy.disabled).toBe(false);
    expect(container.textContent).toContain('голодает уже 2,5 дн.');
    expect(read).toHaveBeenCalledOnce();
    await act(async () => buy.click());
    const attempt = readSupplyPurchaseAttempt(
      sessionStorage.getItem('warwrit:supply-purchase:one'),
    );
    expect(attempt?.payload.unitPriceQ).toBe('4000000');
  } finally {
    act(() => root.unmount());
    sessionStorage.clear();
    vi.unstubAllGlobals();
  }
});
