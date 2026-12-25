lock table public.world_bands, public.company_road_status, public.encounter_admissions
  in access exclusive mode;

-- Places and truces last minutes. A battle has to be settled by code that knows the band. Such
-- a battle may outlive its row here: it can wait for an heir after the band has moved on.
do $$
begin
  if exists (select 1 from public.world_bands where state = 'BATTLE')
    or exists (
      select 1 from public.encounter_admissions
      where instance_id like 'ci.m1.band-%' and effects_applied_at is null
    )
  then
    raise exception 'cannot roll back while a company fights a roaming band';
  end if;
end $$;

drop table public.company_road_status;
drop table public.world_bands;
