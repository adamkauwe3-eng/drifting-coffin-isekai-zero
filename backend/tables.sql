-- Every run, under its own id: the whole game in progress, as the server's code keeps it. A page never sees this.
-- player_id is who started it.
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  data TEXT NOT NULL,
  turns INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX games_player ON games (player_id);

-- Who sits in each seat of a run. Today the only seat is "chief". A second player would take another.
CREATE TABLE seats (
  run_id TEXT NOT NULL,
  seat TEXT NOT NULL,
  player_id TEXT NOT NULL,
  PRIMARY KEY (run_id, seat)
);
CREATE INDEX seats_player ON seats (player_id);

-- The run under Continue for each player.
CREATE TABLE playing (
  player_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL
);

-- Three save slots a player, apart from Continue. Each holds a whole copy of a run as it was when saved.
CREATE TABLE slots (
  player_id TEXT NOT NULL,
  slot INTEGER NOT NULL,
  run_id TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  label TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (player_id, slot)
);

-- Alpha testing. A player's yes or no to letting the creator read their runs, asked once when the game first opens.
-- A yes can be taken back in Settings, and that removes what was shared.
CREATE TABLE sharing (
  player_id TEXT PRIMARY KEY,
  share INTEGER NOT NULL,
  asked_at INTEGER NOT NULL
);

-- The full transcript of every turn played while a player's sharing is on: what they typed, the passage, and the game's own
-- record of the turn. A run's last 30 turns are in runs; this keeps all of them.
CREATE TABLE shared_turns (
  run_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  seed TEXT NOT NULL,
  diff TEXT NOT NULL,
  mode TEXT NOT NULL,
  models TEXT NOT NULL,
  arcane REAL NOT NULL DEFAULT 0,
  turn TEXT NOT NULL,
  PRIMARY KEY (run_id, n)
);
CREATE INDEX shared_turns_player ON shared_turns (player_id);

-- What a player wrote under Report a problem, with the run and turn it was sent from.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  run_id TEXT,
  n INTEGER,
  at INTEGER NOT NULL,
  note TEXT NOT NULL
);
CREATE INDEX reports_player ON reports (player_id);
