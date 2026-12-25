// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { classifyCompanyCarePost, readCompanyCareAttempt } from './company-care-attempt.js';
import { CompanyCarePanel } from './CompanyCarePanel.js';

const request = {
  schemaVersion: 2 as const,
  commandId: 'care-command',
  expectedPublicRevision: '7',
  type: 'ApplyCare' as const,
  payload: {
    characterId: 'patient',
    conditionId: 'wound-instance',
    providerId: 'doctor',
    mode: 'MATERIAL' as const,
    resourceItemId: 'medical-unit',
  },
};

it('counts identical wound notices per fighter without combining different care needs', () => {
  const wound = { characterId: 'patient', definitionId: 'severe-stable-wound' };
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(
    createElement(CompanyCarePanel, {
      accountId: 'account',
      company: {
        companyId: 'company',
        revision: '7',
        companyPresentation: null,
        leaderId: 'doctor',
        runStatus: 'ACTIVE',
        characters: ['patient', 'doctor'].map((characterId) => ({
          characterId,
          name: characterId,
          nicknameTextKey: null,
          perkIds: [],
          knownStatus: 'AVAILABLE' as const,
        })),
      },
      holdings: {
        cashQ: '0',
        wallets: [],
        items: [],
        people: [],
        fieldCamp: false,
        wagesOwedQ: '0',
        wagesDueQ: '0',
        care: {
          treatments: [],
          readiness: {
            inBattle: false,
            waiting: [{ ...wound, conditionId: 'untreated', needs: ['KIT'] }],
            recovering: [
              { ...wound, conditionId: 'one' },
              { ...wound, conditionId: 'two' },
              { ...wound, conditionId: 'other', characterId: 'doctor' },
            ],
            restOnly: [],
          },
        },
      },
      onRefresh: vi.fn(),
    }),
  );
  expect([...host.querySelectorAll('li strong')].map((entry) => entry.textContent)).toEqual([
    'patient · Тяжёлая рана',
    'patient · Тяжёлая рана × 2',
    'doctor · Тяжёлая рана',
  ]);
});

