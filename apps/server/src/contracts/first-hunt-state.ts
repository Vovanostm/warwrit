import type {
  BanditRole,
  ItemInstance,
  PhysicalContainer,
  WhoseWolvesQuestState,
} from '@warwrit/game-core';

export interface FirstHuntWorldState {
  readonly worldId: string;
  readonly instanceId: string;
  readonly profileId: string;
  readonly revision: string;
  readonly seed: number;
  readonly issuerId: string;
  readonly issuerAreaId: string;
  readonly walletId: string;
  readonly walletQ: string;
  readonly hostiles: readonly FirstHuntHostileState[];
  readonly questState?: WhoseWolvesQuestState;
}

export interface FirstHuntHostileState {
  readonly entityId: string;
  /** Absent for beasts and for the raiders of the authored hunts. */
  readonly role?: BanditRole;
  readonly weaponItemId: string;
  readonly weaponId: string;
  readonly armorItemId: string;
  readonly helmetItemId?: string;
  readonly position: { readonly q: number; readonly r: number };
  readonly attributes: Readonly<Record<string, number>>;
  readonly initialPools: Readonly<Record<string, number>>;
  readonly currentPools: Readonly<Record<string, number>>;
  readonly armorCondition: number;
  readonly weaponCondition: number;
  readonly doctrine: 'aggressive';
  /** Missing on legacy rows until a new V6 admission explicitly initializes gear. */
  readonly gear?: FirstHuntHostileGearState;
  /** Surrender is an outcome, independent from the hostile's living pool. */
  readonly disposition?: 'surrendered';
}

export interface FirstHuntHostileGearState {
  readonly schemaVersion: 1;
  readonly sourceId: string;
  readonly admissionId: string;
  readonly status: 'HELD' | 'DROPPED';
  readonly dropSourceId?: string;
  /** Last verified terminal event that made this hostile's gear eligible to claim. */
  readonly terminalSourceId?: string;
  readonly terminalRevision?: number;
  /** Item IDs already transferred into company roots; provenance remains there. */
  readonly claimedItemIds?: readonly string[];
  readonly container: PhysicalContainer;
  readonly items: readonly ItemInstance[];
}
