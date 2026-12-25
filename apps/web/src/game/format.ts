import type { CompanyHoldingsDto, CompanySummaryDto, LiningId } from '@warwrit/protocol';

const Q_PER_CROWN = 1_000_000n;
const russianQuantity = new Intl.PluralRules('ru-RU');

export function foodDays(days: number, people: number, guests = 0) {
  const duration = (value: number) =>
    value > 0 && value < 0.1
      ? 'меньше 0,1'
      : value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  const base = `на ${people} чел. — ${duration(days)} дн.`;
  if (!guests || !people) return base;
  const together = (days * people) / (people + guests);
  return `${base} В пути со спасёнными — ${duration(together)} дн.`;
}

export function foodReserve(
  supplies: NonNullable<CompanyHoldingsDto['supplies']>,
  guests?: number,
) {
  const stock = `Целых пайков: ${supplies.rations}.`;
  if (supplies.hungryDays && !supplies.rations)
    return `${stock} Отряд голодает уже ${supplies.hungryDays.toLocaleString('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 0 })} дн. Без еды раны и силы не восстанавливаются.`;
  return supplies.people
    ? `${stock} С учётом открытых ${foodDays(supplies.days, supplies.people, guests)}`
    : stock;
}

export function nicknameLabel(key: string, sex?: string) {
  if (key !== 'nickname.resilient') return key;
  return sex === 'female' ? 'Живучая' : 'Живучий';
}

export function rosterName(member: CompanySummaryDto['characters'][number]) {
  return member.nicknameTextKey
    ? `${member.name} · «${nicknameLabel(member.nicknameTextKey, member.sex)}»`
    : member.name;
}

// Last observed morale. Leadership, party size and the admission floor can change it in battle.
export function panicRisk(person: CompanyHoldingsDto['people'][number] | undefined) {
  return !person?.fallen && person?.currentMorale != null && person.currentMorale <= 20
    ? `Мораль ${person.currentMorale} · возможна паника`
    : undefined;
}

// A rested fighter brings up to 80 points into battle, and every blow takes 12 or more.
export function tiredness(person: CompanyHoldingsDto['people'][number] | undefined) {
  return !person?.fallen && person?.currentStamina != null && person.currentStamina < 40
    ? `Выносливость ${person.currentStamina} · мало сил для боя`
    : undefined;
}

export function weaponRole(gearIds: readonly string[]) {
  if (gearIds.includes('spear') || gearIds.includes('war-spear'))
    return 'Бьёт копьём на две клетки';
  if ((gearIds.includes('sword') || gearIds.includes('knight-sword')) && gearIds.includes('shield'))
    return 'С мечом и щитом +5 к защите';
  return undefined;
}

export function formatStamina(quantity: number): string {
  const form = russianQuantity.select(quantity);
  return `${quantity} ${form === 'one' ? 'сила' : form === 'few' ? 'силы' : 'сил'}`;
}

export function formatRations(quantity: number): string {
  const nouns: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: 'рацион',
    few: 'рациона',
    many: 'рационов',
    other: 'рациона',
  };
  return `${quantity.toLocaleString('ru-RU')} ${nouns[russianQuantity.select(quantity)]}`;
}

/** Exact q amount rendered as crowns; never rounds money away. */
export function formatCrowns(cashQ: string): string {
  const value = BigInt(cashQ);
  const sign = value < 0n ? '−' : '';
  const absolute = value < 0n ? -value : value;
  const whole = absolute / Q_PER_CROWN;
  const fraction = (absolute % Q_PER_CROWN).toString().padStart(6, '0').replace(/0+$/u, '');
  return `${sign}${whole.toLocaleString('ru-RU')}${fraction ? `,${fraction}` : ''}`;
}

export function formatDailyWage(rateMilli: string, hires = 1): string {
  return formatCrowns((BigInt(rateMilli) * BigInt(hires) * 1000n).toString());
}

