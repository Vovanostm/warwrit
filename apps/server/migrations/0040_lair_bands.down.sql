lock table public.world_bands, public.encounter_admissions in access exclusive mode;

-- The older code knows the southern road alone, so it could never settle these battles.
do $$
begin
  if exists (select 1 from public.world_bands where band_id <> 'south-road' and state = 'BATTLE')
    or exists (
      select 1 from public.encounter_admissions
      where instance_id like 'ci.m1.band-%' and instance_id not like 'ci.m1.band-south-road.%'
        and effects_applied_at is null
    )
  then
    raise exception 'cannot roll back while a company fights a band from a lair';
  end if;
end $$;

delete from public.world_bands where band_id <> 'south-road';

drop index public.world_bands_target_key;
alter table public.world_bands
  drop constraint world_bands_lair_check,
  drop constraint world_bands_state_check,
  drop column lair_place,
  drop column broken_on_day,
  drop column asked_on_day,
  add constraint world_bands_state_check
    check (state in ('PATROL', 'CHASE', 'BATTLE', 'RETURN', 'BEATEN'));
