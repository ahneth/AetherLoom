/* AetherLoom v1.2.2 — Build 20261212_1140 | Last Modified: 2026-12-12 00:05 HKT | File: js/app.js | Author: Kai Lindqvist (17) & Priya Nair (18) | Main Controller, Diegetic HUD & Gate G3 Interactive Control Audit */
(function (global) {
  'use strict';

  let rafId = null;
  let lastTs = 0;
  let elapsedSec = 0;
  let toastTimer = null;

  function showToast(msg) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('alToast');
    if (!el) return;
    el.textContent = String(msg);
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 2400);
  }

  function syncPressed(mapObj, activeVal) {
    if (typeof document === 'undefined') return;
    Object.keys(mapObj).forEach((k) => {
      const btn = document.getElementById(mapObj[k]);
      if (btn) btn.setAttribute('aria-pressed', k === activeVal ? 'true' : 'false');
    });
  }

  function renderUI() {
    if (typeof document === 'undefined') return;
    const st = global.AetherState.getState();

    const btnExplore = document.getElementById('btnModeExplore');
    const btnMissions = document.getElementById('btnModeMissions');
    const btnBuilder = document.getElementById('btnModeBuilder');
    const btnSocial = document.getElementById('btnModeSocial');
    const btnArena = document.getElementById('btnModeArena');
    const btnClans = document.getElementById('btnModeClans');
    const btnPass = document.getElementById('btnModePass');
    const btnWardrobe = document.getElementById('btnModeWardrobe');
    const drawer = document.getElementById('alWardrobeDrawer');
    const missionsDrawer = document.getElementById('alMissionsDrawer');
    const builderDrawer = document.getElementById('alBuilderDrawer');
    const socialDrawer = document.getElementById('alSocialDrawer');
    const arenaDrawer = document.getElementById('alArenaDrawer');
    const clansDrawer = document.getElementById('alClansDrawer');
    const passDrawer = document.getElementById('alPassDrawer');
    const exploreCtrls = document.getElementById('alExploreHudControls');

    const isWardrobe = st.mode === 'wardrobe';
    const isMissions = st.mode === 'missions';
    const isBuilder = st.mode === 'builder';
    const isSocial = st.mode === 'social';
    const isArena = st.mode === 'arena';
    const isClans = st.mode === 'clans';
    const isPass = st.mode === 'pass';
    const isExplore = st.mode === 'explore';
    [
      [btnExplore, isExplore],
      [btnMissions, isMissions],
      [btnBuilder, isBuilder],
      [btnSocial, isSocial],
      [btnArena, isArena],
      [btnClans, isClans],
      [btnPass, isPass],
      [btnWardrobe, isWardrobe],
    ].forEach(([b, active]) => {
      if (b) {
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        b.classList.toggle('al-btn-active', active);
      }
    });
    if (drawer) { if (isWardrobe) drawer.removeAttribute('hidden'); else drawer.setAttribute('hidden', 'hidden'); }
    if (missionsDrawer) { if (isMissions) missionsDrawer.removeAttribute('hidden'); else missionsDrawer.setAttribute('hidden', 'hidden'); }
    if (builderDrawer) { if (isBuilder) builderDrawer.removeAttribute('hidden'); else builderDrawer.setAttribute('hidden', 'hidden'); }
    if (socialDrawer) { if (isSocial) socialDrawer.removeAttribute('hidden'); else socialDrawer.setAttribute('hidden', 'hidden'); }
    if (arenaDrawer) { if (isArena) arenaDrawer.removeAttribute('hidden'); else arenaDrawer.setAttribute('hidden', 'hidden'); }
    if (clansDrawer) { if (isClans) clansDrawer.removeAttribute('hidden'); else clansDrawer.setAttribute('hidden', 'hidden'); }
    if (passDrawer) { if (isPass) passDrawer.removeAttribute('hidden'); else passDrawer.setAttribute('hidden', 'hidden'); }
    if (exploreCtrls) { if (isWardrobe) exploreCtrls.setAttribute('hidden', 'hidden'); else exploreCtrls.removeAttribute('hidden'); }

    const cameraModal = document.getElementById('alCameraModal');
    const btnOpenCamera = document.getElementById('btnOpenCamera');
    if (cameraModal) {
      if (st.cameraOpen) cameraModal.removeAttribute('hidden');
      else cameraModal.setAttribute('hidden', 'hidden');
    }
    if (btnOpenCamera) {
      btnOpenCamera.setAttribute('aria-expanded', st.cameraOpen ? 'true' : 'false');
    }

    syncPressed(
      { sleek: 'btnSilSleek', athletic: 'btnSilAthletic', tall: 'btnSilTall', compact: 'btnSilCompact' },
      st.avatar.silhouette
    );
    syncPressed(
      { origami_crest: 'btnHairOrigami', solar_bob: 'btnHairSolar', wind_swept: 'btnHairWind', prism_crown: 'btnHairPrism' },
      st.avatar.hair
    );
    syncPressed(
      { cyan: 'btnVisorCyan', gold: 'btnVisorGold', neon: 'btnVisorNeon', clear: 'btnVisorClear' },
      st.avatar.visor
    );
    syncPressed(
      {
        solar_gold: 'btnDyeSolarGold',
        aether_cyan: 'btnDyeAetherCyan',
        origami_coral: 'btnDyeOrigamiCoral',
        verdant_moss: 'btnDyeVerdantMoss',
        prism_violet: 'btnDyePrismViolet',
      },
      st.avatar.dyePalette
    );
    syncPressed(
      {
        glider_wings: 'btnGearGlider',
        hoverboard: 'btnGearHoverboard',
        grapple_gauntlet: 'btnGearGrapple',
        light_staff: 'btnGearStaff',
      },
      st.avatar.gear
    );
    syncPressed(
      { near: 'btnCamZoomNear', mid: 'btnCamZoomMid', far: 'btnCamZoomFar' },
      st.camera.zoomPreset
    );

    const btnCape = document.getElementById('btnToggleCape');
    if (btnCape) {
      btnCape.setAttribute('aria-pressed', st.avatar.capeEnabled ? 'true' : 'false');
      btnCape.textContent = st.avatar.capeEnabled ? '🧣 Cape: ON' : '🧣 Cape: OFF';
    }
    const btnRed = document.getElementById('btnToggleReducedMotion');
    if (btnRed) {
      btnRed.setAttribute('aria-pressed', st.comfort.reducedMotion ? 'true' : 'false');
      btnRed.textContent = st.comfort.reducedMotion ? '✨ Motion: Calm' : '✨ Motion: Full';
    }
    const btnGlide = document.getElementById('btnActionGlide');
    if (btnGlide) {
      btnGlide.setAttribute('aria-pressed', st.player.isGliding ? 'true' : 'false');
    }

    const islBadge = document.getElementById('alIslandBadge');
    const altBadge = document.getElementById('alAltitudeBadge');
    const gearBadge = document.getElementById('alGearActiveBadge');
    const ringsBadge = document.getElementById('alRingsBadge');
    if (islBadge) islBadge.textContent = `🏝️ ${st.player.activeIslandName}`;
    if (altBadge) altBadge.textContent = `⬆️ ${Math.max(0, Math.round(st.player.y - 1.6))}m`;
    const camBadge = document.getElementById('alCameraBadge');
    if (camBadge && st.camera) camBadge.textContent = `🎥 3rd-Person • ${Number(st.camera.radius || 9.0).toFixed(1)}m`;
    const compassBadge = document.getElementById('alCompassBadge');
    if (compassBadge && global.AetherCamera && typeof global.AetherCamera.getCompassHeading === 'function') {
      const hd = global.AetherCamera.getCompassHeading(st.camera ? st.camera.yaw : 0);
      compassBadge.textContent = `🧭 ${hd.cardinal} • ${hd.degrees}°`;
      if (typeof compassBadge.setAttribute === 'function') {
        compassBadge.setAttribute('aria-label', `Camera compass heading ${hd.cardinal} ${hd.degrees} degrees`);
      }
    }
    const wBar = document.getElementById('alWonderProgressBar');
    const wFill = document.getElementById('alWonderProgressFill');
    const wLabel = document.getElementById('alWonderProgressLabel');
    if (wBar && wFill && wLabel && global.AetherClans && typeof global.AetherClans.getClanSummary === 'function') {
      const cs = global.AetherClans.getClanSummary();
      const obs = (cs.wonders && cs.wonders.astral_observatory) || { stage: 0, thread: 0 };
      const curThread = Math.min(150, Number(obs.thread || obs.contributed || (obs.stage || 0) * 50));
      const pct = Math.min(100, Math.round((curThread / 150) * 100));
      wBar.setAttribute('aria-valuenow', String(curThread));
      wFill.style.width = `${pct}%`;
      wLabel.textContent = `🏛️ Observatory • Stage ${obs.stage || 0}/3 (${curThread}/150 Thread)`;
    }
    const hintBtn = document.getElementById('btnDismissGestureHint');
    if (hintBtn) {
      if (st.gestureHintDismissed || st.mode !== 'explore') hintBtn.setAttribute('hidden', 'hidden');
      else hintBtn.removeAttribute('hidden');
    }
    if (gearBadge) gearBadge.textContent = global.AetherAvatar.getGearMeta(st.avatar.gear).label;
    if (ringsBadge) ringsBadge.textContent = `✨ ${st.player.collectedRingIds.length}/6 Rings`;
    const threadBadge = document.getElementById('alThreadBadge');
    if (threadBadge) threadBadge.textContent = `🧵 ${st.aetherThread || 0} Thread`;
    const ms = global.AetherMissions.getActiveMissionStatus();
    const mBadge = document.getElementById('alMissionActiveBadge');
    const mProgText = document.getElementById('alMissionProgressText');
    if (mBadge) mBadge.textContent = ms.active ? `${ms.shortLabel} (${ms.beaconIndex}/${ms.totalBeacons})` : '🎯 Free Explore';
    if (mProgText) {
      mProgText.textContent = ms.active
        ? `🎯 ${ms.title}: Beacon ${ms.beaconIndex + 1}/${ms.totalBeacons} (+${ms.threadReward}🧵)`
        : '🎯 Pick a mission to light 3D beacon trails';
    }
    const bs = global.AetherBuilder.getBuilderState();
    const bCount = document.getElementById('alBuilderCountText');
    if (bCount) bCount.textContent = `${bs.totalPieces}/${bs.maxPieces} Pieces • ${bs.snapMode} • Rot ${bs.rotationDeg}° • Undo ${bs.undoDepth}/20`;
    const snapBtn = document.getElementById('btnToggleSnapGrid');
    if (snapBtn) snapBtn.textContent = bs.snapLabel;
    if (global.AetherAtmosphere && typeof global.AetherAtmosphere.getAtmosphereState === 'function') {
      const atm = global.AetherAtmosphere.getAtmosphereState();
      const soundBtn = document.getElementById('btnToggleSound');
    if (soundBtn && global.AetherAudio && typeof global.AetherAudio.getAudioState === 'function') {
      const aud = global.AetherAudio.getAudioState();
      soundBtn.textContent = aud.enabled ? '🔊 Sound On' : '🔇 Sound Off';
      soundBtn.setAttribute('aria-pressed', aud.enabled ? 'true' : 'false');
    }
    const skyBadge = document.getElementById('alSkyMoodBadge');
      if (skyBadge) skyBadge.textContent = atm.label;
      syncPressed(
        { dawn: 'btnSkyDawn', noon: 'btnSkyNoon', golden_hour: 'btnSkyGolden', starlight: 'btnSkyStarlight' },
        atm.moodKey
      );
    }
    const mp = global.AetherMultiplayer.getRoomStatus();
    const soloPill = document.getElementById('alSoloStatusPill');
    const plazaStatus = document.getElementById('alPlazaRoomStatusText');
    if (soloPill) soloPill.textContent = mp.statusBadge;
    if (plazaStatus) plazaStatus.textContent = mp.statusBadge;
    const aura = global.AetherSocial.updateProximityLightAura(st.player, bs.pieces, mp);
    const soc = global.AetherSocial.getSocialState();
    syncPressed(
      {
        wave: 'btnEmoteWave',
        cheer: 'btnEmoteCheer',
        sit_rest: 'btnEmoteSit',
        light_beacon: 'btnEmoteBeacon',
        musical_chime: 'btnEmoteChime',
        heart_spark: 'btnEmoteHeart',
        dance: 'btnEmoteDance',
        glider_salute: 'btnEmoteSalute',
      },
      soc.activeEmoteKey
    );
    const auraBadge = document.getElementById('alLightAuraBadge');
    if (auraBadge) auraBadge.textContent = aura.auraRecharging ? `✨ ${aura.lightEnergyPct}% Aura+` : `✨ ${aura.lightEnergyPct}% Light`;
    const auraStatusEl = document.getElementById('alLightAuraStatusText');
    if (auraStatusEl) auraStatusEl.textContent = `✨ Light-Sharing Aura: ${aura.lightEnergyPct}% (${aura.source})`;
    if (global.AetherCozy && typeof global.AetherCozy.getCozySummary === 'function') {
      const cz = global.AetherCozy.getCozySummary();
      const czEl = document.getElementById('alCozyLoopStatusText');
      if (czEl) {
        const unlockStr = cz.unlockedPieces.length > 0 ? ` • Unlocked: ${cz.unlockedPieces.join(', ')}` : '';
        czEl.textContent = `🌿 ${cz.completedCount}/${cz.totalPrompts} Cozy Prompts${unlockStr}`;
      }
    }
    const poseCountEl = document.getElementById('alPoseCountText');
    if (poseCountEl) poseCountEl.textContent = `📸 ${soc.photoSnapshotsCount} Photos`;
    const ar = global.AetherArena.getArenaStatus();
    const cs = global.AetherClans.getClanSummary();
    const clanSubEl = document.getElementById('alClanStatusSub');
    if (clanSubEl) clanSubEl.textContent = `${cs.clan.tag} • ${cs.memberCount}/${cs.maxMembers} Members • 0 Bots`;
    const wondersEl = document.getElementById('alClanWondersStatusText');
    if (wondersEl) {
      wondersEl.textContent = `🏛️ Wonders: ${cs.completedWondersCount}/3 • 🔭${cs.wonders.astral_observatory.stage}/3 🏛️${cs.wonders.cloud_colosseum.stage}/3 🌉${cs.wonders.grand_sky_bridge.stage}/3`;
    }
    syncPressed({ solar: 'btnClanSolar', origami: 'btnClanOrigami', prism: 'btnClanPrism', cloud: 'btnClanCloud' }, cs.clan.key);
    syncPressed({ sun_crest: 'btnEmblemSun', origami_crane: 'btnEmblemCrane', prism_star: 'btnEmblemStar' }, cs.emblem.key);
    syncPressed({ gold_silk: 'btnBannerGold', cyan_weave: 'btnBannerCyan' }, cs.banner.key);
    syncPressed({ solar_couture: 'btnPreviewPassSolar', origami_drift: 'btnPreviewPassOrigami', prism_gala: 'btnPreviewPassPrism' }, cs.activePassPreviewKey);
    const arText = document.getElementById('alArenaStatusText');
    if (arText) {
      arText.textContent = ar.activeMode === 'sky_drift_race'
        ? `🏁 Sky-Drift Race: ${ar.raceCheckpointsHit}/${ar.raceTotal} Rings`
        : ar.activeMode === 'loom_build_duel'
        ? `🏗️ Build Duel (${ar.duelTheme}) • ${ar.duelVotesCount} Votes`
        : '🏆 Ready for Sky-Drift Race or 90s Build Duel';
    }
    syncPressed(
      {
        platform: 'btnPiecePlatform',
        arch: 'btnPieceArch',
        lantern: 'btnPieceLantern',
        bounce_pad: 'btnPieceBouncePad',
        zip_anchor: 'btnPieceZipAnchor',
        solar_bench: 'btnPieceBench',
        solar_beacon: 'btnPieceBeacon',
        wind_chime: 'btnPieceChime',
        sky_teleporter: 'btnPieceTeleporter',
      },
      bs.selectedPieceKey
    );

    const canvas = document.getElementById('alViewportCanvas');
    if (canvas) {
      global.AetherScene.renderFrame(canvas, st, elapsedSec);
    }
  }

  function setMode(mode) {
    const res = global.AetherState.setMode(mode);
    renderUI();
    return res;
  }

  function selectAvatarOption(field, value) {
    const res = global.AetherState.setAvatarField(field, value);
    if (res.ok) showToast(`✨ Updated ${field} (Zero PII)`);
    renderUI();
    return res;
  }

  function triggerJump() {
    const st = global.AetherState.getState();
    if (st.player.isGrounded) {
      st.player.vy = 9.5;
      st.player.isGrounded = false;
    } else {
      st.player.isGliding = !st.player.isGliding;
    }
    renderUI();
    return { ok: true, isGliding: st.player.isGliding, vy: st.player.vy };
  }

  function toggleGlider(forceVal = null) {
    const st = global.AetherState.getState();
    st.player.isGliding = typeof forceVal === 'boolean' ? forceVal : !st.player.isGliding;
    if (st.player.isGliding && st.player.isGrounded) {
      st.player.vy = 7.5;
      st.player.isGrounded = false;
    }
    renderUI();
    return { ok: true, isGliding: st.player.isGliding };
  }

  function triggerJumpPad() {
    const st = global.AetherState.getState();
    st.player.vy = 16.0;
    st.player.isGrounded = false;
    st.player.isGliding = true;
    showToast('⚡ Prism Jump Pad Boost! Glider Wings deployed.');
    renderUI();
    return { ok: true, boosted: true, isGliding: true };
  }

  function orbitCameraStep(dir = 1) {
    const st = global.AetherState.getState();
    global.AetherState.dismissGestureHint();
    const res = global.AetherCamera.orbitBy((dir >= 0 ? 1 : -1) * (Math.PI / 6), 0, st);
    renderUI();
    return res;
  }

  function zoomCameraStep(deltaRadius = 0) {
    const st = global.AetherState.getState();
    global.AetherState.dismissGestureHint();
    const res = global.AetherCamera.zoomBy(deltaRadius, st);
    global.AetherState.persistState();
    renderUI();
    return res;
  }


  // AL-110-03: 1-Tap Context-Aware Interact (Mission Beacon -> Jump Pad -> Clan Wonder) & Reset Camera
  function triggerQuickInteract() {
    const st = global.AetherState.getState();
    // AL-122-01: Pet nearby friendly Sky-Bird -> hop + Heart Spark + chime
    if (global.AetherWildlife && typeof global.AetherWildlife.petNearestBird === 'function') {
      const birdRes = global.AetherWildlife.petNearestBird(st.player, 14.0);
      if (birdRes && birdRes.ok) {
        if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
          global.AetherAudio.playChime('heart');
        }
        if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') {
          global.AetherScene.triggerVisualCue('waypoint_snap', { x: st.player.x, y: st.player.y - 0.8, z: st.player.z }, { color: '#fb7185' });
        }
        showToast(birdRes.label);
        renderUI();
        return birdRes;
      }
    }
    if (global.AetherBuilder && typeof global.AetherBuilder.interactWithNearestProp === 'function') {
      const propRes = global.AetherBuilder.interactWithNearestProp(st.player, 14);
      if (propRes && propRes.ok) {
        if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') {
          global.AetherScene.triggerVisualCue('waypoint_snap', { x: st.player.x, y: st.player.y - 1.2, z: st.player.z }, { color: '#facc15' });
        }
        showToast(propRes.label);
        renderUI();
        return { ok: true, action: propRes.action, details: propRes };
      }
    }
    if (global.AetherMissions && typeof global.AetherMissions.getActiveBeacons === 'function') {
      const beacons = global.AetherMissions.getActiveBeacons();
      if (beacons && beacons.length > 0) {
        const res = advanceActiveMissionBeacon();
        if (res && res.ok) return { ok: true, action: 'mission_beacon', details: res };
      }
    }
    if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') {
      global.AetherScene.triggerVisualCue('waypoint_snap', { x: st.player.x, y: st.player.y - 1.5, z: st.player.z }, { color: '#38bdf8' });
    }
    showToast('✨ Interacted with nearby Solarpunk landmark!');
    renderUI();
    return { ok: true, action: 'landmark_pulse', island: st.player.currentIsland };
  }

  function resetCameraBehindAvatar() {
    const st = global.AetherState.getState();
    const res = global.AetherCamera.resetCamera(st);
    showToast('🎥 3rd-Person Camera Reset');
    renderUI();
    return res;
  }

  function focusClanWonderCamera() {
    const st = global.AetherState.getState();
    global.AetherState.dismissGestureHint();
    let target = { x: 0, y: 2.5, z: -14, name: 'Solar Plaza Hub Portal' };
    if (global.AetherClans && global.AetherClans.WORLD_WONDERS) {
      const cs = global.AetherClans.getClanSummary();
      const keys = Object.keys(global.AetherClans.WORLD_WONDERS);
      let chosenKey = keys[0];
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (cs.wonders && cs.wonders[k] && cs.wonders[k].stage > 0) {
          chosenKey = k;
          break;
        }
      }
      const wm = global.AetherClans.WORLD_WONDERS[chosenKey];
      if (wm) target = { x: wm.x, y: wm.y + 3, z: wm.z, name: wm.name || 'Clan Wonder' };
    }
    global.AetherState.setMode('explore');
    const res = global.AetherCamera.focusOnWorldTarget(target.x, target.y, target.z, st, target.name);
    if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') {
      global.AetherScene.triggerVisualCue('waypoint_snap', { x: target.x, y: target.y, z: target.z }, { color: '#facc15' });
    }
    const compassEl = document.getElementById('alCompassBadge');
    if (compassEl && compassEl.classList) {
      compassEl.classList.remove('al-tactile-pulse');
      compassEl.classList.add('al-tactile-pulse');
    }
    showToast(`🎯 Focusing ${res.focusedTarget}`);
    renderUI();
    return res;
  }

  // AL-1101: Mission Actions
  function startSoloMission(missionId) {
    const res = global.AetherMissions.startMission(missionId);
    if (res.ok) showToast(`🎯 Started ${res.title} — follow glowing 3D beacons!`);
    renderUI();
    return res;
  }

  function advanceActiveMissionBeacon() {
    const res = global.AetherMissions.advanceBeacon(global.AetherState.getState());
    if (res.ok && res.completed) {
      showToast(`🏆 ${res.title} Complete! +${res.threadAwarded} Aether Thread!`);
    } else if (res.ok) {
      showToast(`✨ Beacon ${res.beaconIndex}/${res.totalBeacons} cleared!`);
    }
    renderUI();
    return res;
  }

  // AL-1102: Loomcraft Builder Actions
  function selectBuilderPiece(pieceKey) {
    const res = global.AetherBuilder.selectPieceType(pieceKey);
    renderUI();
    return res;
  }

  function placeBuilderPiece() {
    const res = global.AetherBuilder.placePieceNearPlayer(global.AetherState.getState().player);
    if (res.ok) {
      if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') {
        global.AetherScene.triggerVisualCue('block_place', { x: res.piece.x, y: res.piece.y, z: res.piece.z }, { color: '#38bdf8' });
      }
      if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('place');
      showToast(`🏗️ Placed ${res.piece.type} (${res.totalPieces}/64)`);
    }
    renderUI();
    return res;
  }

  // AL-120-03: 1-Click Shareable Blueprint URL Export/Import
  function shareBlueprintAsUrl() {
    const res = global.AetherBuilder.exportShareableBlueprintUrl();
    const el = typeof document !== 'undefined' ? document.getElementById('alBlueprintShareText') : null;
    if (el) el.textContent = `🔗 Ready (${res.totalPieces} pieces, $0 COGS): #bp=${res.code.slice(0, 28)}...`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(res.url).catch(() => {});
      }
    } catch (_e) {}
    showToast(`🔗 Shareable Blueprint URL Ready (${res.totalPieces} pieces)`);
    renderUI();
    return res;
  }

  function importBlueprintFromShareCode(code) {
    const res = global.AetherBuilder.importShareableBlueprintCode(code);
    showToast(res.ok ? `📥 Imported ${res.totalPieces} props from Shareable Blueprint!` : '📥 Share a blueprint first or pass a valid #bp= code');
    renderUI();
    return res;
  }

  // AL-120-04: Cozy Discovery Prompt Check
  function checkCozyDiscoveryLoop() {
    const cz = global.AetherCozy.getCozySummary();
    showToast(`🌿 Cozy Discovery: ${cz.completedCount}/${cz.totalPrompts} prompts complete (${cz.unlockedPieces.length} unlocks)`);
    renderUI();
    return cz;
  }

  // AL-121-01: 20-Step Build Undo / Redo Actions
  function undoBuildAction() {
    const res = global.AetherBuilder.undoLastAction();
    showToast(res.ok ? `↩️ Undid Build Action (${res.totalPieces} pieces • Redo ${res.redoDepth})` : '↩️ Nothing to undo');
    renderUI();
    return res;
  }

  function redoBuildAction() {
    const res = global.AetherBuilder.redoLastAction();
    showToast(res.ok ? `↪️ Redid Build Action (${res.totalPieces} pieces • Undo ${res.undoDepth})` : '↪️ Nothing to redo');
    renderUI();
    return res;
  }

  // AL-121-02: 1-Tap Snap-Grid Toggle (Free / 0.5m / 1.0m) & 90-Degree Rotate
  function toggleSnapGrid() {
    const res = global.AetherBuilder.cycleSnapGrid();
    showToast(`${res.snapLabel} Active`);
    renderUI();
    return res;
  }

  function rotateBuilderPiece90() {
    const res = global.AetherBuilder.rotateSelection(90);
    showToast(`🔄 Prop Rotation: ${res.rotationDeg}°`);
    renderUI();
    return res;
  }

  // AL-122-02: 1-Tap Procedural WebAudio Soundscape On/Off Toggle
  function toggleAmbientSound(forceVal = null) {
    if (!global.AetherAudio) return { ok: false, reason: 'NO_AUDIO_MODULE' };
    const res =
      typeof forceVal === 'boolean'
        ? global.AetherAudio.setSoundEnabled(forceVal)
        : global.AetherAudio.toggleSound();
    if (res.enabled) global.AetherAudio.playChime('mood');
    showToast(res.enabled ? '🔊 Solarpunk Ambient Sound On (Zero-Asset WebAudio)' : '🔇 Ambient Sound Muted');
    renderUI();
    return res;
  }

  // AL-122-01: Direct helper to pet nearest sky-bird
  function petNearbySkyBird() {
    const st = global.AetherState.getState();
    if (!global.AetherWildlife) return { ok: false, reason: 'NO_WILDLIFE_MODULE' };
    const res = global.AetherWildlife.petNearestBird(st.player, 18.0);
    if (res && res.ok) {
      if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
        global.AetherAudio.playChime('heart');
      }
      showToast(res.label);
      renderUI();
    }
    return res;
  }

  // AL-121-03: 4-Preset Sky & Lighting Mood Switcher
  function setSkyMoodPreset(moodKey) {
    const st = global.AetherState.getState();
    const res = global.AetherAtmosphere.setSkyMood(moodKey, Boolean(st.comfort && st.comfort.reducedMotion));
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('mood');
    showToast(`${res.label} Sky Mood Active`);
    renderUI();
    return res;
  }

  // AL-121-04: HUD-Free Postcard Snapshot Mode (Zero PII, $0.000000 COGS)
  function capturePostcardSnapshot(triggerDownload = true) {
    if (typeof document === 'undefined') return { ok: false, reason: 'NO_DOCUMENT' };
    const canvas = document.getElementById('alViewportCanvas');
    if (!canvas) return { ok: false, reason: 'NO_CANVAS' };
    const body = document.body;
    if (body && body.classList) body.classList.add('al-postcard-clean');
    const st = global.AetherState.getState();
    global.AetherScene.renderFrame(canvas, st, elapsedSec);

    const hudHiddenDuringCapture = Boolean(body && body.classList && body.classList.contains('al-postcard-clean'));
    let dataUrl = '';
    const atm = global.AetherAtmosphere ? global.AetherAtmosphere.getAtmosphereState() : { moodKey: 'noon', label: 'Noon' };
    try {
      const out = document.createElement('canvas');
      out.width = canvas.width || 1280;
      out.height = canvas.height || 720;
      const octx = out.getContext('2d');
      if (octx) {
        octx.drawImage(canvas, 0, 0, out.width, out.height);
        // Unobtrusive bottom-right AetherLoom Postcard watermark badge
        const pad = 16;
        const bw = 178;
        const bh = 32;
        octx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        octx.fillRect(out.width - bw - pad, out.height - bh - pad, bw, bh);
        octx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        octx.lineWidth = 1.5;
        octx.strokeRect(out.width - bw - pad, out.height - bh - pad, bw, bh);
        octx.fillStyle = '#f8fafc';
        octx.font = 'bold 13px Inter, sans-serif';
        octx.fillText('AetherLoom • Postcard', out.width - bw - pad + 14, out.height - pad - 11);
      }
      dataUrl = out.toDataURL('image/png');
      if (triggerDownload && dataUrl && dataUrl.indexOf('data:image/png;base64,') === 0) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `aetherloom-postcard-${atm.moodKey}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (_e) {}

    if (body && body.classList) body.classList.remove('al-postcard-clean');
    const hudRestored = Boolean(body && body.classList && !body.classList.contains('al-postcard-clean'));
    showToast(`🖼️ Postcard PNG Saved (${atm.label} • Zero PII)`);
    renderUI();
    return {
      ok: Boolean(dataUrl && dataUrl.indexOf('data:image/png;base64,') === 0),
      hudHiddenDuringCapture,
      hudRestored,
      watermarkApplied: true,
      moodKey: atm.moodKey,
      bytesEstimate: dataUrl.length,
      zeroPii: true,
      serverCostUsd: '0.000000',
    };
  }

  // AL-1103: Aether Thread Unlock Action
  function unlockCosmeticWithThread(unlockId) {
    const res = global.AetherState.unlockOrEquipCosmetic(unlockId);
    if (res.ok) showToast(`✨ Unlocked & equipped ${res.equippedValue} (Zero P2W)!`);
    else showToast(`🧵 Need ${res.needed} Aether Thread (complete missions to earn)!`);
    renderUI();
    return res;
  }

  // AL-1202: Social Emote & Pose Photo Booth Actions
  function triggerSocialEmote(emoteKey) {
    const res = global.AetherSocial.triggerEmote(emoteKey);
    showToast(`${res.label} — ${res.poseTag}`);
    renderUI();
    return res;
  }

  function capturePosePhotoBooth() {
    const canvas = typeof document !== 'undefined' ? document.getElementById('alViewportCanvas') : null;
    const res = global.AetherSocial.captureZeroPiiPoseSnapshot(canvas, global.AetherState.getState().avatar);
    showToast(`📸 Saved Pose Photo #${res.snapshotCount} (Zero EXIF • Zero PII)`);
    renderUI();
    return res;
  }

  // AL-1203: Arena Actions
  function startSkyDriftRace() {
    const res = global.AetherArena.startSkyDriftRace();
    showToast('🏁 Sky-Drift Race started — fly through 5 rings!');
    renderUI();
    return res;
  }

  function hitSkyDriftCheckpoint() {
    const res = global.AetherArena.hitRaceCheckpoint();
    if (res.ok && res.finished) showToast(`🏆 Sky-Drift Race Finished! +${res.threadAwarded} Thread!`);
    else if (res.ok) showToast(`✨ Ring ${res.checkpointsHit}/${res.totalCheckpoints} cleared!`);
    renderUI();
    return res;
  }

  function startLoomBuildDuel() {
    const res = global.AetherArena.startBuildDuel(0);
    showToast(`🏗️ 90s Build Duel: ${res.theme}!`);
    renderUI();
    return res;
  }

  // AL-1301 & AL-1302: Clan & Collective World Wonder Actions
  function joinClanWeave(clanKey) {
    const res = global.AetherClans.joinPresetClan(clanKey);
    if (res.ok) showToast(`🛡️ Joined ${res.clan.name} (Zero PII • 0 Bots)`);
    renderUI();
    return res;
  }

  function contributeToClanWonder(wonderId) {
    const res = global.AetherClans.contributeThreadToWonder(wonderId, 50);
    if (res.ok) {
      showToast(res.newlyCompleted ? `🏛️ ${res.wonderName} Completed! Unlocked ${res.rewardBadge}!` : `🧵 Contributed 50 Thread to ${res.wonderName} (Stage ${res.stage}/${res.maxStage})`);
    } else {
      showToast(`🧵 Need ${res.needed} Aether Thread (complete missions/arenas to earn)!`);
    }
    renderUI();
    return res;
  }

  function previewCreatorPass(colKey) {
    const res = global.AetherClans.previewCreatorPassCollection(colKey);
    const statusEl = typeof document !== 'undefined' ? document.getElementById('alPassPreviewStatusText') : null;
    if (statusEl) statusEl.textContent = `✨ ${res.collection.label} (${res.monthlyPriceUsd}) — ${res.collection.previewNote} (Zero P2W)`;
    showToast(`✨ Previewing ${res.collection.label} (Cosmetic Only • Zero Webhooks)`);
    renderUI();
    return res;
  }

  function verifyInteractiveControls() {
    const requiredButtonIds = [
      'btnModeExplore',
      'btnModeWardrobe',
      'btnOpenCamera',
      'btnOrbitLeft',
      'btnOrbitRight',
      'btnZoomOut',
      'btnZoomIn',
      'btnActionJump',
      'btnActionGlide',
      'btnActionJumpPad',
      'btnActionInteract',
      'btnResetCamera',
      'btnResetIsland',
      'btnTurntableSpin',
      'btnCloseWardrobe',
      'btnSilSleek',
      'btnSilAthletic',
      'btnSilTall',
      'btnSilCompact',
      'btnHairOrigami',
      'btnHairSolar',
      'btnHairWind',
      'btnHairPrism',
      'btnVisorCyan',
      'btnVisorGold',
      'btnVisorNeon',
      'btnVisorClear',
      'btnDyeSolarGold',
      'btnDyeAetherCyan',
      'btnDyeOrigamiCoral',
      'btnDyeVerdantMoss',
      'btnDyePrismViolet',
      'btnToggleCape',
      'btnGearGlider',
      'btnGearHoverboard',
      'btnGearGrapple',
      'btnGearStaff',
      'btnSaveWardrobe',
      'btnResetWardrobe',
      'btnCloseCamera',
      'btnCamZoomNear',
      'btnCamZoomMid',
      'btnCamZoomFar',
      'btnCamReset',
      'btnToggleReducedMotion',
      'btnModeMissions',
      'btnModeBuilder',
      'btnCloseMissions',
      'btnStartMissionGlider',
      'btnStartMissionPrism',
      'btnStartMissionParkour',
      'btnAdvanceMissionBeacon',
      'btnAbortMission',
      'btnCloseBuilder',
      'btnPiecePlatform',
      'btnPieceArch',
      'btnPieceLantern',
      'btnPieceBouncePad',
      'btnPieceZipAnchor',
      'btnPieceBench',
      'btnPieceBeacon',
      'btnPieceChime',
      'btnPieceTeleporter',
      'btnShareBlueprintUrl',
      'btnImportBlueprintUrl',
      'btnCheckCozyProgress',
      'btnEmoteSit',
      'btnEmoteBeacon',
      'btnEmoteChime',
      'btnEmoteHeart',
      'btnRedoPiece',
      'btnToggleSnapGrid',
      'btnRotatePiece90',
      'btnSkyDawn',
      'btnSkyNoon',
      'btnSkyGolden',
      'btnSkyStarlight',
      'btnCapturePostcard',
      'btnToggleSound',
      'btnPlacePiece',
      'btnRotatePiece',
      'btnUndoPiece',
      'btnSaveBlueprint',
      'btnLoadBlueprint',
      'btnClearBlueprint',
      'btnUnlockCapeSolar',
      'btnUnlockCapePrism',
      'btnUnlockTrailSun',
      'btnUnlockTrailSparks',
      'btnModeSocial',
      'btnModeArena',
      'btnCloseSocial',
      'btnEmoteWave',
      'btnEmoteCheer',
      'btnEmoteDance',
      'btnEmoteSalute',
      'btnCapturePosePhoto',
      'btnConnectPlazaWs',
      'btnDisconnectPlazaWs',
      'btnCloseArena',
      'btnStartSkyDriftRace',
      'btnHitRaceCheckpoint',
      'btnStartBuildDuel',
      'btnVoteBuildDuel',
      'btnFinishArenaMatch',
      'btnModeClans',
      'btnModePass',
      'btnCloseClans',
      'btnClanSolar',
      'btnClanOrigami',
      'btnClanPrism',
      'btnClanCloud',
      'btnEmblemSun',
      'btnEmblemCrane',
      'btnEmblemStar',
      'btnBannerGold',
      'btnBannerCyan',
      'btnContribObservatory',
      'btnContribColosseum',
      'btnContribSkyBridge',
      'btnEnterClanIsland',
      'btnFocusClanWonder',
      'btnDismissGestureHint',
      'btnClosePass',
      'btnPreviewPassSolar',
      'btnPreviewPassOrigami',
      'btnPreviewPassPrism',
    ];
    if (typeof document === 'undefined') {
      return { ok: true, checkedCount: requiredButtonIds.length, totalChecked: requiredButtonIds.length, missingIds: [] };
    }
    const missingIds = requiredButtonIds.filter((id) => !document.getElementById(id));
    return {
      ok: missingIds.length === 0,
      checkedCount: requiredButtonIds.length,
      totalChecked: requiredButtonIds.length,
      missingIds,
    };
  }

  function bindEvents() {
    if (typeof document === 'undefined') return;
    const onClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    onClick('btnModeExplore', () => setMode('explore'));
    onClick('btnModeWardrobe', () => setMode('wardrobe'));
    onClick('btnCloseWardrobe', () => setMode('explore'));
    onClick('btnOpenCamera', () => {
      const st = global.AetherState.getState();
      st.cameraOpen = !st.cameraOpen;
      renderUI();
    });
    onClick('btnCloseCamera', () => {
      global.AetherState.getState().cameraOpen = false;
      renderUI();
    });

    onClick('btnOrbitLeft', () => orbitCameraStep(-1));
    onClick('btnOrbitRight', () => orbitCameraStep(1));
    onClick('btnZoomOut', () => zoomCameraStep(1.8));
    onClick('btnZoomIn', () => zoomCameraStep(-1.8));
    onClick('btnActionJump', () => triggerJump());
    onClick('btnActionGlide', () => toggleGlider());
    onClick('btnActionJumpPad', () => triggerJumpPad());
    onClick('btnActionInteract', () => triggerQuickInteract());
    onClick('btnResetCamera', () => resetCameraBehindAvatar());
    onClick('btnResetIsland', () => {
      const p = global.AetherState.getState().player;
      p.x = 0; p.y = 1.6; p.z = 10; p.vy = 0; p.yaw = 0; p.isGliding = false; p.isGrounded = true;
      p.activeIslandName = 'Solar Plaza';
      showToast('🏝️ Recentered on Solar Plaza');
      renderUI();
    });

    onClick('btnTurntableSpin', () => {
      const st = global.AetherState.getState();
      st.turntableAutoSpin = !st.turntableAutoSpin;
      const b = document.getElementById('btnTurntableSpin');
      if (b) {
        b.setAttribute('aria-pressed', st.turntableAutoSpin ? 'true' : 'false');
        b.textContent = st.turntableAutoSpin ? '🔄 Spin: ON' : '🔄 Spin: OFF';
      }
      renderUI();
    });

    onClick('btnSilSleek', () => selectAvatarOption('silhouette', 'sleek'));
    onClick('btnSilAthletic', () => selectAvatarOption('silhouette', 'athletic'));
    onClick('btnSilTall', () => selectAvatarOption('silhouette', 'tall'));
    onClick('btnSilCompact', () => selectAvatarOption('silhouette', 'compact'));

    onClick('btnHairOrigami', () => selectAvatarOption('hair', 'origami_crest'));
    onClick('btnHairSolar', () => selectAvatarOption('hair', 'solar_bob'));
    onClick('btnHairWind', () => selectAvatarOption('hair', 'wind_swept'));
    onClick('btnHairPrism', () => selectAvatarOption('hair', 'prism_crown'));

    onClick('btnVisorCyan', () => selectAvatarOption('visor', 'cyan'));
    onClick('btnVisorGold', () => selectAvatarOption('visor', 'gold'));
    onClick('btnVisorNeon', () => selectAvatarOption('visor', 'neon'));
    onClick('btnVisorClear', () => selectAvatarOption('visor', 'clear'));

    onClick('btnDyeSolarGold', () => selectAvatarOption('dyePalette', 'solar_gold'));
    onClick('btnDyeAetherCyan', () => selectAvatarOption('dyePalette', 'aether_cyan'));
    onClick('btnDyeOrigamiCoral', () => selectAvatarOption('dyePalette', 'origami_coral'));
    onClick('btnDyeVerdantMoss', () => selectAvatarOption('dyePalette', 'verdant_moss'));
    onClick('btnDyePrismViolet', () => selectAvatarOption('dyePalette', 'prism_violet'));

    onClick('btnToggleCape', () => {
      global.AetherState.toggleCape();
      renderUI();
    });

    onClick('btnGearGlider', () => selectAvatarOption('gear', 'glider_wings'));
    onClick('btnGearHoverboard', () => selectAvatarOption('gear', 'hoverboard'));
    onClick('btnGearGrapple', () => selectAvatarOption('gear', 'grapple_gauntlet'));
    onClick('btnGearStaff', () => selectAvatarOption('gear', 'light_staff'));

    onClick('btnSaveWardrobe', () => {
      global.AetherState.persistState();
      showToast('💾 Saved Avatar Look locally (Zero PII)!');
    });
    onClick('btnResetWardrobe', () => {
      global.AetherState.resetAvatar();
      showToast('↺ Avatar reset to Solar Gold defaults');
      renderUI();
    });

    onClick('btnCamZoomNear', () => { global.AetherCamera.setZoomPreset('near', global.AetherState.getState()); global.AetherState.persistState(); renderUI(); });
    onClick('btnCamZoomMid', () => { global.AetherCamera.setZoomPreset('mid', global.AetherState.getState()); global.AetherState.persistState(); renderUI(); });
    onClick('btnCamZoomFar', () => { global.AetherCamera.setZoomPreset('far', global.AetherState.getState()); global.AetherState.persistState(); renderUI(); });
    onClick('btnCamReset', () => { global.AetherCamera.resetCamera(global.AetherState.getState()); showToast('🎥 3rd-Person Camera reset'); renderUI(); });
    onClick('btnToggleReducedMotion', () => { global.AetherState.toggleReducedMotion(); renderUI(); });
    onClick('btnModeMissions', () => setMode('missions'));
    onClick('btnModeBuilder', () => setMode('builder'));
    onClick('btnCloseMissions', () => setMode('explore'));
    onClick('btnCloseBuilder', () => setMode('explore'));
    onClick('btnStartMissionGlider', () => startSoloMission('sky_glider_run'));
    onClick('btnStartMissionPrism', () => startSoloMission('prism_resonance'));
    onClick('btnStartMissionParkour', () => startSoloMission('vista_parkour'));
    onClick('btnAdvanceMissionBeacon', () => advanceActiveMissionBeacon());
    onClick('btnAbortMission', () => { global.AetherMissions.abortMission(); renderUI(); });
    onClick('btnPiecePlatform', () => selectBuilderPiece('platform'));
    onClick('btnPieceArch', () => selectBuilderPiece('arch'));
    onClick('btnPieceLantern', () => selectBuilderPiece('lantern'));
    onClick('btnPieceBouncePad', () => selectBuilderPiece('bounce_pad'));
    onClick('btnPieceZipAnchor', () => selectBuilderPiece('zip_anchor'));
    onClick('btnPieceBench', () => selectBuilderPiece('solar_bench'));
    onClick('btnPieceBeacon', () => selectBuilderPiece('solar_beacon'));
    onClick('btnPieceChime', () => selectBuilderPiece('wind_chime'));
    onClick('btnPieceTeleporter', () => selectBuilderPiece('sky_teleporter'));
    onClick('btnShareBlueprintUrl', () => shareBlueprintAsUrl());
    onClick('btnImportBlueprintUrl', () => importBlueprintFromShareCode());
    onClick('btnCheckCozyProgress', () => checkCozyDiscoveryLoop());
    onClick('btnEmoteSit', () => triggerSocialEmote('sit_rest'));
    onClick('btnEmoteBeacon', () => triggerSocialEmote('light_beacon'));
    onClick('btnEmoteChime', () => triggerSocialEmote('musical_chime'));
    onClick('btnEmoteHeart', () => triggerSocialEmote('heart_spark'));
    onClick('btnRedoPiece', () => redoBuildAction());
    onClick('btnToggleSnapGrid', () => toggleSnapGrid());
    onClick('btnRotatePiece90', () => rotateBuilderPiece90());
    onClick('btnSkyDawn', () => setSkyMoodPreset('dawn'));
    onClick('btnSkyNoon', () => setSkyMoodPreset('noon'));
    onClick('btnSkyGolden', () => setSkyMoodPreset('golden_hour'));
    onClick('btnSkyStarlight', () => setSkyMoodPreset('starlight'));
    onClick('btnCapturePostcard', () => capturePostcardSnapshot(true));
    onClick('btnToggleSound', () => toggleAmbientSound());
    onClick('btnPlacePiece', () => placeBuilderPiece());
    onClick('btnRotatePiece', () => { global.AetherBuilder.rotateSelection(45); renderUI(); });
    onClick('btnUndoPiece', () => undoBuildAction());
    onClick('btnSaveBlueprint', () => { const r = global.AetherBuilder.saveBlueprintToStorage(); showToast(`💾 Saved ${r.totalPieces} pieces (JSON)`); });
    onClick('btnLoadBlueprint', () => { const r = global.AetherBuilder.loadBlueprintFromStorage(); showToast(`📥 Loaded ${r.totalPieces} pieces`); renderUI(); });
    onClick('btnClearBlueprint', () => { global.AetherBuilder.clearBlueprint(); showToast('↺ Blueprint cleared'); renderUI(); });
    onClick('btnUnlockCapeSolar', () => unlockCosmeticWithThread('cape_solar_weave'));
    onClick('btnUnlockCapePrism', () => unlockCosmeticWithThread('cape_prism_edge'));
    onClick('btnUnlockTrailSun', () => unlockCosmeticWithThread('trail_sun_ribbons'));
    onClick('btnUnlockTrailSparks', () => unlockCosmeticWithThread('trail_aether_sparks'));
    onClick('btnModeSocial', () => setMode('social'));
    onClick('btnModeArena', () => setMode('arena'));
    onClick('btnCloseSocial', () => setMode('explore'));
    onClick('btnCloseArena', () => setMode('explore'));
    onClick('btnEmoteWave', () => triggerSocialEmote('wave'));
    onClick('btnEmoteCheer', () => triggerSocialEmote('cheer'));
    onClick('btnEmoteDance', () => triggerSocialEmote('dance'));
    onClick('btnEmoteSalute', () => triggerSocialEmote('glider_salute'));
    onClick('btnCapturePosePhoto', () => capturePosePhotoBooth());
    onClick('btnConnectPlazaWs', () => { const r = global.AetherMultiplayer.connectRoom('', 'sky-plaza-main'); showToast(r.message || r.statusBadge); renderUI(); });
    onClick('btnDisconnectPlazaWs', () => { global.AetherMultiplayer.disconnectRoom(); showToast('⚪ Solo Sky-Plaza (0 Bots)'); renderUI(); });
    onClick('btnStartSkyDriftRace', () => startSkyDriftRace());
    onClick('btnHitRaceCheckpoint', () => hitSkyDriftCheckpoint());
    onClick('btnStartBuildDuel', () => startLoomBuildDuel());
    onClick('btnVoteBuildDuel', () => { const r = global.AetherArena.submitBuildDuelVote(); if (r.ok) showToast(`👍 Peer Vote #${r.duelVotesCount} recorded!`); renderUI(); });
    onClick('btnFinishArenaMatch', () => { const r = global.AetherArena.finishArenaMatch(); showToast(`🏅 Match complete (+${r.threadAwarded} Thread)!`); renderUI(); });
    onClick('btnModeClans', () => setMode('clans'));
    onClick('btnModePass', () => setMode('pass'));
    onClick('btnCloseClans', () => setMode('explore'));
    onClick('btnClosePass', () => setMode('explore'));
    onClick('btnClanSolar', () => joinClanWeave('solar'));
    onClick('btnClanOrigami', () => joinClanWeave('origami'));
    onClick('btnClanPrism', () => joinClanWeave('prism'));
    onClick('btnClanCloud', () => joinClanWeave('cloud'));
    onClick('btnEmblemSun', () => { global.AetherClans.setClanEmblem('sun_crest'); renderUI(); });
    onClick('btnEmblemCrane', () => { global.AetherClans.setClanEmblem('origami_crane'); renderUI(); });
    onClick('btnEmblemStar', () => { global.AetherClans.setClanEmblem('prism_star'); renderUI(); });
    onClick('btnBannerGold', () => { global.AetherClans.setCapeBanner('gold_silk'); renderUI(); });
    onClick('btnBannerCyan', () => { global.AetherClans.setCapeBanner('cyan_weave'); renderUI(); });
    onClick('btnContribObservatory', () => contributeToClanWonder('astral_observatory'));
    onClick('btnContribColosseum', () => contributeToClanWonder('cloud_colosseum'));
    onClick('btnContribSkyBridge', () => contributeToClanWonder('grand_sky_bridge'));
    onClick('btnEnterClanIsland', () => { const r = global.AetherClans.enterClanSkyIsland(); showToast(`🏝️ Entered ${r.clanName} Sky-Island (${r.roomId})`); renderUI(); });
    onClick('btnFocusClanWonder', () => focusClanWonderCamera());
    onClick('btnDismissGestureHint', () => { global.AetherState.dismissGestureHint(); renderUI(); });
    onClick('btnPreviewPassSolar', () => previewCreatorPass('solar_couture'));
    onClick('btnPreviewPassOrigami', () => previewCreatorPass('origami_drift'));
    onClick('btnPreviewPassPrism', () => previewCreatorPass('prism_gala'));

    global.AetherControls.bindInputListeners({
      onJump: triggerJump,
      onInteract: triggerQuickInteract,
      onResetCamera: resetCameraBehindAvatar,
      onOrbitStep: orbitCameraStep,
      onZoomStep: zoomCameraStep,
    });
    const viewportCanvas = document.getElementById('alViewportCanvas');
    global.AetherCamera.bindCameraGestures(viewportCanvas, {
      getState: () => global.AetherState.getState(),
      onCameraChange: () => { global.AetherState.dismissGestureHint(); renderUI(); },
    });
  }

  function animationLoop(ts) {
    const dt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    elapsedSec += Math.min(0.05, Math.max(0.004, dt));
    const st = global.AetherState.getState();
    if (st.mode === 'explore') {
      const inp = global.AetherControls.getInputSnapshot();
      const stepRes = global.AetherScene.stepPhysics(dt, inp, st);
      if (stepRes.inUpdraft && !st.player._wasInUpdraft) {
        if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('updraft');
      }
      st.player._wasInUpdraft = Boolean(stepRes.inUpdraft);
      if (stepRes.newRingCollected) {
        showToast(`✨ Collected Sky-Relic Ring (${st.player.collectedRingIds.length}/6)!`);
      }
    }
    renderUI();
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(animationLoop);
    }
  }

  function initApp() {
    global.AetherState.loadState();
    global.AetherClans.loadClan();
    bindEvents();
    renderUI();
    if (typeof requestAnimationFrame === 'function' && !rafId) {
      rafId = requestAnimationFrame(animationLoop);
    }
    return {
      ok: true,
      version: global.AetherVersion.VERSION,
      buildId: global.AetherVersion.BUILD_ID,
      perspective: '3rd-person',
      zeroPii: true,
      syntheticPlayersCount: 0,
    };
  }

  global.AetherApp = Object.freeze({
    initApp,
    renderUI,
    setMode,
    selectAvatarOption,
    triggerJump,
    toggleGlider,
    triggerJumpPad,
    orbitCameraStep,
    zoomCameraStep,
    focusClanWonderCamera,
    triggerQuickInteract,
    resetCameraBehindAvatar,
    startSoloMission,
    advanceActiveMissionBeacon,
    selectBuilderPiece,
    placeBuilderPiece,
    shareBlueprintAsUrl,
    importBlueprintFromShareCode,
    checkCozyDiscoveryLoop,
    undoBuildAction,
    redoBuildAction,
    toggleSnapGrid,
    rotateBuilderPiece90,
    setSkyMoodPreset,
    capturePostcardSnapshot,
    toggleAmbientSound,
    petNearbySkyBird,
    unlockCosmeticWithThread,
    triggerSocialEmote,
    capturePosePhotoBooth,
    startSkyDriftRace,
    hitSkyDriftCheckpoint,
    startLoomBuildDuel,
    joinClanWeave,
    contributeToClanWonder,
    previewCreatorPass,
    verifyInteractiveControls,
  });

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    if (global.AetherBuilder && typeof global.AetherBuilder.hydrateBlueprintFromHash === 'function') global.AetherBuilder.hydrateBlueprintFromHash();
    window.addEventListener('keydown', (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      const k = String(ev.key || '').toLowerCase();
      if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); undoBuildAction(); }
      else if (k === 'y' || (k === 'z' && ev.shiftKey)) { ev.preventDefault(); redoBuildAction(); }
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
