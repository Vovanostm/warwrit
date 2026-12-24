lock table public.recruit_tryouts in access exclusive mode;

do $$
begin
  if exists (select 1 from public.recruit_tryouts) then
    raise exception 'cannot roll back while companies hold paid recruit tryouts';
  end if;
end $$;

drop table public.recruit_tryouts;
