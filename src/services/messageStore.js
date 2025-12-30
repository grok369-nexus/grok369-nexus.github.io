class MessageStore {
  constructor(limit = 500) {
    this.limit = limit;
    this.messages = []; // {id, room, senderId, senderName, text, ts}
  }

  add(message) {
    message.ts = message.ts || Date.now();
    this.messages.push(message);
    if (this.messages.length > this.limit) this.messages.shift();
  }

  getRecent(room = 'global', max = 100) {
    return this.messages
      .filter(m => m.room === room)
      .slice(-max);
  }
}

module.exports = MessageStore;
