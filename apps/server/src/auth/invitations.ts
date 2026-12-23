import { readFile } from 'node:fs/promises';

export interface SignedInIdentity {
  readonly subject: string;
  /** Present only when the provider marks the address as verified. */
  readonly verifiedEmail?: string;
}

interface Invitations {
  readonly emails: ReadonlySet<string>;
  readonly subjects: ReadonlySet<string>;
}

function normalizedEmail(value: string): string {
  return value.trim().normalize('NFC').toLowerCase();
}

/** One verified email or provider subject per line. `#` starts a comment. */
export function parseInvitations(text: string): Invitations {
  const emails = new Set<string>();
  const subjects = new Set<string>();
  for (const line of text.replace(/^\uFEFF/u, '').split(/\r?\n/u)) {
    const entry = line.replace(/(^|\s)#.*$/u, '').trim();
    if (entry === '') continue;
    if (entry.includes('@')) emails.add(normalizedEmail(entry));
    else subjects.add(entry);
  }
  return { emails, subjects };
}

export async function readInvitations(path: string): Promise<Invitations> {
  return parseInvitations(await readFile(path, 'utf8'));
}

export function isInvited(invitations: Invitations, identity: SignedInIdentity): boolean {
  return (
    invitations.subjects.has(identity.subject) ||
    (identity.verifiedEmail !== undefined &&
      invitations.emails.has(normalizedEmail(identity.verifiedEmail)))
  );
}
