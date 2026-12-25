-- A single public observation per recognizable group in this atlas edition.
create table company_road_observations (
  world_id text not null,
  company_id text not null,
  map_edition text not null check (length(map_edition) between 1 and 128),
  kind text not null check (kind in ('PATROL', 'ARMED_GROUP')),
  x_micro_fp bigint not null,
  z_micro_fp bigint not null,
  observed_at_ms bigint not null check (observed_at_ms >= 0),
  expires_at_ms bigint not null check (expires_at_ms > observed_at_ms),
  primary key (world_id, company_id, map_edition, kind),
  foreign key (world_id, company_id)
    references company_snapshots (world_id, company_id) on delete cascade
);
