alter table public.encounters
  add column admission_light text,
  add constraint encounters_admission_light_check
    check (admission_light is null or admission_light in ('DAY', 'NIGHT'));
