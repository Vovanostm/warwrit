/** Scalar shape checks shared by independent transport decoders. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isTransportId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 128;
}

/** Company command IDs retain the released domain wire range, including legacy JSON IDs. */
export function isCompanyEntityId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) return false;
  const characters = [...value];
  return (
    characters.length <= 256 &&
    characters.every((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
  );
}
