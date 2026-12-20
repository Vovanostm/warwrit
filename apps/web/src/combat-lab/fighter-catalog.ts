import type { CombatLabView } from '@warwrit/protocol';

type Weapon = NonNullable<CombatLabView['units'][number]['weaponId']>;

export const loadoutFighters = {
  W01: { name: 'Боец в охристом кафтане', weapon: 'sword-shield' },
  W01F: { name: 'Седая наёмница', weapon: 'sword-shield' },
  W01S: { name: 'Боец в синем кафтане', weapon: 'sword-shield' },
  W04F: { name: 'Копейщица в синем кафтане', weapon: 'spear' },
  W05: { name: 'Рыжий лучник', weapon: 'bow' },
  W05F: { name: 'Лучница в капюшоне', weapon: 'bow' },
  W08: { name: 'Арбалетчица с косой', weapon: 'bow' },
  W13: { name: 'Наёмница в зелёном кафтане', weapon: 'sword-shield' },
  W16: { name: 'Василиса', weapon: 'spear' },
  W17: { name: 'Мирон', weapon: 'sword-shield' },
  W15: { name: 'Наёмник в сером кафтане', weapon: 'raider' },
} as const satisfies Readonly<Record<string, { name: string; weapon: Weapon }>>;

export const fixedFighters = {
  W02: { name: 'Топорщик со щитом', weapon: 'raider', weaponName: 'Топор и щит' },
  W03: { name: 'Боец с двуручным топором', weapon: 'great-weapon', weaponName: 'Двуручный топор' },
  W04: { name: 'Седой копейщик', weapon: 'spear', weaponName: 'Копьё' },
  W04P: { name: 'Копейщик в рыжем кафтане', weapon: 'spear', weaponName: 'Копьё' },
  W06: { name: 'Боец с ножом', weapon: 'raider', weaponName: 'Нож' },
  W07: { name: 'Боец с молотом', weapon: 'great-weapon', weaponName: 'Молот' },
  W09: { name: 'Алебардщик в шлеме', weapon: 'spear', weaponName: 'Алебарда' },
  W10: { name: 'Командир в стёганом кафтане', weapon: 'sword-shield', weaponName: 'Меч и щит' },
  W11: { name: 'Седой боец с булавой', weapon: 'sword-shield', weaponName: 'Булава и щит' },
  W12: { name: 'Боец с фальшионом', weapon: 'raider', weaponName: 'Фальшион' },
  W14: { name: 'Наёмница с топором и щитом', weapon: 'raider', weaponName: 'Топор и щит' },
} as const satisfies Readonly<Record<string, { name: string; weapon: Weapon; weaponName: string }>>;

export type LoadoutFighter = keyof typeof loadoutFighters;
export type FighterSkin = LoadoutFighter | keyof typeof fixedFighters;
