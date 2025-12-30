// intentService stores user intent profiles separately from chat logic.
class IntentService {
  constructor() {
    // Map userId => { intents: [], role: '', location: '' }
    this.profiles = new Map();
  }

  setProfile(userId, { intents = [], role = '', location = '' } = {}) {
    const prev = this.profiles.get(userId) || {};
    const next = {
      intents: Array.isArray(intents) ? intents : [],
      role: role || prev.role || '',
      location: location || prev.location || '',
    };
    this.profiles.set(userId, next);
    return next;
  }

  getProfile(userId) {
    return this.profiles.get(userId) || { intents: [], role: '', location: '' };
  }

  removeProfile(userId) {
    this.profiles.delete(userId);
  }

  // Return a shallow summary merged with base user info
  augmentUser(user) {
    const p = this.getProfile(user.id || user.id === 0 ? user.id : user);
    return Object.assign({}, user, { profile: p });
  }
}

module.exports = IntentService;
