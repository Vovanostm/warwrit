import { Component, type ReactNode } from 'react';

import { JourneyNotice } from './JourneyNotice.js';
import { reportClientError } from './player-reports.js';

export class GameErrorBoundary extends Component<
  { readonly children: ReactNode },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    reportClientError('render', error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <JourneyNotice
        eyebrow="Ошибка в игре"
        title="Экран не открылся"
        detail="Компания хранится на сервере. Обновите страницу и проверьте, выполнен ли последний приказ."
      >
        <button
          className="primary-action button-action"
          type="button"
          onClick={() => window.location.reload()}
        >
          Обновить страницу
        </button>
      </JourneyNotice>
    );
  }
}
