lock table public.world_bands, public.company_road_status in access exclusive mode;

-- Places and truces last minutes. A battle has to be settled by code that knows the band.
do $$
begin
  if exists (select 1 from public.world_bands where state = 'BATTLE') then
    raise exception 'cannot roll back while a company fights a roaming band';
  end if;
end $$;

drop table public.company_road_status;
drop table public.world_bands;
