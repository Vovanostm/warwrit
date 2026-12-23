-- Exact rows per table. Compare a restored copy with its source: identical output means equal counts.
select table_schema || '.' || table_name as table,
  (xpath('/row/count/text()', query_to_xml(
    format('select count(*) from %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint
    as rows
from information_schema.tables
where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema')
order by 1;
