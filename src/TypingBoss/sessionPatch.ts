import { AGENCY_POSITION_SCALE } from './agencyRules';
import { AgencyActor, TypingBossPlayer, TypingBossProjectile, TypingBossSessionSnapshot, TypingBossTypingState } from "./types";

type PlayerPatch = Partial<Omit<TypingBossPlayer, 'agency'>> & { code: string; agency?: Partial<AgencyActor> };
// Coordinates are absolute positions in hundredths of a battlefield percentage point.
type PositionPatch = [slot: number, x: number, y: number, stepsRemaining: number];

export type SessionPatch = Partial<Omit<TypingBossSessionSnapshot, "players" | "boss" | "typing" | "projectiles">> & {
  players?: PlayerPatch[];
  positions?: PositionPatch[];
  boss?: Partial<TypingBossSessionSnapshot["boss"]>;
  typing?: Partial<TypingBossTypingState>;
  projectiles?: (Partial<TypingBossProjectile> & { id: string })[];
  removeProjectiles?: string[];
  removePlayers?: string[];
};

export function acceptSessionSnapshot(previous: TypingBossSessionSnapshot | null, incoming: TypingBossSessionSnapshot) {
  if (previous?.id === incoming.id && incoming.mode === "proportional") {
    if ((incoming.revision || 0) < (previous.revision || 0)) return previous;
    if (incoming.revision === previous.revision && (incoming.serverNow || 0) < (previous.serverNow || 0)) return previous;
  }
  return incoming;
}

export function applySessionPatch(session: TypingBossSessionSnapshot, patch: SessionPatch): TypingBossSessionSnapshot {
  if (patch.revision !== undefined && patch.revision < (session.revision || 0)) return session;
  const { players, positions, projectiles, removeProjectiles, removePlayers, boss, typing, ...rest } = patch;
  let nextPlayers = session.players;
  if (players?.length || positions?.length) {
    const changes = new Map((players || []).map(player => [player.code, player]));
    const bySlot = new Map((positions || []).map(position => [position[0], position]));
    nextPlayers = session.players.map(player => {
      const change = changes.get(player.code);
      changes.delete(player.code);
      const updated = change ? { ...player, ...change,
        ...(change.agency ? { agency: { ...player.agency, ...change.agency } } : {}) } as TypingBossPlayer : player;
      const { agency } = updated;
      const point = agency?.slot === undefined ? undefined : bySlot.get(agency.slot);
      if (!agency || !point) return updated;
      const [, x, y, stepsRemaining] = point;
      return { ...updated, agency: { ...agency, position: { x: x / AGENCY_POSITION_SCALE, y: y / AGENCY_POSITION_SCALE }, stepsRemaining } };
    });
    nextPlayers.push(...changes.values() as Iterable<TypingBossPlayer>);
  }
  if(removePlayers?.length)nextPlayers=nextPlayers.filter(player=>!removePlayers.includes(player.code));
  let nextProjectiles = session.projectiles;
  if (projectiles || removeProjectiles) {
    const changes = new Map((projectiles || []).map(item => [item.id, item]));
    const removed = new Set(removeProjectiles || []);
    nextProjectiles = session.projectiles.filter(item => !removed.has(item.id)).map(item => changes.has(item.id) ? { ...item, ...changes.get(item.id) } : item);
    const known = new Set(session.projectiles.map(item => item.id));
    nextProjectiles.push(...(projectiles || []).filter(item => !known.has(item.id)) as TypingBossProjectile[]);
  }
  return { ...session, ...rest, boss: boss ? { ...session.boss, ...boss } : session.boss,
    typing: typing ? { ...session.typing!, ...typing } : session.typing,
    players: nextPlayers, projectiles: nextProjectiles };
}
