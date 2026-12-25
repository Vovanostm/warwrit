DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM settlement_supplies WHERE repair_units_sold <> 0) THEN
    RAISE EXCEPTION 'Refusing to drop the record of sold repair kits';
  END IF;
END $$;

ALTER TABLE settlement_supplies DROP COLUMN repair_units_sold;
