import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CompanyHoldingsDto, CompanyPerkDto, CompanySummaryDto } from '@warwrit/protocol';
import { CompanyPortrait } from './CompanyPortrait.js';
import { CombatIcon, skillIcons, type CombatIconName } from '../combat-lab/CombatIcon.js';
import { fighterStance } from '../combat-lab/sprite-art.js';
import { companyFighterSkin } from '../combat-lab/fighter-loadouts.js';
import {
  conditionSummary,
  itemTitle,
  nicknameLabel,
  panicRisk,
  rosterName,
  skillLabel,
} from './format.js';
import { skillTips } from './skills.js';
import { perkArt } from './perk-art.js';
import { techniques, techniqueId } from './techniques.js';
import './development-sheet.css';

type Fighter = CompanySummaryDto['characters'][number];
type Perk = CompanyPerkDto;
const rows = [
  ['blades', 'attack', 'Клинки', 'Нужен меч со щитом или оружие налётчика.'],
  ['polearms', 'reach', 'Древковое', 'Нужно копьё.'],
  ['heavy', 'pressure', 'Тяжёлое', 'Нужно двуручное оружие.'],
  ['archery', 'aim', 'Стрельба', 'Нужен лук.'],
  ['defense', 'defend', 'Защита', 'Действует с любым оружием и без него.'],
  ['leadership', 'rally', 'Лидерство', 'Бонус к морали даёт только глава.'],
] as const;
const milestones = [5, 10, 15, 25, 60] as const;
const effects = new Map<string, [string, CombatIconName, string]>([
  ['accuracy', ['Точность', 'aim', 'Боец реже промахивается. Шанс попадания не выше 95%.']],
  [
    'initiative',
    ['Инициатива', 'retreat', 'Помогает опередить врага. Самых быстрых так не обогнать.'],
  ],
  ['defense', ['Защита', 'defend', 'Врагу труднее попасть по бойцу.']],
  ['maxStamina', ['Запас сил', 'move', 'Сил хватит на более долгий бой. Усталость остаётся.']],
  ['startingMorale', ['Мораль отряда', 'rally', 'В начале боя, пока боец командует отрядом.']],
  ['trainingDurationBps', ['Время учёбы', 'wait', 'Боец быстрее осваивает платный курс.']],
]);
const conditions = {
  intact: 'Перед боем доспех на теле должен быть цел.',
  exposed: 'Если к началу боя доспех повреждён или его нет.',
  tired: 'Если перед боем осталось не больше 40 сил.',
};
export function perkEffectLabel(attribute: string, value: number) {
  if (techniqueId(attribute)) return techniques[attribute].name;
  const label = effects.get(attribute)?.[0] ?? attribute;
  return attribute === 'trainingDurationBps'
    ? `${label} −${(10000 - value) / 100}%`
    : `${label} +${value}`;
}
const label = (p: Perk) => perkEffectLabel(p.effect.attribute, p.effect.value);
const status = (f: Fighter, p: Perk) =>
  f.perkIds.includes(p.perkId)
    ? 'Изучено'
    : f.perkChoices?.some((o) => o.perkId === p.perkId)
      ? 'Можно выбрать'
      : 'Недоступно';
function emblem(p: Perk) {
  if (techniqueId(p.effect.attribute))
    return (
      <span className="perk-medal" data-stat="technique">
        <CombatIcon name={skillIcons[p.effect.attribute]} />
      </span>
    );
  const art = perkArt(p.perkId);
  return (
    <span className="perk-medal" data-stat={p.effect.attribute}>
      {art?.url ? (
        <span
          aria-hidden="true"
          className="combat-icon"
          style={{ maskImage: `url("${art.url}")` }}
        />
      ) : (
        <CombatIcon name={effects.get(p.effect.attribute)?.[1] ?? 'attack'} />
      )}
    </span>
  );
}

const WEAPON_CLASSES = {
  sword: 'sword-shield',
  'knight-sword': 'sword-shield',
  'raider-weapon': 'raider',
  'war-axe': 'raider',
  bow: 'bow',
  'war-bow': 'bow',
  spear: 'spear',
  'war-spear': 'spear',
  'great-weapon': 'great-weapon',
  'great-sword': 'great-weapon',
} as const;

function weaponClass(definitionId: string | undefined, shield: boolean | undefined) {
  const known = Object.entries(WEAPON_CLASSES).find(([id]) => id === definitionId)?.[1];
  return known === undefined || (known === 'sword-shield' && !shield) ? 'fists' : known;
}

