import type { creatureArt } from '../combat-lab/creature-art.js';

interface Beast {
  readonly art: keyof typeof creatureArt;
  readonly one: string;
  /** «Два волка», «пять волков», and the heading of a group. */
  readonly few: string;
  readonly many: string;
  readonly plural: string;
  /** What it does that nobody else does, and the answer to it. */
  readonly habit?: string;
}

/** Everyone who is no person, by the word of the public ID: `world.boar.lair-oats.12.1`. */
const BEASTS: Readonly<Record<string, Beast>> = {
  wolf: { art: 'B001', one: 'Волк', few: 'волка', many: 'волков', plural: 'Волки' },
  boar: {
    art: 'B003',
    one: 'Вепрь',
    few: 'вепря',
    many: 'вепрей',
    plural: 'Вепри',
    habit:
      'Бьёт с разбега. Чем длиннее прямой бег, тем сильнее удар, а с двух клеток он ещё и отбрасывает. Встаньте вплотную или встретьте его копьём: копьё ударит первым.',
  },
  gravebeast: {
    art: 'B017',
    one: 'Могильный зверь',
    few: 'могильных зверя',
    many: 'могильных зверей',
    plural: 'Могильные звери',
    habit:
      'Ищет раненых и ест павших, от этого лечится и бьёт сильнее. Съеденного бойца уже не спасти. Встаньте на клетку павшего, и зверь его не тронет.',
  },
  bear: {
    art: 'B002',
    one: 'Медведь',
    few: 'медведя',
    many: 'медведей',
    plural: 'Медведи',
    habit:
      'Встаёт на дыбы, а через ход бьёт сквозь броню. Отойдите от него, и удар пропадёт. После удара он открыт, тогда и бейте.',
  },
  bones: {
    art: 'B019',
    one: 'Костяной сторож',
    few: 'костяных сторожа',
    many: 'костяных сторожей',
    plural: 'Костяные сторожа',
    habit:
      'Не боится и не бежит. Стрелы и копья почти не вредят костям. Берите мечи, топоры, а лучше двуручное оружие.',
  },
};

/** The kind of beast that this public ID names, or nothing for people and the mill beast. */
export const beastOf = (unitId: string): Beast | undefined => {
  const word = /^world\.([a-z]+)\./u.exec(unitId)?.[1];
  return word !== undefined && Object.hasOwn(BEASTS, word) ? BEASTS[word] : undefined;
};
