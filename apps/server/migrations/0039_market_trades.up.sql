-- Every purchase and sale at the market asks when the last trade was, and a purchase of gear asks
-- when each thing left the shelf. Both answers come from a history that only grows.
create index company_audit_events_market_trades_idx
  on company_audit_events (world_id, sequence)
  where event ->> 'siteId' = 'kamenny-brod' and event ->> 'atTick' is not null
    and event ->> 'type' in ('SuppliesPurchased', 'EquipmentSold');

create index company_audit_events_gear_sales_idx
  on company_audit_events (world_id, (event ->> 'goodId'), sequence)
  where event ->> 'siteId' = 'kamenny-brod' and event ->> 'atTick' is not null
    and event ->> 'type' = 'SuppliesPurchased' and event ->> 'goodId' is not null;