const ITEM_LABELS: Readonly<Record<string, string>> = {
  sword: 'Меч',
  shield: 'Щит',
  spear: 'Копьё',
  bow: 'Лук',
  'great-weapon': 'Двуручный меч',
  'raider-weapon': 'Топор',
  'simple-helmet': 'Простой шлем',
  'padded-coat': 'Стёганка',
  'war-axe': 'Боевой топор',
  'war-spear': 'Боевое копьё',
  'knight-sword': 'Рыцарский меч',
  'great-sword': 'Боевой двуручник',
  'war-bow': 'Боевой лук',
  'leather-coat': 'Кожаный доспех',
  'kettle-helmet': 'Железная шапка',
  'mail-coat': 'Кольчуга',
  'mail-helmet': 'Шлем с бармицей',
  'plate-coat': 'Пластинчатый доспех',
  'great-helmet': 'Шлем с личиной',
  ration: 'Паёк',
  'medical-unit': 'Перевязочный набор',
  'repair-unit': 'Ремонтный набор',
  'beast-claw-trophy': 'Коготь зверя',
  'raider-standard-trophy': 'Вражеское знамя',
  'boar-tusk-trophy': 'Клык вепря',
  'grave-jaw-trophy': 'Челюсть могильного зверя',
  'bear-paw-trophy': 'Медвежья лапа',
  'burial-cloth-trophy': 'Обрывок савана',
  'wolf-hide': 'Волчий мех',
  'boar-hide': 'Кабанья кожа',
  'grave-hide': 'Серая кожа',
  'bear-hide': 'Медвежья шкура',
  'old-bone': 'Старая кость',
};

export function itemLabel(definitionId: string): string {
  return ITEM_LABELS[definitionId] ?? definitionId;
}

const ITEM_NAMES: Readonly<Record<string, string>> = {
  'crooked-nail': 'Кривой гвоздь',
  'empty-sleeve': 'Пустой рукав',
  'first-frost': 'Первый мороз',
  'last-word': 'Последнее слово',
  'market-day': 'Торговый день',
  'old-debt': 'Старый долг',
  'quiet-neighbour': 'Тихий сосед',
  'road-toll': 'Дорожный сбор',
  'sharp-tongue': 'Острый язык',
  'spare-key': 'Запасной ключ',
  'third-day': 'Третий день',
  'widows-share': 'Вдовья доля',
  'dry-road': 'Сухая дорога',
  'lucky-dent': 'Счастливая вмятина',
  'oak-door': 'Дубовая дверь',
  'old-nurse': 'Старая няня',
  'paid-in-full': 'Плачено сполна',
  'river-stone': 'Речной камень',
  'seven-patches': 'Семь заплат',
  'smiths-daughter': 'Дочь кузнеца',
  'spare-shirt': 'Запасная рубаха',
  'strangers-hide': 'Чужая шкура',
  'stubborn-ox': 'Упрямый вол',
  'warm-stove': 'Тёплая печь',
};

/** Hides and bones are neither whole nor worn, so nobody asks for their condition. */
const PARTS: readonly string[] = ['wolf-hide', 'boar-hide', 'grave-hide', 'bear-hide', 'old-bone'];
export const isPart = (definitionId: string) => PARTS.includes(definitionId);

/** What the master offers, and how a coat with it is called. */
export const LININGS: Readonly<Record<LiningId, readonly [name: string, worn: string]>> = {
  'wolf-fur': ['Волчья подкладка', 'на волчьем меху'],
  'boar-leather': ['Кабаньи нашивки', 'с кабаньими нашивками'],
  'grave-leather': ['Подкладка из серой кожи', 'на серой коже'],
  'bear-fur': ['Медвежья подкладка', 'на медвежьем меху'],
  'bone-charm': ['Костяной оберег', 'с костяным оберегом'],
};

/** A named trophy reads as its kind and its own name, a lined coat tells what is sewn onto it. */
export function itemTitle(item: {
  readonly definitionId: string;
  readonly nameId?: string;
  readonly liningId?: LiningId;
}) {
  const label = itemLabel(item.definitionId);
  const name = item.nameId === undefined ? undefined : ITEM_NAMES[item.nameId];
  const title = name ? `${label} «${name}»` : label;
  return item.liningId ? `${title} ${LININGS[item.liningId][1]}` : title;
}

type HeldItem = CompanyHoldingsDto['items'][number];

export function armorGrade({ burden, defense }: Pick<HeldItem, 'burden' | 'defense'>) {
  return [burden && `выносливость −${burden}`, defense && `защита +${defense}`]
    .filter(Boolean)
    .join(' · ');
}

/** What the worn armour costs its bearer in the next battle. */
export function wornBurden(worn: readonly Pick<HeldItem, 'burden'>[]) {
  const burden = worn.reduce((sum, item) => sum + (item.burden ?? 0), 0);
  if (!burden) return undefined;
  const slower = Math.floor(burden / 2);
  return `Доспех в бою: выносливость −${burden}${slower ? `, инициатива −${slower}` : ''}`;
}

