import { focusPanelTarget } from './panel-focus.js';
import { createContext, useContext, useRef, useState } from 'react';
import type { ContractVisitProps } from './contract-visits.js';
import type {
  CompanyGoalsDto,
  CompanyStandingDto,
  WarMemoryDto,
  CompanyHoldingsDto,
  CompanySummaryDto,
  OrdinaryPlayerCompanyCommandV2Dto,
} from '@warwrit/protocol';

import { CompanyPortrait } from './CompanyPortrait.js';
import {
  conditionSummary,
  foodReserve,
  formatCrowns,
  armorGrade,
  itemLabel,
  itemTitle,
  needsHealing,
  wornBurden,
  rosterName,
  skillLabel,
  statusLabel,
  weaponRole,
} from './format.js';
import { orderedSkills } from './skills.js';
import { ItemTransferPanel, type ReviewTransfer } from './ItemTransferPanel.js';
import { PartingAction } from './PartingAction.js';
import { PayrollPanel } from './PayrollPanel.js';
import { DeceasedPayrollPanel } from './DeceasedPayrollPanel.js';
import { CompanyCarePanel } from './CompanyCarePanel.js';
import { CompanyRecoveryPanel } from './CompanyRecoveryPanel.js';
import { TrophyArt } from './TrophyArt.js';
import { RetrainingPanel } from './RetrainingPanel.js';
import { PerkSelectionPanel } from './PerkSelectionPanel.js';
import { NicknamePanel } from './NicknamePanel.js';
import { GuardServicePanel } from './GuardServicePanel.js';
import { FighterSkills } from './FighterSkills.js';
import { PersonTraits } from './PersonTraits.js';
import { WagonGear, takeVerb } from './WagonGear.js';
import { WeaponComparison } from './WeaponComparison.js';
import { CompanyFieldGuide } from './CompanyFieldGuide.js';
import { CompanyGoals } from './goals.js';
import { CompanyWar } from './WarMemory.js';
import { CompanyRenown } from './standing.js';

type GuardCommand = Extract<
  OrdinaryPlayerCompanyCommandV2Dto,
  { type: 'AcceptSafeService' | 'AmendSafeService' | 'EndSafeService' }
>;

type HeldItem = CompanyHoldingsDto['items'][number];

function inWagon(item: HeldItem, transfer: CompanyHoldingsDto['transfer']) {
  if (item.inPartySupply !== undefined) return item.inPartySupply;
  const source = transfer?.items.find((entry) => entry.itemId === item.itemId);
  const bin = transfer?.containers.find((entry) => entry.containerId === source?.containerId);
  return bin && bin.kind === 'PARTY_SUPPLY';
}

export function wagonRepairStock(holdings: CompanyHoldingsDto) {
  let count = 0;
  for (const item of holdings.items) {
    if (item.definitionId !== 'repair-unit') continue;
    const stored = inWagon(item, holdings.transfer);
    if (stored === undefined) return;
    if (stored) count += item.quantity;
  }
  if (!count && holdings.items.some((item) => item.repairTo !== undefined)) return;
  return count ? `Ремонтных наборов в обозе: ${count}.` : 'В обозе нет ремонтных наборов.';
}

export function shieldConflicts(weapon: HeldItem | undefined, shield: HeldItem | undefined) {
  return Boolean(shield && weapon?.hands === 1 && !weapon.requiresOffHand);
}

export const rosterCardId = (characterId: string) => `roster-card-${characterId}`;

/** App supplies the way out of a finished company: the ordinary creation of a new one. */
export const FoundNewCompanyContext = createContext<(() => void) | undefined>(undefined);

