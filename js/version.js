/* AetherLoom v1.0.0 — Build 20261207_1140 | Last Modified: 2026-12-07 11:40 HKT | File: js/version.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Approved by: Victor Lin (03) & Ronan Sterling-Kwan (15) | Sprint: APPROVED_SPRINT_20261207_077 (AL-1301..AL-1305) */
(function (global) {
  'use strict';

  const VERSION_META = Object.freeze({
    productName: 'AetherLoom',
    tagline: 'Sunlit Kinetic-Origami & Solarpunk 3D / WebXR Sky-Island Sandbox & Clan World',
    motto: 'Make money, Legally, NEVER HARM ANY HUMAN',
    version: '1.0.0',
    buildId: '20261207_1140',
    releaseTimestampHkt: '2026-12-07 11:40 HKT',
    sprintId: 'APPROVED_SPRINT_20261207_077_AetherLoom_v1.0_Phase4_Clans_and_CollectiveWonders',
    incrementalCogsUsd: 0.0,
    syntheticPlayersCount: 0,
    zeroPii: true,
    zeroPayToWin: true,
    zeroLootBoxes: true,
    zeroExternalPaymentWebhooks: true,
    features: [
      'AL-1301: Clans ("Weaves", up to 30 members, zero PII) & Custom Clan Emblem / Cape Banner + Clan Sky-Island Sync (js/clans.js + backend/worker.js)',
      'AL-1302: Collective Clan World Wonders (The Astral Observatory, The Cloud Colosseum, The Grand Sky-Bridge) with Aether Thread Pooling & 3D Island Transformation',
      'AL-1303: Ethical Creator Pass Showcase & Cosmetic Storefront ($4.99/mo Preview Shell, Zero P2W, Zero Loot Boxes, Zero Unverified Webhooks)',
      'AL-1304: Minimal-Word Diegetic HUD & VR Comfort Continuity (Snap-Turn + Vignette + Reduced Motion + syntheticPlayersCount: 0)',
      'AL-1305: Automated Gate G3 Quality, Security & $0.000000 COGS Packaging (v1.0.0 Beta Launch)',
    ],
  });

  global.AetherVersion = Object.freeze({
    VERSION: VERSION_META.version,
    BUILD_ID: VERSION_META.buildId,
    RELEASE_TIMESTAMP_HKT: VERSION_META.releaseTimestampHkt,
    MOTTO: VERSION_META.motto,
    INCREMENTAL_COGS_USD: VERSION_META.incrementalCogsUsd,
    getVersionMeta: function () {
      return VERSION_META;
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
