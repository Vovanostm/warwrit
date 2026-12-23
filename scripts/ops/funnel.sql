-- How far each tester got, from rows the game already keeps. Read-only; no names or addresses.
-- Usage: scripts/ops/compose.sh exec -T postgres psql -U warwrit -d warwrit -v tz=Europe/Moscow \
--          < scripts/ops/funnel.sql
-- An order is a command the player gave; automatic arrivals and observations do not count.
-- A second departure is the first march ordered after the first pay.
-- last_seen is the latest sign-in or order. Watching without orders leaves no row.
-- The first line counts how many reached each step; the rest is one line per company.
\set ON_ERROR_STOP 1
\if :{?tz}
\else
  \set tz UTC
\endif
set default_transaction_read_only = on;
set timezone = :'tz';

with commands as (
  select world_id, company_id, created_at, request_key::jsonb as request
  from company_receipts where request_key is json
),
orders as (
  -- Market orders are arrays. Rows with a "kind" and no "type" repeat an order from another table.
  select world_id, company_id, created_at, request ->> 'type' in ('ACCEPT', 'JOIN', 'HELP') as job,
    false as march
  from commands
  where jsonb_typeof(request) = 'array'
    or (request ? 'type' and request ->> 'type' <> 'CreateCompany'
      and request #>> '{actorRef,kind}' is distinct from 'DOMAIN_RECEIPT')
  union all
  select world_id, company_id, created_at, request_key::jsonb ->> 'type' = 'ACCEPT', false
  from ordinary_contract_receipts where response ->> 'ok' = 'true'
  union all
  select world_id, company_id, created_at, request_key::jsonb #>> '{command,type}' = 'ACCEPT', false
  from story_command_receipts
  union all
  select world_id, company_id, created_at, false,
    request_key::jsonb #>> '{action,kind}' = 'MOVE_TO' and response ->> 'result' = 'ACCEPTED'
  from world_route_receipts where request_key::jsonb ->> 'kind' is distinct from 'SYSTEM_ARRIVAL'
),
pay as (
  select world_id, company_id, created_at,
    row_number() over (partition by world_id, company_id order by sequence) as nth
  from company_audit_events
  where event ->> 'type' = 'ContractRewardPaid'
    or (event ->> 'type' = 'FirstHuntProofPresented' and event ? 'rewardQ')
),
players as (
  select left(md5(account.id::text), 8) as player, account.created_at as signed_in,
    company.world_id, company.company_id, company.created_at as founded,
    (select max(created_at) from identity_sessions where account_id = account.id) as last_sign_in
  from identity_accounts account
  left join company_account_owners company on company.account_id = account.id
),
steps as (
  select players.*, first_order, first_job, first_pay, second_pay, last_order,
    (select min(created_at) from orders where march and created_at > first_pay
      and (world_id, company_id) = (players.world_id, players.company_id)) as second_departure,
    greatest(last_order, last_sign_in)::date > signed_in::date as returned_later_day,
    (select state #>> '{economy,lifecycle,company,runStatus}' = 'GAME_OVER' from company_snapshots
      where (world_id, company_id) = (players.world_id, players.company_id)) as game_over
  from players
  left join lateral (
    select min(created_at) as first_order, min(created_at) filter (where job) as first_job,
      max(created_at) as last_order
    from orders where (world_id, company_id) = (players.world_id, players.company_id)
  ) as given on true
  left join lateral (
    select min(created_at) filter (where nth = 1) as first_pay,
      min(created_at) filter (where nth = 2) as second_pay
    from pay where (world_id, company_id) = (players.world_id, players.company_id)
  ) as paid on true
)
select player, company, signed_in, founded, first_order, first_job, first_pay, second_departure,
  second_pay, returned_later_day, game_over, last_seen
from (
  select 0 as place, null::timestamptz as since, 'REACHED' as player, '' as company,
    count(distinct player)::text as signed_in, count(founded)::text as founded,
    count(first_order)::text as first_order, count(first_job)::text as first_job,
    count(first_pay)::text as first_pay, count(second_departure)::text as second_departure,
    count(second_pay)::text as second_pay,
    (count(distinct player) filter (where returned_later_day))::text as returned_later_day,
    (count(*) filter (where game_over))::text as game_over, '' as last_seen
  from steps
  union all
  select 1, signed_in, player, left(company_id, 8), to_char(signed_in, 'MM-DD HH24:MI'),
    to_char(founded, 'MM-DD HH24:MI'), to_char(first_order, 'MM-DD HH24:MI'),
    to_char(first_job, 'MM-DD HH24:MI'), to_char(first_pay, 'MM-DD HH24:MI'),
    to_char(second_departure, 'MM-DD HH24:MI'), to_char(second_pay, 'MM-DD HH24:MI'),
    case when returned_later_day then 'yes' end, case when game_over then 'yes' end,
    to_char(greatest(last_order, last_sign_in), 'MM-DD HH24:MI')
  from steps
) as report
order by place, since, company;
