lock table public.encounters in access exclusive mode;

do $$
begin
  if exists (select 1 from public.encounters where admission_light is not null) then
    raise exception 'cannot roll back encounter admission light while retained phases exist';
  end if;
end $$;

alter table public.encounters
  drop constraint encounters_admission_light_check,
  drop column admission_light;
