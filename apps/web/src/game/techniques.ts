import type { EncounterSkillId } from '@warwrit/protocol';

export const techniques = {
  'shield-brace': {
    name: 'Упор щитом',
    cost: '2 ОД · 12 сил',
    weapons: ['sword-shield'],
    range: 'Меч и щит · на себя',
    effect:
      'До следующего хода боец защищается и получает на 40% меньше урона. Можно потратить оставшиеся ОД на движение.',
  },
  'armor-pressure': {
    name: 'Удар по броне',
    cost: '4 ОД · 22 силы',
    weapons: ['sword-shield', 'raider', 'great-weapon'],
    range: 'Меч со щитом, оружие налётчика или двуручное оружие · соседняя клетка',
    effect:
      'Бейте, пока на враге есть броня. К урону по ней прибавляется 80% от силы удара. Броня по-прежнему защищает от ранения.',
  },
  'reach-thrust': {
    name: 'Дальний укол',
    cost: '4 ОД · 20 сил',
    weapons: ['spear'],
    range: 'Копьё · ровно 2 клетки',
    effect:
      'Шанс попадания выше на 15 процентных пунктов, до 95%. Для укола нужна свободная линия.',
  },
  'aimed-shot': {
    name: 'Прицельный выстрел',
    cost: '4 ОД · 24 силы',
    weapons: ['bow'],
    range: 'Лук · 2–4 клетки',
    effect:
      'Шанс попадания выше на 15 процентных пунктов, до 95%. Урон до вычета брони растёт на 3. Нужна свободная линия огня.',
  },
  rally: {
    name: 'Собраться',
    cost: '2 ОД · 14 сил',
    weapons: ['sword-shield', 'raider', 'great-weapon', 'spear', 'bow'],
    range: 'Любое оружие · до 2 клеток',
    effect:
      'Верните до 12 морали себе или товарищу в прямой видимости. Приём доступен и рядовому бойцу.',
  },
} satisfies Record<
  EncounterSkillId,
  { name: string; cost: string; weapons: string[]; range: string; effect: string }
>;

export function techniqueId(attribute: string): attribute is EncounterSkillId {
  return Object.hasOwn(techniques, attribute);
}
