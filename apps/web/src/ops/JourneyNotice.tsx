import type { ReactNode } from 'react';

/** The start-page frame for states that cannot rely on the game itself. */
export function JourneyNotice(props: {
  readonly eyebrow: string;
  readonly title: string;
  readonly detail: string;
  readonly children: ReactNode;
}) {
  return (
    <main className="journey-shell">
      <section className="journey-card" role="alert">
        <div className="card-rule" aria-hidden="true" />
        <div className="journey-message">
          <p className="eyebrow">{props.eyebrow}</p>
          <h1>{props.title}</h1>
          <p className="summary">{props.detail}</p>
        </div>
        {props.children}
      </section>
    </main>
  );
}