const CONDITION_LABELS: Readonly<Record<string, string>> = {
  'minor-field-wound': 'Лёгкая рана',
  'severe-stable-wound': 'Тяжёлая рана',
  'critical-bleed': 'Сильное кровотечение',
  'old-impairment': 'Старое увечье',
  'injury-lost-eye': 'Увечье: потерян глаз (точность −10)',
  'injury-broken-hand': 'Увечье: искалеченная кисть (точность −5)',
  'injury-limp': 'Увечье: хромота (инициатива −12)',
  'injury-deaf-ear': 'Увечье: глухота на одно ухо (инициатива −5)',
  'injury-stiff-shoulder': 'Увечье: перебитое плечо (защита −5)',
  'injury-bad-ribs': 'Увечье: перебитые рёбра (защита −3)',
  'injury-head': 'Увечье: разбитая голова (не может учиться по книгам и на занятиях)',
};

/** A lasting injury needs neither care nor rest. */
export const needsHealing = (definitionId: string) => !definitionId.startsWith('injury-');

export function conditionLabel(definitionId: string): string {
  return CONDITION_LABELS[definitionId] ?? definitionId;
}

export function conditionSummary(definitionIds: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const definitionId of definitionIds)
    counts.set(definitionId, (counts.get(definitionId) ?? 0) + 1);
  return [...counts]
    .map(([definitionId, count]) => {
      const label = conditionLabel(definitionId);
      return count > 1 ? `${label} × ${count}` : label;
    })
    .join(', ');
}

export function statusLabel(
  status: CompanySummaryDto['characters'][number]['knownStatus'],
): string {
  switch (status) {
    case 'AVAILABLE':
      return 'В отряде';
    case 'IN_ENCOUNTER':
      return 'В бою';
    case 'OUT_OF_CONTACT':
      return 'Нет связи';
    case 'CAPTIVE':
      return 'В плену';
    case 'DEAD':
      return 'Погиб';
  }
}

export function siteKindLabel(kind: 'CITY' | 'VILLAGE' | 'LANDMARK', dangerous: boolean): string {
  if (kind === 'LANDMARK') return dangerous ? 'Опасное место' : 'Ориентир';
  const settlement = kind === 'CITY' ? 'Город' : 'Деревня';
  return dangerous ? `${settlement} · опасно` : settlement;
}

/** Real duration of a campaign interval at the accepted rate (21.6 s per tick). */
export function formatTickDuration(ticks: number, msPerTick: number): string {
  const totalSeconds = Math.max(0, Math.round((ticks * msPerTick) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours} ч ${minutes.toString().padStart(2, '0')} мин`;
  if (minutes > 0) return `${minutes} мин ${seconds.toString().padStart(2, '0')} с`;
  return `${seconds} с`;
}

/** Time allowed for a job, in the nominative: «Срок — четыре игровых дня (24 часа)». */
export function deadlineDays(deadlineTicks: string): string {
  const days = Number(deadlineTicks) / 1000;
  const hours = days * 6;
  const hourWord = { one: 'час', few: 'часа' }[
    new Intl.PluralRules('ru-RU').select(hours) as 'one' | 'few'
  ];
  const dayText =
    { 1: 'один игровой день', 4: 'четыре игровых дня' }[days] ??
    `${days.toLocaleString('ru-RU')} игр. дн.`;
  return `${dayText} (${hours.toLocaleString('ru-RU')} ${hourWord ?? 'часов'})`;
}

/** How long a job allows, and once it is taken, how much of that is left. */
export function deadlineText(
  deadlineTicks: string,
  deadlineAtTick: string | null | undefined,
  clock: { readonly tick: number; readonly msPerTick: number } | undefined,
): string {
  if (!deadlineAtTick || !clock)
    return `Срок — ${deadlineDays(deadlineTicks)}. Отсчёт начнётся, когда вы возьмёте поручение.`;
  const remaining = Number(deadlineAtTick) - clock.tick;
  if (remaining <= 0) return 'Срок мог истечь. Дождитесь обновления журнала.';
  if (remaining * clock.msPerTick < 60_000) return 'До конца срока меньше минуты.';
  return `До конца срока около ${formatTickDuration(remaining, clock.msPerTick)}.`;
}

export function skillLabel(skillId: string): string {
  const labels: Readonly<Record<string, string>> = {
    medicine: 'Медицина',
    blades: 'Клинки',
    heavy: 'Тяжёлое оружие',
    defense: 'Защита',
    polearms: 'Древковое оружие',
    archery: 'Стрельба',
    leadership: 'Лидерство',
    scholarship: 'Учёность',
  };
  return Object.hasOwn(labels, skillId) ? labels[skillId]! : skillId;
}

export function bladeSpecialization(id: string) {
  return id === 'blades-25-a' ? 'точность' : id === 'blades-25-b' ? 'инициатива' : undefined;
}
