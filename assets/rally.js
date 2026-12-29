import { requestPlayback, releasePlayback, resumePlayback } from './playback.js';
/* A local perception experiment. No model, media upload or microphone. */
let dialog;

export function openRally(stats) {
  if (dialog?.open) return;
  dialog ??= makeDialog(stats);
  dialog.showModal();
  dialog.resetRally();
  stats?.gameView?.('bounce');
  window.BL?.duck?.(true);
}

function makeDialog(stats) {
  const dialog = document.createElement('dialog');
  dialog.id = 'pulseBounce';
  dialog.className = 'bl-rally';
  dialog.setAttribute('aria-labelledby', 'br-title');
  dialog.setAttribute('aria-describedby', 'br-how');
  dialog.innerHTML = `
<div class="br-top">Pulse experiment<button type="button" class="br-x" aria-label="Close experiment" autofocus>×</button></div>
<h2 id="br-title">Can you hear the hidden bounce?</h2>
<p id="br-how">Count the bounces, including any behind the screen. Watch in silence, then listen to the same shot.</p>
<canvas width="1008" height="480" role="img" aria-label="Tennis ball crossing a clay court behind a dark screen"></canvas>
<div class="br-choices br-play"><button type="button">Watch silently</button><button type="button" data-sound>Play with sound</button></div>
<p class="br-result" role="status" aria-live="polite"></p>
<div class="br-choices br-guess" role="group" aria-label="How many bounces?">${[2, 3, 4, 5].map((n) => '<button type="button" disabled>' + n + '</button>').join('')}</div>
<button type="button" class="br-again" hidden>Try a different shot</button>
<p class="br-foot">This tests your senses. No AI model or microphone is involved.
<a href="https://www.theverge.com/ai-artificial-intelligence/1054987/openai-gpt-6-3-astra" target="_blank" rel="noopener noreferrer">Read the story that inspired it in The Verge</a>.</p>`;
  document.body.append(dialog);
  const el = (sel) => dialog.querySelector(sel);
  const canvas = el('canvas'),
    g = canvas.getContext('2d');
  const [silent, sound] = dialog.querySelectorAll('.br-play button');
  const status = el('.br-result'),
    again = el('.br-again'),
    guesses = [...dialog.querySelectorAll('.br-guess button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 3.65;
  let count = 0,
    hits = [],
    anim,
    audio,
    generation = 0,
    started = false,
    watched = false,
    revealed = false,
    playing = false;
  const x = (t) => 50 + (t / duration) * 908;
  const floor = (t) => 313 + t * 9;
  function position(t) {
    const k = hits.findIndex((s) => s > t),
      l = k < 0 ? hits.at(-1) : k ? hits[k - 1] : -0.75,
      r = k < 0 ? 4.31 : hits[k];
    return floor(t) - 20 - 212 * (t - l) * (r - t);
  }
  function stroke(points, color, width = 2) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.stroke();
  }
  function draw(t = 0) {
    const bg = g.createLinearGradient(0, 0, 0, 480);
    bg.addColorStop(0, '#091224');
    bg.addColorStop(0.34, '#10235d');
    bg.addColorStop(1, '#204bbb');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1008, 480);
    for (const y of [168, 208, 365, 449])
      stroke(
        [
          [0, y],
          [1008, y],
        ],
        '#c6edff7d',
        y > 300 ? 5 : 3
      );
    for (const v of [-610, -451, 451, 610])
      stroke(
        [
          [504 + v * 0.4, 168],
          [504 + v, 449],
        ],
        '#c6edff95',
        4
      );
    stroke(
      [
        [504, 208],
        [504, 365],
      ],
      '#c6edff71',
      4
    );
    for (let i = 0; i < 800; i++) {
      g.fillStyle = '#85b8ff1a';
      g.fillRect((i * 233) % 1007, 170 + ((i * i) % 279), 2.3, 1.6);
    }
    if (revealed) {
      for (let i = 0; i < duration; i += 0.029) {
        g.fillStyle = '#fbf4dd89';
        g.fillRect(x(i), position(i), 3, 3);
      }
      hits.forEach((v, i) => {
        if (v > t) return;
        const hidden = x(v) > 307 && x(v) < 701;
        stroke(
          [
            [x(v), floor(v) + 9],
            [x(v), 409],
          ],
          hidden ? '#67ecff' : '#f7fe98',
          3
        );
        g.fillStyle = hidden ? '#67ecff' : '#efff93';
        g.textAlign = 'center';
        g.font = '600 27px monospace';
        g.fillText(hidden ? `[${i + 1}]` : String(i + 1), x(v), 438);
      });
    }
    const bx = x(t),
      by = position(t);
    g.fillStyle = '#030c2399';
    g.beginPath();
    g.ellipse(bx, floor(t), 24, 5, 0, 0, 7);
    g.fill();
    g.save();
    g.translate(bx, by);
    g.rotate(t * 7);
    g.shadowBlur = 24;
    g.shadowColor = '#cefa4277';
    g.fillStyle = '#e1fa54';
    g.beginPath();
    g.arc(0, 0, 20, 0, 7);
    g.fill();
    g.strokeStyle = '#ffffcc';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-13, -14);
    g.bezierCurveTo(-19, 8, 20, -7, 13, 14);
    g.stroke();
    g.restore();
    if (!revealed) {
      g.fillStyle = '#131315';
      g.fillRect(307, 0, 394, 480);
      for (let i = 0; i < 394; i += 14)
        stroke(
          [
            [307 + i, 0],
            [307 + i, 480],
          ],
          '#ffffff07'
        );
      for (const a of [307, 701])
        stroke(
          [
            [a, 0],
            [a, 480],
          ],
          '#67acff90',
          3
        );
      g.textAlign = 'center';
      g.font = '600 29px monospace';
      g.fillStyle = '#85cbff';
      g.fillText('HIDDEN', 504, 243);
    }
    g.fillStyle = '#f9f3dc48';
    g.fillRect(0, 474, 1008, 6);
    g.fillStyle = '#e1fa54';
    g.fillRect(0, 474, (1008 * t) / duration, 6);
  }
  function knock(ac, t, i) {
    const o = ac.createOscillator(),
      a = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(310 + i * 8, t);
    o.frequency.exponentialRampToValueAtTime(106, t + 0.06);
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(0.33, t + 0.002);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(a);
    a.connect(ac.destination);
    o.start(t);
    o.stop(t + 0.19);
    const n = ac.createBufferSource(),
      buf = ac.createBuffer(1, Math.floor(0.046 * ac.sampleRate), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = 0.07 * (Math.random() * 2 - 1) * Math.exp((-6 * j) / d.length);
    n.buffer = buf;
    n.connect(ac.destination);
    n.start(t);
  }
  function stop() {
    releasePlayback(dialog);
    generation++;
    playing = false;
    cancelAnimationFrame(anim);
    if (audio) {
      audio.close().catch(() => {});
      audio = null;
    }
    silent.disabled = sound.disabled = false;
  }
  function reset() {
    stop();
    started = watched = revealed = false;
    again.hidden = true;
    dialog.scrollTop = 0;
    count = count ? 2 + ((count - 2 + 1 + Math.floor(Math.random() * 3)) % 4) : 3 + Math.floor(Math.random() * 3);
    // Vary the number of impacts, reducing the height after each bounce.
    hits = Array.from({ length: count }, (_, i) => 0.72 + (2.16 * (1 - 0.91 ** i)) / (1 - 0.91 ** (count - 1)));
    status.textContent = 'Play a shot to unlock your guess.';
    guesses.forEach((b) => {
      b.disabled = true;
      b.className = '';
    });
    draw();
  }
  async function run(audible) {
    stop();
    const id = generation;
    playing = true;
    silent.disabled = sound.disabled = true;
    guesses.forEach((b) => (b.disabled = true));
    status.textContent = audible ? 'Listen for the impacts…' : 'Watch the ball…';
    let start, lastStill;
    if (audible) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        requestPlayback(dialog);
        audio = new AC();
        if (!(await resumePlayback(audio))) throw Error('Audio did not start');
        if (generation !== id || !dialog.open) return;
        if (audio.state !== 'running') throw Error();
        start = audio.currentTime + 0.06;
        hits.forEach((h, i) => knock(audio, start + h, i));
      } catch {
        if (generation !== id) return;
        stop();
        status.textContent = 'Audio is unavailable here. Try watching silently.';
        if (watched && !revealed) guesses.forEach((b) => (b.disabled = false));
        return;
      }
    } else start = performance.now() / 1000;
    // Sound and silent replays are two observations of the same shot.
    if (!started) stats?.noteGame('bounce','start');
    started = true;
    function frame() {
      if (id !== generation || !dialog.open) return;
      const t = Math.min(duration, Math.max(0, (audio ? audio.currentTime : performance.now() / 1000) - start));
      if (reduced.matches || window.BL?.motion?.() === false) {
        // Hold a few stills during the shot, then show the final frame.
        const still = t >= duration ? duration : t < 0.48 ? 0 : t < 1 ? 0.72 : t < 2.75 ? 1.5 : 2.88;
        if (lastStill !== still) draw(still);
        lastStill = still;
      } else draw(t);
      if (t < duration) anim = requestAnimationFrame(frame);
      else {
        stop();
        watched = true;
        status.textContent = revealed
          ? answer()
          : audible
            ? 'How many bounces did you count?'
            : 'Got a number? Replay with sound or choose below.';
        if (!revealed) guesses.forEach((b) => (b.disabled = false));
      }
    }
    frame();
  }
  const answer = () => {
    const hidden = hits.filter((t) => x(t) > 307 && x(t) < 701).length;
    return (
      count +
      ' bounces at ' +
      hits.map((h) => h.toFixed(2) + 's').join(', ') +
      '. ' +
      (!hidden ? 'None were hidden.' : hidden === 1 ? 'One was hidden.' : hidden + ' were hidden.') +
      (hidden ? ' Brackets mark hidden hits.' : '')
    );
  };
  guesses.forEach(
    (b) =>
      (b.onclick = () => {
        stats?.noteGame('bounce','finish');
        revealed = true;
        status.textContent =
          (+b.textContent === count ? 'You got it! ' : 'You picked ' + b.textContent + '. ') + answer();
        guesses.forEach((c) => {
          c.disabled = true;
          c.classList.toggle('br-right', +c.textContent === count);
        });
        again.hidden = false;
        draw(duration);
        again.focus({ preventScroll: true });
      })
  );
  silent.onclick = () => run(false);
  sound.onclick = () => run(true);
  again.onclick = () => {
    reset();
    silent.focus();
  };
  el('.br-x').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    stop();
    window.BL?.duck?.(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      stop();
      draw();
      status.textContent = 'Shot paused. Replay from the start when ready.';
    }
  });
  dialog.resetRally = reset;
  return dialog;
}

