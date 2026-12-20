import { useRef, type ReactNode } from 'react';
import { CombatIcon } from './CombatIcon.js';

const orders = [
  ['attack', 'Атаковать', 'Выберите противника. Сверьте шанс попадания и цену удара.'],
  [
    'move',
    'Переместиться',
    'Выберите свободную клетку. Проверьте путь и остаток очков действий (ОД).',
  ],
  ['defend', 'Защищаться', 'Снизить входящий урон и завершить ход.'],
  ['wait', 'Завершить ход', 'Передать ход следующему бойцу. Оставшиеся ОД будут потеряны.'],
  [
    'retreat',
    'Отступить',
    'Уйти с поля. Если нужен выход, сначала дойдите до клетки отхода своей стороны.',
  ],
] as const;

export function BattleHelp({ children }: { children?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="battle-ability-dock battle-help-slot">
      {children ?? <small>СПРАВКА</small>}
      <button
        type="button"
        className="battle-control"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Как играть
      </button>
      <dialog ref={dialog} className="battle-help" aria-label="Как отдать приказ">
        <header>
          <strong>Как отдать приказ</strong>
          <button type="button" className="battle-control" onClick={() => dialog.current?.close()}>
            Закрыть · Esc
          </button>
        </header>
        <p>
          Справка не ставит бой на паузу. ЛКМ — осмотреть бойца или клетку. ПКМ — сразу атаковать
          или идти. Приказ можно отдать и кнопкой под полем.
        </p>
        <ul>
          {orders.map(([icon, name, detail]) => (
            <li key={icon}>
              <CombatIcon name={icon} />
              <div>
                <strong>{name}</strong>
                <br />
                {detail}
              </div>
            </li>
          ))}
        </ul>
        <p>
          Портреты сверху показывают очередь. Чтобы осмотреть бойца, нажмите на портрет или
          перейдите к нему клавишей Tab и нажмите Enter. Home вернёт общий вид.
        </p>
      </dialog>
    </div>
  );
}
