lock table public.company_road_observations in access exclusive mode;

do $$
begin
  if exists (select 1 from public.company_road_observations) then
    raise exception 'cannot roll back while retained road observations exist';
  end if;
end $$;

drop table public.company_road_observations;