describe('company care command retry', () => {
  it('restores the exact pending request for the same account and company', () => {
    const raw = JSON.stringify({ accountId: 'account', companyId: 'company', request });
    expect(readCompanyCareAttempt(raw, 'account', 'company')).toEqual(request);
    expect(readCompanyCareAttempt(raw, 'other-account', 'company')).toBeUndefined();
    expect(readCompanyCareAttempt(raw, 'account', 'other-company')).toBeUndefined();
  });

  it('keeps mismatched and incomplete responses unknown until a terminal receipt arrives', () => {
    expect(
      classifyCompanyCarePost(
        200,
        { commandId: 'other', ok: true, publicRevision: '8' },
        request.commandId,
      ),
    ).toBe('UNKNOWN');
    expect(
      classifyCompanyCarePost(
        200,
        { commandId: request.commandId, ok: true, publicRevision: '8' },
        request.commandId,
      ),
    ).toBe('ACCEPTED');
    expect(
      classifyCompanyCarePost(
        409,
        { commandId: request.commandId, ok: false, publicRevision: '7', code: 'STALE_REVISION' },
        request.commandId,
      ),
    ).toBe('REJECTED');
  });

  it('reuses the stored UI request after transport loss and a reauthentication refusal', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const post = vi.fn<typeof fetch>();
    post.mockRejectedValueOnce(new TypeError('Network reply lost'));
    post.mockResolvedValue(new Response('{"error":"authentication required"}', { status: 401 }));
    vi.stubGlobal('fetch', post);
    const props = {
      accountId: 'account',
      company: {
        companyId: 'company',
        revision: '7',
        companyPresentation: null,
        leaderId: 'doctor',
        runStatus: 'ACTIVE',
        characters: ['patient', 'doctor'].map((characterId) => ({
          characterId,
          name: characterId,
          nicknameTextKey: null,
          perkIds: [],
          knownStatus: 'AVAILABLE' as const,
        })),
      },
      holdings: {
        cashQ: '0',
        wallets: [],
        items: [],
        people: [],
        fieldCamp: false,
        wagesOwedQ: '0',
        wagesDueQ: '0',
        care: {
          treatments: [
            {
              characterId: 'patient',
              conditionId: 'wound-instance',
              definitionId: 'WOUND-HEAVY',
              careDefinitionId: 'CARE-WOUND',
              providers: [{ characterId: 'doctor' }, { characterId: 'patient' }],
              materials: [{ itemId: 'medical-unit', definitionId: 'MEDICAL', quantity: 1 }],
            },
          ],
        },
      },
      onRefresh: vi.fn(),
    } satisfies ComponentProps<typeof CompanyCarePanel>;
    const storageKey = 'warwrit:company-care:account:company';
    const host = document.createElement('div');
    document.body.append(host);
    let root = createRoot(host);
    try {
      await act(async () => root.render(createElement(CompanyCarePanel, props)));
      expect(host.querySelector('button')?.textContent).toBe('Перевязать');
      const providers = host.querySelectorAll('[aria-label="Врач отряда"] option');
      expect([...providers].map((option) => option.textContent)).toEqual([
        'doctor',
        'patient · перевяжет себя',
      ]);
      await act(async () => host.querySelector('button')!.click());
      expect(post).toHaveBeenCalledTimes(1);
      const firstBody = post.mock.calls[0]![1]?.body;
      expect(firstBody).toEqual(expect.any(String));
      const firstRequest = JSON.parse(firstBody as string);
      expect(firstRequest).toMatchObject({ ...request, commandId: expect.any(String) });
      const saved = sessionStorage.getItem(storageKey);
      expect(JSON.parse(saved!).request).toEqual(firstRequest);
      expect(host.textContent).toContain('Ответ о лечении неизвестен. Повторите тот же приказ.');

      await act(async () => root.unmount());
      root = createRoot(host);
      await act(async () => root.render(createElement(CompanyCarePanel, props)));
      expect(host.querySelector('button')?.textContent).toBe('Повторить тот же приказ');
      await act(async () => host.querySelector('button')!.click());
      expect(post).toHaveBeenCalledTimes(2);
      expect(post.mock.calls[1]![1]?.body).toBe(firstBody);
      expect(sessionStorage.getItem(storageKey)).toBe(saved);
      expect(host.textContent).toContain('Войдите снова и повторите тот же приказ о лечении.');
      expect(props.onRefresh).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
      host.remove();
      sessionStorage.removeItem(storageKey);
      vi.unstubAllGlobals();
    }
  });

  it('pays the chapel for a company without its own healer', async () => {
    const post = vi.fn(async (_url: string, init?: RequestInit) =>
      Response.json({
        commandId: JSON.parse(String(init?.body)).commandId,
        ok: true,
        publicRevision: '8',
      }),
    );
    vi.stubGlobal('fetch', post);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      await act(async () =>
        root.render(
          createElement(CompanyCarePanel, {
            accountId: 'account',
            company: {
              companyId: 'company',
              revision: '7',
              companyPresentation: null,
              leaderId: 'patient',
              runStatus: 'ACTIVE',
              characters: [],
            },
            holdings: {
              cashQ: '10000000',
              wallets: [],
              items: [],
              people: [],
              fieldCamp: false,
              wagesOwedQ: '0',
              wagesDueQ: '0',
              care: {
                chapelService: {
                  priceQ: '5000000',
                  availableCashQ: '10000000',
                  payee: 'father-nikon',
                },
                treatments: [
                  {
                    characterId: 'patient',
                    conditionId: 'wound-instance',
                    definitionId: 'severe-stable-wound',
                    careDefinitionId: 'wound-care',
                    providers: [],
                    chapelBearerId: 'patient',
                    materials: [],
                  },
                ],
              },
            },
            onRefresh: vi.fn(),
          }),
        ),
      );
      expect(host.textContent).toContain('Рану перевяжет отец Никон.');
      expect(host.querySelector('[aria-label="Врач отряда"]')).toBeNull();

      await act(async () => host.querySelector('button')!.click());

      expect(JSON.parse(String(post.mock.calls[0]![1]?.body)).payload).toEqual({
        characterId: 'patient',
        conditionId: 'wound-instance',
        providerId: 'patient',
        mode: 'CHAPEL',
      });
      expect(host.textContent).toContain('Перевязка в часовне оплачена.');
    } finally {
      await act(async () => root.unmount());
      sessionStorage.clear();
      vi.unstubAllGlobals();
    }
  });
});
