const groups = [
  { title: 'Оружие', ids: ['blades', 'polearms', 'heavy', 'archery'] },
  { title: 'Бой', ids: ['defense', 'leadership'] },
  { title: 'Профессии', ids: ['medicine', 'scholarship'] },
];

const order = groups.flatMap(({ ids }) => ids);

export function orderedSkills<T extends { skillId: string }>(rows: readonly T[]) {
  const rank = ({ skillId }: T) => {
    const index = order.indexOf(skillId);
    return index < 0 ? order.length : index;
  };
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

export function groupedSkills<T extends { skillId: string }>(rows: readonly T[]) {
  const result = new Map<string, T[]>();
  for (const row of orderedSkills(rows)) {
    const title = groups.find(({ ids }) => ids.includes(row.skillId))?.title ?? 'Другие навыки';
    const group = result.get(title);
    if (group) group.push(row);
    else result.set(title, [row]);
  }
  return [...result];
}

export const skillTips = new Map([
  [
    'blades',
    'Возьмите меч и щит или оружие налётчика. За попадание вы получите больше опыта, чем за промах.',
  ],
  [
    'polearms',
    'Копьём можно ударить за две клетки через плечо товарища. Если между вами и врагом валун, шагните в сторону.',
  ],
  [
    'heavy',
    'Удар стоит 4 ОД и 20 сил. Сделаете шаг — на удар уже не хватит ОД. После боя с налётчиками ищите двуручное оружие в разделе «Добыча после боя».',
  ],
  [
    'archery',
    'Ищите лук в разделе «Добыча после боя», если у врага были лучники. За попадание лучник получает больше опыта, чем за промах.',
  ],
  [
    'defense',
    'Если враг атакует бойца, пока тот защищается, боец получит опыт. Даже если враг промахнётся.',
  ],
  ['leadership', 'Глава отряда получает опыт, когда в бою атакуют хотя бы двое его подчинённых.'],
  ['medicine', 'Лекарь набирается опыта, когда помогает раненым из отряда.'],
  ['scholarship', 'Учёность можно развить чтением. В этой кампании книги пока недоступны.'],
]);
