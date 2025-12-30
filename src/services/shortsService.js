// Simple in-memory shorts store. Keeps shorts separate from chat.
class ShortsService {
  constructor(limit = 500) {
    this.limit = limit;
    this.shorts = []; // {id, userId, text, media, intents, ts}
  }

  add(short) {
    const s = Object.assign({ ts: Date.now(), id: Date.now() + '-' + Math.random().toString(36).slice(2, 8) }, short);
    this.shorts.push(s);
    if (this.shorts.length > this.limit) this.shorts.shift();
    return s;
  }

  // Get recent shorts optionally filtered by intent(s)
  getRecent({ intents = [], max = 50 } = {}) {
    let arr = this.shorts.slice().reverse();
    if (Array.isArray(intents) && intents.length) {
      arr = arr.filter(s => (s.intents || []).some(i => intents.includes(i)));
    }
    return arr.slice(0, max);
  }
}

module.exports = ShortsService;
