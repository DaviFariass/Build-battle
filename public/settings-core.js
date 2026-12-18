(function attachVoxelSettingsCore(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.VoxelSettingsCore = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const DEFAULT_SETTINGS = Object.freeze({
    soundsEnabled: true,
    volume: 65,
    particlesEnabled: true,
    graphicsQuality: 'high',
    reducedMotion: false,
  });

  const GRAPHICS_PROFILES = Object.freeze({
    low: Object.freeze({ pixelRatioCap: 1, shadows: false, shadowMapSize: 512 }),
    medium: Object.freeze({ pixelRatioCap: 1.35, shadows: true, shadowMapSize: 1024 }),
    high: Object.freeze({ pixelRatioCap: 1.75, shadows: true, shadowMapSize: 2048 }),
  });

  function normalizeSettings(candidate) {
    const value = candidate && typeof candidate === 'object' ? candidate : {};
    const numericVolume = Number(value.volume);
    return {
      soundsEnabled: typeof value.soundsEnabled === 'boolean' ? value.soundsEnabled : DEFAULT_SETTINGS.soundsEnabled,
      volume: Number.isFinite(numericVolume)
        ? Math.min(100, Math.max(0, Math.round(numericVolume)))
        : DEFAULT_SETTINGS.volume,
      particlesEnabled: typeof value.particlesEnabled === 'boolean' ? value.particlesEnabled : DEFAULT_SETTINGS.particlesEnabled,
      graphicsQuality: Object.hasOwn(GRAPHICS_PROFILES, value.graphicsQuality)
        ? value.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality,
      reducedMotion: typeof value.reducedMotion === 'boolean' ? value.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    };
  }

  function getGraphicsProfile(quality) {
    return GRAPHICS_PROFILES[quality] || GRAPHICS_PROFILES[DEFAULT_SETTINGS.graphicsQuality];
  }

  function getVolumeFactor(volume) {
    const safeVolume = Number.isFinite(Number(volume)) ? Math.min(100, Math.max(0, Number(volume))) : DEFAULT_SETTINGS.volume;
    return safeVolume / 100;
  }

  return Object.freeze({
    DEFAULT_SETTINGS,
    GRAPHICS_PROFILES,
    normalizeSettings,
    getGraphicsProfile,
    getVolumeFactor,
  });
}));
