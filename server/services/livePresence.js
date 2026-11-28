const RETENTION_MS = 24 * 60 * 60 * 1000;

// Called inside the world transaction, before queue hydration and admission.
// Queue entries follow replacement sockets; expired connections cannot leave
// immortal queue entries or permanently consume the connection capacity.
function preparePresence(state, { socket, event, nodeId, liveNodes, now, limit = 1000 }) {
  state.presence ||= {};
  const replacements = new Map();
  for (const [id, presence] of Object.entries(state.presence)) {
    if (presence.replacedBy && state.presence[presence.replacedBy]) {
      replacements.set(id, presence.replacedBy);
      delete state.presence[id];
    } else if (!liveNodes.has(presence.nodeId) && now - (presence.seenAt || 0) > RETENTION_MS) {
      delete state.presence[id];
    }
  }
  if (socket && event === 'connect') {
    for (const [id, presence] of Object.entries(state.presence)) {
      if (String(presence.userId) === String(socket.userId)) {
        replacements.set(id, socket.id);
        delete state.presence[id];
      }
    }
    state.presence[socket.id] = {
      id: socket.id, userId: socket.userId, nodeId, seenAt: now
    };
  }
  const rebind = queue => queue.flatMap(entry => {
    let id = entry.socketId;
    const visited = new Set();
    while (replacements.has(id) && !visited.has(id)) {
      visited.add(id);
      id = replacements.get(id);
    }
    return state.presence[id] ? [{ ...entry, socketId: id }] : [];
  });
  state.waitingPlayers = (state.waitingPlayers || [])
    .map(([key, queue]) => [key, rebind(queue)])
    .filter(([, queue]) => queue.length);
  state.tournamentQueue = rebind(state.tournamentQueue || []);
  if (Object.keys(state.presence).length > limit) throw Error('Connection capacity reached');
}

module.exports = { preparePresence, RETENTION_MS };