// This editorial illustration is rendered once, when its button first approaches the viewport.
export function paintRallyCover(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width,
    H = canvas.height;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#2050d0');
  bg.addColorStop(1, '#0d1d50');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  let seed = 105;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function grain(n, radius, a, b) {
    for (const tint of [a, b]) {
      ctx.fillStyle = tint;
      for (let i = 0; i < n; i++) {
        ctx.fillRect((rand() * 2 - 1) * radius, (rand() * 2 - 1) * radius, 1.5, 1.5);
      }
    }
  }
  function line(x1, y1, x2, y2, color, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(W / 2, H / 2);
  grain(5500, W / 2, '#bedcff2c', '#04092133');
  ctx.rotate(-0.38);
  line(-480, -113, 480, -113, '#d3ebff', 4.5);
  line(-480, 113, 480, 113, '#d3ebff', 4.5);
  line(-163, -113, -163, 113, '#d3ebff', 4.5);
  line(-163, 0, 480, 0, '#d3ebff', 4.5);
  for (let i = -58; i <= 58; i++) {
    const h = Math.sin(i * 1.5) ** 2 * Math.exp(-((Math.abs(i) - 28) ** 2 / 130)) * 93 + 4;
    line(i * 5, -h, i * 5, h, '#d2daff9d', 1.8);
  }
  const light = ctx.createRadialGradient(-26, -33, 6, -8, -11, 83);
  light.addColorStop(0, '#faff9c');
  light.addColorStop(0.5, '#d4ee40');
  light.addColorStop(1, '#586518');
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 21;
  ctx.shadowColor = '#0207218a';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, 2 * Math.PI);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  grain(1950, 62, '#ffffce66', '#87980b55');
  ctx.rotate(0.83);
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sign * 86, 0, 56, 0, 2 * Math.PI);
    ctx.strokeStyle = '#ffffd4';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();
}
