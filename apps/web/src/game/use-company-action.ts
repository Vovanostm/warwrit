import { useEffect, useRef, useState } from 'react';
import {
  browserCompanyRosterStorage,
  clearCompanyRosterAttempt,
  companyRosterAttemptKey,
  matchesCompanyRosterScope,
  persistCompanyRosterAttempt,
  postCompanyRosterAttempt,
  readCompanyRosterAttempt,
  type CompanyRosterAttempt,
  type CompanyRosterCommand,
  type CompanyRosterScope,
} from './company-roster-attempt.js';

type Action = Extract<
  CompanyRosterCommand,
  {
    type:
      | 'EquipItem'
      | 'RepairItem'
      | 'RequestDeparture'
      | 'BeginFieldCamp'
      | 'EndFieldCamp'
      | 'AcceptSafeService'
      | 'AmendSafeService'
      | 'EndSafeService';
  }
>;
const types = [
  'EquipItem',
  'RepairItem',
  'RequestDeparture',
  'BeginFieldCamp',
  'EndFieldCamp',
  'AcceptSafeService',
  'AmendSafeService',
  'EndSafeService',
] as const;
const repaired = 'Доспех починен.';
const confirmed = 'Приказ выполнен.';
const unknownMessage = 'Ответ на приказ неизвестен. Повторите сохранённый приказ.';
const storageMessage = 'Не удалось прочитать или сохранить приказ. Проверьте хранилище браузера.';

/** Uses the existing company attempt transport; never applies a command's game effects. */
export function useCompanyAction(
  apiBaseUrl: string,
  scope: CompanyRosterScope | undefined,
  refresh: (scope: CompanyRosterScope) => Promise<unknown>,
  onUnauthorized: () => void,
  onEquipMessage: (message: string | undefined) => void,
) {
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const activeScope = useRef(scope);
  activeScope.current = scope;
  const generation = useRef(0);
  const sending = useRef(false);

  useEffect(() => {
    generation.current++;
    sending.current = false;
    setBusy(false);
    setMessage(undefined);
    onEquipMessage(undefined);
    setPending(false);
    if (!scope) return;
    try {
      const storage = browserCompanyRosterStorage();
      if (!storage) throw new Error('storage unavailable');
      const occupied = types.some(
        (type) => storage.getItem(companyRosterAttemptKey(scope, type)) !== null,
      );
      setPending(occupied);
      if (occupied) setMessage(unknownMessage);
    } catch {
      setPending(true);
      setMessage(storageMessage);
    }
  }, [scope?.accountId, scope?.companyId, onEquipMessage]);

  useEffect(() => {
    if (busy || pending || (message !== repaired && message !== confirmed)) return;
    const timer = window.setTimeout(() => setMessage(undefined), 6000);
    return () => window.clearTimeout(timer);
  }, [busy, pending, message]);

  async function execute(request?: Action) {
    const owner = scope;
    if (!owner || sending.current || !matchesCompanyRosterScope(activeScope.current, owner)) return;
    const token = generation.current;
    const current = () =>
      generation.current === token && matchesCompanyRosterScope(activeScope.current, owner);
    sending.current = true;
    setBusy(true);
    let attempt: CompanyRosterAttempt | undefined;
    try {
      const storage = browserCompanyRosterStorage();
      if (!storage) throw new Error('storage unavailable');
      // Resolve any occupied action slot before admitting a new equipment/camp intent.
      for (const type of types) {
        if (storage.getItem(companyRosterAttemptKey(owner, type)) === null) continue;
        attempt = readCompanyRosterAttempt(storage, owner, type);
        if (!attempt) throw new Error('damaged saved command');
        break;
      }
      if (!attempt && request) {
        const saved = persistCompanyRosterAttempt(storage, owner, request);
        if (saved.kind !== 'SAVED' && saved.kind !== 'EXISTING')
          throw new Error('command not saved');
        attempt = saved.attempt;
      }
      if (!attempt) {
        setPending(false);
        setMessage(undefined);
        return;
      }
      setPending(true);
      setMessage('Проверяем сохранённый приказ…');
      let rejectionCode: string | undefined;
      const result = await postCompanyRosterAttempt(apiBaseUrl, attempt, undefined, (code) => {
        rejectionCode = code;
      });
      if (!current()) return;
      if (result === 'UNAUTHENTICATED') {
        setMessage('Сеанс истёк. После входа повторите сохранённый приказ.');
        onUnauthorized();
        return;
      }
      if (result === 'UNKNOWN') {
        setMessage(unknownMessage);
        return;
      }
      const completedType = attempt.type;
      const remaining = types.some(
        (type) =>
          type !== completedType && storage.getItem(companyRosterAttemptKey(owner, type)) !== null,
      );
      if (!clearCompanyRosterAttempt(storage, attempt)) throw new Error('command not cleared');
      setPending(remaining);
      const outOfItems = rejectionCode === 'INSUFFICIENT_ITEMS';
      if (completedType === 'EquipItem') {
        setMessage(remaining ? unknownMessage : undefined);
        onEquipMessage(
          result === 'ACCEPTED'
            ? undefined
            : outOfItems
              ? 'Нужных запасов нет на месте. Снаряжение осталось прежним.'
              : rejectionCode === 'STALE_REVISION'
                ? 'Сведения об отряде изменились. Проверьте снаряжение и выберите вещь заново.'
                : 'Снаряжение не изменилось. Проверьте состояние бойца и попробуйте снова.',
        );
      } else {
        const repair = completedType === 'RepairItem';
        if (repair) onEquipMessage(undefined);
        if (remaining) setMessage(unknownMessage);
        else if (result === 'ACCEPTED') setMessage(repair ? repaired : confirmed);
        else if (repair)
          setMessage('Доспех не изменился. Проверьте его состояние и наличие ремонтного набора.');
        else if (outOfItems) setMessage('Приказ не выполнен. Нужных запасов нет на месте.');
        else if (completedType === 'BeginFieldCamp' && rejectionCode === 'UNSUPPORTED_ACTION')
          setMessage('Здесь сейчас нельзя разбить лагерь.');
        else if (
          rejectionCode === 'STALE_REVISION' &&
          (completedType === 'AcceptSafeService' || completedType === 'AmendSafeService')
        )
          setMessage(
            'Предложение Гордея изменилось. Проверьте обновлённые сведения о службе и попробуйте снова.',
          );
        else if (completedType === 'RequestDeparture')
          setMessage(
            rejectionCode === 'CAPACITY'
              ? 'В обозе нет места для вещей этого бойца. Освободите место и попробуйте снова.'
              : rejectionCode === 'STALE_REVISION'
                ? 'Сведения об отряде изменились. Проверьте выплату и повторите.'
                : 'Расстаться сейчас нельзя. Боец должен стоять рядом с вами в поселении, держаться на ногах и не нести службу у Гордея.',
          );
        else setMessage('Приказ не выполнен. Проверьте сведения об отряде.');
      }
      try {
        await refresh(owner);
      } catch {
        if (current())
          setMessage(
            'Ответ сервера получен, но сведения отряда не обновились. Повторите обновление отряда.',
          );
      }
    } catch {
      if (current()) {
        setPending(true);
        setMessage(attempt ? unknownMessage : storageMessage);
      }
    } finally {
      if (current()) {
        sending.current = false;
        setBusy(false);
      }
    }
  }

  return {
    pending,
    busy,
    message,
    send: (request: Action) => execute(request),
    retry: () => execute(),
  };
}
