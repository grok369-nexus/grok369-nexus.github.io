const { randomUUID } = require('crypto');

class UserService {
  constructor() {
    this.users = new Map(); // id => {id, name, online}
  }

  createGuest(name) {
    const id = randomUUID();
    const user = { id, name: name || `Guest-${id.slice(0, 6)}`, online: true };
    this.users.set(id, user);
    return user;
  }

  setOnline(id, online) {
    const u = this.users.get(id);
    if (u) u.online = !!online;
  }

  getAll() {
    return Array.from(this.users.values());
  }
}

module.exports = UserService;
