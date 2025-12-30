const MessageStore = require('../services/messageStore');
const UserService = require('../services/userService');
const IntentService = require('../services/intentService');
const MatchService = require('../services/matchService');
const ShortsService = require('../services/shortsService');

const messageStore = new MessageStore(1000);
const userService = new UserService();
const intentService = new IntentService();
const matchService = new MatchService(intentService);
const shortsService = new ShortsService(1000);

function send(ws, payload) {
  try {
    ws.send(JSON.stringify(payload));
  } catch (err) {
    // ignore send errors for now
  }
}

function broadcast(wss, payload) {
  const s = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) {
      client.send(s);
    }
  }
}

module.exports = function createConnectionHandler(wss) {
  wss.on('connection', (ws) => {
    // associate simple context
    ws.ctx = { user: null, room: 'global' };

    // Send recent history
    send(ws, { type: 'ready', room: 'global' });

    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch (err) {
        return send(ws, { type: 'error', message: 'invalid json' });
      }

      if (msg.type === 'join') {
        const user = userService.createGuest(msg.name);
        ws.ctx.user = user;

        // set optional intent/profile data separately
        if (msg.intents || msg.role || msg.location) {
          intentService.setProfile(user.id, { intents: msg.intents || [], role: msg.role, location: msg.location });
        }

        // joined payload includes profile summary (non-sensitive)
        const joinedPayload = { type: 'joined', user: intentService.augmentUser(user) };
        send(ws, joinedPayload);

        // send history
        const recent = messageStore.getRecent(ws.ctx.room, 200);
        send(ws, { type: 'history', messages: recent });

        // broadcast presence including profiles (keeps chat and profiles separate)
        const all = userService.getAll().map(u => intentService.augmentUser(u));
        broadcast(wss, { type: 'presence', users: all });
        return;
      }

      if (msg.type === 'message') {
        if (!ws.ctx.user) return send(ws, { type: 'error', message: 'not joined' });
        const m = {
          id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
          room: ws.ctx.room,
          senderId: ws.ctx.user.id,
          senderName: msg.senderName || ws.ctx.user.name,
          text: (msg.text || '').slice(0, 2000),
          ts: Date.now(),
        };
        messageStore.add(m);
        broadcast(wss, { type: 'message', message: m });
        return;
      }

      // Matching request: client can request matches for current user
      if (msg.type === 'find_matches') {
        if (!ws.ctx.user) return send(ws, { type: 'error', message: 'not joined' });
        const allProfiles = userService.getAll().map(u => intentService.augmentUser(u));
        const me = intentService.augmentUser(ws.ctx.user);
        const matches = matchService.findMatchesFor(me, allProfiles, 20);
        send(ws, { type: 'matches', matches });
        return;
      }

      // Shorts: post a short
      if (msg.type === 'short_post') {
        if (!ws.ctx.user) return send(ws, { type: 'error', message: 'not joined' });
        const s = shortsService.add({ userId: ws.ctx.user.id, text: (msg.text||'').slice(0,1000), media: msg.media || null, intents: msg.intents || intentService.getProfile(ws.ctx.user.id).intents });
        // broadcast new short to all clients (could be optimized)
        broadcast(wss, { type: 'short_added', short: s });
        return;
      }

      if (msg.type === 'shorts_fetch') {
        const filter = { intents: Array.isArray(msg.intents) ? msg.intents : [] , max: msg.max || 50 };
        const feed = shortsService.getRecent(filter);
        send(ws, { type: 'shorts_feed', feed });
        return;
      }

      if (msg.type === 'ping') {
        send(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'ping') {
        send(ws, { type: 'pong' });
        return;
      }
    });

    ws.on('close', () => {
      if (ws.ctx.user) {
        userService.setOnline(ws.ctx.user.id, false);
        broadcast(wss, { type: 'presence', users: userService.getAll() });
      }
    });
  });
};
