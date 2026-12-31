// The page's side of the game on Isekai Zero. It holds no rules, no ship and no prompts: it sends what the player typed
// to the server and shows what comes back. The page was written against this same small set of calls, so nothing else changes.
const Engine = (() => {
  let moves = 0, spent = null, share = null;
  const keep = s => { if (typeof s.moves === "number") moves = s.moves; if (s.spent !== undefined) spent = s.spent; if (typeof s.share === "boolean") share = s.share; return s; };
  const sorry = e => {
    if (e?.code === "refused") return e.message;
    if (e?.code === "no_balance") return "You're out of Arcane, so the game can't ask a model. Nothing was played.";
    if (e?.code === "allowance_needed") return "The game needs an allowance to ask a model. Nothing was played.";
    if (e?.code === "dev_arcane_empty") return "The testing credits are used up for now, so the game can't ask a model. Nothing was played. Try again later.";
    if (e?.code === "not_signed_in") return "Sign in to play.";
    return "The server didn't answer. Nothing was played. Try again in a moment.";
  };
  // Nobody plays without signing in: the run is kept for the player. In test mode the creator's testing credits pay for the models.
  function gate() {
    return new Promise(() => {
      const box = document.createElement("div"); box.id = "gate";
      box.style.cssText = "position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:18px;padding:28px;background:#0b0f10;color:#d8e2df;text-align:center;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif";
      const h = document.createElement("h1"); h.textContent = "Drifting Coffin"; h.style.cssText = "margin:0;font:400 34px/1.1 'Saira Stencil One',system-ui,sans-serif;letter-spacing:.06em";
      const p = document.createElement("p"); p.style.cssText = "margin:0 auto;max-width:30em"; p.textContent = "Sign in with your Isekai Zero account to play. Your run is kept for you, so you can pick it up on any device.";
      const q = document.createElement("p"); q.style.cssText = "margin:0 auto;max-width:30em;opacity:.75;font-size:14px"; q.textContent = "The game is in test mode. Every turn asks one of Isekai Zero's AI models, and for now the creator's testing credits pay for that, not your Arcane. The terms are on the next screen.";
      const b = document.createElement("button"); b.type = "button"; b.textContent = "Sign in"; b.style.cssText = "justify-self:center;padding:12px 28px;font:inherit;font-weight:700;color:#0b0f10;background:#8fd0c2;border:0;border-radius:4px;cursor:pointer";
      b.addEventListener("click", () => isekai.player.signIn());
      box.append(h, p, q, b); document.body.append(box);
    });
  }
  // Alpha testing. The game is in test mode, and playing it means the creator can read the runs. The box opens with the
  // game until the player accepts, and there is no playing without it: the other button leaves. On release this box goes.
  const sheet = (id, label) => { const box = document.createElement("div"); box.id = id; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", label);
    box.style.cssText = "position:fixed;inset:0;z-index:98;display:grid;align-content:safe center;justify-content:center;gap:14px;padding:22px;background:#0b0f10;color:#d8e2df;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif;overflow:auto"; return box; };
  const head = (id, text) => { const h = document.createElement("h1"); h.id = id; h.textContent = text; h.style.cssText = "margin:0;font:400 28px/1.15 'Saira Stencil One',system-ui,sans-serif;letter-spacing:.05em;color:#B8D98A"; return h; };
  const para = t => { const e = document.createElement("p"); e.style.cssText = "margin:0;max-width:32em"; e.textContent = t; return e; };
  // Leaving. A page can't close its own tab, so this covers the game and stays there. Nothing behind it can be reached.
  function left(removed) {
    return new Promise(() => {
      document.getElementById("alpha")?.remove();
      const box = sheet("left", "left-h"); box.style.zIndex = 100;
      for (const e of document.body.children) e.inert = true;
      box.append(head("left-h", "You've left the test"), para(removed ? "Sharing is off and what you shared has been removed. Your run is kept." : "Nothing was shared."), para("You can close this tab. To play, open the game again and accept."));
      document.body.append(box); box.tabIndex = -1; box.focus();
    });
  }
  function alpha() {
    return new Promise(done => {
      const box = sheet("alpha", "alpha-h");
      const small = para("What gets shared: what you type, the story the game writes back, the game's own record of each turn, the models you picked and what a turn cost. Nothing else from your account. You can stop in Settings at any time. That removes what was shared and closes the game."); small.style.cssText += ";font-size:14px;opacity:.75";
      const row = document.createElement("div"); row.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin-top:4px";
      const btn = (text, main, go) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.style.cssText = "min-height:46px;padding:10px 22px;font:inherit;font-weight:700;border-radius:3px;cursor:pointer;" + (main ? "color:#0b0f10;background:#E2EB9A;border:0" : "color:#E2EB9A;background:none;border:1px solid #E2EB9A"); b.addEventListener("click", go); return b; };
      const say = para(""); say.setAttribute("aria-live", "polite"); say.style.color = "#E4AD52";
      const yes = btn("Accept and play", true, async () => {
        yes.disabled = true; say.textContent = "";
        try { share = (await isekai.server.call("consent", { share: true })).share; } catch { share = null; }
        if (share === true) { box.remove(); done(); } else { yes.disabled = false; say.textContent = "That couldn't be saved. Try again in a moment."; }
      });
      row.append(yes, btn("Exit", false, () => left(false)));
      const list = items => { const ul = document.createElement("ul"); ul.style.cssText = "margin:0;padding-left:1.2em;max-width:32em;display:grid;gap:8px"; for (const t of items) { const li = document.createElement("li"); li.append(t); ul.append(li); } return ul; };
      const sub = t => { const h = document.createElement("h2"); h.textContent = t; h.style.cssText = "margin:6px 0 0;font:700 14px/1.4 'B612 Mono',ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:#B8D98A"; return h; };
      const changes = document.createElement("span"), link = document.createElement("a"); link.href = "writeup.html#changes"; link.textContent = "the list of changes"; link.style.color = "#E2EB9A";
      changes.append("Changes can be made before they're written down. Most get written up, at the creator's leisure, in ", link, ".");
      row.style.cssText += ";position:sticky;bottom:-22px;margin:0 -22px -22px;padding:12px 22px 22px;background:#0b0f10;border-top:1px solid #2B3A2E";
      box.append(head("alpha-h", "Test mode"),
        para("Drifting Coffin is in open testing. While it is, your turns are paid for out of the creator's own testing credits, not your Arcane."),
        para("This isn't offered as a right. It's a friendly, well-meant gift that's meant to be good for both sides: you get to play, and the creator gets to see how the game holds up."),
        list(["It can change at any time. It may be open only until the day's testing credits are used up.", "It can be closed if people deliberately abuse the good nature and honesty of the arrangement.", "The creator can turn it on and off at will.", "If it's turned off, the front page will always be changed to say so, plainly and honestly."]),
        sub("It's an alpha"),
        list(["The game is always being evaluated and fixed. That can mean losing saved data.", changes, "The creator has complete creative control.", "The app has a block feature, and it can be used to block disruptive players completely.", "The creator vows to keep a diplomatic, respectful approach. They are not obligated or willing to tolerate disrespect, passive aggression or rudeness merely because they offered something.", "The creator is a human being and a hobbyist first, with no obligation to keep up a public face or kowtow to other people's disrespect."]),
        sub("Your runs are shared"),
        para("In return, your runs are shared with the creator. Reading them is how the bugs get found and fixed. If that isn't for you, exit."), small, say, row);
      document.body.append(box); yes.focus();
    });
  }
  return {
    tools: false,                      // the ship's layout stays on the server, so there is no Ship screen here
    get run() { return spent ? { spent: { calls: spent.calls, arcane: spent.arcane } } : null; },
    account: () => isekai.player.menu(),
    async open() {
      const { player } = await isekai.player.get();
      if (!player) await gate();
      const s = keep(await isekai.server.call("open", {}));
      if (s.share !== true) await alpha();   // every time the game opens, until it's accepted
      return s;
    },
    get share() { return share; },
    // The save slots and the Chief's log. Saving may write a log entry first, which is a call to a model.
    async slots() { try { return (await isekai.server.call("slots", {})).slots; } catch { return null; } },
    async save(slot) { try { return keep(await isekai.server.call("saveSlot", { slot })); } catch (e) { return { error: sorry(e) }; } },
    async load(slot) { try { return keep(await isekai.server.call("loadSlot", { slot })); } catch (e) { return { error: sorry(e) }; } },
    async entries() { try { return (await isekai.server.call("entries", {})).entries; } catch { return null; } },
    // Stopping in Settings: what was shared is removed, and the game closes.
    async leave() { share = (await isekai.server.call("consent", { share: false })).share; return left(true); },
    async report(text) { try { return await isekai.server.call("report", { text }); } catch (e) { return { error: sorry(e) }; } },
    async begin({ seed, diff, into } = {}) {
      try { return keep(await isekai.server.call("begin", { seed, diff, into })); }
      catch (e) { return { errors: [sorry(e)] }; }
    },
    // on.status(text), on.view(view), on.text(the whole passage so far), on.checked(entry)
    async turn(text, on, signal) {
      const stream = isekai.server.stream("turn", { text, n: moves });
      const stop = () => stream.cancel(); signal?.addEventListener("abort", stop, { once: true });
      let out = "", rest = "";
      try {
        for await (const piece of stream) {
          rest += piece; const lines = rest.split("\n"); rest = lines.pop();
          for (const line of lines) {
            if (!line) continue; let m; try { m = JSON.parse(line); } catch { continue; }
            if (m.again) out = "";
            if (m.s) on.status(m.s);
            if (m.v) on.view(m.v);
            if (m.t) { out += m.t; on.text(out); }
          }
        }
        const r = keep(await stream.result);
        on.view(r.view); if (r.entry.events) on.checked?.(r.entry);
        return { entry: r.entry, note: r.note || "" };
      } catch (e) {
        if (signal?.aborted || e?.code === "cancelled") throw Object.assign(new Error("Stopped."), { code: "cancelled" });
        throw new Error(sorry(e));
      } finally { signal?.removeEventListener("abort", stop); }
    },
  };
})();
