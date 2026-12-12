// The header is the explicit start/mute action. Individual channels stay independent in Settings.
export function initMixer({ by, read, write, audio, notify }) {
  const music = by('music'), fx = by('effects'), vol = by('volume');
  const sound = by('soundToggle'), info = by('audioInfo');
  const defaultVolume = 55;
  let lastLevel = Number(read('studio.volume', defaultVolume));
  if (!(lastLevel > 0 && lastLevel <= 100)) lastLevel = defaultVolume;
  let mix = read('studio.mix', {});
  if (typeof mix?.effects !== 'boolean') mix = { effects: true };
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
  async function apply(sample = false) {
    const version = ++revision;
    const selected = music.checked || fx.checked;
    if (selected && sample && !Number(vol.value)) vol.value = lastLevel;
    const volume = Number(vol.value);
    const audible = selected && volume > 0 && !ducked && !document.hidden;
    if (!selected) display('Play music', 'Tap Play music or turn on Music here to hear Afterimage.');
    else if (!volume) display('Unmute', 'Volume is zero. Raise it here or tap Unmute.');
    else if (!audible) display('Paused', 'The soundtrack pauses while you are away or playing Hidden Bounce.');
    else if (!playing) display('Starting…', 'Starting the audio engine…');
    const ok = await audio.set(audible && music.checked, audible && fx.checked, volume / 100);
    if (version !== revision) return;
    if (!ok && audible) return blocked();
    if (!audible) return;
    mix = { music: music.checked, effects: fx.checked };
    write('studio.mix', mix);
    const details = music.checked ? 'Afterimage is playing' : 'Lab sounds only. Turn on Music for the soundtrack';
    display(music.checked ? 'Mute' : 'Mute FX', details + ' · ' + volume + '%', true);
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
  vol.oninput = () => apply();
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
  display('Play music', 'Tap Play music or turn on Music here to hear Afterimage.');
  document.addEventListener('visibilitychange', () => {
    if (music.checked || fx.checked) void apply();
  });
  audio.onInterrupted?.(() => {
    if (!document.hidden && playing && !ducked) blocked();
  });
  return {
    toggleSound,
    duck(value) {
      ducked = value;
      if (music.checked || fx.checked) return apply();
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
