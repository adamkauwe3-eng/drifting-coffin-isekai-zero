// The numbers and choices of the server code, in one place.

// Which model does each job when the player hasn't picked one. null means the one Isekai Zero suggests at the time (ai.models().default).
// To pin a job to a model, write its id here, exactly as ai.models() lists it.
export const MODELS = { read: null, direct: null, write: null, check: null };

// The most each job may write back. Players pay for what is written, so these are kept as low as the job allows.
export const MAX_TOKENS = { read: 900, direct: 1000, write: 1100, check: 600, log: 800 };

// How long the suggested model is remembered before it is asked for again, in seconds.
export const MODEL_SECONDS = 3600;

// Extra room in an answer for a model that can't be told not to think, or for a writer the player asked to think first.
// Thinking counts toward the most a call may write.
export const THINK_ROOM = 3000;

// Extra room in the writer's answer in Lite, where it also carries the plan for a new place and the record.
export const FOLD_ROOM = 800;

// How a new player's game is played until they choose: "max", "lite" or "bare".
export const MODE = "lite";

// Open testing: every player gets the same settings and can't change them, so nobody runs up the test budget on a dearer model.
// mode and think are what everyone plays on, and every job runs on the game's pick above. Write null to give players the choice back;
// what each of them chose before is still saved and comes back as it was.
// (The tests of the full settings run with COFFIN_UNLOCK set. The platform never sets it.)
export const LOCK = globalThis.process?.env?.COFFIN_UNLOCK ? null : { mode: "lite", think: true };
