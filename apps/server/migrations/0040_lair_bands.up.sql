-- Grown lairs send out bands of their own. Such a row stays while nobody walks: it remembers when
-- the last people were beaten and on which campaign day the lairs were last asked for new ones.
alter table world_bands
  add column lair_place text check (length(lair_place) between 1 and 40),
  add column broken_on_day integer check (broken_on_day >= 0),
  add column asked_on_day integer check (asked_on_day >= 0),
  drop constraint world_bands_state_check,
  add constraint world_bands_state_check
    check (state in ('PATROL', 'CHASE', 'BATTLE', 'RETURN', 'BEATEN', 'AWAY')),
  add constraint world_bands_lair_check check (
    case when lair_place is null
      then asked_on_day is null or state = 'AWAY'
      else asked_on_day is not null and state not in ('AWAY', 'BEATEN')
    end
  );

-- One company never has two bands after it.
create unique index world_bands_target_key on world_bands (world_id, target_company_id);
