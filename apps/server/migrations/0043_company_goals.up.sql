-- The goal a company works for and those it has reached. A goal given up leaves no row.
create table company_goals (
  id bigint generated always as identity primary key,
  world_id text not null,
  company_id text not null,
  goal_id text not null check (goal_id ~ '^[A-Z_]{1,40}$'),
  -- The last event of the company before the choice. Only what follows counts.
  after_sequence bigint not null check (after_sequence >= 0),
  chosen_at timestamptz not null default now(),
  reached_at timestamptz check (reached_at >= chosen_at),
  foreign key (world_id, company_id)
    references company_snapshots (world_id, company_id) on delete cascade
);

create index company_goals_company_idx on company_goals (world_id, company_id, id);
create unique index company_goals_open_idx on company_goals (world_id, company_id)
  where reached_at is null;
