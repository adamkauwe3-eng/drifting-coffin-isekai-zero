// On Isekai Zero the game reaches a model through the platform, on the server, so there is no key or address to set up.
// What a player does choose is here: how the game is played (Max, Lite or Bare), which of Isekai Zero's models does each
// job, and whether the writer thinks first. The server keeps the choice and checks it. This stands in for the standalone copy's connection code.
const Connect = (() => {
  const JOBS = [["write", "Writer", "Writes the story. This is the one you'll notice."], ["read", "Reader", "Turns what you type into a move and grades what you know. Runs every turn."], ["direct", "Planner", "Decides what a new place is. Runs when you reach one."], ["check", "Checker", "Goes over each passage and keeps track of what's in the room. Runs every turn. A cheap one is fine."]];
  const MODES = [["max", "Max", "Four jobs, each in a call of its own and on its own model: one reads your move, one plans new places, one writes, one keeps the record. Three or four calls a turn. The most careful, and you can put a cheap model on the small jobs."],
    ["lite", "Lite", "Two calls a turn. One model reads your move. The other plans a new place, writes the story and keeps the record in a single answer. The full story in fewer calls."],
    ["bare", "Bare", "One call a turn on one model. Your moves are still read and graded, and the ship and the fights play the same. The story is a few plain lines, and nothing is added to the rooms beyond what the game placed."]];
  const SHOWN = { max: ["write", "read", "direct", "check"], lite: ["write", "read"], bare: ["read"] }, NAMED = { lite: { write: "Writer, planner and record" }, bare: { read: "Model" } };
  const me = { inside: true, on: true, picked: false, hasKey: false, missing: "", conf: { mode: "lite", lite: false, strict: false, think: false, via: "", models: {} }, SERVICES: {} };
  let list = null, def = "", picks = {}, box = null;
  const $ = id => document.getElementById(id), name = id => list?.find(m => m.id === id)?.name || id;
  const price = n => n == null ? "?" : n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  const say = (text, bad) => { const p = $("iz-say"); if (p) { p.textContent = text; p.style.color = bad ? "var(--red)" : ""; } };
  const take = set => { me.conf.mode = set.mode; me.conf.lite = set.mode === "bare"; me.conf.think = set.think; me.conf.models = set.models; me.conf.locked = !!set.locked; };
  async function load() { const o = await isekai.server.call("options", {}); list = o.models; def = o.default; picks = o.picks || {}; take(o.set); }

  // What the menu button says under "Models".
  me.label = () => { const j = me.conf.mode === "bare" ? "read" : "write"; return !list ? "Isekai Zero" : name(me.conf.models[j] || picks[j] || def) + ", " + MODES.find(m => m[0] === me.conf.mode)[1]; };
  // Saves a change on the server. A choice the server won't take is put back.
  me.set = async patch => {
    const send = {}; for (const k of ["mode", "think", "models"]) if (k in patch) send[k] = patch[k];
    if (!Object.keys(send).length) return;
    try { take((await isekai.server.call("choose", send)).set); say("Saved. It counts from your next move."); }
    catch (e) { say(e?.code === "refused" ? e.message : "That couldn't be saved. Try again in a moment.", true); try { await load(); } catch {} }
    fill(); window.linkNow?.();
  };

  function build() {
    box = document.createElement("div"); box.id = "iz"; box.style.display = "contents";
    const how = document.createElement("fieldset"); how.setAttribute("role", "radiogroup"); how.id = "iz-mode";
    const lg = document.createElement("legend"); lg.textContent = "How it's played"; how.append(lg);
    for (const [id, title, about] of MODES) {
      const l = document.createElement("label"); l.className = "choice";
      const r = document.createElement("input"); r.type = "radio"; r.name = "iz-mode"; r.value = id; r.id = "iz-m-" + id;
      const sp = document.createElement("span"), b = document.createElement("b"); b.textContent = title; sp.append(b, about);
      r.addEventListener("change", e => { e.stopPropagation(); if (r.checked) me.set({ mode: id }); });
      l.append(r, sp); how.append(l);
    }
    box.append(how);
    for (const [j, title, about] of JOBS) {
      const d = document.createElement("div"); d.className = "field"; d.id = "iz-f-" + j;
      const l = document.createElement("label"); l.htmlFor = "iz-" + j; l.textContent = title;
      const s = document.createElement("select"); s.className = "box"; s.id = "iz-" + j;
      const m = document.createElement("small"); m.textContent = about;
      s.addEventListener("change", e => { e.stopPropagation(); me.set({ models: { [j]: s.value } }); });
      d.append(l, s, m); box.append(d);
    }
    const f = document.createElement("fieldset"); f.id = "iz-f-think";
    f.innerHTML = '<label class="choice"><input type="checkbox" id="iz-think"><span><b>Let the writer think first</b>Slower, and you pay for the thinking. Off, every job is told not to think where its model allows.</span></label>';
    const note = document.createElement("small"); note.id = "iz-note"; note.textContent = "Prices are Arcane for a million tokens the model reads and writes. A turn of Max or Lite reads about 12,000 to 14,000 tokens and writes about 500. Bare reads about 6,000 and writes about 100.";
    const p = document.createElement("p"); p.id = "iz-say"; p.setAttribute("aria-live", "polite");
    box.append(f, note, p);
    $("link-form").before(box);
    $("iz-think").addEventListener("change", e => { e.stopPropagation(); me.set({ think: e.target.checked }); });
    $("l-strict").closest("fieldset").hidden = true;      // the standalone copy's Lite and Strict boxes
  }
  function fill() {
    if (!box || !list) return;
    const mode = me.conf.mode, shown = SHOWN[mode];
    for (const [id] of MODES) $("iz-m-" + id).checked = id === mode;
    for (const [j, title] of JOBS) {
      const s = $("iz-" + j), own = picks[j] || def;
      s.replaceChildren(new Option(`The game's pick: ${name(own)}`, ""), ...list.map(m => new Option(`${m.name} · ${price(m.in)} read, ${price(m.out)} written`, m.id)));
      s.value = list.some(m => m.id === me.conf.models[j]) ? me.conf.models[j] : "";
      $("iz-f-" + j).hidden = !shown.includes(j);
      $("iz-f-" + j).querySelector("label").textContent = NAMED[mode]?.[j] || title;
    }
    $("iz-f-think").hidden = mode === "bare"; $("iz-think").checked = me.conf.think;
    // Open testing: the server fixes these for everyone, so they're shown and can't be changed.
    for (const el of box.querySelectorAll("input,select")) el.disabled = me.conf.locked;
    if (me.conf.locked) say("These are fixed for this round of testing, the same for every player.");
  }
  // Called when the Models page opens.
  me.show = async () => {
    if (!box) build();
    if (!list) { say("Getting the list of models…"); try { await load(); say(""); } catch { return say("The list of models didn't arrive. Close this page and open it again.", true); } }
    fill(); window.linkNow?.();
  };
  // Anything else the standalone page asks of its connection has no meaning here and answers nothing.
  return new Proxy(me, { get: (t, k) => (k in t ? t[k] : () => null) });
})();
