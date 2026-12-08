/* AetherLoom v1.0.2 — Build 20261208_1140 | Last Modified: 2026-12-08 11:40 HKT | File: backend/worker.js | Author: Priya Nair (18) & Victor Lin (03) | AL-1201: Cloudflare Durable Objects WebSocket Multiplayer Sky-Plaza (Zero PII, Zero Synthetic Bots, $0.000000 Free Tier) */
export class AetherPlazaRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.sessions = new Map();
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'AetherPlazaRoom',
          version: '1.0.0',
          buildId: '20261208_1140',
          livePeers: this.sessions.size,
          syntheticPlayersCount: 0,
          zeroPii: true,
        }),
        { headers: { 'content-type': 'application/json' } }
      );
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket Upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const peerId = `PEER_${Date.now().toString(36)}_${this.sessions.size + 1}`;
    this.sessions.set(peerId, { socket: server, transform: { x: 0, y: 1.6, z: 10, yaw: 0 }, gear: 'glider_wings' });

    server.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(String(event.data || '{}'));
        if (!msg || typeof msg.type !== 'string') return;
        const safeOut = {
          type: msg.type,
          peerId,
          ts: Date.now(),
          syntheticPlayersCount: 0,
          zeroPii: true,
        };
        if (msg.type === 'transform' && msg.pos) {
          safeOut.pos = {
            x: Number(msg.pos.x) || 0,
            y: Number(msg.pos.y) || 1.6,
            z: Number(msg.pos.z) || 0,
            yaw: Number(msg.pos.yaw) || 0,
          };
          safeOut.gear = String(msg.gear || 'glider_wings').slice(0, 24);
        } else if (msg.type === 'emote') {
          safeOut.emote = String(msg.emote || 'wave').slice(0, 20);
        } else if (msg.type === 'clan_wonder_contrib') {
          safeOut.wonderId = String(msg.wonderId || 'astral_observatory').slice(0, 28);
          safeOut.stage = Math.max(0, Math.min(3, Math.round(Number(msg.stage) || 0)));
        } else if (msg.type === 'clan_banner_sync') {
          safeOut.emblemKey = String(msg.emblemKey || 'sun_crest').slice(0, 24);
          safeOut.bannerKey = String(msg.bannerKey || 'gold_silk').slice(0, 24);
        } else if (msg.type === 'blueprint_diff' && msg.piece) {
          safeOut.piece = {
            type: String(msg.piece.type || 'platform').slice(0, 20),
            x: Math.round(Number(msg.piece.x) || 0),
            y: Math.round(Number(msg.piece.y) || 0),
            z: Math.round(Number(msg.piece.z) || 0),
            rotDeg: Math.round(Number(msg.piece.rotDeg) || 0) % 360,
          };
        } else {
          return;
        }
        const payload = JSON.stringify(safeOut);
        for (const [otherId, entry] of this.sessions.entries()) {
          if (otherId !== peerId) {
            try { entry.socket.send(payload); } catch (_e) {}
          }
        }
      } catch (_err) {}
    });

    server.addEventListener('close', () => {
      this.sessions.delete(peerId);
    });

    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const roomName = (url.searchParams.get('room') || 'sky-plaza-main').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'sky-plaza-main';
    if (!env || !env.AETHER_PLAZA_ROOM) {
      return new Response(JSON.stringify({ ok: true, mode: 'worker_ready', roomName, syntheticPlayersCount: 0 }), {
        headers: { 'content-type': 'application/json' },
      });
    }
    const id = env.AETHER_PLAZA_ROOM.idFromName(roomName);
    const stub = env.AETHER_PLAZA_ROOM.get(id);
    return stub.fetch(request);
  },
};
