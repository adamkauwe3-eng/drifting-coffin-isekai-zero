// On Isekai Zero the game reaches a model through the platform, on the server. There is nothing for a player to connect,
// so this stands in for the standalone copy's connection code and tells the page that a model is always there.
const Connect = new Proxy({ inside: true, on: true, picked: false, hasKey: false, missing: "", conf: { lite: false, strict: false, via: "", models: {} }, SERVICES: {} }, { get: (t, k) => (k in t ? t[k] : () => null) });
