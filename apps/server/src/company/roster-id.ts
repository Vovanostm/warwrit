import { createHash } from 'node:crypto';

// The domain and scope are part of existing roster identities.
export function rosterId(namespace: string, scope: string, key: string): string {
  const hex = createHash('sha256').update(`${namespace}:${scope}:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
