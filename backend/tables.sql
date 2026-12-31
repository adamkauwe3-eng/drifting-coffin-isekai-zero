-- One run for each player: the whole game in progress, as the server's code keeps it. A page never sees this.
CREATE TABLE runs (
  player_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  turns INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
