import {
  isChooseCompanyGoalResponse,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type ChooseCompanyGoalRequestDto,
  type CompanyGoalId,
  type CompanyGoalsDto,
} from '@warwrit/protocol';
import { useState } from 'react';

import './goals.css';

const api = (import.meta.env['VITE_API_BASE_URL'] ?? '/api').replace(/\/$/u, '');

interface GoalText {
  readonly title: string;
  readonly task: string;
  /** What is added to the banner. */
  readonly sign: string;
  readonly nickname: string;
}

const GOALS: Readonly<Record<CompanyGoalId, GoalText>> = {
  SURVIVORS: {
    title: 'Вернуться всем',
    task: 'Выиграйте два боя, в которых никто из ваших не погибнет.',
    sign: 'красная нить',
    nickname: 'Уцелевшие',
  },
  FOUR_SETTLEMENTS: {
    title: 'Свои в каждом поселении',
    task: 'Выполните оплаченный заказ от каждого из четырёх поселений. Доставка засчитывается поселению, которое отправило груз.',
    sign: 'четыре узла',
    nickname: 'Дорожные',
  },
  GOOD_NEIGHBOURS: {
    title: 'Помощь соседям',
    task: 'Выполните доставку, которая помогает после набега, при болезни скота, против вербовщиков или уводит полк. Доставка на ярмарку и посылки полкам не считаются.',
    sign: 'хлебный колос',
    nickname: 'Добрые соседи',
  },
  NIGHT_PACK: {
    title: 'Ночная охота',
    task: 'Победите волчью стаю ночью.',
    sign: 'волчий клык',
    nickname: 'Ночные',
  },
  LEATHER: {
    title: 'Крепкие куртки',
    task: 'Оденьте четырёх бойцов в кожаные доспехи или лучше.',
    sign: 'дублёный ремень',
    nickname: 'Кожаные',
  },
  ROAD_BAND: {
    title: 'Свободная дорога',
    task: 'Разбейте банду, которая ходит по дорогам.',
    sign: 'сломанное колесо',
    nickname: 'Вольная дорога',
  },
  WILD_LAIR: {
    title: 'Далеко от дома',
    task: 'Выиграйте бой у логова вдали от поселений.',
    sign: 'еловая ветка',
    nickname: 'Лесные',
  },
  HEAVY_ORDER: {
    title: 'Личный заказ',
    task: 'Выполните личный боевой заказ в Каменном Броде или Тихой Гати. Их дают известным отрядам.',
    sign: 'сургучная печать',
    nickname: 'Верное слово',
  },
  WAR_FIGHT: {
    title: 'Герцогская служба',
    task: 'Выиграйте оплаченный бой за одно из герцогств. Такие заказы дают известным отрядам, пока идёт осада или чужой полк занимает поселение.',
    sign: 'полковая пряжка',
    nickname: 'Полковые',
  },
  OLD_MILL: {
    title: 'Старая мельница',
    task: 'Победите дезертиров у Старой мельницы. Банда Харитона Обуха не считается.',
    sign: 'мельничный жёрнов',
    nickname: 'Мельничные',
  },
  CAPTAIN: {
    title: 'Голова банды',
    task: 'Победите в бою главаря банды.',
    sign: 'чужая перчатка',
    nickname: 'Гроза главарей',
  },
  NAMED_ITEM: {
    title: 'Вещь с именем',
    task: 'Добудьте оружие или доспех, у которого есть своё имя.',
    sign: 'гравированная бляха',
    nickname: 'Именная сталь',
  },
  FULL_PURSE: {
    title: 'Полная казна',
    task: 'Соберите в казне отряда 2000 крон.',
    sign: 'чеканная монета',
    nickname: 'Полная казна',
  },
};

