/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: js/multiplayer.js | Author: Priya Nair (18) & Kai Lindqvist (17) | AL-1201: WebSocket Sky-Plaza Sync & Honest Zero-Bot Solo Fallback */
(function (global) {
  'use strict';

  let socket = null;
  let connectionMode = 'offline_solo';
  let activeRoomId = 'sky-plaza-main';
  const livePeers = new Map();

  function connectRoom(wsUrl = '', roomId = 'sky-plaza-main') {
    const cleanRoom = String(roomId || 'sky-plaza-main').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'sky-plaza-main';
    activeRoomId = cleanRoom;
    const cleanUrl = String(wsUrl || '').trim();
    if (!cleanUrl || (!cleanUrl.startsWith('wss://') && !cleanUrl.startsWith('ws://'))) {
      connectionMode = 'offline_solo';
      return {
        ok: true,
        connected: false,
        mode: 'offline_solo',
        roomId: cleanRoom,
        livePeerCount: 0,
        syntheticPlayersCount: 0,
        message: 'Solo Sky-Plaza (Offline • 0 Bots)',
        zeroPii: true,
      };
    }
    try {
      if (typeof WebSocket === 'function') {
        socket = new WebSocket(`${cleanUrl}?room=${encodeURIComponent(cleanRoom)}`);
        connectionMode = 'connecting';
        socket.addEventListener('open', () => { connectionMode = 'live_ws'; });
        socket.addEventListener('close', () => { connectionMode = 'offline_solo'; livePeers.clear(); });
        socket.addEventListener('message', (ev) => {
          try {
            const data = JSON.parse(String(ev.data || '{}'));
            if (data && data.peerId && data.type === 'transform' && data.pos) {
              livePeers.set(data.peerId, { pos: data.pos, gear: data.gear || 'glider_wings', ts: Date.now() });
            }
          } catch (_e) {}
        });
      }
    } catch (_err) {
      connectionMode = 'offline_solo';
    }
    return getRoomStatus();
  }

  function disconnectRoom() {
    if (socket && typeof socket.close === 'function') {
      try { socket.close(); } catch (_e) {}
    }
    socket = null;
    livePeers.clear();
    connectionMode = 'offline_solo';
    return getRoomStatus();
  }

  function broadcastTransform(player, avatar) {
    if (!socket || connectionMode !== 'live_ws') return { ok: true, sent: false, mode: connectionMode };
    try {
      socket.send(
        JSON.stringify({
          type: 'transform',
          pos: { x: player.x, y: player.y, z: player.z, yaw: player.yaw },
          gear: avatar ? avatar.gear : 'glider_wings',
        })
      );
      return { ok: true, sent: true, mode: connectionMode };
    } catch (_e) {
      return { ok: false, sent: false };
    }
  }

  function broadcastEmote(emoteKey) {
    if (!socket || connectionMode !== 'live_ws') return { ok: true, sent: false, emote: emoteKey };
    try {
      socket.send(JSON.stringify({ type: 'emote', emote: String(emoteKey || 'wave') }));
      return { ok: true, sent: true, emote: emoteKey };
    } catch (_e) {
      return { ok: false, sent: false };
    }
  }

  function getRoomStatus() {
    return {
      ok: true,
      mode: connectionMode,
      isLive: connectionMode === 'live_ws',
      roomId: activeRoomId,
      livePeerCount: livePeers.size,
      syntheticPlayersCount: 0,
      statusBadge: connectionMode === 'live_ws' ? `🟢 Plaza Live (${livePeers.size})` : 'Solo Sky • 0 Bots',
      zeroPii: true,
    };
  }

  global.AetherMultiplayer = Object.freeze({
    connectRoom,
    disconnectRoom,
    broadcastTransform,
    broadcastEmote,
    getRoomStatus,
  });
})(typeof window !== 'undefined' ? window : globalThis);
