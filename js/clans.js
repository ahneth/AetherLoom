/* AetherLoom v1.2.1 — Build 20261212_0005 | Last Modified: 2026-12-12 00:05 HKT | File: js/clans.js | Author: Ronan Sterling-Kwan (15), Aria Vance-Sato (14), Kai Lindqvist (17) & Priya Nair (18) | AL-1301..1303: Clans ("Weaves"), Collective World Wonders & Ethical Creator Pass Preview */
(function (global) {
  'use strict';

  const CLAN_STORAGE_KEY = 'aetherloom_clan_weave_v1';
  const MAX_CLAN_MEMBERS = 30;

  const PRESET_CLAN_TAGS = Object.freeze({
    solar: Object.freeze({ key: 'solar', tag: 'SOLAR', name: 'Solar Weavers', roomId: 'clan-solar' }),
    origami: Object.freeze({ key: 'origami', tag: 'ORIGAMI', name: 'Origami Guild', roomId: 'clan-origami' }),
    prism: Object.freeze({ key: 'prism', tag: 'PRISM', name: 'Prism Flyers', roomId: 'clan-prism' }),
    cloud: Object.freeze({ key: 'cloud', tag: 'CLOUD', name: 'Cloud Architects', roomId: 'clan-cloud' }),
  });

  const CLAN_EMBLEMS = Object.freeze({
    sun_crest: Object.freeze({ key: 'sun_crest', label: '☀️ Sun Crest', color: '#facc15' }),
    origami_crane: Object.freeze({ key: 'origami_crane', label: '🕊️ Crane', color: '#38bdf8' }),
    prism_star: Object.freeze({ key: 'prism_star', label: '💎 Prism Star', color: '#f472b6' }),
    cloud_wing: Object.freeze({ key: 'cloud_wing', label: '🪽 Cloud Wing', color: '#4ade80' }),
  });

  const CAPE_BANNERS = Object.freeze({
    gold_silk: Object.freeze({ key: 'gold_silk', label: '🟡 Gold Silk', color: '#facc15' }),
    cyan_weave: Object.freeze({ key: 'cyan_weave', label: '🔵 Cyan Weave', color: '#38bdf8' }),
    coral_ribbon: Object.freeze({ key: 'coral_ribbon', label: '🟠 Coral Ribbon', color: '#fb7185' }),
    moss_banner: Object.freeze({ key: 'moss_banner', label: '🟢 Moss Banner', color: '#4ade80' }),
  });

  const WORLD_WONDERS = Object.freeze({
    astral_observatory: Object.freeze({
      id: 'astral_observatory',
      name: 'The Astral Observatory',
      shortLabel: '🔭 Observatory',
      costPerStage: 50,
      maxStage: 3,
      rewardBadge: '🔭 Astral Founder Ornament',
      x: -18, y: 8, z: -28, color: '#38bdf8',
    }),
    cloud_colosseum: Object.freeze({
      id: 'cloud_colosseum',
      name: 'The Cloud Colosseum',
      shortLabel: '🏛️ Colosseum',
      costPerStage: 50,
      maxStage: 3,
      rewardBadge: '🏛️ Sky-Arena Laurel Cape',
      x: 20, y: 9, z: -24, color: '#facc15',
    }),
    grand_sky_bridge: Object.freeze({
      id: 'grand_sky_bridge',
      name: 'The Grand Sky-Bridge',
      shortLabel: '🌉 Sky-Bridge',
      costPerStage: 50,
      maxStage: 3,
      rewardBadge: '🌉 Grand Weaver Crest',
      x: 0, y: 12, z: -34, color: '#c084fc',
    }),
  });

  // AL-1303: Ethical Creator Pass Showcase (Cosmetic-Only Preview Shell — Zero P2W, Zero Loot Boxes, Zero External Webhooks)
  const CREATOR_PASS_SHOWCASE = Object.freeze({
    monthlyPriceUsd: '$4.99/mo',
    annualPriceUsd: '$39.99/yr',
    previewOnly: true,
    zeroPayToWin: true,
    zeroLootBoxes: true,
    zeroExternalPaymentWebhooks: true,
    collections: Object.freeze({
      solar_couture: Object.freeze({ key: 'solar_couture', label: '☀️ Solar Couture', dyePalette: 'solar_gold', gear: 'glider_wings', previewNote: 'Cosmetic-only golden origami trim' }),
      origami_drift: Object.freeze({ key: 'origami_drift', label: '🪁 Origami Drift', dyePalette: 'aether_cyan', gear: 'hoverboard', previewNote: 'Cosmetic-only cyan hoverboard trail' }),
      prism_gala: Object.freeze({ key: 'prism_gala', label: '💎 Prism Gala', dyePalette: 'prism_violet', gear: 'light_staff', previewNote: 'Cosmetic-only violet prism cloak' }),
    }),
  });

  let clanState = {
    activeClanKey: 'solar',
    emblemKey: 'sun_crest',
    bannerKey: 'gold_silk',
    inClanIsland: false,
    memberCount: 1,
    maxMembers: MAX_CLAN_MEMBERS,
    wonders: {
      astral_observatory: { stage: 0, pooledThread: 0, completed: false },
      cloud_colosseum: { stage: 0, pooledThread: 0, completed: false },
      grand_sky_bridge: { stage: 0, pooledThread: 0, completed: false },
    },
    unlockedClanBadges: [],
    activePassPreviewKey: 'solar_couture',
    zeroPii: true,
    syntheticPlayersCount: 0,
  };

  function persistClan() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CLAN_STORAGE_KEY, JSON.stringify(clanState));
      }
    } catch (_e) {}
    return { ok: true, zeroPii: true };
  }

  function loadClan() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(CLAN_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.activeClanKey && PRESET_CLAN_TAGS[parsed.activeClanKey]) {
            clanState = Object.assign({}, clanState, parsed);
          }
        }
      }
    } catch (_e) {}
    return getClanSummary();
  }

  function joinPresetClan(clanKey = 'solar') {
    const clean = String(clanKey || 'solar').toLowerCase().trim();
    if (!PRESET_CLAN_TAGS[clean]) return { ok: false, reason: 'INVALID_CLAN_TAG' };
    clanState.activeClanKey = clean;
    clanState.memberCount = 1;
    persistClan();
    return { ok: true, clan: PRESET_CLAN_TAGS[clean], maxMembers: MAX_CLAN_MEMBERS, zeroPii: true, syntheticPlayersCount: 0 };
  }

  function setClanEmblem(emblemKey = 'sun_crest') {
    const clean = String(emblemKey || 'sun_crest').toLowerCase().trim();
    if (!CLAN_EMBLEMS[clean]) return { ok: false, reason: 'INVALID_EMBLEM' };
    clanState.emblemKey = clean;
    persistClan();
    return { ok: true, emblem: CLAN_EMBLEMS[clean], zeroPii: true };
  }

  function setCapeBanner(bannerKey = 'gold_silk') {
    const clean = String(bannerKey || 'gold_silk').toLowerCase().trim();
    if (!CAPE_BANNERS[clean]) return { ok: false, reason: 'INVALID_BANNER' };
    clanState.bannerKey = clean;
    persistClan();
    return { ok: true, banner: CAPE_BANNERS[clean], zeroPii: true };
  }

  function enterClanSkyIsland() {
    const clan = PRESET_CLAN_TAGS[clanState.activeClanKey] || PRESET_CLAN_TAGS.solar;
    clanState.inClanIsland = true;
    if (global.AetherMultiplayer && typeof global.AetherMultiplayer.connectRoom === 'function') {
      global.AetherMultiplayer.connectRoom('', clan.roomId);
    }
    persistClan();
    return { ok: true, inClanIsland: true, clanName: clan.name, roomId: clan.roomId, syntheticPlayersCount: 0, zeroPii: true };
  }

  function contributeThreadToWonder(wonderId = 'astral_observatory', amount = 50) {
    const meta = WORLD_WONDERS[String(wonderId || '').trim()];
    if (!meta) return { ok: false, reason: 'UNKNOWN_WONDER' };
    const prog = clanState.wonders[meta.id];
    if (prog.completed) return { ok: true, alreadyCompleted: true, wonderId: meta.id, stage: prog.stage };

    const st = global.AetherState ? global.AetherState.getState() : { aetherThread: 0 };
    const spend = Math.max(10, Math.round(Number(amount) || 50));
    if ((st.aetherThread || 0) < spend) {
      return { ok: false, reason: 'INSUFFICIENT_AETHER_THREAD', needed: spend, current: st.aetherThread || 0 };
    }
    st.aetherThread -= spend;
    if (global.AetherState) global.AetherState.persistState();

    prog.pooledThread += spend;
    prog.stage = Math.min(meta.maxStage, Math.floor(prog.pooledThread / meta.costPerStage));
    let newlyCompleted = false;
    if (prog.stage >= meta.maxStage && !prog.completed) {
      prog.completed = true;
      newlyCompleted = true;
      if (!clanState.unlockedClanBadges.includes(meta.rewardBadge)) {
        clanState.unlockedClanBadges.push(meta.rewardBadge);
      }
    }
    persistClan();
    return {
      ok: true,
      wonderId: meta.id,
      wonderName: meta.name,
      stage: prog.stage,
      maxStage: meta.maxStage,
      pooledThread: prog.pooledThread,
      completed: prog.completed,
      newlyCompleted,
      rewardBadge: prog.completed ? meta.rewardBadge : null,
      remainingThread: st.aetherThread,
      zeroPayToWin: true,
      zeroLootBoxes: true,
      zeroPii: true,
    };
  }

  function previewCreatorPassCollection(colKey = 'solar_couture') {
    const col = CREATOR_PASS_SHOWCASE.collections[String(colKey || '').trim()] || CREATOR_PASS_SHOWCASE.collections.solar_couture;
    clanState.activePassPreviewKey = col.key;
    if (global.AetherState) {
      global.AetherState.setAvatarField('dyePalette', col.dyePalette);
      global.AetherState.setAvatarField('gear', col.gear);
    }
    return {
      ok: true,
      collection: col,
      monthlyPriceUsd: CREATOR_PASS_SHOWCASE.monthlyPriceUsd,
      previewOnly: true,
      zeroPayToWin: true,
      zeroLootBoxes: true,
      zeroExternalPaymentWebhooks: true,
      zeroPii: true,
    };
  }

  function getClanSummary() {
    const clan = PRESET_CLAN_TAGS[clanState.activeClanKey] || PRESET_CLAN_TAGS.solar;
    const emblem = CLAN_EMBLEMS[clanState.emblemKey] || CLAN_EMBLEMS.sun_crest;
    const banner = CAPE_BANNERS[clanState.bannerKey] || CAPE_BANNERS.gold_silk;
    const completedWonders = Object.keys(clanState.wonders).filter((k) => clanState.wonders[k].completed);
    return {
      clan,
      emblem,
      banner,
      inClanIsland: clanState.inClanIsland,
      memberCount: clanState.memberCount,
      maxMembers: MAX_CLAN_MEMBERS,
      wonders: clanState.wonders,
      completedWondersCount: completedWonders.length,
      unlockedClanBadges: clanState.unlockedClanBadges.slice(),
      activePassPreviewKey: clanState.activePassPreviewKey,
      syntheticPlayersCount: 0,
      zeroPii: true,
    };
  }

  global.AetherClans = Object.freeze({
    MAX_CLAN_MEMBERS,
    PRESET_CLAN_TAGS,
    CLAN_EMBLEMS,
    CAPE_BANNERS,
    WORLD_WONDERS,
    CREATOR_PASS_SHOWCASE,
    loadClan,
    joinPresetClan,
    setClanEmblem,
    setCapeBanner,
    enterClanSkyIsland,
    contributeThreadToWonder,
    previewCreatorPassCollection,
    getClanSummary,
  });
})(typeof window !== 'undefined' ? window : globalThis);