export const goalNickname = (goalId: CompanyGoalId) => GOALS[goalId].nickname;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Chooses, changes or gives up the one goal of the company, here in the company book. */
export function CompanyGoals(props: {
  readonly companyId: string;
  readonly goals: CompanyGoalsDto | undefined;
  readonly onGoals: (goals: CompanyGoalsDto) => void;
}) {
  const { goals } = props;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  if (!goals) return null;
  const { current, offers, reached } = goals;

  const choose = async (goalId: CompanyGoalId | null) => {
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch(`${api}/company/goal`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          [WORLD_EXPECTED_COMPANY_ID_HEADER]: props.companyId,
        },
        body: JSON.stringify({
          schemaVersion: 1,
          goalId,
          insteadOf: current?.goalId ?? null,
        } satisfies ChooseCompanyGoalRequestDto),
      });
      const answer: unknown = await response.json();
      if (!isChooseCompanyGoalResponse(answer)) throw new Error('Unexpected answer');
      props.onGoals(answer.goals);
      if (!answer.ok) setMessage('Цели уже изменились. Посмотрите ещё раз.');
    } catch {
      // The same choice can be sent again: the server keeps one goal and its count.
      setMessage('Не удалось записать цель. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  const others = offers.filter(({ goalId }) => goalId !== current?.goalId);
  const list = (
    <ul className="goal-list">
      {others.map(({ goalId, points }) => (
        <li key={goalId}>
          <strong>{GOALS[goalId].title}</strong>
          <span>{GOALS[goalId].task}</span>
          <span className="state-note">{reward(goalId, points)}</span>
          <button
            type="button"
            className="action"
            disabled={busy}
            aria-label={`Выбрать цель · ${GOALS[goalId].title}`}
            onClick={() => void choose(goalId)}
          >
            Выбрать эту цель
          </button>
        </li>
      ))}
    </ul>
  );
  const last = reached.at(-1);
  return (
    <section className="supply-summary" aria-label="Цель отряда" id="company-goals" tabIndex={-1}>
      <h3>Цель отряда</h3>
      {current ? (
        <>
          <p>
            <strong>{GOALS[current.goalId].title}</strong> · {current.done} из {current.needed}
          </p>
          <p>{GOALS[current.goalId].task}</p>
          <p className="state-note">
            {reward(
              current.goalId,
              offers.find(({ goalId }) => goalId === current.goalId)?.points ?? 0,
            )}
          </p>
          <details>
            <summary>Сменить цель</summary>
            <p className="state-note">
              Выигранные бои и выполненная работа пропадут из счёта. Вещи и деньги считаются и
              дальше.
            </p>
            {list}
            <button
              type="button"
              className="action action-quiet"
              disabled={busy}
              onClick={() => void choose(null)}
            >
              Пока без цели
            </button>
          </details>
        </>
      ) : (
        <>
          <p>
            Выберите одну из {offers.length > 3 ? 'четырёх' : 'трёх'}. Бои и работа считаются с той
            минуты, как вы выбрали цель. Вещи и деньги идут в счёт все, какие есть.
          </p>
          {list}
        </>
      )}
      {message && <p role="status">{message}</p>}
      {last && (
        <p>
          Вас зовут «{GOALS[last].nickname}». На знамени:{' '}
          {reached.map((goalId) => GOALS[goalId].sign).join(', ')}.
        </p>
      )}
    </section>
  );
}

function reward(goalId: CompanyGoalId, points: number): string {
  const { sign, nickname } = GOALS[goalId];
  return `Награда: ${points} очков славы, прозвище «${nickname}» и знак на знамени, ${sign}.`;
}

/** The goal beside the map: how far it is, or what the last one brought. */
export function GoalReminder(props: {
  readonly goals: CompanyGoalsDto | undefined;
  readonly onOpen: () => void;
}) {
  if (!props.goals) return null;
  const { current, reached } = props.goals;
  const last = reached.at(-1);
  return (
    <div className="goal-reminder" role="status">
      {current ? (
        <p className="state-note">
          Цель отряда: {lowerFirst(GOALS[current.goalId].title)}, {current.done} из {current.needed}
          .
        </p>
      ) : (
        <p>
          {last
            ? `Достигнута цель «${GOALS[last].title}». Вас зовут «${GOALS[last].nickname}», на знамени знак: ${GOALS[last].sign}.`
            : 'У отряда пока нет цели.'}
        </p>
      )}
      <button type="button" className="quiet-action" onClick={props.onOpen}>
        {current ? 'Подробнее о цели →' : 'Выбрать цель →'}
      </button>
    </div>
  );
}
