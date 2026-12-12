// The header is the explicit start/mute action. Individual channels stay independent in Settings.
export function initMixer({ by, read, write, audio, notify }) {
  const music = by('music'), fx = by('effects'), vol = by('volume');
  const sound = by('soundToggle'), info = by('audioInfo');
  const defaultVolume = 55;
  const savedVolume = Number(read('studio.volume', defaultVolume));
  let lastLevel = savedVolume > 0 && savedVolume <= 100 ? savedVolume : defaultVolume;
  let mix = read('studio.mix', {});
  if (typeof mix?.effects !== 'boolean') mix = { effects: true };
  const wantsMusic = read('studio.musicEnabled', savedVolume !== 0 && mix.music !== false);
  let waiting = wantsMusic === true, starting = false;
  let ducked = false, revision = 0, playing = false;
  vol.value = lastLevel;
  music.checked = fx.checked = false;

  function display(label, message, active = false) {
    playing = active;
    sound.setAttribute('aria-pressed', String(active));
    sound.lastElementChild.textContent = label;
    sound.title = message;
    info.textContent = message;
  }
  function blocked() {
    revision++;
    music.checked = fx.checked = false;
    display('Retry sound', 'Audio paused. Tap Retry sound or open the alternate track below.');
    notify('Audio paused. Tap Retry sound.');
    void audio.set(false, false);
  }
  function showPlaying() {
    const details = music.checked ? 'Midnight Drive (Pocket Mix) is playing' : 'Lab sounds only. Turn on Music for the soundtrack';
    display(music.checked ? 'Mute' : 'Mute FX', details + ' · ' + vol.value + '%', true);
  }

  // Keep Play music usable while a browser decides whether to allow autoplay.
  // A tap must resume audio within the gesture, without waiting for this attempt.
  async function autoplay() {
    if (!waiting || document.hidden || ducked) return;
    waiting = false;
    starting = true;
    const version = ++revision;
    const ok = await audio.set(true, mix.effects, lastLevel / 100, { automatic: true });
    if (version !== revision) return;
    starting = false;
    if (!ok) return;
    music.checked = true;
    fx.checked = mix.effects;
    showPlaying();
  }
  async function apply(sample = false, userChoice = true) {
    waiting = starting = false;
    const version = ++revision;
    const selected = music.checked || fx.checked;
    if (selected && sample && !Number(vol.value)) vol.value = lastLevel;
    const volume = Number(vol.value);
    if (userChoice) write('studio.musicEnabled', music.checked && volume > 0);
    const audible = selected && volume > 0 && !ducked && !document.hidden;
    if (!selected) display('Play music', 'Tap Play music or turn on Music here to hear Midnight Drive (Pocket Mix).');
    else if (!volume) display('Unmute', 'Volume is zero. Raise it here or tap Unmute.');
    else if (!audible) display('Paused', 'The soundtrack pauses while you are away or playing Hidden Bounce.');
    else if (!playing) display('Starting…', 'Starting the audio engine…');
    const ok = await audio.set(audible && music.checked, audible && fx.checked, volume / 100);
    if (version !== revision) return;
    if (!ok && audible) return blocked();
    if (!audible) return;
    mix = { music: music.checked, effects: fx.checked };
    write('studio.mix', mix);
    showPlaying();
    if (sample) audio.ping(1);
  }
  function toggleSound() {
    if ((music.checked || fx.checked) && Number(vol.value)) {
      music.checked = fx.checked = false;
    } else if (!music.checked && !fx.checked) {
      music.checked = true;
      fx.checked = mix.effects;
    }
    return apply(true);
  }
  sound.onclick = toggleSound;
  fx.onchange = () => apply(fx.checked);
  music.onchange = () => apply(music.checked);
  // A drag to zero passes through 1%. Remember only the final nonzero choice.
  vol.oninput = () => apply(false, music.checked || !Number(vol.value));
  vol.onchange = () => {
    if (Number(vol.value) > 0) {
      lastLevel = Number(vol.value);
      write('studio.volume', lastLevel);
    }
  };
  const alternate = by('alternateTrack');
  if (alternate) alternate.onclick = () => {
    music.checked = fx.checked = false;
    void apply();
  };
  display('Play music', 'Tap Play music or turn on Music here to hear Midnight Drive (Pocket Mix).');
  function syncVisibility() {
    if (waiting) return autoplay();
    if (starting || music.checked || fx.checked) return apply(false, false);
  }
  document.addEventListener('visibilitychange', syncVisibility);
  audio.onInterrupted?.(() => {
    if (!document.hidden && playing && !ducked) blocked();
  });
  void autoplay();
  return {
    toggleSound,
    duck(value) {
      ducked = value;
      return syncVisibility();
    },
    toggleMusic() {
      music.checked = !music.checked || !Number(vol.value);
      return apply(music.checked);
    },
    toggleSfx() {
      fx.checked = !fx.checked || !Number(vol.value);
      return apply(fx.checked);
    },
  };
}
