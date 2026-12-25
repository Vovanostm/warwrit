-- Which company paid to see a stranger's character. The hidden facts themselves stay with the
-- person. No link to the offer: knowledge outlives the hire and a lost offer row.
create table recruit_tryouts (
  world_id text not null,
  company_id text not null,
  character_id text not null check (length(character_id) between 1 and 128),
  command_id text not null check (length(command_id) between 1 and 128),
  amount_q numeric(128, 0) not null check (amount_q > 0),
  tried_at timestamptz not null default now(),
  primary key (world_id, company_id, character_id),
  unique (world_id, company_id, command_id),
  foreign key (world_id, company_id)
    references company_snapshots (world_id, company_id) on delete cascade
);
