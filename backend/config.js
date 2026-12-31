// The numbers and choices of the server code, in one place.

// Which model does each job. null means the one Isekai Zero suggests at the time (ai.models().default).
// To pin a job to a model, write its id here, exactly as ai.models() lists it.
export const MODELS = { read: null, direct: null, write: null, check: null };

// The most each job may write back. Players pay for what is written, so these are kept as low as the job allows.
export const MAX_TOKENS = { read: 900, direct: 1000, write: 1100, check: 600 };

// How long the suggested model is remembered before it is asked for again, in seconds.
export const MODEL_SECONDS = 3600;
