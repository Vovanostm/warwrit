-- A lair that nobody touched robs the settlement that pays for it and leaves. Its contract row
-- goes with it, so this keeps who came, where and when.
create table settlement_raids (
  world_id text not null check (length(world_id) between 1 and 160),
  instance_id text not null check (length(instance_id) between 1 and 160),
  site_id text not null check (length(site_id) between 1 and 160),
  campaign_day integer not null check (campaign_day >= 0),
  primary key (world_id, instance_id)
);

create index settlement_raids_day_idx on settlement_raids (world_id, campaign_day);
