-- People of a lair that nobody touched leave for a raid. Their contract row goes with them, so
-- this keeps who left, when, and which settlement they robbed. One raid a day succeeds.
create table settlement_raids (
  world_id text not null check (length(world_id) between 1 and 160),
  instance_id text not null check (length(instance_id) between 1 and 160),
  robbed_site_id text check (length(robbed_site_id) between 1 and 160),
  campaign_day integer not null check (campaign_day >= 0),
  primary key (world_id, instance_id)
);

create unique index settlement_raids_robbed_day_idx on settlement_raids (world_id, campaign_day)
  where robbed_site_id is not null;
