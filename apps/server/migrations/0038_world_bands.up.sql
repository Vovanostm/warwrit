-- One live row for each band that roams the world. Its people, their wounds and their gear are
-- in its hunt row. This row says where the band is and what it does. Times are world time.
create table world_bands (
  world_id text not null,
  band_id text not null check (length(band_id) between 1 and 40),
  -- The campaign day on which these people gathered. It names their hunt row.
  generation_day integer not null check (generation_day >= 0),
  state text not null check (state in ('PATROL', 'CHASE', 'BATTLE', 'RETURN', 'BEATEN')),
  since_ms bigint not null check (since_ms >= 0),
  -- On patrol the place follows from the time alone.
  x_micro_fp bigint,
  z_micro_fp bigint,
  target_company_id text,
  chase_at_ms bigint,
  seen_at_ms bigint,
  seen_x_micro_fp bigint,
  seen_z_micro_fp bigint,
  encounter_id uuid references encounters (id) on delete cascade,
  back_on_day integer,
  primary key (world_id, band_id),
  foreign key (world_id, target_company_id)
    references company_snapshots (world_id, company_id) on delete cascade,
  check (
    num_nonnulls(x_micro_fp, z_micro_fp)
      = case when state in ('CHASE', 'BATTLE', 'RETURN') then 2 else 0 end
  ),
  check ((target_company_id is not null) = (state in ('CHASE', 'BATTLE'))),
  check (
    num_nonnulls(chase_at_ms, seen_at_ms, seen_x_micro_fp, seen_z_micro_fp)
      = case when state = 'CHASE' then 4 else 0 end
  ),
  check (state <> 'CHASE' or (chase_at_ms >= since_ms and seen_at_ms between since_ms and chase_at_ms)),
  check ((encounter_id is not null) = (state = 'BATTLE')),
  check ((back_on_day is not null) = (state = 'BEATEN')),
  check (back_on_day > generation_day)
);

-- What the road holds for one company: whether its player is here, the peace after a meeting,
-- an order to attack, and where the last battle with a band took place.
create table company_road_status (
  world_id text not null,
  company_id text not null,
  online_at_ms bigint not null check (online_at_ms >= 0),
  x_micro_fp bigint not null,
  z_micro_fp bigint not null,
  truce_until_ms bigint check (truce_until_ms >= 0),
  truce_reason text check (truce_reason in ('WIN', 'ESCAPE', 'RETREAT', 'REFUSED', 'RETURN')),
  attack_band_id text,
  attack_until_ms bigint check (attack_until_ms >= 0),
  battle_instance_id text,
  battle_x_micro_fp bigint,
  battle_z_micro_fp bigint,
  battle_won boolean,
  primary key (world_id, company_id),
  foreign key (world_id, company_id)
    references company_snapshots (world_id, company_id) on delete cascade,
  check ((truce_until_ms is null) = (truce_reason is null)),
  check ((attack_band_id is null) = (attack_until_ms is null)),
  check (num_nonnulls(battle_instance_id, battle_x_micro_fp, battle_z_micro_fp) in (0, 3)),
  check (battle_won is null or battle_instance_id is not null)
);

create index company_road_status_online_idx on company_road_status (world_id, online_at_ms);