function equipment(fighter: Fighter, holdings: CompanyHoldingsDto | undefined) {
  const items = holdings?.items.filter((i) => i.equippedBy === fighter.characterId);
  const main = items?.find((i) => i.slot === 'MAIN_HAND');
  const coat = items?.find((i) => i.slot === 'BODY');
  const shield = items?.some((i) => i.definitionId === 'shield');
  const weapon = weaponClass(main?.definitionId, shield);
  const skill = {
    'sword-shield': 'blades',
    raider: 'blades',
    spear: 'polearms',
    bow: 'archery',
    'great-weapon': 'heavy',
    fists: '',
  }[weapon];
  const body = holdings?.people.find((person) => person.characterId === fighter.characterId);
  return { weapon, skill, body, coat, items, main, shield } as const;
}
function inactive(p: Perk, gear: ReturnType<typeof equipment>, leader: boolean) {
  if (p.effect.attribute === 'startingMorale')
    return leader ? undefined : 'Сейчас командует другой боец.';
  if (p.skillId === 'leadership') return undefined;
  if (!gear.items) return 'Снаряжение неизвестно.';
  if (techniqueId(p.effect.attribute))
    return techniques[p.effect.attribute].weapons.includes(gear.weapon) &&
      (p.skillId === 'defense' || p.skillId === gear.skill)
      ? undefined
      : 'Сейчас оружие не подходит. Приём станет доступен после смены оружия.';
  if (p.skillId !== 'defense' && p.skillId !== gear.skill) return 'Сейчас оружие не подходит.';
  const intact = gear.coat && gear.coat.currentCondition === gear.coat.maximumCondition;
  if (p.condition === 'intact' && !intact) return 'Сейчас нет целого доспеха.';
  if (p.condition === 'exposed' && intact) return 'Сейчас доспех цел.';
  if (p.condition === 'tired') {
    if (gear.body?.currentStamina == null) return 'Запас сил неизвестен.';
    if (gear.body.currentStamina > 40) return 'Сейчас у бойца больше 40 сил.';
  }
  return undefined;
}

