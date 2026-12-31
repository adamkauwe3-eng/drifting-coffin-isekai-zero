// On Isekai Zero the game reaches a model through the platform, on the server, so there is no key or address to set up.
// What a player does choose is here: which of Isekai Zero's models does each job, Lite mode, and whether the writer thinks
// first. The server keeps the choice and checks it. This stands in for the standalone copy's connection code.
const Connect = (() => {
  const JOBS = [["write", "Writer", "Writes the story. This is the one you'll notice."], ["read", "Reader", "Turns what you type into a move and grades what you know. Runs every turn."], ["direct", "Planner", "Decides what a new place is. Runs when you reach one."], ["check", "Checker", "Goes over each passage and keeps track of what's in the room. Runs every turn. A cheap one is fine."]];
  const me = { inside: true, on: true, picked: false, hasKey: false, missing: "", conf: { lite: false, strict: false, think: false, via: "", models: {} }, SERVICES: {} };
  let list = null, def = "", picks = {}, box = null;
  const $ = id => document.getElementById(id), name = id => list?.find(m => m.id === id)?.name || id;
  const price = n => n == null ? "?" : n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  const say = (text, bad) => { const p = $("iz-say"); if (p) { p.textContent = text; p.style.color = bad ? "var(--red)" : ""; } };
  const take = set => { me.conf.lite = set.lite; me.conf.think = set.think; me.conf.models = set.models; };
  async function load() { const o = await isekai.server.call("options", {}); list = o.models; def = o.default; picks = o.picks || {}; take(o.set); }

  // What the menu button says under "Models".
  me.label = () => !list ? "Isekai Zero" : name(me.conf.models[me.conf.lite ? "read" : "write"] || picks[me.conf.lite ? "read" : "write"] || def) + (me.conf.lite ? ", lite mode" : "");
  // Saves a change on the server. A choice the server won't take is put back.
  me.set = async patch => {
    const send = {}; for (const k of ["lite", "think", "models"]) if (k in patch) send[k] = patch[k];
    if (!Object.keys(send).length) return;
    try { take((await isekai.server.call("choose", send)).set); say("Saved. It counts from your next move."); }
    catch (e) { say(e?.code === "refused" ? e.message : "That couldn't be saved. Try again in a moment.", true); try { await load(); } catch {} }
    fill(); window.linkNow?.();
  };

  function build() {
    box = document.createElement("div"); box.id = "iz"; box.style.display = "contents";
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
    const note = document.createElement("small"); note.id = "iz-note"; note.textContent = "Prices are Arcane for a million tokens the model reads and writes. A full turn reads about 14,000 tokens and writes about 500, over three or four calls.";
    const p = document.createElement("p"); p.id = "iz-say"; p.setAttribute("aria-live", "polite");
    box.append(f, note, p);
    $("link-form").before(box);
    $("iz-think").addEventListener("change", e => { e.stopPropagation(); me.set({ think: e.target.checked }); });
    $("l-strict").closest("label").hidden = true;
  }
  function fill() {
    if (!box || !list) return;
    const lite = me.conf.lite;
    for (const [j, title] of JOBS) {
      const s = $("iz-" + j), own = picks[j] || def;
      s.replaceChildren(new Option(`The game's pick: ${name(own)}`, ""), ...list.map(m => new Option(`${m.name} · ${price(m.in)} read, ${price(m.out)} written`, m.id)));
      s.value = list.some(m => m.id === me.conf.models[j]) ? me.conf.models[j] : "";
      $("iz-f-" + j).hidden = lite && j !== "read";
      if (j === "read") $("iz-f-read").querySelector("label").textContent = lite ? "Model" : title;
    }
    $("iz-f-think").hidden = lite; $("iz-think").checked = me.conf.think; $("l-lite").checked = lite;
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
