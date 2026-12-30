import theme from "../assets/workshop-menu.mp3";

// Short, overlapping layers model the strike, body and moving parts separately.
export function createMixer(profile, save) {
  const menu = document.getElementById("workshop"),
    button = document.getElementById("music"),
    race = document.getElementById("racePanel");
  let ctx,
    master,
    effects,
    music,
    air,
    track,
    loading,
    source,
    offset = 0,
    start = 0,
    stop;
  const recent = new Map();
  let motor;
  function drive(t, level, pitch) {
    if (!motor || t >= motor.end) {
      const rotor = ctx.createOscillator(),
        road = ctx.createBufferSource(),
        tone = ctx.createBiquadFilter(),
        amp = ctx.createGain(),
        body = ctx.createGain();
      rotor.type = "triangle";
      road.buffer = air;
      road.loop = true;
      tone.type = "bandpass";
      tone.Q.value = 0.74;
      body.gain.value = 0.14;
      amp.gain.value = 0;
      road.connect(tone).connect(amp);
      rotor.connect(body).connect(amp);
      amp.connect(effects);
      road.start(t);
      rotor.start(t);
      motor = { rotor, road, tone, amp };
    }
    const { rotor, road, tone, amp } = motor;
    rotor.frequency.setTargetAtTime(123 * pitch, t, 0.055);
    tone.frequency.setTargetAtTime(470 * pitch, t, 0.055);
    road.playbackRate.setTargetAtTime(0.8 * pitch, t, 0.048);
    amp.gain.cancelScheduledValues(t);
    amp.gain.setTargetAtTime(0.225 * level, t, 0.035);
    amp.gain.setTargetAtTime(0, t + 0.08, 0.036);
    motor.end = t + 0.32;
    rotor.stop(motor.end);
    road.stop(motor.end);
  }
  const active = () =>
    !menu.hidden &&
    race.hidden &&
    !menu.classList.contains("moving") &&
    !document.hidden;
  function sync() {
    const enabled = profile.music !== false && profile.sound;
    button.textContent = !profile.sound
      ? "Sound off"
      : !ctx && enabled
        ? "♫ Play music"
        : enabled
          ? "♫ Music on"
          : "♫ Music off";
    button.title = profile.sound
      ? "Workshop music"
      : "Enable sound and workshop music";
    button.setAttribute("aria-pressed", String(!!ctx && enabled));
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(
      profile.sound && !document.hidden ? 0.84 : 0,
      now,
      0.014,
    );
    const play = profile.music !== false && profile.sound && active();
    if (play && !track && !loading) {
      loading = Promise.resolve()
        .then(
          () =>
            Uint8Array.from(atob(theme.split(",")[1]), (c) => c.charCodeAt(0))
              .buffer,
        )
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          track = buffer;
          sync();
        })
        .catch(() => {
          button.textContent = "Music unavailable";
          loading = null;
        });
    }
    if (play && track) {
      clearTimeout(stop);
      stop = null;
      if (!source) {
        source = ctx.createBufferSource();
        source.buffer = track;
        source.loop = true;
        source.connect(music);
        start = now;
        source.start(now, offset);
      }
      music.gain.setTargetAtTime(0.295, now, 0.18);
    } else if (source && !stop) {
      music.gain.setTargetAtTime(0, now, 0.032);
      stop = setTimeout(() => {
        offset = (offset + ctx.currentTime - start) % track.duration;
        source.stop();
        source.disconnect();
        source = null;
        stop = null;
      }, 175);
    }
  }
  function wake() {
    if (
      document.hidden ||
      (!ctx &&
        navigator.userActivation &&
        !navigator.userActivation.hasBeenActive)
    )
      return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        effects = ctx.createGain();
        music = ctx.createGain();
        music.gain.value = 0;
        const protect = ctx.createDynamicsCompressor();
        protect.threshold.value = -10;
        protect.knee.value = 6;
        protect.ratio.value = 8;
        protect.attack.value = 0.002;
        protect.release.value = 0.115;
        master.connect(protect).connect(ctx.destination);
        effects.connect(master);
        music.connect(master);
        air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const values = air.getChannelData(0);
        for (let i = 0; i < values.length; i++)
          values[i] = 2 * Math.random() - 1;
        sync();
      }
      if (ctx.state === "suspended" || ctx.state === "interrupted")
        ctx.resume().catch(() => {});
    } catch {}
  }
  for (const event of ["pointerdown", "pointerup", "keydown", "click"])
    document.addEventListener(
      event,
      (e) => {
        if (e.target !== button) wake();
      },
      true,
    );
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pageshow", sync);
  const observer = new MutationObserver(sync);
  for (const node of [menu, race])
    observer.observe(node, {
      attributes: true,
      attributeFilter: ["hidden", "class"],
    });
  button.onclick = () => {
    profile.music = !profile.sound || !ctx || profile.music === false;
    if (!profile.sound) document.getElementById("mute").click();
    save();
    wake();
    sync();
  };
  sync();
  function play(kind, level = 1, pitch = 1) {
    if (!ctx || !profile.sound || document.hidden) return;
    const t = ctx.currentTime,
      variation = pitch * (0.96 + 0.08 * Math.random());
    if (t - (recent.get(kind) ?? -1) < (kind === "drive" ? 0.032 : 0.022))
      return;
    recent.set(kind, t);
    function part(node, output, time, duration, gain, attack) {
      const amp = ctx.createGain(),
        at = t + time;
      amp.gain.setValueAtTime(0.00001, at);
      amp.gain.linearRampToValueAtTime(
        Math.max(0.0001, gain * level),
        at + attack,
      );
      amp.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      output.connect(amp).connect(effects);
      if (node.buffer === air) node.start(at, Math.random() * 0.22);
      else node.start(at);
      node.stop(at + duration + 0.005);
    }
    function tone(f, end, d, g, when = 0, a = 0.002, type = "sine") {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f * variation, t + when);
      o.frequency.exponentialRampToValueAtTime(end * variation, t + when + d);
      part(o, o, when, d, g, a);
    }
    function noise(f, end, q, d, g, when = 0, a = 0.002) {
      const n = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      n.buffer = air;
      n.playbackRate.value = 0.87 + 0.19 * Math.random();
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(f * variation, t + when);
      filter.frequency.exponentialRampToValueAtTime(
        end * variation,
        t + when + d,
      );
      n.connect(filter);
      part(n, filter, when, d, g, a);
    }
    function strike(f, at, v) {
      noise(3150, 660, 0.7, 0.052, 0.24 * v, at);
      tone(f, f * 0.87, 0.108, 0.13 * v, at);
      tone(f * 2.68, f * 2.51, 0.057, 0.055 * v, at);
      tone(102, 59, 0.143, 0.09 * v, at);
    }
    switch (kind) {
      case "drive":
        return drive(t, level, pitch);
      case "wheels":
      case "tracks": {
        const heavy = kind === "tracks";
        noise(580, 280, 0.9, 0.26, 0.14, 0, 0.045);
        tone(
          heavy ? 89 : 173,
          heavy ? 131 : 265,
          0.235,
          0.04,
          0,
          0.046,
          "triangle",
        );
        for (let i = 0; i < (heavy ? 4 : 2); i++)
          strike(heavy ? 149 : 370, i * 0.038, heavy ? 0.35 : 0.19);
        break;
      }
      case "launch":
        strike(420, 0, 0.65);
        tone(94, 51, 0.29, 0.23);
        noise(480, 2900, 0.68, 0.33, 0.35, 0.006, 0.029);
        tone(365, 119, 0.176, 0.034, 0.016, 0.003, "triangle");
        break;
      case "brake":
        noise(2900, 220, 0.8, 0.32, 0.41);
        tone(635, 235, 0.19, 0.042, 0.009, 0.022);
        strike(135, 0.066, 0.6);
        break;
      case "wood":
        strike(202, 0, 1);
        strike(314, 0.056, 0.57);
        strike(173, 0.117, 0.37);
        noise(870, 220, 0.7, 0.22, 0.125);
        break;
      case "rail":
        strike(260, 0, 0.96);
        tone(912, 893, 0.26, 0.032);
        tone(1543, 1533, 0.16, 0.023);
        break;
      case "bump":
        strike(120, 0, 1.12);
        noise(380, 110, 0.72, 0.19, 0.26);
        break;
      case "snap":
        strike(617, 0, 0.47);
        strike(365, 0.048, 0.69);
        tone(1750, 1690, 0.15, 0.023, 0.046);
        break;
      case "tick":
        strike(635, 0, 0.37);
        break;
      case "lift":
      case "power":
      case "boost": {
        const lift = kind === "lift",
          jet = kind === "boost";
        noise(319, jet ? 3250 : 1270, 0.92, 0.49, jet ? 0.44 : 0.19, 0, 0.046);
        tone(
          lift ? 145 : 177,
          lift ? 253 : 610,
          0.43,
          0.071,
          0.003,
          0.078,
          "triangle",
        );
        tone(313, 743, 0.39, 0.021, 0.007, 0.12);
        if (!jet) strike(223, 0.24, 0.69);
        break;
      }
      case "splash":
        noise(910, 374, 0.63, 0.52, 0.43, 0.005, 0.024);
        for (let i = 0; i < 9; i++) {
          const f = 280 + Math.random() * 570;
          tone(f, f * 1.48, 0.08, 0.036, i * 0.028, 0.008);
        }
        break;
      case "gem":
      case "win": {
        const win = kind === "win";
        strike(690, 0, 0.29);
        for (const [i, m] of (win ? [1, 1.25, 1.5] : [1]).entries()) {
          const f = (win ? 527 : 914) * m;
          tone(f, f * 0.998, 0.55, 0.091, 0.084 * i, 0.006);
          tone(f * 2.67, f * 2.668, 0.24, 0.026, 0.084 * i, 0.003);
        }
        break;
      }
      default:
        strike(359, 0, 0.54);
    }
  }
  return {
    wake,
    sync,
    play,
    get context() {
      return ctx;
    },
    get output() {
      return effects;
    },
  };
}
