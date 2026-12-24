-- Food and dressings arrive every campaign day. The first one after this migration counts
-- from the start of the world, so a shelf that companies emptied is full again.
ALTER TABLE settlement_supplies
  ADD COLUMN stocked_at_tick bigint NOT NULL DEFAULT 0
  CHECK (stocked_at_tick >= 0);
