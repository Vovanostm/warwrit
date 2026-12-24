-- A company that fought on the road without its player still has to be led to a settlement.
-- The value is the battle after which that is due.
ALTER TABLE company_road_status ADD COLUMN onward_encounter_id text;
