import { describe, expect, it } from 'vitest';

import { lookupForLocale } from './index.js';

describe('localized source fallback', () => {
  it('uses approved Russian quest text when an English translation is absent', () => {
    expect(lookupForLocale('en', 'contract.ci.m1.light-sack.01.title')).toBe(
      'Мешок легче накладной',
    );
  });

  it('keeps existing English text unchanged', () => {
    expect(lookupForLocale('en', 'contract.ci.m1.road-tracks.01.title')).toBe('Tracks on the Road');
  });

  it('keeps the Wolf Trail offer on its public pelt proof without revealing the cow incident', () => {
    const russian = lookupForLocale('ru', 'contract.ci.m1.wolf-trail.01.brief');
    const english = lookupForLocale('en', 'contract.ci.m1.wolf-trail.01.brief');

    expect(russian).toContain('шкуру вожака');
    expect(russian?.match(/у брода/gu)).toHaveLength(1);
    expect(russian).not.toContain('стельн');
    expect(russian).not.toContain('коров');
    expect(russian).not.toContain('сосед');
    expect(english).toContain('leader’s pelt');
    expect(english).not.toContain('in calf');
    expect(english).not.toContain('cow');
    expect(english).not.toContain('neighbor');
  });

  it('falls back to the approved Russian T032 quest texts', () => {
    expect(lookupForLocale('en', 'contract.ci.m1.not-one-pack.01.title')).toBe(
      'Вожак с рваным ухом',
    );
    expect(lookupForLocale('en', 'contract.ci.m1.tracks-over-tracks.01.title')).toBe(
      'Свежие следы на дороге',
    );
  });
});
