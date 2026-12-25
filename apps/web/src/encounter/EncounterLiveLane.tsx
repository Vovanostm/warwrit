import type { EncounterCommandDto, EncounterControlGrantDto } from '@warwrit/protocol';
import type { EncounterConnectionStatus } from './connection.js';

export function EncounterLiveLane({
  status,
  statusLabel,
  battleActive,
  roadBattle = false,
  message,
  grant,
  resumePending,
  commandPending,
  pendingCommand,
  retryAvailable,
  onResume,
  onRetry,
}: {
  readonly status: EncounterConnectionStatus;
  readonly statusLabel: string;
  readonly battleActive: boolean;
  /** Against a roaming band nobody stands idle, whether the player gives orders or not. */
  readonly roadBattle?: boolean;
  readonly message?: string;
  readonly grant?: EncounterControlGrantDto;
  readonly resumePending: boolean;
  readonly commandPending: boolean;
  readonly pendingCommand?: EncounterCommandDto;
  readonly retryAvailable: boolean;
  readonly onResume: () => void;
  readonly onRetry: (command: EncounterCommandDto) => void;
}) {
  const showResume = battleActive && grant?.selfAfk === true;
  if (status === 'connected' && !message && !pendingCommand && !showResume) return null;

  return (
    <div className="encounter-live-lane">
      {status !== 'connected' && (
        <span className={`encounter-status encounter-status-${status}`} role="status">
          {statusLabel}
        </span>
      )}
      {message && !pendingCommand && (
        <p className="encounter-message" role="status">
          {message}
        </p>
      )}
      {pendingCommand && (
        <PendingCommand
          pending={commandPending}
          available={retryAvailable}
          command={pendingCommand}
          message={message}
          onRetry={onRetry}
        />
      )}
      {showResume && (
        <ResumeNotice
          status={status}
          pending={resumePending}
          roadBattle={roadBattle}
          requestedAfterEpoch={grant.resumeRequestedAfterEpoch}
          onResume={onResume}
        />
      )}
    </div>
  );
}

function PendingCommand({
  pending,
  available,
  command,
  message,
  onRetry,
}: {
  pending: boolean;
  available: boolean;
  command: EncounterCommandDto;
  message: string | undefined;
  onRetry: (command: EncounterCommandDto) => void;
}) {
  return (
    <div className="encounter-command-pending" role="status">
      <p>
        {message ??
          (pending
            ? 'Ждём подтверждение команды.'
            : 'Ответ не подтверждён. Повтор отправит тот же запрос с тем же ID.')}
      </p>
      {!pending && (
        <button
          className="quiet-action"
          type="button"
          disabled={!available}
          onClick={() => onRetry(command)}
        >
          Повторить команду
        </button>
      )}
    </div>
  );
}

function ResumeNotice({
  status,
  pending,
  roadBattle,
  requestedAfterEpoch,
  onResume,
}: {
  status: EncounterConnectionStatus;
  pending: boolean;
  roadBattle: boolean;
  requestedAfterEpoch: number | null | undefined;
  onResume: () => void;
}) {
  const accepted = requestedAfterEpoch !== null && requestedAfterEpoch !== undefined;
  return (
    <div className="encounter-afk" role="status">
      <p>
        {accepted
          ? 'Вы снова сможете отдавать приказы, когда начнётся следующий ход вашего бойца.'
          : `Время вышло. Ваши бойцы ${roadBattle ? 'действуют сами' : 'пропускают ходы'}.`}
      </p>
      {!accepted && (
        <button
          className="quiet-action"
          type="button"
          disabled={pending || status !== 'connected'}
          onClick={onResume}
        >
          {pending ? 'Отправляем запрос…' : 'Вернуться к управлению'}
        </button>
      )}
    </div>
  );
}