export function CompanyPanel(props: {
  readonly guestFood?: string | undefined;
  readonly travelFoodPersons?: number | undefined;
  readonly lesson?: { characterId: string; itemId: string; onBack: () => void };
  readonly accountId: string;
  readonly onRefreshItems: () => void;
  readonly refreshBusy?: boolean;
  readonly refreshMessage?: string;
  readonly company: CompanySummaryDto;
  readonly standing?: CompanyStandingDto | undefined;
  readonly goals?: CompanyGoalsDto | undefined;
  readonly onGoals?: (goals: CompanyGoalsDto) => void;
  readonly warMemory?: WarMemoryDto | undefined;
  readonly holdings: CompanyHoldingsDto | undefined;
  /** Confirmed current site for payroll access; null means the party is not at a known site. */
  readonly payrollSiteId?: string | null | undefined;
  readonly objectiveTravel?: ContractVisitProps['objectiveTravel'];
  readonly ticksPerDay: number;
  readonly msPerTick: number;
  readonly supplyVenueName: string;
  readonly canBuySupplies: boolean;
  readonly onVisitWatch?: () => void;
  readonly onBuySupplies: () => void;
  readonly equipBusy: boolean;
  readonly equipmentLocation?: 'moving' | 'terrain' | 'site' | 'checking';
  readonly equipMessage?: string;
  readonly onEquip: (characterId: string, item: HeldItem) => void;
  readonly onRepairItem: (itemId: string, kits?: number) => void;
  readonly onJoinFieldParty: (characterId: string) => void;
  readonly onDismiss?: ((characterId: string) => void) | undefined;
  readonly companyActionPending?: boolean;
  readonly companyActionMessage?: string;
  readonly onRetryCompanyAction?: () => void;
  readonly onGuardServiceCommand?: (request: GuardCommand) => Promise<unknown>;
}) {
  const { company, holdings, equipmentLocation = 'site' } = props;
  const foundNewCompany = useContext(FoundNewCompanyContext);
  const care = useRef<HTMLDivElement>(null);
  const payroll = useRef<HTMLDivElement>(null);
  const reviewTransfer = useRef<ReviewTransfer>(null);
  const needsCare = holdings?.people.some(
    (person) =>
      !person.fallen &&
      (person.conditions.some(needsHealing) ||
        person.recovery?.assignment === 'RECOVERY' ||
        person.recovery?.forecast !== undefined),
  );
  const [developing, setDeveloping] = useState<string>();
  const [actionMember, setActionMember] = useState<string>();
  const notice = props.equipMessage && !props.equipBusy && (
    <p className="travel-error" role="alert">
      {props.equipMessage}
    </p>
  );
  const archived = company.runStatus === 'GAME_OVER';
  const guide = <CompanyFieldGuide accountId={props.accountId} companyId={company.companyId} />;
  const capacity = archived ? undefined : company.fieldPartyCapacity;
  const transfer = holdings?.transfer;
  const supplies = holdings?.items.filter((item) => inWagon(item, transfer)) ?? [];
  const repairStock = holdings && wagonRepairStock(holdings);
  const battlePractice = company.characters.flatMap(
    ({ characterId, name, knownStatus, lastBattlePractice }) =>
      knownStatus !== 'DEAD' &&
      lastBattlePractice !== undefined &&
      !holdings?.people.some((person) => person.characterId === characterId && person.fallen)
        ? [{ characterId, name, skills: lastBattlePractice }]
        : [],
  );
  return (
    <section className="panel company-panel" aria-label="Компания">
      <h2 className="panel-title">Отряд</h2>
      {needsCare && company.runStatus === 'ACTIVE' && (
        <button type="button" className="action" onClick={() => focusPanelTarget(care.current)}>
          Уход за ранами и отдых ↓
        </button>
      )}
      {!archived && holdings && holdings.wagesOwedQ !== '0' && (
        <button type="button" className="action" onClick={() => focusPanelTarget(payroll.current)}>
          Жалованье
          {holdings.wagesDueQ !== '0' && ` · к выплате ${formatCrowns(holdings.wagesDueQ)} кр.`} ↓
        </button>
      )}
      <PerkSelectionPanel
        key={`perk-selection:${props.accountId}:${company.companyId}`}
        accountId={props.accountId}
        company={company}
        holdings={holdings}
        developing={developing}
        onDevelop={setDeveloping}
        onRefresh={props.onRefreshItems}
      />
      {!archived && guide}
      {archived && (
        <p className="travel-error" role="alert">
          Путь компании завершён. Запись сохранена, новые приказы закрыты.
        </p>
      )}
      {archived && foundNewCompany && (
        <>
          <p>Новая компания начнёт с нуля: деньги, вещи, люди и заказы к ней не перейдут.</p>
          <button type="button" className="action" onClick={foundNewCompany}>
            Собрать новую компанию
          </button>
        </>
      )}
      {!company.characters.some(({ characterId }) => characterId === actionMember) && notice}
      {(battlePractice.length > 0 || capacity) && (
        <section className="battle-practice-summary" aria-labelledby="battle-practice-heading">
          <h3 id="battle-practice-heading">
            {battlePractice.length > 0 ? 'Опыт за последний бой' : 'Размер отряда'}
          </h3>
          {battlePractice.length > 0 && (
            <ul className="battle-practice-people">
              {battlePractice.map(({ characterId, name, skills }) => (
                <li key={characterId}>
                  <strong>{name}</strong>
                  {skills.length > 0 ? (
                    <ul className="battle-practice-skills">
                      {orderedSkills(skills).map(({ skillId, levelBefore, levelAfter }) => (
                        <li key={skillId}>
                          <span>{skillLabel(skillId)}</span>
                          <span>
                            {levelBefore === levelAfter
                              ? `Уровень ${levelAfter} · опыт получен`
                              : `Уровень ${levelBefore} → ${levelAfter}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>За этот бой опыта нет.</p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {capacity && (
            <p className="state-note">
              По последним сведениям, в поход можно взять до {capacity.current} человек вместе с
              главой отряда.
              {capacity.next &&
                ` На ${capacity.next.leadershipLevel}-м уровне лидерства откроется ${capacity.next.capacity}-е место.`}
            </p>
          )}
        </section>
      )}
      {!archived && <CompanyRenown standing={props.standing} />}
      {!archived && props.onGoals && (
        <CompanyGoals
          key={props.company.companyId}
          companyId={props.company.companyId}
          goals={props.goals}
          onGoals={props.onGoals}
        />
      )}
      {!archived && <CompanyWar memory={props.warMemory} />}
      {!archived && (
        <div className="supply-summary">
          <h3>Припасы</h3>
          {holdings?.supplies && <p>{foodReserve(holdings.supplies, props.travelFoodPersons)}</p>}
          <p className="state-note">
            {props.guestFood && `${props.guestFood} `}
            Один паёк кормит одного человека один игровой день (6 часов реального времени).
          </p>
          <p className="state-note">
            Время идёт и без вас. Перед долгим перерывом примите службу у Гордея в Каменном Броде:
            он накормит людей и заплатит им жалованье, пока вас нет.
          </p>
          <button
            type="button"
            className="action"
            disabled={!props.canBuySupplies}
            onClick={props.onBuySupplies}
          >
            Купить припасы → {props.supplyVenueName}
          </button>
          {!props.canBuySupplies && (
            <p className="state-note">Припасы продают на базаре, а в Северном Дворе — в амбаре.</p>
          )}
        </div>
      )}
      <ul className="people" id="company-roster" tabIndex={-1}>
        {company.characters.map((character) => {
          const person = holdings?.people.find(
            (entry) => entry.characterId === character.characterId,
          );
          const carried =
            holdings?.items.filter((item) => item.carrierCharacterId === character.characterId) ??
            [];
          const equipped = carried.filter((item) => item.equippedBy === character.characterId);
          const lessonItem =
            props.lesson?.characterId === character.characterId
              ? carried.find((item) => item.itemId === props.lesson?.itemId)
              : undefined;
          const mainHand = equipped.find((item) => item.slot === 'MAIN_HAND');
          const offHand = equipped.find((item) => item.slot === 'OFF_HAND');
          const role = weaponRole(equipped.map((item) => item.definitionId));
          const burden = wornBurden(equipped);
          const medicine =
            character.skills?.find((skill) => skill.skillId === 'medicine')?.level ?? 0;
          const status = person?.fallen ? 'DEAD' : character.knownStatus;
          const awayFromSite =
            equipmentLocation === 'moving' ||
            (equipmentLocation !== 'site' && character.inFieldParty !== false);
          const gearNoteId =
            !archived &&
            status === 'AVAILABLE' &&
            awayFromSite &&
            carried.some((item) => item.slot !== null && item.equippedBy === null)
              ? `gear-location-${character.characterId}`
              : undefined;
          const body = status === 'DEAD' ? undefined : person;
          return (
            <li
              key={character.characterId}
              id={rosterCardId(character.characterId)}
              tabIndex={-1}
              className={`person person-${status.toLowerCase()}`}
            >
              <div className="person-head">
                <span className="person-name">
                  <CompanyPortrait
                    member={character}
                    founder={character.characterId === company.founderId}
                  />
                  <span>
                    {rosterName(character)}
                    {character.characterId === company.leaderId && (
                      <span className="leader-mark">Глава отряда</span>
                    )}
                  </span>
                </span>
                <span className="person-status">{rosterStatusLabel(character, status)}</span>
              </div>
              {actionMember === character.characterId && notice}
              {lessonItem && status === 'AVAILABLE' && props.lesson && (
                <div className="kit-lesson">
                  <p role="status">
                    {lessonItem.equippedBy === character.characterId
                      ? 'Готово. Проверьте остальные вещи и снаряжение спутников.'
                      : `«${itemLabel(lessonItem.definitionId)}» пока в сумке. Нажмите «${lessonItem.slot === 'HEAD' || lessonItem.slot === 'BODY' ? 'надеть' : 'взять'}» рядом с названием.`}
                  </p>
                  <button type="button" className="quiet-action" onClick={props.lesson.onBack}>
                    Вернуться к подсказкам
                  </button>
                </div>
              )}
              {!archived && status === 'AVAILABLE' && (
                <>
                  {role && <p className="person-role">{role}</p>}
                  {medicine > 0 && (
                    <p className="person-role">Медицина {medicine} · умеет перевязывать раны</p>
                  )}
                </>
              )}
              <PersonTraits
                person={character}
                hidden={archived || status === 'DEAD' ? 'silent' : 'companion'}
              />
              {!archived && <FullPartyNotice character={character} status={status} />}
              {!archived && status !== 'DEAD' && (
                <JoinPartyButton
                  character={character}
                  busy={props.equipBusy}
                  onJoin={(id) => {
                    setActionMember(id);
                    props.onJoinFieldParty(id);
                  }}
                />
              )}
              {body && body.maximumHealth !== null && (
                <Meter
                  label="Здоровье"
                  value={body.currentHealth ?? 0}
                  max={body.maximumHealth}
                  kind="health"
                />
              )}
              {body && body.maximumStamina !== null && (
                <Meter
                  label="Выносливость"
                  value={body.currentStamina ?? 0}
                  max={body.maximumStamina}
                  kind="stamina"
                />
              )}
              {body?.currentMorale != null && body.maximumMorale != null && (
                <Meter
                  label="Мораль"
                  value={body.currentMorale}
                  max={body.maximumMorale}
                  kind="morale"
                />
              )}
              {body && body.conditions.length > 0 && (
                <p className="person-conditions">{conditionSummary(body.conditions)}</p>
              )}
              {carried.length > 0 && (
                <ul className="person-gear">
                  {carried.map((item) => {
                    const armor = item.slot === 'HEAD' || item.slot === 'BODY';
                    const verb = takeVerb(item);
                    const grade = armor && armorGrade(item);
                    return (
                      <li key={item.itemId}>
                        <span className={item.equippedBy ? 'gear-equipped' : 'gear-carried'}>
                          <TrophyArt definitionId={item.definitionId} />
                          {itemTitle(item)}
                          {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                          {item.equippedBy ? (armor ? ' · надето' : ' · в руках') : ''}
                          {armor && item.currentCondition === 0 && (
                            <span className="person-warning"> · не защищает</span>
                          )}
                        </span>
                        {!archived &&
                          item.slot !== null &&
                          item.equippedBy === null &&
                          status === 'AVAILABLE' && (
                            <button
                              type="button"
                              className="gear-action"
                              aria-label={`${verb} · ${itemTitle(item)} · ${rosterName(character)}`}
                              aria-describedby={gearNoteId}
                              disabled={props.equipBusy || awayFromSite}
                              onClick={() => {
                                setActionMember(character.characterId);
                                props.onEquip(character.characterId, item);
                              }}
                            >
                              {verb}
                            </button>
                          )}
                        {armor && (
                          <div
                            className={
                              item.currentCondition < item.maximumCondition
                                ? 'armor-condition person-warning'
                                : 'armor-condition'
                            }
                          >
                            <span>
                              Броня {item.currentCondition}/{item.maximumCondition}
                              {!archived && item.repairTo !== undefined && (
                                <>
                                  {' '}
                                  → {item.repairTo}/{item.maximumCondition}
                                </>
                              )}
                              {grade && ` · ${grade}`}
                            </span>
                            {!archived && item.repairTo !== undefined && (
                              <button
                                type="button"
                                className="gear-action"
                                aria-label={`${character.name} · ${itemTitle(item)}. Починить за один ремонтный набор`}
                                disabled={
                                  props.equipBusy ||
                                  equipmentLocation !== 'site' ||
                                  status !== 'AVAILABLE'
                                }
                                onClick={() => props.onRepairItem(item.itemId)}
                              >
                                Починить · 1 набор
                              </button>
                            )}
                            {!archived && item.repairAll && (
                              <button
                                type="button"
                                className="gear-action"
                                aria-label={`${character.name} · ${itemTitle(item)}. Починить до ${item.repairAll.repairTo} из ${item.maximumCondition}, ремонтных наборов: ${item.repairAll.kits}`}
                                disabled={
                                  props.equipBusy ||
                                  equipmentLocation !== 'site' ||
                                  status !== 'AVAILABLE'
                                }
                                onClick={() =>
                                  props.onRepairItem(item.itemId, item.repairAll?.kits)
                                }
                              >
                                Починить до {item.repairAll.repairTo}/{item.maximumCondition} ·
                                наборов: {item.repairAll.kits}
                              </button>
                            )}
                          </div>
                        )}
                        {!archived &&
                          status === 'AVAILABLE' &&
                          item.slot === 'OFF_HAND' &&
                          !item.equippedBy &&
                          mainHand &&
                          mainHand.requiresOffHand !== item.definitionId && (
                            <small className="person-warning gear-requirement">
                              Если взять щит, оружие вернётся в обоз.
                            </small>
                          )}
                        {!archived &&
                          status !== 'DEAD' &&
                          item.requiresOffHand &&
                          offHand?.definitionId !== item.requiresOffHand && (
                            <small className="person-warning gear-requirement">
                              Для боя с этим оружием возьмите и{' '}
                              {itemLabel(item.requiresOffHand).toLowerCase()}.
                            </small>
                          )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {body && burden && <p className="person-role">{burden}</p>}
              {gearNoteId && (
                <p id={gearNoteId} className="person-warning">
                  {equipmentLocation === 'checking'
                    ? 'Сверяем положение отряда…'
                    : equipmentLocation === 'moving'
                      ? 'Снаряжение можно сменить по прибытии в поселение.'
                      : 'Здесь сменить снаряжение нельзя. Продолжите путь до поселения.'}
                </p>
              )}
              {!archived &&
                status === 'AVAILABLE' &&
                repairStock &&
                carried.some(
                  (item) =>
                    (item.slot === 'HEAD' || item.slot === 'BODY') &&
                    item.currentCondition < item.maximumCondition,
                ) && <p className="repair-stock">{repairStock}</p>}
              {!archived && status === 'AVAILABLE' && shieldConflicts(mainHand, offHand) && (
                <p className="person-warning">
                  С этим оружием и щитом в бой не пустят. Смените оружие или уберите щит в обоз
                  через «Передать вещи».
                </p>
              )}
              {!archived && body && status === 'AVAILABLE' && !mainHand && (
                <p className="person-warning">
                  {offHand
                    ? carried.some((item) => item.slot === 'MAIN_HAND' && item.hands === 2)
                      ? 'Возьмёте двуручное оружие — щит вернётся в обоз.'
                      : 'С одним щитом в бой не пустят. Возьмите меч или передайте щит.'
                    : 'Без оружия боец сражается кулаками: слабый удар, без оружейного опыта.'}
                </p>
              )}
              {!archived && status === 'AVAILABLE' && character.inFieldParty && holdings && (
                <WagonGear
                  fighterName={rosterName(character)}
                  items={holdings.items}
                  disabled={props.equipBusy || awayFromSite}
                  onTake={(item) => {
                    setActionMember(character.characterId);
                    props.onEquip(character.characterId, item);
                  }}
                />
              )}
              {!archived && status === 'AVAILABLE' && character.inFieldParty && holdings && (
                <WeaponComparison
                  fighter={character}
                  company={company}
                  holdings={holdings}
                  onTake={
                    equipmentLocation === 'site' && !props.equipBusy && !props.refreshBusy
                      ? (item) => {
                          setActionMember(character.characterId);
                          props.onEquip(character.characterId, item);
                        }
                      : undefined
                  }
                  onTransfer={
                    equipmentLocation === 'site' && !props.equipBusy && !props.refreshBusy
                      ? (itemId) => reviewTransfer.current?.(itemId, character.characterId)
                      : undefined
                  }
                />
              )}
              <FighterSkills
                fighter={character}
                onDevelop={
                  company.perkCatalogue?.length
                    ? () => setDeveloping(character.characterId)
                    : undefined
                }
                fallen={status === 'DEAD'}
                active={company.runStatus === 'ACTIVE'}
                onVisitWatch={props.onVisitWatch}
              />
              {!archived &&
                holdings &&
                props.onDismiss &&
                status === 'AVAILABLE' &&
                equipmentLocation === 'site' &&
                character.characterId !== company.leaderId && (
                  <PartingAction
                    characterId={character.characterId}
                    name={rosterName(character)}
                    holdings={holdings}
                    busy={props.equipBusy}
                    onDismiss={props.onDismiss}
                  />
                )}
            </li>
          );
        })}
      </ul>
      {archived && guide}
      {holdings && (
        <>
          <ItemTransferPanel
            ref={reviewTransfer}
            key={`item-transfer:${props.accountId}:${company.companyId}`}
            accountId={props.accountId}
            company={company}
            onRefresh={props.onRefreshItems}
          />
          <div id="company-care" ref={care} tabIndex={-1}>
            <CompanyCarePanel
              accountId={props.accountId}
              company={company}
              holdings={holdings}
              onRefresh={props.onRefreshItems}
            />
            <CompanyRecoveryPanel
              key={`${props.accountId}:${company.companyId}`}
              objectiveTravel={props.objectiveTravel}
              currentSiteId={props.payrollSiteId}
              accountId={props.accountId}
              company={company}
              holdings={holdings}
              onRefresh={props.onRefreshItems}
              msPerTick={props.msPerTick}
              refreshBusy={props.refreshBusy ?? false}
              {...(props.refreshMessage === undefined
                ? {}
                : { refreshMessage: props.refreshMessage })}
            />
          </div>
          <RetrainingPanel
            key={`retraining:${props.accountId}:${company.companyId}`}
            accountId={props.accountId}
            company={company}
            ticksPerDay={props.ticksPerDay}
            onRefresh={props.onRefreshItems}
          />
          {!archived && props.onGuardServiceCommand && (
            <GuardServicePanel
              key={`guard-service:${props.accountId}:${company.companyId}`}
              company={company}
              busy={props.equipBusy}
              actionPending={props.companyActionPending ?? false}
              {...(props.companyActionMessage === undefined
                ? {}
                : { actionMessage: props.companyActionMessage })}
              onRetry={props.onRetryCompanyAction ?? (() => undefined)}
              onCommand={props.onGuardServiceCommand}
              onRefresh={props.onRefreshItems}
            />
          )}
          <h3 className="panel-subtitle">Обоз</h3>
          {supplies.length === 0 ? (
            <p className="state-note">
              {!transfer && holdings.items.some((item) => item.inPartySupply === undefined)
                ? 'Состав обоза пока неизвестен.'
                : 'Общих припасов нет.'}
            </p>
          ) : (
            <ul className="supplies" aria-label="Обоз">
              {supplies.map((item) => (
                <li key={item.itemId}>
                  <span>
                    <TrophyArt definitionId={item.definitionId} />
                    {itemTitle(item)}
                  </span>
                  <span>{item.quantity}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="panel-subtitle">Казна</h3>
          <ul className="supplies">
            <li>
              <span>Казна компании</span>
              <span>{formatCrowns(holdings.cashQ)} кр.</span>
            </li>
            {holdings.wagesOwedQ !== '0' && (
              <li>
                <span>Не выдано</span>
                <span>
                  {formatCrowns(holdings.wagesOwedQ)} кр.
                  {holdings.wagesDueQ !== '0'
                    ? ` · к выплате ${formatCrowns(holdings.wagesDueQ)} кр.`
                    : ' · срок в конце дня'}
                </span>
              </li>
            )}
            {holdings.wallets
              .filter((wallet) => wallet.ownerCharacterId !== null)
              .map((wallet) => (
                <li key={wallet.walletId}>
                  <span>
                    Кошелёк:{' '}
                    {company.characters.find(
                      (character) => character.characterId === wallet.ownerCharacterId,
                    )?.name ?? 'участник'}
                  </span>
                  <span>{formatCrowns(wallet.cashQ)} кр.</span>
                </li>
              ))}
          </ul>
          <div ref={payroll} tabIndex={-1}>
            <PayrollPanel
              accountId={props.accountId}
              company={company}
              holdings={holdings}
              payrollSiteId={props.payrollSiteId}
              ticksPerDay={props.ticksPerDay}
              onRefresh={props.onRefreshItems}
            />
          </div>
          <DeceasedPayrollPanel
            key={`deceased-payroll:${props.accountId}:${company.companyId}`}
            accountId={props.accountId}
            company={company}
            onRefresh={props.onRefreshItems}
          />
        </>
      )}
      <NicknamePanel
        key={`nicknames:${props.accountId}:${company.companyId}`}
        accountId={props.accountId}
        company={company}
        onRefresh={props.onRefreshItems}
      />
    </section>
  );
}

type RosterCharacter = CompanySummaryDto['characters'][number];

function rosterStatusLabel(character: RosterCharacter, status: RosterCharacter['knownStatus']) {
  if (status === 'DEAD' && character.sex === 'female') return 'Погибла';
  return status === 'AVAILABLE' && character.inFieldParty === false
    ? 'В компании'
    : statusLabel(status);
}

function FullPartyNotice({
  character,
  status,
}: {
  readonly character: RosterCharacter;
  readonly status: RosterCharacter['knownStatus'];
}) {
  if (!character.fieldPartyFull || character.inFieldParty || status !== 'AVAILABLE') return null;
  return (
    <>
      <button type="button" className="action action-quiet" disabled>
        Присоединить к отряду
      </button>
      <p className="state-note">Отряд заполнен; сначала освободите место.</p>
    </>
  );
}

function JoinPartyButton({
  character,
  busy,
  onJoin,
}: {
  readonly character: RosterCharacter;
  readonly busy: boolean;
  readonly onJoin: (characterId: string) => void;
}) {
  if (!character.canJoinFieldParty || character.fieldPartyFull) return null;
  return (
    <button
      type="button"
      className="action action-quiet"
      disabled={busy}
      onClick={() => onJoin(character.characterId)}
    >
      Присоединить к отряду
    </button>
  );
}

function Meter(props: {
  readonly label: string;
  readonly value: number;
  readonly max: number;
  readonly kind: 'health' | 'stamina' | 'morale';
}) {
  const ratio = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0;
  return (
    <div
      className={`meter meter-${props.kind}`}
      title={`${props.label}: ${props.value}/${props.max}`}
    >
      <span className="meter-label">{props.label}</span>
      <span className="meter-track">
        <span className="meter-fill" style={{ width: `${ratio * 100}%` }} />
      </span>
      <span className="meter-value">
        {props.value}/{props.max}
      </span>
    </div>
  );
}
