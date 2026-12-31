// The page's side of the game on Isekai Zero. It holds no rules, no ship and no prompts: it sends what the player typed
// to the server and shows what comes back. The page was written against this same small set of calls, so nothing else changes.
const Engine = (() => {
  let moves = 0, spent = null, share = null;
  const keep = s => { if (typeof s.moves === "number") moves = s.moves; if (s.spent !== undefined) spent = s.spent; if (typeof s.share === "boolean") share = s.share; return s; };
  const sorry = e => {
    if (e?.code === "refused") return e.message;
    if (e?.code === "no_balance") return "You're out of Arcane, so the game can't ask a model. Nothing was played.";
    if (e?.code === "allowance_needed") return "The game needs an allowance to ask a model. Nothing was played.";
    if (e?.code === "not_signed_in") return "Sign in to play.";
    return "The server didn't answer. Nothing was played. Try again in a moment.";
  };
  // Nobody plays without signing in: the run is kept for the player, and the player's own Arcane pays for the models.
  function gate() {
    return new Promise(() => {
      const box = document.createElement("div"); box.id = "gate";
      box.style.cssText = "position:fixed;inset:0;z-index:99;display:grid;place-content:center;gap:18px;padding:28px;background:#0b0f10;color:#d8e2df;text-align:center;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif";
      const h = document.createElement("h1"); h.textContent = "Drifting Coffin"; h.style.cssText = "margin:0;font:400 34px/1.1 'Saira Stencil One',system-ui,sans-serif;letter-spacing:.06em";
      const p = document.createElement("p"); p.style.cssText = "margin:0 auto;max-width:30em"; p.textContent = "Sign in with your Isekai Zero account to play. Your run is kept for you, so you can pick it up on any device.";
      const q = document.createElement("p"); q.style.cssText = "margin:0 auto;max-width:30em;opacity:.75;font-size:14px"; q.textContent = "Every turn asks one of Isekai Zero's AI models, and that costs Arcane from your own balance, up to the allowance you give this game. You can see what it has used, and take the allowance back, under Account and Arcane in the menu.";
      const b = document.createElement("button"); b.type = "button"; b.textContent = "Sign in"; b.style.cssText = "justify-self:center;padding:12px 28px;font:inherit;font-weight:700;color:#0b0f10;background:#8fd0c2;border:0;border-radius:4px;cursor:pointer";
      b.addEventListener("click", () => isekai.player.signIn());
      box.append(h, p, q, b); document.body.append(box);
    });
  }
  // Alpha testing. The first time the game opens it asks, in a box nobody can miss, whether the creator may read the
  // player's runs. The answer is kept on the server and can be changed in Settings. On release this box goes.
  function alpha() {
    return new Promise(done => {
      const box = document.createElement("div"); box.id = "alpha"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "alpha-h");
      box.style.cssText = "position:fixed;inset:0;z-index:98;display:grid;place-content:center;gap:16px;padding:26px;background:#0b0f10f2;color:#d8e2df;font:16px/1.5 'Atkinson Hyperlegible',system-ui,sans-serif;overflow:auto";
      const h = document.createElement("h1"); h.id = "alpha-h"; h.textContent = "This is an alpha"; h.style.cssText = "margin:0;font:400 28px/1.15 'Saira Stencil One',system-ui,sans-serif;letter-spacing:.05em;color:#B8D98A";
      const p = t => { const e = document.createElement("p"); e.style.cssText = "margin:0;max-width:32em"; e.textContent = t; return e; };
      const small = p("What gets shared: what you type, the story the game writes back, the game's own record of each turn, the models you picked and what a turn cost. Nothing else from your account. You can change your answer any time in Settings, and a no removes what was shared."); small.style.cssText += ";font-size:14px;opacity:.75";
      const row = document.createElement("div"); row.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin-top:4px";
      const btn = (text, main, yes) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.style.cssText = "min-height:46px;padding:10px 22px;font:inherit;font-weight:700;border-radius:3px;cursor:pointer;" + (main ? "color:#0b0f10;background:#E2EB9A;border:0" : "color:#E2EB9A;background:none;border:1px solid #E2EB9A"); b.addEventListener("click", () => { box.remove(); done(yes); }); return b; };
      const yes = btn("Share my runs", true, true);
      row.append(yes, btn("No thanks", false, false));
      box.append(h, p("Hey. This is an alpha game using an alpha feature."), p("This part is completely optional, but letting me see the transcripts of your runs means we can fix the bugs."), p("On release this box goes away and becomes a small Report a bug option. It won't be a big menu in your face when you start."), small, row);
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
      if (s.share === null) { const yes = await alpha(); try { share = (await isekai.server.call("consent", { share: yes })).share; } catch { share = null; } }   // unanswered if it didn't save, so it's asked again next time
      return s;
    },
    get share() { return share; },
    // The save slots and the Chief's log. Saving may write a log entry first, which is a call to a model.
    async slots() { try { return (await isekai.server.call("slots", {})).slots; } catch { return null; } },
    async save(slot) { try { return keep(await isekai.server.call("saveSlot", { slot })); } catch (e) { return { error: sorry(e) }; } },
    async load(slot) { try { return keep(await isekai.server.call("loadSlot", { slot })); } catch (e) { return { error: sorry(e) }; } },
    async entries() { try { return (await isekai.server.call("entries", {})).entries; } catch { return null; } },
    async consent(yes) { share = (await isekai.server.call("consent", { share: !!yes })).share; return share; },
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
