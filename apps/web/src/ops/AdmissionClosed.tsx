import { JourneyNotice } from './JourneyNotice.js';

/** The server sends an uninvited player here with `?login=closed`. */
export function AdmissionClosed() {
  return (
    <JourneyNotice
      eyebrow="Закрытый тест · Серое Поречье"
      title="Нужно приглашение"
      detail="Этой учётной записи нет в списке участников. Если вас пригласили, войдите с тем адресом, который вы назвали организатору. Если адрес верный, напишите тому, кто вас пригласил."
    >
      <a className="primary-action" href="/">
        Вернуться ко входу
      </a>
    </JourneyNotice>
  );
}
