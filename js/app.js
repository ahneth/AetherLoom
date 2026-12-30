/* AetherLoom v1.5.1 — Build 20261229_2345 | Last Modified: 2026-12-29 23:45 HKT | File: js/app.js | Author: Kai Lindqvist (17) & Elena Park (16) | Approved by: Victor Lin (03), Ronan Sterling-Kwan (15) & Aria Vance-Sato (14) | Sprint: APPROVED_SPRINT_20261229_132 (AL-1410-01..03) */
(function (global) {
  'use strict';

  let rafId = null;
  let lastTs = 0;
  let elapsedSec = 0;
  let toastTimer = null;

  let lastToastMessage = '';
  let toastDisplayCount = 0;
  let toastResetCount = 0;
  let toastDedupCount = 0;
  let toastBurstDedupCount = 0;
  let toastRepeatCount = 0;
  let lastToastTs = 0;
  let toastActive = false;

  // AL-132-02, AL-137-02, AL-1410-01 & AL-1412-01: Single-Node Deduplicated Safe-DOM Toast Engine (textContent only, 600ms duplicate debounce, 2500ms reset)
  const TOAST_DEDUP_DEBOUNCE_MS = 600;
  let toastSuppressedCount = 0;
  function showToast(msg) {
    const cleanText = String(msg == null ? '' : msg).trim();
    if (!cleanText) return;
    const nowMs = Date.now();
    const deltaMs = nowMs - lastToastTs;
    const isDuplicateWithinDebounce = toastActive && cleanText === lastToastMessage && deltaMs <= TOAST_DEDUP_DEBOUNCE_MS;
    if (isDuplicateWithinDebounce) {
      toastDedupCount += 1;
      toastBurstDedupCount += 1;
      toastSuppressedCount += 1;
      toastRepeatCount = Math.max(1, toastRepeatCount) + 1;
      lastToastTs = nowMs;
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
        toastResetCount += 1;
      }
      if (typeof document !== 'undefined') {
        const elDup = document.getElementById('alToast');
        if (elDup) {
          elDup.setAttribute('role', 'status');
          elDup.setAttribute('aria-live', 'polite');
          elDup.setAttribute('aria-atomic', 'true');
          elDup.setAttribute('data-dedup-count', String(toastRepeatCount));
          const dupMsgNode = elDup.querySelector('.al-toast-msg');
          if (dupMsgNode) {
            dupMsgNode.textContent = `${cleanText} (x${toastRepeatCount})`;
          }
          elDup.classList.add('is-visible');
          toastTimer = setTimeout(() => {
            elDup.classList.remove('is-visible');
            elDup.setAttribute('data-dedup-count', '0');
            toastActive = false;
            toastRepeatCount = 0;
            lastToastMessage = '';
            toastTimer = null;
          }, 2500);
        }
      }
      return;
    }
    const isWithinBurst = toastActive && deltaMs <= 250;
    const isDuplicateActive = toastActive && cleanText === lastToastMessage;
    if (isDuplicateActive) {
      toastDedupCount += 1;
      toastRepeatCount = Math.max(1, toastRepeatCount) + 1;
      if (isWithinBurst) toastBurstDedupCount += 1;
    } else if (isWithinBurst) {
      toastBurstDedupCount += 1;
      lastToastMessage = cleanText;
      toastRepeatCount = 1;
    } else {
      lastToastMessage = cleanText;
      toastDisplayCount += 1;
      toastRepeatCount = 1;
    }
    lastToastTs = nowMs;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
      toastResetCount += 1;
    }
    toastActive = true;
    if (typeof document === 'undefined') return;
    const el = document.getElementById('alToast');
    if (!el) return;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    el.setAttribute('data-dedup-count', String(toastRepeatCount));
    let msgNode = el.querySelector('.al-toast-msg');
    if (!msgNode || el.children.length !== 1) {
      while (el.firstChild) {
        el.removeChild(el.firstChild);
      }
      const wrap = document.createElement('span');
      wrap.className = 'al-toast-inner';
      const dot = document.createElement('span');
      dot.className = 'al-toast-badge';
      dot.setAttribute('aria-hidden', 'true');
      msgNode = document.createElement('span');
      msgNode.className = 'al-toast-msg';
      wrap.appendChild(dot);
      wrap.appendChild(msgNode);
      el.appendChild(wrap);
    }
    msgNode.textContent = toastRepeatCount > 1 ? `${cleanText} (x${toastRepeatCount})` : cleanText;
    el.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      el.setAttribute('data-dedup-count', '0');
      toastActive = false;
      toastRepeatCount = 0;
      lastToastMessage = '';
      toastTimer = null;
    }, 2500);
  }


  // AL-138-02: Compact Live Island Piece Counter Badge (#alPieceCounter, Safe-DOM textContent only)
  function syncPieceCounterBadge(pieceCount) {
    if (typeof document === 'undefined') return 0;
    let count = typeof pieceCount === 'number' && Number.isFinite(pieceCount) ? Math.max(0, Math.floor(pieceCount)) : null;
    if (count === null && global.AetherBuilder && typeof global.AetherBuilder.getBuilderState === 'function') {
      const bs = global.AetherBuilder.getBuilderState();
      count = bs && typeof bs.totalPieces === 'number' ? Math.max(0, Math.floor(bs.totalPieces)) : 0;
    }
    if (count === null) count = 0;
    const badge = document.getElementById('alPieceCounter');
    if (badge) {
      if (badge.getAttribute('role') !== 'status') badge.setAttribute('role', 'status');
      if (badge.getAttribute('aria-live') !== 'polite') badge.setAttribute('aria-live', 'polite');
      if (badge.getAttribute('aria-atomic') !== 'true') badge.setAttribute('aria-atomic', 'true');
      badge.setAttribute('aria-label', `Placed island pieces: ${count} of 64`);
      badge.textContent = `🧱 ${count} pcs`;
    }
    syncUndoBadge(); syncComfortMotionButton(); syncJoystickAccessibility();
    return count;
  }

  // AL-139-02: Undo Depth Indicator Badge (#alUndoBadge, Safe-DOM textContent only)
  function syncUndoBadge(undoDepth, maxCapacity) {
    if (typeof document === 'undefined') return '0/20';
    let depth = typeof undoDepth === 'number' && Number.isFinite(undoDepth) ? Math.max(0, Math.floor(undoDepth)) : null;
    let maxCap = typeof maxCapacity === 'number' && Number.isFinite(maxCapacity) ? Math.max(1, Math.floor(maxCapacity)) : null;
    if (global.AetherBuilder) {
      if (depth === null && typeof global.AetherBuilder.getDepth === 'function') {
        depth = Math.max(0, Math.floor(Number(global.AetherBuilder.getDepth()) || 0));
      }
      if (maxCap === null && typeof global.AetherBuilder.getMaxCapacity === 'function') {
        maxCap = Math.max(1, Math.floor(Number(global.AetherBuilder.getMaxCapacity()) || 20));
      }
      if ((depth === null || maxCap === null) && typeof global.AetherBuilder.getBuilderState === 'function') {
        const bs = global.AetherBuilder.getBuilderState();
        if (depth === null) depth = bs && typeof bs.undoDepth === 'number' ? Math.max(0, Math.floor(bs.undoDepth)) : 0;
        if (maxCap === null) maxCap = bs && typeof bs.maxHistory === 'number' ? Math.max(1, Math.floor(bs.maxHistory)) : 20;
      }
    }
    if (depth === null) depth = 0;
    if (maxCap === null) maxCap = 20;
    const formatted = `${depth}/${maxCap}`;
    const badge = document.getElementById('alUndoBadge');
    if (badge) {
      if (badge.getAttribute('role') !== 'status') badge.setAttribute('role', 'status');
      if (badge.getAttribute('aria-live') !== 'polite') badge.setAttribute('aria-live', 'polite');
      if (badge.getAttribute('aria-atomic') !== 'true') badge.setAttribute('aria-atomic', 'true');
      badge.textContent = formatted;
    }
    const undoBtn = document.getElementById('btnUndoPiece');
    if (undoBtn) {
      undoBtn.setAttribute('aria-disabled', depth === 0 ? 'true' : 'false');
      undoBtn.setAttribute('aria-keyshortcuts', 'Control+z Meta+z');
      undoBtn.setAttribute('title', 'Undo Last Piece (Ctrl+Z)');
      undoBtn.setAttribute('aria-label', `Undo Build Action (${formatted}, Ctrl+Z)`);
    }
    return formatted;
  }


  // AL-1414-02: Virtual Joystick & Orbit/Zoom Semantic ARIA & Touch-Action Sync (Safe-DOM setAttribute only)
  function syncJoystickAccessibility() {
    if (typeof document === 'undefined') return;
    const cluster = document.querySelector('.al-stick-cluster');
    if (cluster) {
      cluster.setAttribute('role', 'group');
      cluster.setAttribute('aria-label', 'Movement and Camera Controls');
    }
    const pad = document.getElementById('alStickMove');
    if (pad) {
      pad.setAttribute('role', 'application');
      pad.setAttribute('aria-roledescription', 'virtual joystick');
      pad.setAttribute('aria-label', 'Virtual Movement Joystick — Drag to move avatar');
      if (!pad.hasAttribute('tabindex')) pad.setAttribute('tabindex', '0');
    }
    const knob = document.getElementById('alStickMoveKnob');
    if (knob) knob.setAttribute('aria-hidden', 'true');
    const dpad = document.querySelector('.al-dpad-quick');
    if (dpad) {
      dpad.setAttribute('role', 'group');
      dpad.setAttribute('aria-label', 'Camera Orbit and Zoom Controls');
    }
    const camButtons = [
      ['btnOrbitLeft', 'Orbit Camera Left'],
      ['btnOrbitRight', 'Orbit Camera Right'],
      ['btnZoomOut', 'Zoom Camera Out'],
      ['btnZoomIn', 'Zoom Camera In'],
    ];
    camButtons.forEach(([id, label]) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
      }
    });
  }

  function syncPressed(mapObj, activeVal) {
    if (typeof document === 'undefined') return;
    Object.keys(mapObj).forEach((k) => {
      const btn = document.getElementById(mapObj[k]);
      if (btn) btn.setAttribute('aria-pressed', k === activeVal ? 'true' : 'false');
    });
  }

  let sceneReadyAnnounced = false;

  // AL-146-01: Safe-DOM Screen-Reader Scene-Ready Live Announcement ("AetherLoom world ready")
  function announceSceneReady(frameResult) {
    if (sceneReadyAnnounced) return true;
    if (!frameResult || !frameResult.ok || !frameResult.hasWebGL2) return false;
    if (typeof document === 'undefined') return false;
    let statusEl = document.getElementById('alSceneStatus');
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.id = 'alSceneStatus';
      statusEl.className = 'al-sr-only';
      statusEl.setAttribute('role', 'status');
      statusEl.setAttribute('aria-live', 'polite');
      statusEl.setAttribute('aria-atomic', 'true');
      const shell = document.getElementById('alAppShell') || document.body;
      if (shell) shell.appendChild(statusEl);
    }
    statusEl.textContent = 'AetherLoom world ready';
    statusEl.setAttribute('data-scene-ready', 'true');
    sceneReadyAnnounced = true;
    return true;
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
    const isRedMotion =
      global.AetherState && typeof global.AetherState.isReducedMotion === 'function'
        ? global.AetherState.isReducedMotion(st)
        : Boolean((st.accessibility && st.accessibility.reducedMotion) || (st.comfort && st.comfort.reducedMotion));
    const btnRed = document.getElementById('btnToggleReducedMotion');
    if (btnRed) {
      btnRed.setAttribute('aria-pressed', isRedMotion ? 'true' : 'false');
      btnRed.textContent = isRedMotion ? '✨ Motion: Calm' : '✨ Motion: Full';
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
    if (global.AetherScene && typeof global.AetherScene.getBeaconDistances === 'function') {
      const bDists = global.AetherScene.getBeaconDistances(st.player);
      const bMap = [
        ['spawn_plaza', 'btnBeaconSpawn', 'distBeaconSpawn', 'Spawn Plaza'],
        ['thermal_spire', 'btnBeaconSpire', 'distBeaconSpire', 'Thermal Spire'],
        ['shrine_cove', 'btnBeaconCove', 'distBeaconCove', 'Shrine Cove'],
      ];
      for (let bi = 0; bi < bMap.length; bi += 1) {
        const [bKey, btnId, spanId, bTitle] = bMap[bi];
        const distVal = Number(bDists[bKey] || 0);
        const distTxt = `${distVal}m`;
        const spanEl = document.getElementById(spanId);
        if (spanEl && spanEl.textContent !== distTxt) {
          spanEl.textContent = distTxt;
        }
        const btnEl = document.getElementById(btnId);
        if (btnEl && typeof btnEl.setAttribute === 'function') {
          const nextAria = `Teleport to ${bTitle} (${distTxt} away)`;
          if (btnEl.getAttribute('aria-label') !== nextAria) {
            btnEl.setAttribute('aria-label', nextAria);
          }
        }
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
    syncPieceCounterBadge(bs.totalPieces);
    const snapBtn = document.getElementById('btnToggleSnapGrid');
    if (snapBtn) snapBtn.textContent = bs.snapLabel;
    // AL-126-01: Sync Lantern Glow toggle buttons
    const glowOn = Boolean(bs.lanternGlowEnabled);
    const btnQuickLantern = document.getElementById('btnQuickLantern');
    if (btnQuickLantern) {
      btnQuickLantern.setAttribute('aria-pressed', glowOn ? 'true' : 'false');
      btnQuickLantern.classList.toggle('al-lantern-active', glowOn);
      btnQuickLantern.textContent = glowOn ? '🏮 Glow' : '🌙 Dim';
    }
    const btnBuilderLantern = document.getElementById('btnToggleLanternGlow');
    if (btnBuilderLantern) {
      btnBuilderLantern.setAttribute('aria-pressed', glowOn ? 'true' : 'false');
      btnBuilderLantern.classList.toggle('al-lantern-active', glowOn);
      btnBuilderLantern.textContent = glowOn ? '🏮 Glow: On' : '🌙 Glow: Off';
    }
    // AL-126-03: Sync 3-Slot Local World Save Switcher badges
    if (Array.isArray(bs.worldSlots)) {
      for (let i = 0; i < bs.worldSlots.length; i += 1) {
        const ws = bs.worldSlots[i];
        const sBtn = document.getElementById('btnWorldSlot' + ws.slot);
        if (sBtn) {
          sBtn.setAttribute('aria-pressed', ws.active ? 'true' : 'false');
          sBtn.classList.toggle('al-slot-active', Boolean(ws.active));
          sBtn.textContent = ws.pieceCount > 0 ? `🏝️ ${ws.slot} (${ws.pieceCount})` : `🏝️ ${ws.slot}`;
        }
      }
    }
    if (global.AetherAtmosphere && typeof global.AetherAtmosphere.getAtmosphereState === 'function') {
      const atm = global.AetherAtmosphere.getAtmosphereState();
      const soundBtn = document.getElementById('btnAudioMute');
      if (soundBtn && global.AetherAudio && typeof global.AetherAudio.getAudioState === 'function') {
        const aud = global.AetherAudio.getAudioState();
        const isMuted = !aud.enabled;
        const sIcon = soundBtn.querySelector('.al-sound-icon');
        const sLbl = soundBtn.querySelector('.al-sound-label');
        if (sIcon && sLbl) {
          sIcon.textContent = isMuted ? '🔇' : '🔊';
          sLbl.textContent = isMuted ? ' Muted' : ' Sound On';
        } else {
          soundBtn.textContent = isMuted ? '🔇 Muted' : '🔊 Sound On';
        }
        soundBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
        soundBtn.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
        soundBtn.classList.toggle('al-sound-muted', isMuted);
      }
    const skyBadge = document.getElementById('alSkyMoodBadge');
      if (skyBadge) skyBadge.textContent = atm.label;
      syncPressed(
        { dawn: 'btnSkyDawn', noon: 'btnSkyNoon', golden_hour: 'btnSkyGolden', starlight: 'btnSkyStarlight' },
        atm.moodKey
      );
      syncPressed(
        { dawn: 'btnQuickSkyDawn', noon: 'btnQuickSkyDay', golden_hour: 'btnQuickSkyGolden', starlight: 'btnQuickSkyStarlight' },
        atm.moodKey
      );
      const skyPresetNames = {
        dawn: 'Cyber Dawn',
        noon: 'Sol Meridian',
        golden_hour: 'Dusk Ember',
        starlight: 'Aether Void',
      };
      const skyQuickIds = { dawn: 'btnQuickSkyDawn', noon: 'btnQuickSkyDay', golden_hour: 'btnQuickSkyGolden', starlight: 'btnQuickSkyStarlight' };
      const skyModalIds = { dawn: 'btnSkyDawn', noon: 'btnSkyNoon', golden_hour: 'btnSkyGolden', starlight: 'btnSkyStarlight' };
      Object.keys(skyPresetNames).forEach((k) => {
        const pname = skyPresetNames[k];
        [skyQuickIds[k], skyModalIds[k]].forEach((bid) => {
          const b = document.getElementById(bid);
          if (!b) return;
          b.setAttribute('role', 'button');
          b.setAttribute('aria-label', `Set sky mood to ${pname}`);
        });
      });
      syncQuickAtmoRovingTabindex(atm.moodKey);
      const wBtn = document.getElementById('btnQuickWeather');
      if (wBtn) {
        const wOn = Boolean(atm.weatherEnabled);
        wBtn.setAttribute('aria-pressed', wOn ? 'true' : 'false');
        wBtn.classList.toggle('al-weather-active', wOn);
        wBtn.textContent = wOn ? (atm.weatherIcon || '🌸') : '☁️';
        wBtn.title = wOn ? `Ambient Weather: ${atm.weatherLabel || 'On'} (Tap to pause)` : 'Ambient Weather: Off (Tap to enable)';
      }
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
    syncEmoteBarRovingTabindex(soc.activeEmoteKey);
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
      const frameRes = global.AetherScene.renderFrame(canvas, st, elapsedSec);
      announceSceneReady(frameRes);
    if (typeof global.AetherScene.paintMaterialSwatches === 'function') { global.AetherScene.paintMaterialSwatches(); }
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

  function resetCameraBehindAvatar(smooth = true) {
    const st = global.AetherState.getState();
    const res =
      smooth && global.AetherCamera && typeof global.AetherCamera.smoothResetBehindAvatar === 'function'
        ? global.AetherCamera.smoothResetBehindAvatar(st)
        : global.AetherCamera.resetCamera(st);
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('camera');
    }
    showToast('Camera Reset');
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

  // AL-123-03: Raycast click-to-place & right-click-to-remove on WebGL canvas
  function placePieceAtScreenPoint(clientX, clientY) {
    if (!global.AetherScene || typeof global.AetherScene.raycastBuildSurface !== 'function') {
      return placeBuilderPiece();
    }
    const hit = global.AetherScene.raycastBuildSurface(clientX, clientY);
    if (!hit || !hit.ok) return { ok: false, reason: 'NO_RAYCAST_HIT' };
    const res = global.AetherBuilder.placePieceAt(hit.x, hit.y, hit.z);
    if (res && res.ok) {
      if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('place');
      showToast(`🏗️ Raycast Placed ${res.piece.type} (${res.totalPieces}/64)`);
    }
    renderUI();
    return res;
  }

  function removePieceAtScreenPoint(clientX, clientY) {
    if (!global.AetherScene || typeof global.AetherScene.raycastPlacedPiece !== 'function') {
      return { ok: false, reason: 'NO_RAYCAST_REMOVE' };
    }
    const hit = global.AetherScene.raycastPlacedPiece(clientX, clientY);
    if (!hit || !hit.ok || !hit.pieceId) return { ok: false, reason: 'NO_PIECE_HIT' };
    const res = global.AetherBuilder.removePieceById(hit.pieceId);
    if (res && res.ok) {
      if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('undo');
      showToast(`🗑️ Removed ${res.removed.type} (${res.totalPieces}/64)`);
    }
    renderUI();
    return res;
  }

  function togglePointerLockMode() {
    const canvas = typeof document !== 'undefined' ? document.getElementById('alViewportCanvas') : null;
    const st = global.AetherState.getState();
    const res = global.AetherCamera.togglePointerLock(canvas, st);
    showToast(res.locked ? '🔒 PointerLock Orbit Active (Esc to release)' : '🔓 Drag-Orbit Mode Active');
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

  // AL-121-01, AL-132-02 & AL-1414-01: 20-Step Build Undo / Redo Actions with Empty-Stack Guard
  function undoBuildAction() {
    const depthBefore =
      global.AetherBuilder && typeof global.AetherBuilder.getDepth === 'function'
        ? Math.max(0, Math.floor(Number(global.AetherBuilder.getDepth()) || 0))
        : null;
    if (depthBefore === 0) {
      showToast('Nothing to undo');
      syncUndoBadge(0);
      return { ok: false, reason: 'EMPTY_UNDO_STACK', totalPieces: 0, undoDepth: 0, redoDepth: 0 };
    }
    const res = global.AetherBuilder.undoLastAction();
    if (res.ok && global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('undo');
    }
    showToast(
      res.ok
        ? `↩️ Undo step: ${res.undoDepth}/20 (${res.totalPieces} pieces • Redo ${res.redoDepth})`
        : 'Nothing to undo'
    );
    renderUI();
    return res;
  }

  function redoBuildAction() {
    const res = global.AetherBuilder.redoLastAction();
    if (res.ok && global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('build');
    }
    showToast(
      res.ok
        ? `↪️ Redo applied — Undo step: ${res.undoDepth}/20 (${res.totalPieces} pieces)`
        : '↪️ Nothing to redo'
    );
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
    const isMuted = !res.enabled;
    const ariaPressed = isMuted ? 'true' : 'false';
    const ariaLabel = isMuted ? 'Unmute sound' : 'Mute sound';
    const toastMsg = isMuted ? 'Sound muted' : 'Sound on';
    if (typeof document !== 'undefined') {
      const soundBtn = document.getElementById('btnAudioMute');
      if (soundBtn) {
        soundBtn.setAttribute('aria-pressed', ariaPressed);
        soundBtn.setAttribute('aria-label', ariaLabel);
        soundBtn.classList.toggle('al-sound-muted', isMuted);
      }
    }
    if (res.enabled) global.AetherAudio.playChime('mood');
    showToast(toastMsg);
    renderUI();
    return Object.assign({}, res, { ariaPressed, ariaLabel, toastMessage: toastMsg });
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

  // AL-121-03 & AL-1416-02: 4-Preset Sky & Lighting Mood Switcher (Smooth Interpolation / Instant Reduced-Motion Snap)
  function setSkyMoodPreset(moodKey) {
    const st = global.AetherState.getState();
    const isReduced = Boolean(
      (global.AetherState && typeof global.AetherState.isReducedMotion === 'function' && global.AetherState.isReducedMotion(st)) ||
      (st.accessibility && st.accessibility.reducedMotion) ||
      (st.comfort && st.comfort.reducedMotion) ||
      (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
    const res = global.AetherAtmosphere.setSkyMood(moodKey, isReduced);
    if (global.AetherAudio && typeof global.AetherAudio.setAtmospherePreset === 'function') {
      global.AetherAudio.setAtmospherePreset(moodKey);
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('mood');
    showToast(`${res.label} Sky Mood Active`);
    renderUI();
    return res;
  }

  // AL-149-02: Smooth edge-visible scroll helper for roving keyboard focus
  function scrollRovingTargetIntoView(el) {
    if (!el || typeof el.scrollIntoView !== 'function') return;
    let behavior = 'smooth';
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        behavior = 'auto';
      }
    } catch (_e) {}
    try {
      el.scrollIntoView({ behavior, block: 'nearest', inline: 'nearest' });
    } catch (_e) {
      try { el.scrollIntoView(); } catch (_e2) {}
    }
  }

  // AL-138-01 & AL-141-01: Keyboard Sky Preset Cycle (KeyT) & #alQuickAtmoRow Roving Focus
  const SKY_CYCLE_ORDER = Object.freeze(['dawn', 'noon', 'golden_hour', 'starlight']);
  const QUICK_SKY_PRESET_IDS = Object.freeze([
    'btnQuickSkyDawn',
    'btnQuickSkyDay',
    'btnQuickSkyGolden',
    'btnQuickSkyStarlight',
  ]);
  let quickAtmoRovingIndex = 1;
  let lastSyncedAtmoMoodKey = 'noon';
  let quickAtmoRovingBound = false;

  function syncQuickAtmoRovingTabindex(activeMoodKey, focusIndexOverride) {
    if (typeof document === 'undefined') return quickAtmoRovingIndex;
    const moodIdx = SKY_CYCLE_ORDER.indexOf(activeMoodKey);
    if (typeof focusIndexOverride === 'number' && focusIndexOverride >= 0 && focusIndexOverride < QUICK_SKY_PRESET_IDS.length) {
      quickAtmoRovingIndex = focusIndexOverride;
      if (moodIdx >= 0) lastSyncedAtmoMoodKey = activeMoodKey;
    } else if (moodIdx >= 0 && activeMoodKey !== lastSyncedAtmoMoodKey) {
      quickAtmoRovingIndex = moodIdx;
      lastSyncedAtmoMoodKey = activeMoodKey;
    }
    QUICK_SKY_PRESET_IDS.forEach((btnId, i) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.setAttribute('tabindex', i === quickAtmoRovingIndex ? '0' : '-1');
      if (moodIdx >= 0) {
        const isPressed = i === moodIdx;
        btn.setAttribute('aria-pressed', isPressed ? 'true' : 'false');
        btn.classList.toggle('al-mood-active', isPressed);
      }
    });
    return quickAtmoRovingIndex;
  }

  function initQuickAtmoRovingFocus() {
    if (typeof document === 'undefined' || quickAtmoRovingBound) return false;
    const row = document.getElementById('alQuickAtmoRow');
    if (!row) return false;
    quickAtmoRovingBound = true;
    row.addEventListener('keydown', (ev) => {
      const target = ev.target;
      const currentIdx = target && target.id ? QUICK_SKY_PRESET_IDS.indexOf(target.id) : -1;
      if (currentIdx < 0) return;
      let nextIdx = -1;
      if (ev.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % QUICK_SKY_PRESET_IDS.length;
      } else if (ev.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + QUICK_SKY_PRESET_IDS.length) % QUICK_SKY_PRESET_IDS.length;
      } else if (ev.key === 'Home') {
        nextIdx = 0;
      } else if (ev.key === 'End') {
        nextIdx = QUICK_SKY_PRESET_IDS.length - 1;
      }
      if (nextIdx < 0) return;
      ev.preventDefault();
      quickAtmoRovingIndex = nextIdx;
      QUICK_SKY_PRESET_IDS.forEach((btnId, i) => {
        const btn = document.getElementById(btnId);
        if (btn) btn.setAttribute('tabindex', i === nextIdx ? '0' : '-1');
      });
      const nextBtn = document.getElementById(QUICK_SKY_PRESET_IDS[nextIdx]);
      if (nextBtn && typeof nextBtn.focus === 'function') {
        try { nextBtn.focus(); scrollRovingTargetIntoView(nextBtn); } catch (_e) {}
      }
    });
    row.addEventListener('focusin', (ev) => {
      const target = ev.target;
      const idx = target && target.id ? QUICK_SKY_PRESET_IDS.indexOf(target.id) : -1;
      if (idx >= 0) {
        quickAtmoRovingIndex = idx;
        QUICK_SKY_PRESET_IDS.forEach((btnId, i) => {
          const btn = document.getElementById(btnId);
          if (btn) btn.setAttribute('tabindex', i === idx ? '0' : '-1');
        });
      }
    });
    syncQuickAtmoRovingTabindex(
      global.AetherAtmosphere && typeof global.AetherAtmosphere.getAtmosphereState === 'function'
        ? (global.AetherAtmosphere.getAtmosphereState().moodKey || 'noon')
        : 'noon'
    );
    return true;
  }

  // AL-144-01: #alQuickAtmoRow[role="toolbar"] WAI-ARIA Roving Focus for Quick Utility Controls
  const QUICK_TOOLBAR_CONTROL_IDS = Object.freeze([
    'btnQuickWeather',
    'btnMoteDensity',
    'btnUltraRealism',
    'btnComfortMotion',
    'btnQuickPostcard',
    'btnPhotoMode',
    'btnAudioMute',
    'btnHudCollapse',
    'btnCameraReset',
    'btnControlsHint',
  ]);
  let quickToolbarRovingIndex = 0;
  let quickToolbarRovingBound = false;

  function getVisibleQuickToolbarIds() {
    if (typeof document === 'undefined') return QUICK_TOOLBAR_CONTROL_IDS.slice();
    return QUICK_TOOLBAR_CONTROL_IDS.filter((id) => {
      const el = document.getElementById(id);
      if (!el) return false;
      try {
        const style = typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(el)
          : null;
        return !style || (style.display !== 'none' && style.visibility !== 'hidden');
      } catch (_e) {
        return true;
      }
    });
  }

  function syncQuickToolbarRovingTabindex(activeBtnId) {
    if (typeof document === 'undefined') return quickToolbarRovingIndex;
    const idx = QUICK_TOOLBAR_CONTROL_IDS.indexOf(activeBtnId);
    if (idx >= 0) quickToolbarRovingIndex = idx;
    QUICK_TOOLBAR_CONTROL_IDS.forEach((btnId, i) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.setAttribute('tabindex', i === quickToolbarRovingIndex ? '0' : '-1');
    });
    return quickToolbarRovingIndex;
  }

  function initQuickToolbarRovingFocus() {
    if (typeof document === 'undefined' || quickToolbarRovingBound) return false;
    const row = document.getElementById('alQuickAtmoRow');
    if (!row) return false;
    quickToolbarRovingBound = true;
    row.addEventListener('keydown', (ev) => {
      const target = ev.target;
      const btnId = target && target.id ? target.id : '';
      if (QUICK_TOOLBAR_CONTROL_IDS.indexOf(btnId) < 0) return;
      const visibleIds = getVisibleQuickToolbarIds();
      if (!visibleIds.length) return;
      const curPos = visibleIds.indexOf(btnId);
      if (curPos < 0) return;
      let nextPos = -1;
      if (ev.key === 'ArrowRight') {
        nextPos = (curPos + 1) % visibleIds.length;
      } else if (ev.key === 'ArrowLeft') {
        nextPos = (curPos - 1 + visibleIds.length) % visibleIds.length;
      } else if (ev.key === 'Home') {
        nextPos = 0;
      } else if (ev.key === 'End') {
        nextPos = visibleIds.length - 1;
      }
      if (nextPos < 0) return;
      ev.preventDefault();
      const nextId = visibleIds[nextPos];
      syncQuickToolbarRovingTabindex(nextId);
      const nextBtn = document.getElementById(nextId);
      if (nextBtn && typeof nextBtn.focus === 'function') {
        try { nextBtn.focus(); scrollRovingTargetIntoView(nextBtn); } catch (_e) {}
      }
    });
    row.addEventListener('focusin', (ev) => {
      const target = ev.target;
      const btnId = target && target.id ? target.id : '';
      if (QUICK_TOOLBAR_CONTROL_IDS.indexOf(btnId) >= 0) {
        syncQuickToolbarRovingTabindex(btnId);
      }
    });
    syncQuickToolbarRovingTabindex(QUICK_TOOLBAR_CONTROL_IDS[quickToolbarRovingIndex]);
    return true;
  }

  // AL-142-01: #alEmoteBar Arrow-Key Roving Focus & Digit1-Digit8 Quick Keys
  const EMOTE_BAR_SLOTS = Object.freeze([
    Object.freeze({ id: 'btnEmoteWave', key: 'wave', code: 'Digit1', digit: '1', label: 'Wave' }),
    Object.freeze({ id: 'btnEmoteCheer', key: 'cheer', code: 'Digit2', digit: '2', label: 'Cheer' }),
    Object.freeze({ id: 'btnEmoteDance', key: 'dance', code: 'Digit3', digit: '3', label: 'Dance' }),
    Object.freeze({ id: 'btnEmoteSit', key: 'sit_rest', code: 'Digit4', digit: '4', label: 'Sit / Rest' }),
    Object.freeze({ id: 'btnEmoteBeacon', key: 'light_beacon', code: 'Digit5', digit: '5', label: 'Light Beacon' }),
    Object.freeze({ id: 'btnEmoteChime', key: 'musical_chime', code: 'Digit6', digit: '6', label: 'Chime' }),
    Object.freeze({ id: 'btnEmoteHeart', key: 'heart_spark', code: 'Digit7', digit: '7', label: 'Heart Spark' }),
    Object.freeze({ id: 'btnEmoteSalute', key: 'glider_salute', code: 'Digit8', digit: '8', label: 'Salute' }),
  ]);
  let emoteBarRovingIndex = 0;
  let lastSyncedEmoteKey = 'wave';
  let emoteBarRovingBound = false;

  function syncEmoteBarRovingTabindex(activeEmoteKey, focusIndexOverride) {
    if (typeof document === 'undefined') return emoteBarRovingIndex;
    const activeIdx = EMOTE_BAR_SLOTS.findIndex((slot) => slot.key === activeEmoteKey);
    if (typeof focusIndexOverride === 'number' && focusIndexOverride >= 0 && focusIndexOverride < EMOTE_BAR_SLOTS.length) {
      emoteBarRovingIndex = focusIndexOverride;
      if (activeIdx >= 0) lastSyncedEmoteKey = activeEmoteKey;
    } else if (activeIdx >= 0 && activeEmoteKey !== lastSyncedEmoteKey) {
      emoteBarRovingIndex = activeIdx;
      lastSyncedEmoteKey = activeEmoteKey;
    }
    EMOTE_BAR_SLOTS.forEach((slot, i) => {
      const btn = document.getElementById(slot.id);
      if (!btn) return;
      btn.setAttribute('tabindex', i === emoteBarRovingIndex ? '0' : '-1');
      if (activeIdx >= 0) {
        btn.setAttribute('aria-pressed', i === activeIdx ? 'true' : 'false');
      }
    });
    return emoteBarRovingIndex;
  }

  function initEmoteBarRovingFocus() {
    if (typeof document === 'undefined' || emoteBarRovingBound) return false;
    const bar = document.getElementById('alEmoteBar');
    if (!bar) return false;
    emoteBarRovingBound = true;
    // AL-1413-01: Safe-DOM attribute-only alignment on #alEmoteBar buttons (0 .innerHTML)
    EMOTE_BAR_SLOTS.forEach((slot) => {
      const btn = document.getElementById(slot.id);
      if (!btn) return;
      btn.setAttribute('title', `${slot.label} (${slot.digit})`);
      btn.setAttribute('aria-label', `${slot.label} (Hotkey: ${slot.digit})`);
      btn.setAttribute('aria-keyshortcuts', slot.digit);
    });
    // AL-1413-02: Safe-DOM shortcut hint alignment on #btnCameraReset (0 .innerHTML)
    const camResetBtn = document.getElementById('btnCameraReset');
    if (camResetBtn) {
      camResetBtn.setAttribute('title', 'Reset Camera (R)');
      camResetBtn.setAttribute('aria-label', 'Reset Camera view to default orientation (Hotkey: R)');
      camResetBtn.setAttribute('aria-keyshortcuts', 'r');
    }
    bar.addEventListener('keydown', (ev) => {
      const target = ev.target;
      const currentIdx = target && target.id ? EMOTE_BAR_SLOTS.findIndex((slot) => slot.id === target.id) : -1;
      if (currentIdx < 0) return;
      let nextIdx = -1;
      if (ev.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % EMOTE_BAR_SLOTS.length;
      } else if (ev.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + EMOTE_BAR_SLOTS.length) % EMOTE_BAR_SLOTS.length;
      } else if (ev.key === 'Home') {
        nextIdx = 0;
      } else if (ev.key === 'End') {
        nextIdx = EMOTE_BAR_SLOTS.length - 1;
      }
      if (nextIdx < 0) return;
      ev.preventDefault();
      emoteBarRovingIndex = nextIdx;
      EMOTE_BAR_SLOTS.forEach((slot, i) => {
        const btn = document.getElementById(slot.id);
        if (btn) btn.setAttribute('tabindex', i === nextIdx ? '0' : '-1');
      });
      const nextBtn = document.getElementById(EMOTE_BAR_SLOTS[nextIdx].id);
      if (nextBtn && typeof nextBtn.focus === 'function') {
        try { nextBtn.focus(); scrollRovingTargetIntoView(nextBtn); } catch (_e) {}
      }
    });
    bar.addEventListener('focusin', (ev) => {
      const target = ev.target;
      const idx = target && target.id ? EMOTE_BAR_SLOTS.findIndex((slot) => slot.id === target.id) : -1;
      if (idx >= 0) {
        emoteBarRovingIndex = idx;
        EMOTE_BAR_SLOTS.forEach((slot, i) => {
          const btn = document.getElementById(slot.id);
          if (btn) btn.setAttribute('tabindex', i === idx ? '0' : '-1');
        });
      }
    });
    syncEmoteBarRovingTabindex(lastSyncedEmoteKey, emoteBarRovingIndex);
    return true;
  }

  // AL-143-01 & AL-1415-01: WAI-ARIA Roving Focus, Selection State & Piece-Count Badge Sync for #alBlueprintBar
  const BLUEPRINT_BAR_SLOTS = Object.freeze([
    Object.freeze({ id: 'btnBlueprintArchway', key: 'archway', name: 'Archway', emoji: '⛩️', defaultPieces: 5 }),
    Object.freeze({ id: 'btnBlueprintLanternShrine', key: 'lantern_shrine', name: 'Lantern Shrine', emoji: '🏮', defaultPieces: 6 }),
    Object.freeze({ id: 'btnBlueprintGardenGazebo', key: 'garden_gazebo', name: 'Garden Gazebo', emoji: '🌿', defaultPieces: 7 }),
  ]);
  const ISLAND_BLUEPRINT_SLOTS = Object.freeze([
    Object.freeze({ id: 'btnIslandWindmillTerrace', key: 'windmill_terrace' }),
    Object.freeze({ id: 'btnIslandShrineSanctuary', key: 'shrine_sanctuary' }),
  ]);
  let blueprintBarRovingIndex = 0;
  let islandBlueprintRovingIndex = 0;
  let blueprintBarRovingBound = false;
  let activeCozyBlueprintKey = '';

  function getStarterBlueprintPieceCount(slot) {
    if (global.AetherBuilder && global.AetherBuilder.STARTER_BLUEPRINTS && global.AetherBuilder.STARTER_BLUEPRINTS[slot.key]) {
      const bp = global.AetherBuilder.STARTER_BLUEPRINTS[slot.key];
      if (bp && Array.isArray(bp.pieces)) return bp.pieces.length;
    }
    return slot.defaultPieces || 0;
  }

  function syncBlueprintBarRovingTabindex(activeKey, focusIndexOverride) {
    if (typeof document === 'undefined') return blueprintBarRovingIndex;
    const keyIdx = activeKey ? BLUEPRINT_BAR_SLOTS.findIndex((s) => s.key === activeKey) : -1;
    if (typeof focusIndexOverride === 'number' && focusIndexOverride >= 0 && focusIndexOverride < BLUEPRINT_BAR_SLOTS.length) {
      blueprintBarRovingIndex = focusIndexOverride;
    } else if (keyIdx >= 0) {
      blueprintBarRovingIndex = keyIdx;
      activeCozyBlueprintKey = activeKey;
    }
    BLUEPRINT_BAR_SLOTS.forEach((slot, i) => {
      const btn = document.getElementById(slot.id);
      if (!btn) return;
      const isSelected = Boolean(activeCozyBlueprintKey && slot.key === activeCozyBlueprintKey);
      const pieceCount = getStarterBlueprintPieceCount(slot);
      btn.setAttribute('tabindex', i === blueprintBarRovingIndex ? '0' : '-1');
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.setAttribute('data-piece-count', String(pieceCount));
      btn.setAttribute(
        'aria-label',
        isSelected
          ? `${slot.name} starter blueprint (${pieceCount} pieces) — Selected`
          : `${slot.name} starter blueprint (${pieceCount} pieces)`
      );
      btn.setAttribute('title', `Spawn ${slot.name} (${pieceCount} pcs)`);
      if (btn.classList) {
        btn.classList.toggle('is-selected', isSelected);
      }
      let badge = btn.querySelector('.al-blueprint-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'al-blueprint-count';
        badge.setAttribute('aria-hidden', 'true');
        btn.appendChild(badge);
      }
      badge.textContent = `${pieceCount} pcs`;
    });
    return blueprintBarRovingIndex;
  }

  function syncIslandBlueprintRovingTabindex(activeKey, focusIndexOverride) {
    if (typeof document === 'undefined') return islandBlueprintRovingIndex;
    const keyIdx = activeKey ? ISLAND_BLUEPRINT_SLOTS.findIndex((s) => s.key === activeKey) : -1;
    if (typeof focusIndexOverride === 'number' && focusIndexOverride >= 0 && focusIndexOverride < ISLAND_BLUEPRINT_SLOTS.length) {
      islandBlueprintRovingIndex = focusIndexOverride;
    } else if (keyIdx >= 0) {
      islandBlueprintRovingIndex = keyIdx;
    }
    ISLAND_BLUEPRINT_SLOTS.forEach((slot, i) => {
      const btn = document.getElementById(slot.id);
      if (!btn) return;
      btn.setAttribute('tabindex', i === islandBlueprintRovingIndex ? '0' : '-1');
    });
    return islandBlueprintRovingIndex;
  }

  function bindGroupRovingKeys(containerId, slots, getIndex, setIndex) {
    const bar = document.getElementById(containerId);
    if (!bar) return false;
    bar.addEventListener('keydown', (ev) => {
      const target = ev.target;
      const currentIdx = target && target.id ? slots.findIndex((s) => s.id === target.id) : -1;
      if (currentIdx < 0) return;
      let nextIdx = -1;
      if (ev.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % slots.length;
      } else if (ev.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + slots.length) % slots.length;
      } else if (ev.key === 'Home') {
        nextIdx = 0;
      } else if (ev.key === 'End') {
        nextIdx = slots.length - 1;
      }
      if (nextIdx < 0) return;
      ev.preventDefault();
      setIndex(nextIdx);
      slots.forEach((slot, i) => {
        const btn = document.getElementById(slot.id);
        if (btn) btn.setAttribute('tabindex', i === nextIdx ? '0' : '-1');
      });
      const nextBtn = document.getElementById(slots[nextIdx].id);
      if (nextBtn && typeof nextBtn.focus === 'function') {
        try { nextBtn.focus(); scrollRovingTargetIntoView(nextBtn); } catch (_e) {}
      }
    });
    bar.addEventListener('focusin', (ev) => {
      const target = ev.target;
      const idx = target && target.id ? slots.findIndex((s) => s.id === target.id) : -1;
      if (idx >= 0) {
        setIndex(idx);
        slots.forEach((slot, i) => {
          const btn = document.getElementById(slot.id);
          if (btn) btn.setAttribute('tabindex', i === idx ? '0' : '-1');
        });
      }
    });
    return true;
  }

  function initBlueprintBarRovingFocus() {
    if (typeof document === 'undefined' || blueprintBarRovingBound) return false;
    const b1 = bindGroupRovingKeys(
      'alBlueprintBar',
      BLUEPRINT_BAR_SLOTS,
      () => blueprintBarRovingIndex,
      (v) => { blueprintBarRovingIndex = v; }
    );
    const b2 = bindGroupRovingKeys(
      'alIslandBlueprintBar',
      ISLAND_BLUEPRINT_SLOTS,
      () => islandBlueprintRovingIndex,
      (v) => { islandBlueprintRovingIndex = v; }
    );
    if (!b1 && !b2) return false;
    blueprintBarRovingBound = true;
    syncBlueprintBarRovingTabindex(activeCozyBlueprintKey, blueprintBarRovingIndex);
    syncIslandBlueprintRovingTabindex('', islandBlueprintRovingIndex);
    return true;
  }

  function cycleSkyMoodPreset() {
    let currentKey = 'noon';
    if (global.AetherAtmosphere && typeof global.AetherAtmosphere.getAtmosphereState === 'function') {
      const atmo = global.AetherAtmosphere.getAtmosphereState();
      if (atmo && atmo.moodKey) currentKey = atmo.moodKey;
    }
    const idx = SKY_CYCLE_ORDER.indexOf(currentKey);
    const nextIdx = (idx + 1) % SKY_CYCLE_ORDER.length;
    const nextKey = SKY_CYCLE_ORDER[nextIdx];
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const wasInQuickSky = Boolean(activeEl && activeEl.id && QUICK_SKY_PRESET_IDS.indexOf(activeEl.id) >= 0);
    const res = setSkyMoodPreset(nextKey);
    syncQuickAtmoRovingTabindex(nextKey, nextIdx);
    if (wasInQuickSky && typeof document !== 'undefined') {
      const focusTarget = document.getElementById(QUICK_SKY_PRESET_IDS[nextIdx]);
      if (focusTarget && typeof focusTarget.focus === 'function') {
        try { focusTarget.focus(); } catch (_e) {}
      }
    }
    return res;
  }

  // AL-125-02: 1-Tap Procedural Ambient Weather Particle Layer Toggle
  function toggleWeatherParticles() {
    if (!global.AetherAtmosphere || typeof global.AetherAtmosphere.toggleWeatherParticles !== 'function') {
      return { ok: false };
    }
    const res = global.AetherAtmosphere.toggleWeatherParticles();
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('mood');
    showToast(res.weatherEnabled ? `${res.weatherLabel} On` : '☁️ Ambient Weather Off');
    renderUI();
    return {
      ok: true,
      weatherEnabled: Boolean(res.weatherEnabled),
      weatherMode: res.weatherMode,
      weatherLabel: res.weatherLabel,
    };
  }

  // AL-124-02: 1-Tap HUD-Free Watermark-Free WebGL2 Postcard Snapshot ($0.000000 COGS)
  // AL-136-01: Optional Subtle Corner Watermark Toggle for Photo Mode Exports ($0.000000 COGS)
  // AL-137-01 & AL-1412-01: 3-Tier Sky Mote Density State Machine (Low 32 / Standard 96 / Rich 160, Bidirectional ARIA & Safe-DOM Toast)
  const MOTE_DENSITY_LEVELS = Object.freeze([
    Object.freeze({ key: 'low', label: 'Low', shortText: '✨ Low', count: 32, pressed: 'false', toast: 'Motes: Low' }),
    Object.freeze({ key: 'standard', label: 'Standard', shortText: '✨ Std', count: 96, pressed: 'true', toast: 'Motes: Standard' }),
    Object.freeze({ key: 'rich', label: 'Rich', shortText: '✨ Rich', count: 160, pressed: 'true', toast: 'Motes: Rich' }),
  ]);
  let skyMoteDensityMode = 'standard';

  function getMoteDensitySpec(mode) {
    const norm = String(mode || '').toLowerCase().trim();
    if (norm === 'low' || norm === 'lite') return MOTE_DENSITY_LEVELS[0];
    if (norm === 'rich') return MOTE_DENSITY_LEVELS[2];
    return MOTE_DENSITY_LEVELS[1];
  }

  function syncMoteDensityButton() {
    const spec = getMoteDensitySpec(skyMoteDensityMode);
    const ariaLabel = `Ambient Mote Density: ${spec.label}`;
    const btn = typeof document !== 'undefined' ? document.getElementById('btnMoteDensity') : null;
    if (btn) {
      btn.setAttribute('aria-pressed', spec.pressed);
      btn.setAttribute('aria-label', ariaLabel);
      btn.setAttribute('data-mote-density', spec.key);
      btn.textContent = spec.shortText;
      btn.setAttribute('title', `${ariaLabel} (${spec.count} motes) — Tap to cycle Low / Standard / Rich`);
    }
    return { spec, ariaLabel };
  }

  function toggleSkyMoteDensity(forceMode) {
    let nextMode;
    if (typeof forceMode === 'string' && forceMode.trim()) {
      nextMode = getMoteDensitySpec(forceMode).key;
    } else {
      const idx = MOTE_DENSITY_LEVELS.findIndex((lvl) => lvl.key === skyMoteDensityMode);
      nextMode = MOTE_DENSITY_LEVELS[(idx + 1) % MOTE_DENSITY_LEVELS.length].key;
    }
    skyMoteDensityMode = nextMode;
    const { spec, ariaLabel } = syncMoteDensityButton();
    if (global.AetherScene && typeof global.AetherScene.setSkyMoteDensity === 'function') {
      global.AetherScene.setSkyMoteDensity(spec.key);
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('ui');
    }
    showToast(spec.toast);
    return {
      ok: true,
      mode: spec.key,
      label: spec.label,
      activeCount: spec.count,
      ariaPressed: spec.pressed,
      ariaLabel,
      toastMessage: spec.toast,
    };
  }

  // AL-1510-01: 1-Tap Ultra Realism Graphics Toggle (#btnUltraRealism)
  function syncUltraRealismButton() {
    if (typeof document === 'undefined') return true;
    const isOn = global.AetherRealism && typeof global.AetherRealism.isEnabled === 'function'
      ? Boolean(global.AetherRealism.isEnabled())
      : true;
    const btn = document.getElementById('btnUltraRealism');
    if (btn) {
      btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      btn.setAttribute('aria-label', isOn ? 'Disable ultra realistic graphics' : 'Enable ultra realistic graphics');
      btn.setAttribute(
        'title',
        isOn
          ? 'Ultra Realism: On — 11 WebGL2 Graphics Enhancements (Noise, Normal, Roughness, AO, HDRI, Soft Shadows, Reflection, SSS, Powder, Beams, Motion Blur)'
          : 'Ultra Realism: Off — Tap to enable 11 WebGL2 Graphics Enhancements'
      );
      btn.textContent = isOn ? '💎 Ultra' : '💎 Standard';
    }
    return isOn;
  }

  function toggleUltraRealism(forceVal) {
    if (!global.AetherRealism || typeof global.AetherRealism.setEnabled !== 'function') {
      return { ok: false, enabled: false };
    }
    const cur = typeof global.AetherRealism.isEnabled === 'function' ? Boolean(global.AetherRealism.isEnabled()) : true;
    const next = typeof forceVal === 'boolean' ? forceVal : !cur;
    global.AetherRealism.setEnabled(next);
    syncUltraRealismButton();
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('ui');
    }
    showToast(next ? 'Ultra Realism On' : 'Ultra Realism Off');
    return { ok: true, enabled: next };
  }

  // AL-140-01 & AL-1411-01: 1-Tap Comfort / Reduced Motion Toggle (#btnComfortMotion)
  function syncComfortMotionButton() {
    if (typeof document === 'undefined') return false;
    const st = global.AetherState ? global.AetherState.getState() : null;
    const isComfortOn = Boolean(st && st.comfort && st.comfort.reducedMotion);
    const btn = document.getElementById('btnComfortMotion');
    if (btn) {
      btn.setAttribute('aria-pressed', isComfortOn ? 'true' : 'false');
      btn.setAttribute('aria-label', isComfortOn ? 'Disable reduced motion' : 'Enable reduced motion');
      btn.setAttribute(
        'title',
        isComfortOn
          ? 'Reduced Motion On — Tap to disable reduced motion'
          : 'Motion Standard — Tap to enable reduced motion'
      );
      btn.textContent = isComfortOn ? '🌿 Calm On' : '🌿 Calm';
    }
    return isComfortOn;
  }

  function toggleComfortMotion(forceVal) {
    if (!global.AetherState || typeof global.AetherState.toggleReducedMotion !== 'function') {
      return { ok: false, reducedMotion: false };
    }
    const res = global.AetherState.toggleReducedMotion(typeof forceVal === 'boolean' ? forceVal : null);
    const st = global.AetherState.getState();
    const isComfortOn = Boolean(st && st.comfort && st.comfort.reducedMotion);
    syncComfortMotionButton();
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('ui');
    }
    showToast(isComfortOn ? 'Reduced Motion On' : 'Motion Standard');
    renderUI();
    return {
      ok: Boolean(res && res.ok),
      comfortReducedMotion: isComfortOn,
      reducedMotion: Boolean(res && res.reducedMotion),
      ariaPressed: isComfortOn ? 'true' : 'false',
      ariaLabel: isComfortOn ? 'Disable reduced motion' : 'Enable reduced motion',
      toastCopy: isComfortOn ? 'Reduced Motion On' : 'Motion Standard',
      zeroPii: true,
    };
  }

  let photoWatermarkEnabled = false;
  function togglePhotoWatermark(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !photoWatermarkEnabled;
    photoWatermarkEnabled = next;
    const btn = typeof document !== 'undefined' ? document.getElementById('btnPhotoWatermark') : null;
    if (btn) {
      btn.setAttribute('aria-pressed', photoWatermarkEnabled ? 'true' : 'false');
      btn.setAttribute(
        'title',
        photoWatermarkEnabled ? 'Optional Corner Watermark: On (AetherLoom)' : 'Optional Corner Watermark: Off'
      );
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('ui');
    }
    showToast(photoWatermarkEnabled ? '✦ Corner watermark enabled for PNG exports' : '✦ Corner watermark disabled');
    return {
      ok: true,
      enabled: photoWatermarkEnabled,
      ariaPressed: photoWatermarkEnabled ? 'true' : 'false',
      badgeText: 'AetherLoom',
    };
  }

  function renderWatermarkedExportDataUrl(sourceCanvas) {
    if (!sourceCanvas || typeof document === 'undefined') return '';
    const w = sourceCanvas.width || 1280;
    const h = sourceCanvas.height || 720;
    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return sourceCanvas.toDataURL('image/png');
    ctx.drawImage(sourceCanvas, 0, 0, w, h);
    const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.024));
    const padX = Math.round(fontSize * 0.72);
    const padY = Math.round(fontSize * 0.38);
    const margin = Math.max(14, Math.round(Math.min(w, h) * 0.025));
    const label = 'AetherLoom';
    ctx.save();
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const metrics = ctx.measureText(label);
    const boxW = Math.ceil(metrics.width) + padX * 2;
    const boxH = fontSize + padY * 2;
    const x = w - margin - boxW;
    const y = h - margin - boxH;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, boxW - 1, boxH - 1);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, w - margin - padX, h - margin - padY);
    ctx.restore();
    return offscreen.toDataURL('image/png');
  }

  let lastPostcardResult = null;
  let snapshotCooldownActive = false;
  let snapshotCooldownTimer = null;
  const SNAPSHOT_COOLDOWN_MS = 350;

  function setSnapshotCooldownUI(isCooling) {
    snapshotCooldownActive = Boolean(isCooling);
    if (typeof document === 'undefined') return;
    ['btnPhotoMode', 'btnPhotoSnap', 'btnQuickPostcard'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.setAttribute('aria-disabled', snapshotCooldownActive ? 'true' : 'false');
      if (el.classList) el.classList.toggle('al-snapshot-cooldown', snapshotCooldownActive);
    });
  }

  function capturePostcardSnapshot(triggerDownload = true) {
    if (typeof document === 'undefined') return { ok: false, reason: 'NO_DOCUMENT' };
    if (snapshotCooldownActive) {
      const dupToastMsg = photoWatermarkEnabled ? 'Snapshot saved (Watermarked)' : 'Snapshot saved';
      showToast(dupToastMsg);
      return { ok: false, reason: 'SNAPSHOT_COOLDOWN_ACTIVE', cooldownActive: true, toastMessage: dupToastMsg };
    }
    const canvas = document.getElementById('alViewportCanvas');
    if (!canvas) return { ok: false, reason: 'NO_CANVAS' };
    setSnapshotCooldownUI(true);
    const body = document.body;
    if (body && body.classList) body.classList.add('al-postcard-clean');
    const st = global.AetherState.getState();
    global.AetherScene.renderFrame(canvas, st, elapsedSec);

    const hudHiddenDuringCapture = Boolean(body && body.classList && body.classList.contains('al-postcard-clean'));
    let dataUrl = '';
    const atm = global.AetherAtmosphere ? global.AetherAtmosphere.getAtmosphereState() : { moodKey: 'noon', label: '☀️ Day' };
    const applyWatermark = Boolean(photoWatermarkEnabled);
    try {
      dataUrl = applyWatermark ? renderWatermarkedExportDataUrl(canvas) : canvas.toDataURL('image/png');
      if (triggerDownload && dataUrl && dataUrl.indexOf('data:image/png;base64,') === 0) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = applyWatermark
          ? `aetherloom-postcard-${atm.moodKey}-watermarked.png`
          : `aetherloom-postcard-${atm.moodKey}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (_e) {}

    if (body && body.classList) body.classList.remove('al-postcard-clean');
    const hudRestored = Boolean(body && body.classList && !body.classList.contains('al-postcard-clean'));
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('photo');
    const snapshotToastMsg = applyWatermark ? 'Snapshot saved (Watermarked)' : 'Snapshot saved';
    showToast(snapshotToastMsg);
    renderUI();
    if (snapshotCooldownTimer) {
      clearTimeout(snapshotCooldownTimer);
      snapshotCooldownTimer = null;
    }
    snapshotCooldownTimer = setTimeout(() => {
      snapshotCooldownTimer = null;
      setSnapshotCooldownUI(false);
    }, SNAPSHOT_COOLDOWN_MS);
    lastPostcardResult = {
      ok: Boolean(dataUrl && dataUrl.indexOf('data:image/png;base64,') === 0),
      hudHiddenDuringCapture,
      hudRestored,
      cooldownApplied: true,
      cooldownMs: SNAPSHOT_COOLDOWN_MS,
      watermarkApplied: applyWatermark,
      watermarkText: applyWatermark ? 'AetherLoom' : '',
      watermarkFree: !applyWatermark,
      toastMessage: snapshotToastMsg,
      moodKey: atm.moodKey,
      width: canvas.width || 0,
      height: canvas.height || 0,
      bytes: dataUrl ? dataUrl.length : 0,
      zeroPii: true,
    };
    return lastPostcardResult;
  }

  // AL-131-01: 1-Tap Third-Person Photo Mode & HUD Hide Toggle ($0.000000 COGS)
  // AL-133-02: 1-Tap Compact HUD Collapse Pill (#btnHudCollapse)
  // AL-135-01: 1-Tap Compact Keybind Hint Pill (#btnControlsHint) & Safe-DOM Flyout Card
  let controlsHintOpen = false;
  let controlsHintMounted = false;
  const CONTROLS_HINT_BINDINGS = Object.freeze([
    Object.freeze({ key: 'WASD', desc: 'Move' }),
    Object.freeze({ key: 'R', desc: 'Cam' }),
    Object.freeze({ key: 'T', desc: 'Sky' }),
    Object.freeze({ key: '1-8', desc: 'Emote' }),
    Object.freeze({ key: 'H', desc: 'HUD' }),
    Object.freeze({ key: 'Esc', desc: 'Close' }),
  ]);

  function mountControlsHintCard() {
    if (controlsHintMounted || typeof document === 'undefined') return;
    const card = document.getElementById('alControlsHintCard');
    if (!card) return;
    while (card.firstChild) card.removeChild(card.firstChild);
    const header = document.createElement('div');
    header.className = 'al-controls-hint-header';
    const title = document.createElement('span');
    title.className = 'al-controls-hint-title';
    title.textContent = 'Keyboard Controls';
    const closeBtn = document.createElement('button');
    closeBtn.id = 'btnCloseControlsHint';
    closeBtn.type = 'button';
    closeBtn.className = 'al-controls-hint-close';
    closeBtn.setAttribute('aria-label', 'Close keyboard controls hint card');
    closeBtn.setAttribute('title', 'Close Controls (Esc)');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', (ev) => {
      if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
      toggleControlsHint(false, true);
    });
    header.appendChild(title);
    header.appendChild(closeBtn);
    card.appendChild(header);

    const legend = document.createElement('div');
    legend.className = 'al-controls-hint-legend';
    legend.setAttribute('aria-label', 'Keybindings');
    for (let i = 0; i < CONTROLS_HINT_BINDINGS.length; i += 1) {
      const item = CONTROLS_HINT_BINDINGS[i];
      const pair = document.createElement('span');
      pair.className = 'al-controls-hint-pair';
      const kbd = document.createElement('kbd');
      kbd.className = 'al-controls-hint-key';
      kbd.textContent = item.key;
      const desc = document.createElement('span');
      desc.className = 'al-controls-hint-desc';
      desc.textContent = ' ' + item.desc;
      pair.appendChild(kbd);
      pair.appendChild(desc);
      legend.appendChild(pair);
      if (i < CONTROLS_HINT_BINDINGS.length - 1) {
        const sep = document.createElement('span');
        sep.className = 'al-controls-hint-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = ' | ';
        legend.appendChild(sep);
      }
    }
    card.appendChild(legend);
    controlsHintMounted = true;
  }

  function toggleControlsHint(forceState, restoreFocus) {
    mountControlsHintCard();
    const wasOpen = controlsHintOpen;
    const next = typeof forceState === 'boolean' ? forceState : !controlsHintOpen;
    controlsHintOpen = next;
    const btn = typeof document !== 'undefined' ? document.getElementById('btnControlsHint') : null;
    const card = typeof document !== 'undefined' ? document.getElementById('alControlsHintCard') : null;
    if (btn) {
      btn.setAttribute('aria-expanded', controlsHintOpen ? 'true' : 'false');
      btn.setAttribute('aria-pressed', controlsHintOpen ? 'true' : 'false');
    }
    if (card) {
      if (controlsHintOpen) {
        card.removeAttribute('hidden');
        if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
        if (typeof card.focus === 'function') card.focus();
      } else {
        card.setAttribute('hidden', '');
      }
    }
    if (!controlsHintOpen && (restoreFocus !== false) && (wasOpen || restoreFocus === true) && btn && typeof btn.focus === 'function') {
      btn.focus();
    }
    return controlsHintOpen;
  }

  let hudCollapsed = false;
  function toggleHudCollapse(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !hudCollapsed;
    hudCollapsed = next;
    const body = document.body;
    if (body && body.classList) {
      body.classList.toggle('al-hud-collapsed', hudCollapsed);
    }
    const btn = document.getElementById('btnHudCollapse');
    if (btn) {
      btn.setAttribute('aria-expanded', hudCollapsed ? 'false' : 'true');
      btn.setAttribute('aria-pressed', hudCollapsed ? 'true' : 'false');
      btn.setAttribute('aria-label', hudCollapsed ? 'Expand Secondary HUD Chrome' : 'Collapse Secondary HUD Chrome');
      const iconEl = btn.querySelector('.al-hud-collapse-icon');
      const labelEl = btn.querySelector('.al-hud-collapse-label');
      if (iconEl) iconEl.textContent = hudCollapsed ? '🔼' : '🔽';
      if (labelEl) labelEl.textContent = hudCollapsed ? ' Expand' : ' HUD';
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('ui');
    }
    const showHudBtn = typeof document !== 'undefined' ? document.getElementById('btnShowHud') : null;
    if (showHudBtn) {
      if (hudCollapsed) {
        showHudBtn.hidden = false;
        showHudBtn.removeAttribute('hidden');
      } else {
        showHudBtn.hidden = true;
        showHudBtn.setAttribute('hidden', '');
      }
    }
    const hudToastMsg = hudCollapsed ? 'HUD Hidden — Press H to restore' : 'HUD Visible';
    showToast(hudToastMsg);
    return {
      ok: true,
      collapsed: hudCollapsed,
      ariaExpanded: hudCollapsed ? 'false' : 'true',
      ariaPressed: hudCollapsed ? 'true' : 'false',
      toastMessage: hudToastMsg,
    };
  }

  let photoModeActive = false;
  function togglePhotoMode(forceState, restoreFocus) {
    if (typeof document === 'undefined') return { ok: false, active: false };
    if (snapshotCooldownActive && forceState !== false) {
      return { ok: false, active: photoModeActive, cooldownActive: true };
    }
    const wasActive = photoModeActive;
    const next = typeof forceState === 'boolean' ? forceState : !photoModeActive;
    photoModeActive = next;
    const body = document.body;
    if (body && body.classList) {
      body.classList.toggle('al-photo-mode', photoModeActive);
    }
    const btn = document.getElementById('btnPhotoMode');
    if (btn) btn.setAttribute('aria-pressed', photoModeActive ? 'true' : 'false');
    const bar = document.getElementById('alPhotoModeBar');
    if (bar) {
      if (photoModeActive) {
        bar.removeAttribute('hidden');
        bar.hidden = false;
        const firstBarBtn = document.getElementById('btnPhotoSnap') || bar.querySelector('button');
        if (firstBarBtn && typeof firstBarBtn.focus === 'function') firstBarBtn.focus();
      } else {
        bar.hidden = true;
        bar.setAttribute('hidden', '');
      }
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime(photoModeActive ? 'photo' : 'ui');
    }
    if (!photoModeActive && (wasActive || restoreFocus === true)) {
      if (restoreFocus !== false && btn && typeof btn.focus === 'function') {
        btn.focus();
      }
      showToast('🖼️ Photo Mode exited — HUD restored');
    }
    return {
      ok: true,
      active: photoModeActive,
      hudHidden: photoModeActive,
      zeroServerStorage: true,
    };
  }

  // AL-130-02: 2-Tap Starter Island Blueprints (Windmill Terrace & Shrine Sanctuary via JSON Engine)
  function syncStarterIslandPresetButtons(activeKey) {
    const map = {
      windmill_terrace: 'btnIslandWindmillTerrace',
      shrine_sanctuary: 'btnIslandShrineSanctuary',
    };
    Object.keys(map).forEach((k) => {
      const btn = document.getElementById(map[k]);
      if (btn) btn.setAttribute('aria-pressed', activeKey === k ? 'true' : 'false');
    });
  }

  function loadStarterIslandPreset(presetKey) {
    if (!global.AetherBuilder || typeof global.AetherBuilder.loadStarterIslandBlueprint !== 'function') {
      return { ok: false, reason: 'BUILDER_UNAVAILABLE' };
    }
    const res = global.AetherBuilder.loadStarterIslandBlueprint(presetKey);
    if (!res.ok) {
      showToast('Could not load starter island blueprint.');
      return res;
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('build');
    if (global.AetherScene && typeof global.AetherScene.triggerVisualCue === 'function') global.AetherScene.triggerVisualCue('build');
    syncStarterIslandPresetButtons(res.presetKey);
    syncIslandBlueprintRovingTabindex(res.presetKey);
    const cnt = document.getElementById('alBuilderCountText');
    if (cnt) cnt.textContent = `${res.totalPieces}/64 Pieces • ${res.label} • Undo ${res.undoDepth}/20`;
    syncPieceCounterBadge(res.totalPieces);
    syncUndoBadge(typeof res.undoDepth === 'number' ? res.undoDepth : (global.AetherBuilder.getDepth ? global.AetherBuilder.getDepth() : 0));
    const presetTag = res.presetKey === 'windmill_terrace'
      ? '🌬️ Windmill Terrace generated'
      : res.presetKey === 'shrine_sanctuary'
        ? '⛩️ Shrine Sanctuary generated'
        : `${res.label} generated`;
    showToast(`${presetTag} (${res.totalPieces} pieces • Undo step: ${res.undoDepth}/20)`);
    return res;
  }

  // AL-124-03: 1-Tap Cozy Starter Blueprint Spawn (Deterministic & Atomic Undo)
  function spawnCozyBlueprint(blueprintKey) {
    if (!global.AetherBuilder || typeof global.AetherBuilder.spawnStarterBlueprint !== 'function') {
      return { ok: false, reason: 'BUILDER_UNAVAILABLE' };
    }
    const st = global.AetherState.getState();
    const res = global.AetherBuilder.spawnStarterBlueprint(blueprintKey, st.player, st.camera);
    if (!res.ok) {
      showToast('Builder limit reached (64/64 pieces) — Undo or Clear first.');
      return res;
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') global.AetherAudio.playChime('build');
    syncBlueprintBarRovingTabindex(blueprintKey);
    const totalPcs = typeof res.totalPieces === 'number'
      ? res.totalPieces
      : (global.AetherBuilder && typeof global.AetherBuilder.getPlacedPieces === 'function' ? global.AetherBuilder.getPlacedPieces().length : 0);
    const undoD = typeof res.undoDepth === 'number'
      ? res.undoDepth
      : (global.AetherBuilder && typeof global.AetherBuilder.getDepth === 'function' ? global.AetherBuilder.getDepth() : 0);
    syncPieceCounterBadge(totalPcs);
    syncUndoBadge(undoD);
    showToast(`${res.label} Spawned (+${res.addedCount} pieces • 1-Tap Undo ready)`);
    renderUI();
    return res;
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
    if (global.AetherScene && typeof global.AetherScene.triggerEmoteSprite === 'function') {
      global.AetherScene.triggerEmoteSprite(res.emoteKey, res.label);
    }
    if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
      global.AetherAudio.playChime('chime');
    }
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
      'btnQuickSkyDawn',
      'btnQuickSkyDay',
      'btnQuickSkyGolden',
      'btnQuickSkyStarlight',
      'btnQuickWeather',
      'btnQuickLantern',
      'btnBeaconSpawn',
      'btnBeaconSpire',
      'btnBeaconCove',
      'btnToggleLanternGlow',
      'btnWorldSlot1',
      'btnWorldSlot2',
      'btnWorldSlot3',
      'btnSaveWorldSlot',
      'btnQuickPostcard',
      'btnPhotoMode',
      'btnPhotoSnap',
      'btnMoteDensity',
      'btnUltraRealism',
      'btnComfortMotion',
      'btnPhotoWatermark',
      'btnExitPhotoMode',
      'btnIslandWindmillTerrace',
      'btnIslandShrineSanctuary',
      'btnBlueprintArchway',
      'btnBlueprintLanternShrine',
      'btnBlueprintGardenGazebo',
      'btnAudioMute',
      'btnShowHud',
      'btnCameraReset',
      'btnControlsHint',
      'btnTogglePointerLock',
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
    onClick('btnCamReset', () => { global.AetherCamera.resetCamera(global.AetherState.getState()); showToast('Camera Reset'); renderUI(); });
    onClick('btnToggleReducedMotion', () => { global.AetherState.toggleReducedMotion(); renderUI(); });
    onClick('btnModeMissions', () => setMode('missions'));
    onClick('btnModeBuilder', () => {
      setMode('builder');
      if (global.AetherScene && typeof global.AetherScene.paintMaterialSwatches === 'function') {
        global.AetherScene.paintMaterialSwatches();
      }
    });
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
    onClick('btnQuickSkyDawn', () => setSkyMoodPreset('dawn'));
    onClick('btnQuickSkyDay', () => setSkyMoodPreset('noon'));
    onClick('btnQuickSkyGolden', () => setSkyMoodPreset('golden_hour'));
    onClick('btnQuickSkyStarlight', () => setSkyMoodPreset('starlight'));
    initQuickAtmoRovingFocus();
    initQuickToolbarRovingFocus();
    initEmoteBarRovingFocus();
    initBlueprintBarRovingFocus();
    function handleToggleLanternGlow() {
      if (!global.AetherBuilder || typeof global.AetherBuilder.toggleLanternGlow !== 'function') return;
      const res = global.AetherBuilder.toggleLanternGlow();
      showToast(res.label);
      renderUI();
    }
    function handleSwitchWorldSlot(slotNum) {
      if (!global.AetherBuilder || typeof global.AetherBuilder.loadWorldSlot !== 'function') return;
      const res = global.AetherBuilder.loadWorldSlot(slotNum);
      showToast(`🏝️ World Slot ${res.slot} Active (${res.pieceCount} pieces • Local $0 COGS)`);
      renderUI();
    }
    function handleSaveWorldSlot() {
      if (!global.AetherBuilder || typeof global.AetherBuilder.saveWorldSlot !== 'function') return;
      const res = global.AetherBuilder.saveWorldSlot();
      showToast(`💾 Saved Slot ${res.slot} (${res.pieceCount} pieces • Local $0 COGS)`);
      renderUI();
    }
    onClick('btnQuickWeather', () => toggleWeatherParticles());
    syncMoteDensityButton();
    onClick('btnMoteDensity', () => toggleSkyMoteDensity());
    onClick('btnUltraRealism', () => toggleUltraRealism());
    syncUltraRealismButton();
    onClick('btnComfortMotion', () => toggleComfortMotion());
    const comfortMotionBtnEl = document.getElementById('btnComfortMotion');
    if (comfortMotionBtnEl && !comfortMotionBtnEl.dataset.alKeyBound) {
      comfortMotionBtnEl.dataset.alKeyBound = '1';
      comfortMotionBtnEl.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          toggleComfortMotion();
        }
      });
    }
    syncComfortMotionButton();
    onClick('btnQuickLantern', () => handleToggleLanternGlow());
    function syncBeaconButtons(activeId) {
      const map = {
        spawn_plaza: 'btnBeaconSpawn',
        thermal_spire: 'btnBeaconSpire',
        shrine_cove: 'btnBeaconCove',
      };
      Object.keys(map).forEach((k) => {
        const b = document.getElementById(map[k]);
        if (!b) return;
        const isAct = k === activeId;
        b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
        b.classList.toggle('al-beacon-active', isAct);
      });
    }

    function handleTeleportBeacon(beaconId) {
      const st = global.AetherState.getState();
      if (!global.AetherScene || typeof global.AetherScene.startBeaconTeleport !== 'function') return;
      const res = global.AetherScene.startBeaconTeleport(beaconId, st);
      if (res && res.ok) {
        syncBeaconButtons(res.beacon.id);
        if (global.AetherAudio && typeof global.AetherAudio.playChime === 'function') {
          global.AetherAudio.playChime('beacon');
        }
        showToast(res.beacon.icon + ' Gliding to ' + res.beacon.label);
        renderUI();
      }
    }

    onClick('btnBeaconSpawn', () => handleTeleportBeacon('spawn_plaza'));
    onClick('btnBeaconSpire', () => handleTeleportBeacon('thermal_spire'));
    onClick('btnBeaconCove', () => handleTeleportBeacon('shrine_cove'));

    onClick('btnToggleLanternGlow', () => handleToggleLanternGlow());
    onClick('btnWorldSlot1', () => handleSwitchWorldSlot(1));
    onClick('btnWorldSlot2', () => handleSwitchWorldSlot(2));
    onClick('btnWorldSlot3', () => handleSwitchWorldSlot(3));
    onClick('btnSaveWorldSlot', () => handleSaveWorldSlot());
    onClick('btnQuickPostcard', () => capturePostcardSnapshot(true));
    onClick('btnPhotoMode', () => togglePhotoMode());
    onClick('btnPhotoSnap', () => capturePostcardSnapshot(true));
    onClick('btnPhotoWatermark', () => togglePhotoWatermark());
    onClick('btnExitPhotoMode', () => togglePhotoMode(false, true));
    onClick('btnIslandWindmillTerrace', () => loadStarterIslandPreset('windmill_terrace'));
    onClick('btnIslandShrineSanctuary', () => loadStarterIslandPreset('shrine_sanctuary'));
    onClick('btnBlueprintArchway', () => spawnCozyBlueprint('archway'));
    onClick('btnBlueprintLanternShrine', () => spawnCozyBlueprint('lantern_shrine'));
    onClick('btnBlueprintGardenGazebo', () => spawnCozyBlueprint('garden_gazebo'));
    onClick('btnCapturePostcard', () => capturePostcardSnapshot(true));
    onClick('btnAudioMute', () => toggleAmbientSound());
    onClick('btnHudCollapse', () => toggleHudCollapse());
    onClick('btnShowHud', () => toggleHudCollapse(false));
    onClick('btnCameraReset', () => resetCameraBehindAvatar(true));
    onClick('btnControlsHint', () => toggleControlsHint(undefined, true));
    mountControlsHintCard();
    onClick('btnTogglePointerLock', () => togglePointerLockMode());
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
      onCanvasBuildClick: (cx, cy) => placePieceAtScreenPoint(cx, cy),
      onCanvasBuildRemove: (cx, cy) => removePieceAtScreenPoint(cx, cy),
    });
  }

  function animationLoop(ts) {
    const dt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    elapsedSec += Math.min(0.05, Math.max(0.004, dt));
    const st = global.AetherState.getState();
    global.AetherCamera.stepCamera(dt, st);
    if (st.mode === 'explore' || st.mode === 'builder') {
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
    if (typeof global.AetherState.initReducedMotionListener === 'function') {
      global.AetherState.initReducedMotionListener(() => {
        renderUI();
      });
    }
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
    announceSceneReady,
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
    syncQuickAtmoRovingTabindex,
    initQuickAtmoRovingFocus,
    initEmoteBarRovingFocus,
    syncEmoteBarRovingTabindex,
    initBlueprintBarRovingFocus,
    syncBlueprintBarRovingTabindex,
    syncIslandBlueprintRovingTabindex,
    getBlueprintBarRovingState: () => ({
      rovingIndex: blueprintBarRovingIndex,
      activeButtonId: BLUEPRINT_BAR_SLOTS[blueprintBarRovingIndex].id,
      islandRovingIndex: islandBlueprintRovingIndex,
      activeIslandButtonId: ISLAND_BLUEPRINT_SLOTS[islandBlueprintRovingIndex].id,
    }),
    initQuickToolbarRovingFocus,
    syncQuickToolbarRovingTabindex,
    getQuickToolbarRovingState: () => ({
      rovingIndex: quickToolbarRovingIndex,
      activeButtonId: QUICK_TOOLBAR_CONTROL_IDS[quickToolbarRovingIndex],
      controlIds: QUICK_TOOLBAR_CONTROL_IDS.slice(),
    }),
    getQuickAtmoRovingState: () => ({
      rovingIndex: quickAtmoRovingIndex,
      activeButtonId: QUICK_SKY_PRESET_IDS[quickAtmoRovingIndex],
    }),
    toggleWeatherParticles,
    capturePostcardSnapshot,
    toggleComfortMotion,
    syncComfortMotionButton,
    togglePhotoMode,
    togglePhotoWatermark,
    getPhotoModeState: () => ({ active: photoModeActive, watermarkEnabled: photoWatermarkEnabled }),
    getPhotoWatermarkState: () => ({ enabled: photoWatermarkEnabled }),
    getLastPostcardResult: () => lastPostcardResult,
    loadStarterIslandPreset,
    spawnCozyBlueprint,
    toggleAmbientSound,
    toggleHudCollapse,
    getHudCollapseState: () => ({ collapsed: hudCollapsed }),
    toggleControlsHint,
    getControlsHintState: () => ({ open: controlsHintOpen, bindingsCount: CONTROLS_HINT_BINDINGS.length }),
    showToast,
    cycleSkyMoodPreset,
    syncPieceCounterBadge,
    syncUndoBadge,
    toggleSkyMoteDensity,
    syncMoteDensityButton,
    getSkyMoteDensityState: () => {
      const spec = getMoteDensitySpec(skyMoteDensityMode);
      return { mode: spec.key, label: spec.label, activeCount: spec.count, ariaPressed: spec.pressed, ariaLabel: `Ambient Mote Density: ${spec.label}` };
    },
    getSnapshotCooldownState: () => ({ active: snapshotCooldownActive, cooldownMs: SNAPSHOT_COOLDOWN_MS }),
    getToastState: () => ({
      lastToastMessage,
      toastDisplayCount,
      toastSuppressedCount,
      debounceMs: TOAST_DEDUP_DEBOUNCE_MS,
      toastResetCount,
      toastDedupCount,
      toastRepeatCount,
      toastActive,
    }),
    petNearbySkyBird,
    placePieceAtScreenPoint,
    removePieceAtScreenPoint,
    togglePointerLockMode,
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
      const activeTag = ev && ev.target && ev.target.tagName ? String(ev.target.tagName).toLowerCase() : '';
      const isEditable =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        Boolean(ev && ev.target && ev.target.isContentEditable);
      if (ev.key === 'Escape') {
        if (controlsHintOpen) { ev.preventDefault(); toggleControlsHint(false, true); return; }
        if (photoModeActive) { ev.preventDefault(); togglePhotoMode(false, true); return; }
      }
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      const focusedTag = activeEl && activeEl.tagName ? String(activeEl.tagName).toLowerCase() : '';
      const isFocusedEditable =
        focusedTag === 'input' ||
        focusedTag === 'textarea' ||
        focusedTag === 'select' ||
        Boolean(activeEl && activeEl.isContentEditable);
      const suppressShortcut = isEditable || isFocusedEditable;
      if (!suppressShortcut && (ev.code === 'KeyT' || (!ev.code && (ev.key === 't' || ev.key === 'T'))) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        cycleSkyMoodPreset();
        return;
      }
      if (!suppressShortcut && (ev.code === 'KeyH' || (!ev.code && (ev.key === 'h' || ev.key === 'H'))) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        toggleHudCollapse();
        return;
      }
      if (!suppressShortcut && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const emoteSlot = EMOTE_BAR_SLOTS.find(
          (slot) => ev.code === slot.code || (!ev.code && ev.key === slot.digit)
        );
        if (emoteSlot) {
          ev.preventDefault();
          triggerSocialEmote(emoteSlot.key);
          return;
        }
      }
      if (suppressShortcut || !(ev.ctrlKey || ev.metaKey)) return;
      const k = String(ev.key || '').toLowerCase();
      if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); undoBuildAction(); }
      else if (k === 'y' || (k === 'z' && ev.shiftKey)) { ev.preventDefault(); redoBuildAction(); }
    });
    // AL-136-02: Close #alControlsHintCard on outside clicks & return programmatic focus to #btnControlsHint
    document.addEventListener('pointerdown', (ev) => {
      if (!controlsHintOpen) return;
      const card = document.getElementById('alControlsHintCard');
      const trigger = document.getElementById('btnControlsHint');
      const target = ev && ev.target;
      if (card && target && card.contains(target)) return;
      if (trigger && target && trigger.contains(target)) return;
      toggleControlsHint(false, true);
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
