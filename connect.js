// The player's own connection: a service, their key, and a model for each job.
// Everything here speaks the OpenAI chat format, which OpenRouter, Tencent and nearly every local model server share.
// The key stays in memory, or in this browser if the player ticks the box. It never goes in a save, a log or an error.
const Connect = (() => {
  const REGIONS = { intl: ["Singapore", "https://tokenhub-intl.tencentcloudmaas.com/v1"], us: ["United States", "https://tokenhub-us.tencentcloudmaas.tech/v1"], cn: ["Mainland China", "https://tokenhub.tencentcloudmaas.com/v1"] };
  const SERVICES = {
    openrouter: { name: "OpenRouter", key: true, at: () => "https://openrouter.ai/api/v1" },
    tencent: { name: "Tencent TokenHub", key: true, at: () => (REGIONS[conf.region] || REGIONS.intl)[1] },
    own: { name: "your own address", key: false, at: () => address(conf.url) },
  };
  // The four jobs. Reading is small and runs every turn, planning runs when somewhere new opens, writing is the story,
  // and checking keeps the record of what the story said.
  const ROOM = { read: 1500, direct: 3000, write: 3500, check: 1200 }, THINKING = 6000;   // the longest answer each may give, in tokens
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const put = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch {} };
  const blank = () => ({ via: "", region: "intl", url: "", models: { write: "", read: "", direct: "", check: "" }, think: false, keep: false, lite: false, strict: false });
  const inside = typeof window !== "undefined" && !!window.claude?.use;       // on claude.ai a page can't call anything outside
  let conf = { ...blank(), ...get("coffin-link") }, keys = (conf.keep && get("coffin-keys")) || {};
  const plain = new Set(), lists = {};   // models that turned the extra settings down, and the model lists already fetched

  function address(s) {
    s = String(s || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/i, ""); if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i.test(s) ? "http://" : "https://") + s;
    try { return new URL(s).pathname === "/" ? s + "/v1" : s; } catch { return ""; }
  }
  const service = () => SERVICES[conf.via], key = () => keys[conf.via] || "", modelFor = job => (!conf.lite && conf.models[job]) || (!conf.lite && job === "check" && conf.models.read) || conf.models.write;   // lite mode keeps to one model
  const missing = () => !service() ? "service" : !service().at() ? "address" : service().key && !key() ? "key" : !conf.models.write ? "model" : "";

  // ---------- what went wrong, in words ----------
  const oops = (code, message, more) => Object.assign(new Error(message), { code }, more);
  function said(body) { const e = body?.error ?? body, m = typeof e === "string" ? e : e?.metadata?.raw && typeof e.metadata.raw === "string" ? e.metadata.raw : e?.message || ""; return hide(String(m).replace(/\s+/g, " ").trim()).slice(0, 180); }
  const DAILY = /per[- ]day|daily/i;
  const hide = s => key() ? s.split(key()).join("(your key)") : s;
  function wrong(status, body, model) {
    const who = service().name, Who = who[0].toUpperCase() + who.slice(1), why = said(body), more = why ? ` It said: ${why}${/[.!?]$/.test(why) ? "" : "."}` : "";
    if (status === 401) return oops("key", key() ? `${Who} didn't accept that key.` : `${Who} asks for a key. Open Menu, then Connection, and paste it.`);
    if (status === 402) return oops("credit", conf.via === "tencent" ? `Tencent says that account is out of quota, or ${model} isn't switched on in its console.` : `${Who} says there isn't enough credit on that account.`);
    if (status === 403) return oops("refused", `${Who} turned that down.${more}`);
    if (status === 404 && /data policy|privacy/i.test(why)) return oops("privacy", `Your OpenRouter privacy settings block ${model}. Its host may keep or train on what you send. You can allow that at openrouter.ai/settings/privacy, or pick another model.`);
    if (status === 404) return oops("model", `${Who} has no model called ${model}.${more}`);
    if (status === 429 && DAILY.test(why)) return oops("rate_limited", "That's all the free calls OpenRouter gives this account today. Your run is saved. Come back tomorrow, or pick a paid model.");
    if (status === 429 && /:free$/.test(model)) return oops("rate_limited", `${model} is busy, which happens a lot with free models. Try again in a minute, or pick another one.`);
    if (status === 429) return oops("rate_limited", `${Who} is getting too many requests right now. Wait a moment and send it again.`);
    if (status === 408 || status >= 500) return oops("down", `${model} isn't answering right now.${more}`);
    return oops("request", `${Who} couldn't take that request.${more}`);
  }
  // Some places that can show a page won't let it call out: the preview in a chat app, and the plain HTML viewer on Android.
  let reached = false;                   // the service has answered something since the page opened
  const where = () => { try { return window.top !== window ? "a preview" : /; wv\)/.test(navigator.userAgent) ? "an app's built-in viewer" : ""; } catch { return "a preview"; } };
  const unreachable = () => oops("unreachable", conf.via === "own" ? `Nothing answered at ${service().at()}. Check that it's running, and that it accepts calls from a web page (CORS).`
    : conf.via === "tencent" ? "Tencent didn't answer. It doesn't seem to accept calls from a web page, so it needs the native app. OpenRouter has some of Tencent's models too."
    : reached ? "OpenRouter answered before, but this call was stopped on the way. An ad blocker, a VPN or a private DNS setting can do that. Turn it off and try again."
    : typeof navigator !== "undefined" && navigator.onLine === false ? "This device is offline."
    : `The game can't reach the internet from here.${where() ? ` It's open in ${where()}, which blocks it.` : ""} Open the file in Chrome itself: go to your Files app, then Downloads, hold down on drifting-coffin.html, and choose Open with, then Chrome.`);

  // ---------- one call ----------
  function extras(job, model, json) {    // nice to have. A service that turns one down gets asked again without them.
    const think = conf.think && job === "write", out = json ? { response_format: { type: "json_object" } } : {};
    if (conf.via === "openrouter") { if (!lists[service().at()]?.find(m => m.id === model)?.must) out.reasoning = { enabled: think }; }
    else out.stream_options = { include_usage: true };
    if (conf.via === "tencent") out.thinking = { type: think ? "enabled" : "disabled" };
    return out;
  }
  const tidy = s => (s.includes("</think>") ? s.slice(s.lastIndexOf("</think>") + 8) : s.replace(/^\s*<think>[\s\S]*$/, "")).trimStart();   // a local model may think out loud
  const words = c => typeof c === "string" ? c : Array.isArray(c) ? c.map(p => p?.text || "").join("") : "";
  const nap = (ms, signal) => new Promise(ok => { const t = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(t); ok(); }, { once: true }); });

  async function ask(job, messages, { signal, onText, onSpend, json } = {}, again = 0) {
    const model = modelFor(job), at = service().at(), id = at + " " + model, bare = plain.has(id), stop = new AbortController();
    const thinks = (conf.think && job === "write") || lists[at]?.find(m => m.id === model)?.must || bare || conf.via === "own";
    const body = { model, messages, stream: true, ...(bare && conf.via === "own" ? {} : { max_tokens: ROOM[job] + (thinks ? THINKING : 0) }), ...(bare ? {} : extras(job, model, json)) };
    const headers = { "Content-Type": "application/json" }; if (key()) headers.Authorization = "Bearer " + key();
    let raw = "", late = false, timer = 0, end = "", use = null, heard = false;
    const beat = () => { clearTimeout(timer); timer = setTimeout(() => { late = true; stop.abort(); }, conf.via === "own" && !heard ? 300000 : 120000); };
    const halt = () => stop.abort(); signal?.addEventListener("abort", halt, { once: true }); if (signal?.aborted) halt();
    const take = c => {
      if (c?.error) throw wrong(+(c.error.code || c.error.status) || 500, c, model);
      if (c?.usage) use = c.usage;
      const o = c?.choices?.[0]; if (!o) return; if (o.finish_reason) end = o.finish_reason;
      const add = words(o.delta?.content ?? o.message?.content); if (add) { raw += add; const t = tidy(raw); if (t) onText?.(t); }
    };
    try {
      beat();
      const res = await fetch(at + "/chat/completions", { method: "POST", headers, body: JSON.stringify(body), signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer" });
      reached = true;
      if (!res.ok) {
        const err = await res.json().catch(() => null), why = said(err);
        if (!bare && (res.status === 400 || res.status === 422 || (res.status === 404 && /parameter|support/i.test(why)))) {
          plain.add(id); try { return await ask(job, messages, { signal, onText, onSpend, json }, again); } catch (e) { if (e.code !== "cancelled") plain.delete(id); throw e; }
        }
        const wait = Math.min(+res.headers.get("retry-after") || 3, 11);
        if (res.status === 429 && !again && wait <= 10 && !DAILY.test(why)) { clearTimeout(timer); await nap(wait * 1000, signal); if (!signal?.aborted) return ask(job, messages, { signal, onText, onSpend, json }, 1); throw oops("cancelled", "Stopped.", { text: "" }); }
        throw wrong(res.status, err, model);
      }
      if (/application\/json/i.test(res.headers.get("content-type") || "") || !res.body) take(await res.json());
      else {
        const r = res.body.getReader(), d = new TextDecoder(); let held = "", over = false;
        const lines = () => { const all = held.split(/\r?\n/); held = all.pop(); for (const l of all) { if (!l.startsWith("data:")) continue; const s = l.slice(5).trim(); if (s === "[DONE]") { over = true; return; } let c; try { c = JSON.parse(s); } catch { continue; } take(c); } };
        while (!over) { const { done, value } = await r.read(); heard = true; beat(); held += done ? d.decode() + "\n" : d.decode(value, { stream: true }); lines(); if (done) break; }
        r.cancel().catch(() => {});
      }
    } catch (e) {
      if (signal?.aborted) throw oops("cancelled", "Stopped.", { text: tidy(raw) });
      if (late) throw oops("down", `${model} went quiet, so the game stopped waiting.`);
      if (e.code && typeof e.code === "string") throw e;
      throw heard ? oops("down", "The connection dropped partway through.") : unreachable();
    } finally { clearTimeout(timer); signal?.removeEventListener("abort", halt); }
    if (use) onSpend?.({ calls: 1, in: +use.prompt_tokens || 0, out: +use.completion_tokens || 0, cost: typeof use.cost === "number" ? use.cost : worth(at, model, use) }); else onSpend?.({ calls: 1, in: 0, out: 0, cost: null });
    const text = tidy(raw).trim();
    if (!text) throw end === "length" ? oops("empty", `${model} used up its whole answer thinking. Pick a model that doesn't have to think first.`) : end === "content_filter" ? oops("refused", `${model} wouldn't write this one.`) : oops("empty", `${model} sent back nothing.`);
    return text;
  }
  const worth = (at, model, u) => { const m = lists[at]?.find(m => m.id === model); return m && m.in !== null ? ((+u.prompt_tokens || 0) * m.in + (+u.completion_tokens || 0) * m.out) / 1e6 : null; };
  const talk = p => [{ role: "system", content: p.system }, { role: "user", content: p.user }];
  function dig(s) {                      // the JSON in an answer, with or without wrapping
    const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a < 0 || b < a) throw oops("invalid_json", "That wasn't JSON.");
    const t = s.slice(a, b + 1); try { return JSON.parse(t); } catch {} try { return JSON.parse(t.replace(/,\s*([}\]])/g, "$1")); } catch { throw oops("invalid_json", "That wasn't JSON."); }
  }

  return {
    SERVICES, REGIONS, inside, address,
    get conf() { return structuredClone(conf); },
    get hasKey() { return !!key(); },
    get missing() { return missing(); },
    get picked() { return !inside && !!conf.via; },
    get on() { return !inside && !missing(); },
    // Everything on the form at once. A key that's left out stays as it was, and an empty one is forgotten.
    set(next, newKey) {
      conf = { ...conf, ...next, models: { ...conf.models, ...next.models } };
      if (newKey !== undefined && conf.via) { const k = String(newKey).trim(); if (k) keys[conf.via] = k; else delete keys[conf.via]; }
      put("coffin-link", conf); put("coffin-keys", conf.keep && Object.keys(keys).length ? keys : null);
    },
    forget() { keys = {}; put("coffin-keys", null); },
    drop() { conf = { ...conf, via: "" }; put("coffin-link", conf); },
    badKey: k => !!k && !/^[\x21-\x7e]+$/.test(k.trim()),
    write: (p, o) => ask("write", talk(p), o),
    async json(job, p, o = {}) {
      const m = talk(p), text = await ask(job, m, { ...o, json: true });
      try { return dig(text); } catch {}
      return dig(await ask(job, [...m, { role: "assistant", content: text.slice(0, 2000) }, { role: "user", content: "That wasn't valid JSON. Send the same answer again as one JSON object and nothing else." }], { ...o, json: true }));
    },
    // The models a service has, with what they cost per million tokens where it says.
    async models() {
      const at = service()?.at(); if (!at) return []; if (lists[at]) return lists[at];
      let res; try { res = await fetch(at + "/models", { headers: key() ? { Authorization: "Bearer " + key() } : {}, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) }); } catch { throw unreachable(); }
      reached = true; const body = await res.json().catch(() => null); if (!res.ok) throw wrong(res.status, body, "that");
      const price = v => v === undefined || v === null || !(+v >= 0) ? null : +v * 1e6;
      return lists[at] = (body?.data || body?.models || []).filter(m => (m.id || m.name) && !/:batch$/.test(m.id || "") && (!m.status || m.status === "online") && (!m.architecture?.output_modalities || m.architecture.output_modalities.includes("text")))
        .map(m => ({ id: String(m.id || m.name), name: String(m.name || m.id), size: +m.context_length || 0, in: price(m.pricing?.prompt), out: price(m.pricing?.completion), must: !!(m.reasoning?.mandatory ?? m.mandatory) }));
    },
    // Whether the service can be reached and takes the key, before any model is asked. Only OpenRouter has a way to ask.
    async check() {
      if (conf.via !== "openrouter") return null;
      let res; try { res = await fetch(service().at() + "/key", { headers: { Authorization: "Bearer " + key() }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) }); } catch { throw unreachable(); }
      reached = true; const body = await res.json().catch(() => null); if (!res.ok) throw wrong(res.status, body, "that");
      const d = body?.data || {}; return { left: typeof d.limit_remaining === "number" ? d.limit_remaining : null, unpaid: d.is_free_tier === true };
    },
    // A real call for one job, shaped like the ones the game makes.
    async test(job, onText) {
      const from = performance.now(); let spent = null; const o = { onText, onSpend: s => { spent = s; } };
      const text = job === "write" ? await ask("write", talk({ system: "You are the security terminal of the Acheron-IV, a freighter in trouble. You speak in short, dry lines.", user: "Confirm the link is up. One sentence, under 15 words." }), o)
        : await this.json(job, { system: 'You turn what a player types into JSON. Answer with one JSON object and nothing else: {"do": one word for the action, "at": what they do it to}', user: "I look over the desk." }, o);
      if (job !== "write" && typeof text.do !== "string") throw oops("invalid_json", "It answered, but not in the shape the game needs.");
      return { text: job === "write" ? text : "", ms: performance.now() - from, spent };
    },
    modelFor,
  };
})();
if (typeof module !== "undefined") module.exports = Connect;