export function DevelopmentSheet({
  company,
  members,
  fighter,
  holdings,
  onDevelop,
  blocked,
  onChoose,
  children,
}: {
  company: CompanySummaryDto;
  members: readonly Fighter[];
  fighter: Fighter;
  holdings: CompanyHoldingsDto | undefined;
  onDevelop: (id: string | undefined) => void;
  blocked: boolean;
  onChoose: (id: string, perk: Perk) => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sheet = dialog.current!;
    const trigger = document.activeElement;
    sheet.showModal();
    return () => {
      sheet.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  const catalogue = company.perkCatalogue!.filter(
    ({ perkId }) => !fighter.closedPerkIds?.includes(perkId),
  );
  const leader = company.leaderId === fighter.characterId;
  const gear = equipment(fighter, holdings);
  const healthNotes = conditionSummary(gear.body?.conditions ?? []);
  const risk = panicRisk(gear.body);
  const [inspected, setInspect] = useState<string>();
  const inspect =
    inspected ??
    fighter.perkChoices?.find((p) => techniqueId(p.effect.attribute) && !inactive(p, gear, leader))
      ?.perkId ??
    fighter.perkChoices?.toSorted((a, b) => a.milestone - b.milestone)[0]?.perkId ??
    fighter.perkIds[0] ??
    catalogue.find((p) => p.milestone === 5)?.perkId;
  const orders = catalogue.filter((p) => p.milestone === 3);
  // The next fighter may not have this option. Stay on the same level of the same skill.
  const wanted = company.perkCatalogue!.find((p) => p.perkId === inspect);
  const focus =
    catalogue.find((p) => p.perkId === inspect) ??
    catalogue.find((p) => p.skillId === wanted?.skillId && p.milestone === wanted.milestone) ??
    catalogue[0]!;
  const pair = catalogue.filter(
    (p) => p.skillId === focus.skillId && p.milestone === focus.milestone,
  );
  const learned = pair.find((p) => fighter.perkIds.includes(p.perkId));
  const offer = fighter.perkChoices?.find(
    (p) =>
      p.perkId === focus.perkId && p.skillId === focus.skillId && p.milestone === focus.milestone,
  );
  const level = (skill: string) => fighter.skills?.find((s) => s.skillId === skill)?.level;
  const observed = level(focus.skillId);

  const skin = companyFighterSkin(fighter, fighter.characterId === company.founderId);
  const art = skin && gear.items && fighterStance(skin, gear.weapon);
  const technique = techniqueId(focus.effect.attribute)
    ? techniques[focus.effect.attribute]
    : undefined;
  const requirement = rows.find(([id]) => id === focus.skillId)?.[3];
  const retrain = focus.skillId === 'blades' && focus.milestone === 25;
  const reason = inactive(focus, gear, leader);
  const applied = new Map<string, number>();
  for (const perk of catalogue) {
    if (
      !fighter.perkIds.includes(perk.perkId) ||
      inactive(perk, gear, leader) ||
      perk.effect.attribute === 'trainingDurationBps'
    )
      continue;
    const { attribute, value } = perk.effect;
    applied.set(attribute, (applied.get(attribute) ?? 0) + value);
  }
  const bonuses = Array.from(applied, ([attribute, value]) =>
    perkEffectLabel(attribute, value),
  ).join(' · ');

  return (
    <dialog
      className="development"
      ref={dialog}
      aria-label="Развитие бойца"
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      onCancel={() => onDevelop(undefined)}
    >
      <div className="development-inner">
        <header>
          <span>Отряд / Развитие</span>
          <b>Специализации</b>
          <button type="button" onClick={() => onDevelop(undefined)}>
            Закрыть ×
          </button>
        </header>
        <div className="development-pages">
          <div className="development-fighter">
            <small>{leader ? 'Глава отряда' : 'В отряде'}</small>
            <strong title={rosterName(fighter)}>{fighter.name}</strong>
            {fighter.nicknameTextKey && (
              <span className="development-nickname">
                «{nicknameLabel(fighter.nicknameTextKey, fighter.sex)}»
              </span>
            )}
            <div className="development-art">
              {art && (
                <svg
                  aria-hidden="true"
                  viewBox={art.visibleBounds.join(' ')}
                  preserveAspectRatio="xMidYMax meet"
                  style={{ maxHeight: `${(14 * art.visibleBounds[3]) / art.bodyHeight}cqw` }}
                >
                  <image href={art.url} width={art.width} height={art.height} />
                </svg>
              )}
            </div>
            <div className="development-gear">
              <b>
                {!gear.items
                  ? 'Снаряжение неизвестно'
                  : gear.main
                    ? itemTitle(gear.main) + (gear.shield ? ' и щит' : '')
                    : 'Без оружия'}
              </b>
              {gear.coat && (
                <span>
                  {itemTitle(gear.coat)} · {gear.coat.currentCondition}/{gear.coat.maximumCondition}
                </span>
              )}
            </div>
            <div className="development-stats">
              <span>
                Здоровье
                <b>
                  {gear.body?.currentHealth ?? '—'}
                  {gear.body?.maximumHealth != null && `/${gear.body.maximumHealth}`}
                </b>
              </span>
              <span>
                Силы <b>{gear.body?.currentStamina ?? '—'}</b>
              </span>
              <span>
                Медицина <b>{level('medicine') ?? '—'}</b>
              </span>
              <span>
                Учёность <b>{level('scholarship') ?? '—'}</b>
              </span>
              {gear.body?.currentMorale != null && !gear.body.fallen && (
                <span>
                  Мораль <b>{gear.body.currentMorale}</b>
                </span>
              )}
              {healthNotes && <p className="development-wounds">{healthNotes}</p>}
            </div>
          </div>
          <div className="development-tree">
            {orders.length > 0 && (
              <div className="perk-row technique-row" data-current={focus.milestone === 3}>
                <span className="perk-skill">
                  Приёмы <b>Защита 3</b>
                </span>
                {orders.map((p) => (
                  <div key={p.perkId} className="perk-pair">
                    <button
                      type="button"
                      aria-pressed={p === focus}
                      data-state={status(fighter, p)}
                      aria-label={`${label(p)} · ${status(fighter, p)}`}
                      onClick={() => setInspect(p.perkId)}
                    >
                      {emblem(p)}
                      <span>{label(p)}</span>
                      {fighter.perkIds.includes(p.perkId) && <i>✓</i>}
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="perk-row perk-head">
              <span>Уровень навыка</span>
              {milestones.map((m) => (
                <b key={m}>{m}</b>
              ))}
            </div>
            {rows.map(([skill, icon, name]) => (
              <div
                className="perk-row"
                key={skill}
                data-current={focus.milestone !== 3 && skill === focus.skillId}
              >
                <div className="perk-skill">
                  <CombatIcon name={icon} />
                  <span>{name}</span>
                  <b>{level(skill) ?? '—'}</b>
                </div>
                {skill === 'leadership' && (
                  <span className="perk-leader">Мораль отряда и учёба</span>
                )}
                {milestones.map((m) => {
                  const options = catalogue.filter((p) => p.skillId === skill && p.milestone === m);
                  if (skill === 'leadership' && !options.length) return null;
                  return (
                    <div key={m} className="perk-pair">
                      {options.map((p) => {
                        const state = status(fighter, p);
                        const hint = [
                          skillLabel(skill),
                          m,
                          label(p),
                          perkArt(p.perkId)?.name,
                          state,
                        ]
                          .filter(Boolean)
                          .join(' · ');
                        return (
                          <button
                            type="button"
                            key={p.perkId}
                            title={hint}
                            aria-label={hint}
                            data-state={state}
                            aria-pressed={p === focus}
                            onClick={() => setInspect(p.perkId)}
                          >
                            {emblem(p)}
                            {state === 'Изучено' && <i>✓</i>}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
            <div className="perk-key">
              <span>✓ Изучено</span>
              <span>◆ Можно выбрать</span>
              <span>○ Недоступно</span>
              <a href="https://game-icons.net/" target="_blank" rel="noreferrer">
                Lorc, Delapouite, Sbed
              </a>
              <a
                href="https://creativecommons.org/licenses/by/3.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 3.0
              </a>
            </div>
          </div>
          <div className="development-detail">
            <small>
              {observed === undefined ? 'Уровень неизвестен' : `Уровень ${observed}`} / Рубеж{' '}
              {focus.milestone}
            </small>
            <h3>{skillLabel(focus.skillId)}</h3>
            {focus.milestone !== 3 && <p>{requirement}</p>}
            {pair.map((p) => {
              const order = techniqueId(p.effect.attribute) && techniques[p.effect.attribute];
              return (
                <button
                  type="button"
                  key={p.perkId}
                  className="perk-option"
                  aria-pressed={focus === p}
                  onClick={() => setInspect(p.perkId)}
                >
                  {emblem(p)}
                  <span>
                    <b>
                      {fighter.perkIds.includes(p.perkId) ? '✓ ' : ''}
                      {order ? order.name : perkArt(p.perkId)?.name}
                    </b>
                    <strong>{order ? order.cost : label(p)}</strong>
                    {order
                      ? order.range
                      : p.condition
                        ? conditions[p.condition]
                        : effects.get(p.effect.attribute)?.[2]}
                  </span>
                </button>
              );
            })}
            {technique && (
              <div className="technique-description">
                <p>{technique.effect}</p>
                <p>{technique.counter}</p>
                {risk && <p className="person-warning">В панике боец не сможет применить приём.</p>}
              </div>
            )}
            <div className="perk-explanation" aria-live="polite">
              {reason && <p className="perk-warning">{reason}</p>}
              {learned ? (
                <p>
                  Выбрано — {label(learned)}.{' '}
                  {retrain ? 'Переучиться можно у Гордея Лапы.' : 'Сменить выбор нельзя.'}
                </p>
              ) : offer ? null : (
                <p>
                  {focus.milestone === 15 && 'Здесь можно взять то, что не выбрали на рубеже 5. '}
                  {observed === undefined
                    ? 'Об уровне пока нет сведений.'
                    : observed < focus.milestone
                      ? `Нужен уровень ${focus.milestone}. `
                      : 'Выбор сейчас недоступен. '}
                  {skillTips.get(focus.skillId)}
                </p>
              )}
            </div>
            {offer && !learned && (
              <div className="perk-decision">
                <p>
                  Выбор бесплатный. {pair.length > 1 && 'Можно взять одно из двух. '}
                  {retrain ? 'Сменить его можно на курсе у Гордея Лапы.' : 'Сменить его нельзя.'}
                </p>
                <button
                  type="button"
                  className="perk-confirm"
                  disabled={blocked}
                  onClick={() => {
                    setInspect(offer.perkId);
                    onChoose(fighter.characterId, offer);
                  }}
                >
                  Выбрать · {label(offer)}
                </button>
              </div>
            )}
          </div>
        </div>
        <footer>
          <nav aria-label="Состав отряда">
            {members.map((m) => (
              <button
                type="button"
                key={m.characterId}
                title={rosterName(m)}
                aria-label={
                  m.perkChoices?.length ? `${rosterName(m)} · Доступен выбор` : rosterName(m)
                }
                aria-pressed={m === fighter}
                onClick={() => onDevelop(m.characterId)}
              >
                <CompanyPortrait member={m} founder={m.characterId === company.founderId} />
                <span className="perk-member-name">{m.name}</span>
                {!!m.perkChoices?.length && <span aria-hidden="true">◆</span>}
              </button>
            ))}
          </nav>
          <div className="perk-result">
            <div className="perk-totals">
              {bonuses ? (
                <>
                  <b>К началу боя</b>
                  <br />
                  {bonuses}
                </>
              ) : (
                'Бонусы проверяются перед боем.'
              )}
            </div>
            {children}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
