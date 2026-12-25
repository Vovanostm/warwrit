import { describe, expect, it } from 'vitest';

import { isInvited, parseInvitations } from './invitations.js';

describe('invited player list', () => {
  const list = parseInvitations(
    '\uFEFF# first group\r\nAnna@Example.test  # wave one\r\n\r\nprovider|subject-7\n#boris@example.test\n',
  );

  it('admits a listed verified email in any letter case, or a listed subject', () => {
    expect(isInvited(list, { subject: 'x', verifiedEmail: 'anna@example.TEST' })).toBe(true);
    expect(isInvited(list, { subject: 'provider|subject-7' })).toBe(true);
  });

  it('refuses unlisted, unverified and commented identities, and everyone on an empty list', () => {
    expect(isInvited(list, { subject: 'x', verifiedEmail: 'boris@example.test' })).toBe(false);
    expect(isInvited(list, { subject: 'anna@example.test' })).toBe(false);
    expect(isInvited(list, { subject: 'Provider|Subject-7' })).toBe(false);
    expect(isInvited(parseInvitations('# nobody\n'), { subject: '' })).toBe(false);
  });
});
