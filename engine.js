// Runs the game right here on the page. The model is the player's own connection if they have one (connect.js),
// or Claude when the page is open on claude.ai. With neither, the game still plays in the code's plain wording.
const Engine = (() => {
  const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const newSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  const GONE = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"];
  const NOTE = { rate_limited: "Claude is at its limit for now, so this turn is the code's plain version.", session_expired: "You need to sign in to Claude again. This turn is the code's plain version.", refused: "Claude wouldn't write this one. Here's the code's plain version." };
  let run = null, sample = null, checking = null, hush = false;   // hush: the story is being checked before it's shown   // checking: the last turn's record, still being written
  const ready = window.claude?.use?.("sample").then(f => { sample = f; }, () => {});
  // Lite mode: one small call a turn, on one model. The reader still grades the move and the code still decides it. The same
  // answer carries a line or two of story, and the code's plain wording tells the rest. Nothing is planned, written or checked.
  const LITE = `

ONE MORE FIELD
Nobody writes the story after you this time, so add "say" at the very end of the object. Fill in everything else first, exactly as described above, and don't let this change how you grade.
say: one or two short sentences, under 40 words in all, second person and present tense, that show the player doing it. If the move has later parts under then, show only the first part. The game prints what came of it right after yours, so stop before the result: never say that anything was hit, missed, hurt, killed, opened, found or taken, and never say where they end up. Never bring in an enemy, a person, a sound or a thing that isn't in STATE or LAST TURNS. There are two exceptions.
  When "what" is filled in, and "effect" and "made" are both "", the game has no rule for it, so say what comes of it too. Keep it small and ordinary.
  When they talk to somebody STATE lists as here, give that person's answer in quotation marks, a line or two, in character. They don't agree to anything, hand anything over or give anything away.`;
  function lite(model, typed) {
    let raw = null, known = "", t = null;
    return {
      read: async p => { known = p.user.split(typed).join(" ").toLowerCase() || " "; return raw = await model.read({ system: p.system + LITE, user: p.user }); },
      decided: x => { t = x; },
      write: p => {
        if (!known) return model.write(p);          // an OOC question is one call by itself
        // The line can't hand out anything the game counts, or describe using something the code says isn't there.
        const real = known + " " + t.events.join(" ").toLowerCase(), said = typeof raw?.say === "string" ? raw.say.replace(/\s+/g, " ").trim().slice(0, 420) : "";
        const have = w => real.includes(w.replace(/s$/, "")) || (/^(gun|ammo|ammunition|bullet)s?$/.test(w) && /pistol|rifle|shotgun|\bgun/.test(real));
        const fits = s => !(s.toLowerCase().match(/[a-z]+/g) || []).some((w, i, l) => Game.counted(l.slice(Math.max(0, i - 2), i + 1).join(" ")) && !have(w));
        const line = t.events.some(e => e.startsWith("There's no ")) ? "" : (said.match(/[^.!?]+[.!?]+["\u201d]?/g) || []).map(s => s.trim()).filter(fits).slice(0, 4).join(" ");
        return [line, ...t.events].filter(Boolean).join(" ");
      },
    };
  }
  const save = () => store("coffin-run", JSON.stringify(run));
  const state = () => ({ view: Story.view(run), log: run.log });

  return {
    tools: true,                       // the Ship tab with its seeds, tests and parts list
    get run() { return run; },
    async open(kept) {
      let old = kept;
      if (old?.v !== 8) { try { old = JSON.parse(load("coffin-run")); } catch { old = null; } }
      if (old?.v === 8 && old.g?.v === 8 && !Ship.generate(old.seed, old.diff, Story.rulesOf(old)).errors.length) { run = old; checking = null; return state(); }
      return this.begin({ diff: "normal" });
    },
    async begin({ seed, diff, rules, into }) {
      // Your own rules carry over to the next ship. The built-in ones don't, so a new ship always gets the current ones,
      // but trying the same ship again after an older run really is the same ship.
      const same = seed && seed === run?.seed && run.build !== 9, own = [Ship.FIRST_RULES, Ship.SECOND_RULES, Ship.THIRD_RULES, Ship.FOURTH_RULES, Ship.FIFTH_RULES, Ship.SIXTH_RULES, Ship.SEVENTH_RULES, Ship.EIGHTH_RULES, Ship.FIFTH_RULES.replace(/\n(Legion size|Build with) .*/g, ""), Ship.THIRD_RULES.replace(/\n(Soft|Loud) noise.*/g, ""), Ship.DEFAULT_RULES].includes(run?.rules) ? "" : run?.rules;
      const next = Story.begin(seed || newSeed(), diff, rules ?? (same ? Story.rulesOf(run) : own), into);
      if (next.errors) return next;
      run = next; checking = null; save();
      return state();
    },
    // on.status(text), on.view(view), on.text(whole text so far)
    async turn(text, on, signal) {
      let note = "";
      const mine = Connect.on, plain = "so this turn is the code's plain version.";
      if (Connect.picked && !mine) throw new Error(Connect.missing === "key" ? "Your key isn't here any more. Open Menu, then Connection, and paste it again." : "Your connection isn't finished. Open Menu, then Connection.");
      const fail = e => {
        if (e.code === "cancelled") throw e;
        if (mine) note = e.code === "invalid_json" ? note : `${e.message} Your turn still counted, and this is the code's plain version of it.`;
        else if (GONE.includes(e.code)) { sample = null; note = `Claude isn't connected here, ${plain}`; } else if (e.code !== "invalid_json") note = NOTE[e.code] || "Claude didn't answer, so this is the code's plain version.";
        return null;
      };
      await Promise.race([ready, new Promise(r => setTimeout(r, 300))]);
      if (checking) { on.status("Reading your move…"); await Promise.race([checking, new Promise((_, no) => { const stop = () => no(Object.assign(new Error("Stopped."), { code: "cancelled" })); if (signal?.aborted) stop(); else signal?.addEventListener("abort", stop, { once: true }); })]); }
      on.status("Reading your move…");
      const onSpend = s => { const r = run.spent ||= { calls: 0, in: 0, out: 0, cost: 0 }; r.calls += s.calls; r.in += s.in; r.out += s.out; if (s.cost === null) r.part = 1; else r.cost += s.cost; };
      const Claude = sample && {
        read: p => sample.json(p.system + "\n\n" + p.user, { modelTier: "quick", cache: false, signal }).catch(fail),
        direct: p => sample.json(p.system + "\n\n" + p.user, { cache: false, signal }).catch(() => null),
        write: p => sample(p.system + "\n\n" + p.user, { cache: false, signal, onText: ({ text }) => { if (!hush) on.text(text); } }).then(r => r.text, e => e.code === "cancelled" ? e.text || "" : fail(e)),
        check: p => sample.json(p.system + "\n\n" + p.user, { modelTier: "quick", cache: false, signal: AbortSignal.timeout(25000) }),
      };
      // On the player's own connection, a move that couldn't be read goes back to them. Guessing at it would cost them a turn.
      const own = mine && {
        read: p => Connect.json("read", p, { signal, onSpend }).catch(e => { if (e.code === "invalid_json" || e.code === "refused") return fail(e); throw e; }),
        direct: p => Connect.json("direct", p, { signal, onSpend }).catch(() => null),
        write: p => Connect.write(p, { signal, onSpend, onText: s => { if (!hush) on.text(s); } }).catch(e => e.code === "cancelled" ? e.text || "" : fail(e)),
        check: p => Connect.json("check", p, { signal: AbortSignal.timeout(25000), onSpend }),
      };
      const full = own || Claude, light = !!full && Connect.conf.lite, model = light ? lite(full, text) : full;
      // Strict: nothing the writer invents reaches the player. The passage is held back, checked, and written once more if it
      // hands out gear or people the game never placed. It costs the live typing, and a second writer call when one is caught.
      const strict = !!full && !light && Connect.conf.strict && !/^\s*[\[({*]*\s*o\.?o\.?c\b/i.test(text); let decided = null;
      const careful = async p => {
        hush = true; let out = "";
        try {
          out = String(await model.write(p) || ""); if (!out.trim() || !decided) return out;
          on.status("Checking the story…");
          const no = await Story.vet(run, decided.events || [], out, model.check).catch(() => "");
          if (no) { on.status("Writing it again…"); out = String(await model.write({ system: p.system, user: p.user + "\n\nYOUR FIRST TRY, WHICH NOBODY HAS READ\n" + out + "\n\nWHAT'S WRONG WITH IT\n" + no + "\nWrite the turn again without that. Keep everything in WHAT HAPPENED." }) || out); }
          return out;
        } finally { hush = false; on.text(out); }
      };
      if (!model && !note) note = "No model is connected, so this is the code's plain version. Open Menu, then Connection.";
      const t = await Story.turn(run, text, {
        read: model && model.read,
        direct: model && !light && (p => { on.status("Finding out what's here…"); return model.direct(p); }),
        onView: (v, x) => { save(); on.view(v); decided = x; if (light) model.decided(x); on.status("Writing…"); },
        write: !model ? () => "" : strict ? careful : model.write,
      });
      save();
      // The player is already reading. The checker goes over the passage behind them, and the next turn waits for it.
      if (model && !light) { const mineNow = run; const job = checking = Story.check(run, t, model.check).catch(() => { t.kept = null; }).then(() => { if (checking === job) checking = null; if (run !== mineNow) return; save(); if ("kept" in t) on.checked?.(t); }); }
      return { entry: t, note };
    },
  };
})();
