import type { EncounterCommandDto, EncounterControlGrantDto } from '@warwrit/protocol';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { EncounterLiveLane } from './EncounterLiveLane.js';

const pendingCommand: EncounterCommandDto = {
  encounterId: 'encounter-1',
  commandId: 'command-1',
  expectedRevision: 3,
  activationId: 'activation-1',
  actorId: 'fighter-1',
  version: 2,
  intent: { type: 'wait' },
};

it('keeps the same-command retry inside the fullscreen live lane', () => {
  const html = renderToStaticMarkup(
    <EncounterLiveLane
      status="reconnecting"
      statusLabel="Связь прервана · восстанавливаем подключение"
      battleActive
      resumePending={false}
      commandPending={false}
      retryAvailable={false}
      pendingCommand={pendingCommand}
      onResume={() => {}}
      onRetry={() => {}}
    />,
  );

  expect(html).toMatch(
    /<div class="encounter-live-lane"><span[^>]*>Связь прервана · восстанавливаем подключение<\/span><div class="encounter-command-pending" role="status">/,
  );
  expect(html).toContain('Повтор отправит тот же запрос с тем же ID.');
  expect(html).toContain(
    '<button class="quiet-action" type="button" disabled="">Повторить команду</button>',
  );
});

it('hides AFK controls after battle resolution but keeps an uncertain command retry', () => {
  const html = renderToStaticMarkup(
    <EncounterLiveLane
      status="connected"
      statusLabel="Сводка боя синхронизирована"
      battleActive={false}
      retryAvailable
      grant={{
        version: 1,
        encounterId: 'encounter-1',
        revision: 4,
        controllableUnitIds: ['fighter-1'],
        selfAfk: true,
        resumeRequestedAfterEpoch: null,
      }}
      resumePending={false}
      commandPending={false}
      pendingCommand={pendingCommand}
      onResume={() => {}}
      onRetry={() => {}}
    />,
  );

  expect(html).not.toContain('Время вышло. Ваши бойцы пропускают ходы.');
  expect(html).not.toContain('Вернуться к управлению');
  expect(html).toContain('Повторить команду');
});

it('keeps the active field clear when the connection needs no player action', () => {
  const grants = [
    {
      version: 1 as const,
      encounterId: 'encounter-1',
      revision: 4,
      controllableUnitIds: ['fighter-1'],
      selfAfk: false,
    },
    undefined,
  ];

  for (const grant of grants) {
    const html = renderToStaticMarkup(
      <EncounterLiveLane
        status="connected"
        statusLabel="Сводка боя синхронизирована"
        battleActive
        {...(grant !== undefined ? { grant } : {})}
        resumePending={false}
        commandPending={false}
        retryAvailable={false}
        onResume={() => {}}
        onRetry={() => {}}
      />,
    );

    expect(html).not.toContain('Сервер не считает вас бездействующим участником.');
    expect(html).not.toContain('Состояние бездействия недоступно в этой версии службы.');
    expect(html).not.toContain('Сводка боя синхронизирована');
  }
});

it('shows active AFK resume progress and the accepted next-turn state', () => {
  const baseGrant: EncounterControlGrantDto = {
    version: 1 as const,
    encounterId: 'encounter-1',
    revision: 4,
    controllableUnitIds: ['fighter-1'],
    selfAfk: true,
    resumeRequestedAfterEpoch: null,
  };
  const renderLane = (
    status: 'connected' | 'reconnecting',
    resumePending: boolean,
    grant: EncounterControlGrantDto,
  ) =>
    renderToStaticMarkup(
      <EncounterLiveLane
        status={status}
        statusLabel="Бой продолжается"
        battleActive
        grant={grant}
        resumePending={resumePending}
        commandPending={false}
        retryAvailable={false}
        onResume={() => {}}
        onRetry={() => {}}
      />,
    );

  const pending = renderLane('connected', true, baseGrant);
  expect(pending).toContain('Время вышло. Ваши бойцы пропускают ходы.');
  expect(pending).toContain('disabled=""');
  expect(pending).toContain('Отправляем запрос…');

  const reconnecting = renderLane('reconnecting', false, baseGrant);
  expect(reconnecting).toContain('Вернуться к управлению');
  expect(reconnecting).toContain('disabled=""');

  const onRoad = renderToStaticMarkup(
    <EncounterLiveLane
      status="connected"
      statusLabel="Бой продолжается"
      battleActive
      roadBattle
      grant={baseGrant}
      resumePending={false}
      commandPending={false}
      retryAvailable={false}
      onResume={() => {}}
      onRetry={() => {}}
    />,
  );
  expect(onRoad).toContain('Время вышло. Ваши бойцы действуют сами.');
  expect(onRoad).toContain('Вернуться к управлению');
  expect(onRoad).not.toContain('пропускают');

  const accepted = renderLane('connected', false, {
    ...baseGrant,
    resumeRequestedAfterEpoch: 5,
  });
  expect(accepted).toContain(
    'Вы снова сможете отдавать приказы, когда начнётся следующий ход вашего бойца.',
  );
  expect(accepted).not.toContain('Вернуться к управлению');
});

it('shows the precise uncertain reply once with an enabled same-command retry', () => {
  const html = renderToStaticMarkup(
    <EncounterLiveLane
      status="connected"
      statusLabel="Сводка боя синхронизирована"
      battleActive
      message="Ответ боя не подтверждает отправленную команду."
      resumePending={false}
      commandPending={false}
      retryAvailable
      pendingCommand={pendingCommand}
      onResume={() => {}}
      onRetry={() => {}}
    />,
  );

  expect(html.match(/role="status"/gu)).toHaveLength(1);
  expect(html).toContain('Ответ боя не подтверждает отправленную команду.');
  expect(html).toContain('<button class="quiet-action" type="button">Повторить команду</button>');
  expect(html).not.toContain('Ответ не подтверждён.');
});
