/* AetherLoom v1.2.2 — Build 20261212_1140 | Last Modified: 2026-12-12 11:40 HKT | File: js/version.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) */
(function (global) {
  'use strict';

  const AetherVersion = Object.freeze({
    PRODUCT_NAME: 'AetherLoom',
    VERSION: '1.2.2',
    BUILD_ID: '20261212_1140',
    LAST_MODIFIED_HKT: '2026-12-12 11:40 HKT',
    PERSPECTIVE: '3rd-person',
    TAGLINE: 'Sunlit Kinetic-Origami & Solarpunk 3D Third-Person Sky-Island Sandbox & Clan World',
    ZERO_SYNTHETIC_DATA: true,
    ZERO_PII: true,
    ZERO_PAY_TO_WIN: true,
    ZERO_LOOT_BOXES: true,
    INCREMENTAL_COGS_USD: '0.000000',
    CHANGELOG: Object.freeze([
      'AL-122-01: Living Sky-Wildlife (js/wildlife.js: 6 deterministic Day Butterflies in Dawn/Noon/Golden Hour, 12 glowing Starlight Fireflies, and 3 Pettable Sky-Birds that hop & emit Heart Sparks on E / Interact)',
      'AL-122-02: Zero-Asset Procedural WebAudio Soundscape + 1-Tap Mute (js/audio.js: deterministic pink-breeze hum, placement/interaction chimes, gesture-safe AudioContext init, >=44x44px Sound On/Off HUD button)',
      'AL-122-03: Thermal Wind Updrafts (3 luminous rising air currents between lower & upper sky-island terraces smoothly lifting the 3rd-person avatar without jitter or clipping)',
    ]),
  });

  global.AetherVersion = AetherVersion;
})(typeof window !== 'undefined' ? window : globalThis);
