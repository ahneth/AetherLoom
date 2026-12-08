/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: js/version.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) */
(function (global) {
  'use strict';

  const AetherVersion = Object.freeze({
    PRODUCT_NAME: 'AetherLoom',
    VERSION: '1.0.2',
    BUILD_ID: '20261208_1140',
    LAST_MODIFIED_HKT: '2026-12-08 11:40 HKT',
    PERSPECTIVE: '3rd-person',
    TAGLINE: 'Sunlit Kinetic-Origami & Solarpunk 3D Third-Person Sky-Island Sandbox & Clan World',
    ZERO_SYNTHETIC_DATA: true,
    ZERO_PII: true,
    ZERO_PAY_TO_WIN: true,
    ZERO_LOOT_BOXES: true,
    INCREMENTAL_COGS_USD: '0.000000',
    CHANGELOG: Object.freeze([
      'AL-102-01: 3rd-Person Camera Ground-Clamp (min 1.2m terrain clearance) & High-Contrast Origami Avatar/Wonder Silhouette Polish',
      'AL-102-02: Auto-Dismissing 1-Tap Touch Gesture Onboarding Pill (Drag to Orbit • Pinch to Zoom)',
      'AL-102-03: 1-Tap Clan Wonder Camera Focus smoothly orienting AetherCamera behind avatar facing active Wonder or Hub Portal',
      'AL-102-04: Automated Gate G3 E2E & Safe-DOM Verification (105/105 controls, 0 OWASP sinks, $0.000000 COGS)',
    ]),
  });

  global.AetherVersion = AetherVersion;
})(typeof window !== 'undefined' ? window : globalThis);
