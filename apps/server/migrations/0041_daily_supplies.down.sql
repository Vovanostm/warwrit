-- The older code sells dressings at Березняк alone.
UPDATE settlement_supplies SET herbalist_medical_units = 0 WHERE site_id <> 'bereznyak';

ALTER TABLE settlement_supplies DROP COLUMN stocked_at_tick;
