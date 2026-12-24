import { Encoder, schema, t, type SchemaType } from '@colyseus/schema';

// A battlefield does not fit into the default 8 KB, and the library warns about every growth.
Encoder.BUFFER_SIZE = 32 * 1024;

export const EncounterMapHexStateSchema = schema(
  {
    q: t.number(),
    r: t.number(),
  },
  'EncounterMapHexState',
);

export const EncounterUnitStateSchema = schema(
  {
    id: t.string(),
    sideId: t.string(),
    partyId: t.string(),
    incapacitated: t.boolean(),
    /** Empty string is the explicit transport sentinel for an unknown weapon. */
    weaponId: t.string(),
    q: t.number(),
    r: t.number(),
    health: t.number(),
    status: t.string(),
    /** Zero is the transport sentinel for an unknown cap. */
    maximumHealth: t.number(),
    armor: t.number(),
    stamina: t.number(),
    morale: t.number(),
    guarding: t.boolean(),
    panicking: t.boolean(),
    threatTargetId: t.string(),
    threatDamageMinimum: t.number(),
    threatDamageMaximum: t.number(),
    threatResponseReceived: t.boolean(),
    weaponReachMinimum: t.number(),
    weaponReachMaximum: t.number(),
    weaponReachCells: t.array(EncounterMapHexStateSchema),
    /** Append to preserve previous field indices. */
    survived: t.boolean(),
    injuryId: t.string(),
    feasts: t.number(),
    eaten: t.boolean(),
    exposed: t.boolean(),
  },
  'EncounterUnitState',
);

export const EncounterMapTileStateSchema = schema(
  {
    q: t.number(),
    r: t.number(),
    height: t.number(),
    terrain: t.string(),
  },
  'EncounterMapTileState',
);

const EncounterMapStateSchema = schema(
  {
    hexes: t.array(EncounterMapHexStateSchema),
    blocked: t.array(EncounterMapHexStateSchema),
    tiles: t.array(EncounterMapTileStateSchema),
  },
  'EncounterMapState',
);

export const EncounterRoomState = schema(
  {
    version: t.number(),
    encounterId: t.string(),
    revision: t.number(),
    status: t.string(),
    round: t.number(),
    activationId: t.string(),
    actorUnitId: t.string(),
    deadlineAt: t.string(),
    initiativeOrder: t.array('string'),
    turnIndex: t.number(),
    nextRound: t.number(),
    nextRoundUnitIds: t.array('string'),
    outcomeReason: t.string(),
    winnerSideId: t.string(),
    map: EncounterMapStateSchema,
    units: t.map(EncounterUnitStateSchema),
    /** Bounded optional DTO encoded as one field so each patch replaces the whole batch. */
    motion: t.string(),
    eventLog: t.string(),
    sides: t.string(),
    parties: t.string(),
    /** Append to preserve previous field indices. Older encounters use an empty string. */
    admissionLight: t.string(),
  },
  'EncounterRoomState',
);

export type EncounterRoomState = SchemaType<typeof EncounterRoomState>;
