-- Job boards ask which companies have ended. Reading that from the save unpacks megabytes per row.
ALTER TABLE company_snapshots
  ADD COLUMN run_over boolean GENERATED ALWAYS AS (
    state #>> '{economy,lifecycle,company,runStatus}' = 'GAME_OVER'
    AND state #>> '{encounter,active}' IS NULL
  ) STORED;
