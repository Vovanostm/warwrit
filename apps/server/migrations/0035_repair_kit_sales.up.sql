ALTER TABLE settlement_supplies
  ADD COLUMN repair_units_sold integer NOT NULL DEFAULT 0
  CHECK (repair_units_sold >= 0);
