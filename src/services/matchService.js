// Simple matching service. Keeps matching logic separate from chat.
// Ranking factors: shared intents, complementary roles, optional location proximity.

function roleScore(aRole, bRole) {
  // mentor <-> learner stronger match, peers with peers, collaborator with collaborator
  if (!aRole || !bRole) return 0;
  if ((aRole === 'Mentor' && bRole === 'Peer') || (bRole === 'Mentor' && aRole === 'Peer')) return 2;
  if (aRole === bRole) return 1;
  return 0;
}

function locationScore(aLoc, bLoc) {
  if (!aLoc || !bLoc) return 0;
  return aLoc.toLowerCase() === bLoc.toLowerCase() ? 1 : 0;
}

class MatchService {
  constructor(intentService) {
    this.intentService = intentService; // depends on intent profiles
  }

  // Score two user summaries {id, name, profile: {intents, role, location}}
  score(a, b) {
    const aP = a.profile || {};
    const bP = b.profile || {};
    const sharedIntents = (aP.intents || []).filter(i => (bP.intents || []).includes(i)).length;
    const intentScore = sharedIntents; // 1 point per shared intent
    const rScore = roleScore(aP.role, bP.role);
    const lScore = locationScore(aP.location, bP.location);
    return { score: intentScore * 3 + rScore * 2 + lScore, details: { sharedIntents, rScore, lScore } };
  }

  // Given a user and a list of candidate users, return ranked matches
  findMatchesFor(user, candidates = [], limit = 10) {
    const scored = candidates
      .filter(c => c.id !== user.id)
      .map(c => ({ candidate: c, ...this.score(user, c) }))
      .sort((x, y) => y.score - x.score || (y.details.sharedIntents - x.details.sharedIntents));
    return scored.slice(0, limit);
  }
}

module.exports = MatchService;
