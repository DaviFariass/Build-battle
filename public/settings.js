'use strict';

(() => {
  const core = window.VoxelSettingsCore;
  if (!core) return;

  const STORAGE_KEY = 'voxel-build-battle-settings-v1';
  const elements = {
    open: document.querySelector('#settings-open-button'),
    overlay: document.querySelector('#settings-overlay'),
    dialog: document.querySelector('#settings-dialog'),
    close: document.querySelector('#settings-close-button'),
    done: document.querySelector('#settings-done-button'),
    reset: document.querySelector('#settings-reset-button'),
    sounds: document.querySelector('#setting-sounds-enabled'),
    volume: document.querySelector('#setting-volume'),
    volumeValue: document.querySelector('#setting-volume-value'),
    particles: document.querySelector('#setting-particles-enabled'),
    quality: document.querySelector('#setting-graphics-quality'),
    reducedMotion: document.querySelector('#setting-reduced-motion'),
  };

  function readSavedSettings() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return core.normalizeSettings(saved ? JSON.parse(saved) : null);
    } catch {
      return core.normalizeSettings(null);
    }
  }

  let settings = readSavedSettings();
  let audioContext = null;
  let lastFocusedElement = null;

  function syncControls() {
    if (elements.sounds) elements.sounds.checked = settings.soundsEnabled;
    if (elements.volume) elements.volume.value = String(settings.volume);
    if (elements.volumeValue) elements.volumeValue.textContent = `${settings.volume}%`;
    if (elements.particles) elements.particles.checked = settings.particlesEnabled;
    if (elements.quality) elements.quality.value = settings.graphicsQuality;
    if (elements.reducedMotion) elements.reducedMotion.checked = settings.reducedMotion;
    document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
  }

  function updateSettings(patch = {}) {
    const previous = settings;
    settings = core.normalizeSettings({ ...settings, ...patch });
    const changedKeys = Object.keys(settings).filter((key) => settings[key] !== previous[key]);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* Preferências continuam na sessão atual. */ }
    syncControls();
    window.dispatchEvent(new CustomEvent('voxel:settings-changed', {
      detail: { ...settings, changedKeys },
    }));
    return { ...settings };
  }

  function getAudioContext() {
    if (audioContext) return audioContext;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    try {
      audioContext = new AudioContextConstructor();
      return audioContext;
    } catch {
      return null;
    }
  }

  function scheduleTone(context, frequency, startAt, duration, peak, waveform = 'sine', endFrequency = null) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(Math.max(35, frequency), startAt);
    if (Number.isFinite(endFrequency)) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, endFrequency), startAt + duration);
    }
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + Math.min(0.018, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.015);
  }

  const SOUND_SEQUENCES = Object.freeze({
    ui: [{ frequency: 520, duration: 0.055, offset: 0, peak: 0.24 }],
    'block-place': [
      { frequency: 145, endFrequency: 92, duration: 0.085, offset: 0, peak: 0.42, waveform: 'triangle' },
      { frequency: 230, endFrequency: 170, duration: 0.045, offset: 0.018, peak: 0.13, waveform: 'sine' },
    ],
    'block-break': [
      { frequency: 280, endFrequency: 105, duration: 0.12, offset: 0, peak: 0.34, waveform: 'square' },
      { frequency: 115, endFrequency: 70, duration: 0.09, offset: 0.035, peak: 0.22, waveform: 'triangle' },
    ],
    undo: [{ frequency: 420, endFrequency: 260, duration: 0.11, offset: 0, peak: 0.23, waveform: 'triangle' }],
    vote: [
      { frequency: 520, duration: 0.08, offset: 0, peak: 0.25 },
      { frequency: 740, duration: 0.11, offset: 0.075, peak: 0.29 },
    ],
    theme: [
      { frequency: 392, duration: 0.12, offset: 0, peak: 0.24 },
      { frequency: 523, duration: 0.14, offset: 0.1, peak: 0.26 },
      { frequency: 659, duration: 0.18, offset: 0.21, peak: 0.29 },
    ],
    'countdown-start': [{ frequency: 560, duration: 0.14, offset: 0, peak: 0.28, waveform: 'triangle' }],
    'countdown-tick': [{ frequency: 760, duration: 0.075, offset: 0, peak: 0.2, waveform: 'square' }],
    'build-start': [
      { frequency: 523, duration: 0.11, offset: 0, peak: 0.22 },
      { frequency: 659, duration: 0.13, offset: 0.09, peak: 0.24 },
      { frequency: 784, duration: 0.17, offset: 0.19, peak: 0.25 },
    ],
    finish: [
      { frequency: 440, endFrequency: 330, duration: 0.18, offset: 0, peak: 0.26, waveform: 'triangle' },
      { frequency: 330, endFrequency: 220, duration: 0.2, offset: 0.13, peak: 0.22, waveform: 'triangle' },
    ],
    review: [
      { frequency: 659, duration: 0.1, offset: 0, peak: 0.2 },
      { frequency: 784, duration: 0.13, offset: 0.09, peak: 0.23 },
    ],
    victory: [
      { frequency: 523, duration: 0.16, offset: 0, peak: 0.25 },
      { frequency: 659, duration: 0.16, offset: 0.13, peak: 0.26 },
      { frequency: 784, duration: 0.18, offset: 0.26, peak: 0.28 },
      { frequency: 1047, duration: 0.34, offset: 0.4, peak: 0.3 },
    ],
  });

  function play(soundName) {
    if (!settings.soundsEnabled || settings.volume <= 0 || document.hidden) return false;
    const sequence = SOUND_SEQUENCES[soundName];
    if (!sequence) return false;
    const context = getAudioContext();
    if (!context) return false;
    if (context.state === 'suspended') context.resume().catch(() => {});
    const master = core.getVolumeFactor(settings.volume);
    const now = context.currentTime + 0.012;
    sequence.forEach((tone) => {
      const peak = (tone.peak ?? 0.25) * master * 0.12;
      scheduleTone(
        context,
        tone.frequency,
        now + (tone.offset || 0),
        tone.duration || 0.1,
        peak,
        tone.waveform || 'sine',
        tone.endFrequency,
      );
    });
    return true;
  }

  function animate(element) {
    if (!element || settings.reducedMotion) return;
    element.classList.remove('phase-enter');
    // Força reflow para reiniciar a animação quando a mesma fase reaparece.
    void element.offsetWidth;
    element.classList.add('phase-enter');
    element.addEventListener('animationend', () => element.classList.remove('phase-enter'), { once: true });
  }

  function openSettings() {
    if (!elements.overlay) return;
    lastFocusedElement = document.activeElement;
    elements.overlay.classList.remove('hidden');
    elements.overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('settings-open');
    elements.dialog?.focus();
    play('ui');
  }

  function closeSettings() {
    if (!elements.overlay || elements.overlay.classList.contains('hidden')) return;
    elements.overlay.classList.add('hidden');
    elements.overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('settings-open');
    lastFocusedElement?.focus?.();
    lastFocusedElement = null;
  }

  elements.open?.addEventListener('click', openSettings);
  elements.close?.addEventListener('click', closeSettings);
  elements.done?.addEventListener('click', closeSettings);
  elements.reset?.addEventListener('click', () => {
    updateSettings(core.DEFAULT_SETTINGS);
    play('ui');
  });
  elements.overlay?.addEventListener('click', (event) => {
    if (event.target === elements.overlay) closeSettings();
  });
  elements.sounds?.addEventListener('change', () => updateSettings({ soundsEnabled: elements.sounds.checked }));
  elements.volume?.addEventListener('input', () => updateSettings({ volume: Number(elements.volume.value) }));
  elements.particles?.addEventListener('change', () => updateSettings({ particlesEnabled: elements.particles.checked }));
  elements.quality?.addEventListener('change', () => updateSettings({ graphicsQuality: elements.quality.value }));
  elements.reducedMotion?.addEventListener('change', () => updateSettings({ reducedMotion: elements.reducedMotion.checked }));
  document.addEventListener('keydown', (event) => {
    const isOpen = elements.overlay && !elements.overlay.classList.contains('hidden');
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSettings();
      return;
    }
    if (event.key === 'Tab' && elements.dialog) {
      const focusable = [...elements.dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
        .filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  syncControls();
  window.voxelSettings = Object.freeze({
    getSettings: () => ({ ...settings }),
    update: updateSettings,
    play,
    animate,
    open: openSettings,
    close: closeSettings,
  });
  window.dispatchEvent(new CustomEvent('voxel:settings-changed', { detail: { ...settings } }));
})();
