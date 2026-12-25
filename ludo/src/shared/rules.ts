import { BASE, boardFor, boardOf, absoluteSquare, isSafeSquare, isSecondLap, laneEntry, laneSpot, onTrack, raidExitProgress, raidOf, raidProgress, type Board, type BoardSize } from './board.js';
import { moustacheLevel } from './heft.js';
import { initialOrbs, isGolden, orbAt, orbRespawnTurns, powerOf, powersOf, tickOrbs } from './powers.js';
import { portalExit } from './portals.js';
import { countRoll } from './rolls.js';
import { TEAMMATE, type Color, type GameEvent, type GameState, type LegalMove, type PlayerStats, type Seat } from './types.js';

/**
 * Pure Ludo rules engine. Functions mutate the given state in place and return
 * the events that happened, so callers can persist the state and animate the events.
 * Nothing in here does IO or generates randomness.
 */

export class RuleError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const TOKENS_PER_PLAYER = 4;
const SIX = 6;
const MAX_SIXES = 3;

export function createGameState(opts: {
  id: string;
  lobbyId: string;
  seats: Omit<Seat, 'timeouts'>[];
  firstSeat?: number;
  now?: number;
  /** Team-up: 2v2, diagonal partners. Needs all four seats of the 4-player board. */
  teams?: boolean;
  /** Team-up with turn sharing: partners may move each other's tokens. Ignored without `teams`. */
  share?: boolean;
  /** The 4- (default), 5- or 6-player board. */
  board?: BoardSize;
  /** Power ups, with the seed for the orb shuffles (the server's random number). */
  powerUps?: { seed: number };
  /** Golden token: each player's golden token id (the server picks them at random). */
  golden?: Partial<Record<Color, number>>;
  /** Portals: the joined pairs of track squares (portals.ts randomPortals). */
  portals?: [number, number][];
  /** Seconds to pick a token after rolling (the host's setting). */
  moveSeconds?: number;
}): GameState {
  const { colors } = boardOf(opts.board);
  const seats = [...opts.seats]
    .sort((a, b) => colors.indexOf(a.color) - colors.indexOf(b.color))
    .map((s) => ({ ...s, timeouts: 0 }));
  if (seats.length < 2 || seats.length > colors.length) throw new RuleError('BAD_SEAT_COUNT');
  if (seats.some((s) => !colors.includes(s.color))) throw new RuleError('INVALID_COLOR');
  if (new Set(seats.map((s) => s.color)).size !== seats.length) throw new RuleError('DUPLICATE_COLOR');
  if (opts.teams && (seats.length !== 4 || colors.length !== 4)) throw new RuleError('TEAMS_NEED_FOUR');
  const tokens = { red: [], green: [], yellow: [], blue: [], purple: [], orange: [] } as unknown as Record<Color, number[]>;
  for (const s of seats) tokens[s.color] = Array(TOKENS_PER_PLAYER).fill(BASE);
  const golden = opts.golden && Object.fromEntries(seats.flatMap((s) => (Number.isInteger(opts.golden![s.color]) ? [[s.color, opts.golden![s.color]! % TOKENS_PER_PLAYER]] : [])));
  const state: GameState = {
    id: opts.id,
    lobbyId: opts.lobbyId,
    version: 1,
    seats,
    tokens,
    turn: { seat: (opts.firstSeat ?? 0) % seats.length, phase: 'rolling', queue: [], sixes: 0, bonus: 0, deadline: 0, auto: false },
    ranks: [],
    finished: false,
    createdAt: opts.now ?? Date.now(),
    firstBlood: false,
    ...(opts.teams && { teams: true }),
    ...(opts.teams && opts.share && { share: true }),
    ...(opts.board && opts.board !== 4 && { board: opts.board }),
    ...(opts.powerUps && { powerUps: true as const, orbSeed: opts.powerUps.seed >>> 0 || 1, orbsDue: [], powers: {} }),
    ...(golden && { golden }),
    ...(opts.portals && { portals: opts.portals }),
    ...(opts.moveSeconds !== undefined && { moveSeconds: opts.moveSeconds }),
  };
  if (state.powerUps) state.orbs = initialOrbs(state);
  return state;
}

/** Each token's captures since it last left base, created on first use (older saved games have none). */
export function killsOf(state: GameState, color: Color): number[] {
  state.kills ??= {};
  return (state.kills[color] ??= [0, 0, 0, 0]);
}

/** Each token's extra lap used so far (0 or 1), created on first use (older saved games have none). */
export function extraLapsOf(state: GameState, color: Color): number[] {
  state.extraLaps ??= {};
  return (state.extraLaps[color] ??= [0, 0, 0, 0]);
}

/** Whether this token still has its extra lap (to go round again, or for a wildcard entry). Doesn't change the state. */
export function hasExtraLap(state: GameState, color: Color, tokenId: number): boolean {
  return !state.extraLaps?.[color]?.[tokenId];
}

/** The player's match stats, created on first use (games saved before stats existed have none). */
export function statsOf(state: GameState, color: Color): PlayerStats {
  state.stats ??= {};
  return (state.stats[color] ??= { cells: 0, captures: 0, sixes: 0, revenges: 0, machoHome: 0, staches: 0, homeRuns: 0, risks: 0, friendlyFire: 0, helped: 0, firstBlood: false, owed: {} });
}

/** Team-up partners (never true in a classic game). */
export function isTeammate(state: Pick<GameState, 'teams'>, a: Color, b: Color): boolean {
  return Boolean(state.teams) && TEAMMATE[a] === b;
}

/** Who won: the first to finish, or in Team-up the first team with both partners home. Empty while playing. */
export function winnersOf(state: Pick<GameState, 'teams' | 'ranks'>): Color[] {
  const first = state.ranks[0];
  if (!first) return [];
  return state.teams ? [first, TEAMMATE[first]!] : [first];
}

export function currentColor(state: GameState): Color {
  return state.seats[state.turn.seat].color;
}

/**
 * Whose tokens the current player may move: their own, and with turn sharing their partner's
 * too (a die can go to either).
 */
export function movableColors(state: Pick<GameState, 'teams' | 'share' | 'seats'>, color: Color): Color[] {
  const mate = state.teams && state.share ? TEAMMATE[color] : undefined;
  return mate && state.seats.some((s) => s.color === mate) ? [color, mate] : [color];
}

/** Gets turns: not surrendered, and not finished, except with turn sharing, where a finished player plays on for their partner. */
export function takesTurns(state: GameState, color: Color): boolean {
  return !state.surrendered?.includes(color) && (Boolean(state.share) || !state.ranks.includes(color));
}

/** Finished (all home) or surrendered: no more turns. */
export function isPlayerDone(state: GameState, color: Color): boolean {
  return state.ranks.includes(color) || Boolean(state.surrendered?.includes(color));
}

/**
 * The last player still in takes the next place, then those who surrendered (the last to
 * give up ranks highest), and the game is over. In Team-up, `winner`'s team comes first and
 * the other team after it, each in the order: finished, still playing, surrendered.
 */
function endGame(state: GameState, events: GameEvent[], winner?: Color): void {
  if (state.teams && winner) {
    const surrendered = state.surrendered ?? [];
    const order = (team: Color[]) => [
      ...state.ranks.filter((c) => team.includes(c)),
      ...team.filter((c) => !state.ranks.includes(c) && !surrendered.includes(c)),
      ...surrendered.filter((c) => team.includes(c)),
    ];
    const winners = order([winner, TEAMMATE[winner]!]);
    state.ranks = [...winners, ...order(state.seats.map((s) => s.color).filter((c) => !winners.includes(c)))];
  } else {
    for (const s of state.seats.filter((x) => !isPlayerDone(state, x.color))) {
      state.ranks.push(s.color);
      events.push({ type: 'rank', color: s.color, rank: state.ranks.length });
    }
    for (const c of [...(state.surrendered ?? [])].reverse()) {
      state.ranks.push(c);
      events.push({ type: 'rank', color: c, rank: state.ranks.length });
    }
  }
  state.finished = true;
  state.turn.queue = [];
  state.turn.bonus = 0;
  events.push({ type: 'gameOver', ranks: [...state.ranks] });
}

/**
 * A player gives up, at any point of the game (not only on their turn). Their tokens that
 * aren't home go back to base, clean-shaven, and they take no more turns. If that leaves one
 * player, the game ends. In Team-up their team concedes: the other team wins at once.
 */
export function applySurrender(state: GameState, color: Color): GameEvent[] {
  if (state.finished) throw new RuleError('GAME_OVER');
  if (!state.seats.some((s) => s.color === color)) throw new RuleError('NOT_SEATED');
  if (isPlayerDone(state, color)) throw new RuleError('ALREADY_OUT');
  const { home } = boardFor(state);
  const events: GameEvent[] = [{ type: 'surrender', color, from: [...state.tokens[color]] }];
  state.surrendered = [...(state.surrendered ?? []), color];
  const kills = killsOf(state, color);
  state.tokens[color] = state.tokens[color].map((p, i) => {
    if (p === home) return p;
    kills[i] = 0;
    return BASE;
  });
  if (state.powers?.[color]) state.powers[color] = [null, null, null, null];
  if (state.teams) {
    endGame(state, events, state.seats.find((s) => s.color !== color && s.color !== TEAMMATE[color])!.color);
    return events;
  }
  if (state.seats.filter((s) => !isPlayerDone(state, s.color)).length <= 1) {
    endGame(state, events);
    return events;
  }
  // Mid-turn: the turn passes on, whatever was rolled.
  if (currentColor(state) === color) endTurn(state, events);
  return events;
}

function allHome(state: GameState, color: Color): boolean {
  return state.tokens[color].every((p) => p === boardFor(state).home);
}

/**
 * Tokens this player may send from home back to base (a wildcard entry): home, with their extra
 * lap unused, while the game is on and they haven't surrendered. A finished player may too.
 */
export function respawnable(state: GameState, color: Color): number[] {
  if (state.finished || state.surrendered?.includes(color) || !state.seats.some((s) => s.color === color)) return [];
  const { home } = boardFor(state);
  return state.tokens[color].flatMap((p, i) => (p === home && hasExtraLap(state, color, i) ? [i] : []));
}

/**
 * A wildcard entry, at any time (it costs no turn): the tokens go from home back to base, keep
 * their moustaches, and need a 6 to come out again. It uses up each token's extra lap, so a
 * token does it at most once and can't go round again after it. A finished player who does
 * it gives up their place and plays on: all four must be home again to finish.
 */
export function applyRespawn(state: GameState, color: Color, tokenIds: number[]): GameEvent[] {
  if (state.finished) throw new RuleError('GAME_OVER');
  if (!state.seats.some((s) => s.color === color)) throw new RuleError('NOT_SEATED');
  if (state.surrendered?.includes(color)) throw new RuleError('SURRENDERED');
  const ids = [...new Set(tokenIds)];
  if (!ids.length || ids.length !== tokenIds.length || ids.some((i) => !Number.isInteger(i) || i < 0 || i >= TOKENS_PER_PLAYER)) throw new RuleError('BAD_TOKENS');
  if (ids.some((i) => state.tokens[color][i] !== boardFor(state).home)) throw new RuleError('NOT_HOME');
  if (ids.some((i) => !hasExtraLap(state, color, i))) throw new RuleError('NO_LAPS_LEFT');
  const laps = extraLapsOf(state, color);
  for (const i of ids) {
    state.tokens[color][i] = BASE;
    laps[i] = 1;
  }
  const mine = statsOf(state, color);
  mine.risks = (mine.risks ?? 0) + ids.length;
  const place = state.ranks.indexOf(color);
  if (place >= 0) state.ranks.splice(place, 1);
  return [{ type: 'respawn', color, tokenIds: ids.sort((a, b) => a - b), ...(place >= 0 && { unranked: place + 1 }) }];
}

/**
 * Where a token could end up with this die. Usually one place; a token about to turn into its
 * home column on its first lap may instead go round the board once more (`lap`), unless it has
 * used its extra lap already (`canLap` false).
 */
export function targetsFor(progress: number, die: number, canLap = true, b: Board = boardOf(4)): { to: number; lap?: true }[] {
  if (progress === BASE) return die === SIX ? [{ to: 0 }] : [];
  const t = progress + die;
  if (isSecondLap(progress, b)) {
    if (t <= b.lap2Last) return [{ to: t }];
    const column = t - b.lap2Last - 1 + b.last + 1; // past its last track square: into the home column
    return column <= b.home ? [{ to: column }] : [];
  }
  if (progress >= b.home) return [];
  if (canLap && progress <= b.last && t > b.last) return [{ to: t }, { to: t - b.last - 1 + b.lap2First, lap: true }];
  return t <= b.home ? [{ to: t }] : [];
}

/** Where a token would end up with the given die heading home, or null if it cannot move. */
export function targetProgress(progress: number, die: number, b: Board = boardOf(4)): number | null {
  return targetsFor(progress, die, true, b)[0]?.to ?? null;
}

/** Where a token could go with this many squares (power ups: a vampire may also turn into another player's home column). */
interface Target {
  to: number;
  lap?: true;
  raid?: Color;
  steps?: number;
  back?: true;
}

function stepTargets(state: GameState, color: Color, tokenId: number, from: number, d: number): Target[] {
  const b = boardFor(state);
  const raid = raidOf(from);
  if (raid) {
    // A vampire up someone's home column: on up it, or exactly into their home and out at their start.
    const s = raid.step + d;
    if (s <= 5) return [{ to: raidProgress(raid.lane, s, raid.secondLap) }];
    return s === 6 ? [{ to: raidExitProgress(color, raid.lane, raid.secondLap, b) }] : [];
  }
  const out: Target[] = targetsFor(from, d, hasExtraLap(state, color, tokenId), b);
  if (powerOf(state, color, tokenId) !== 'vampire' || !onTrack(from, b)) return out;
  const second = isSecondLap(from, b);
  const lastOnTrack = second ? b.lap2Last : b.last;
  for (const seat of state.seats) {
    const lane = seat.color;
    if (lane === color || isTeammate(state, color, lane)) continue;
    const entry = laneEntry(lane, b);
    for (let j = 0; j < d && from + j <= lastOnTrack; j++) {
      if (absoluteSquare(color, from + j, b) !== entry) continue;
      const r = d - j;
      if (r <= 5) out.push({ to: raidProgress(lane, r, second), raid: lane });
      else if (r === 6) out.push({ to: raidExitProgress(color, lane, second, b), raid: lane });
    }
  }
  return out;
}

/**
 * Where this token could go with this die. Out of base takes a 6 (any roll for a golden token).
 * A token with the double power goes twice as far when it can, and as rolled when that overshoots.
 */
export function tokenTargets(state: GameState, color: Color, tokenId: number, die: number): Target[] {
  const from = state.tokens[color][tokenId];
  if (from === BASE) return die === SIX || isGolden(state, color, tokenId) ? [{ to: 0 }] : [];
  const power = powerOf(state, color, tokenId);
  if (power === 'double') {
    const doubled = stepTargets(state, color, tokenId, from, die * 2);
    if (doubled.length) return doubled.map((t) => ({ ...t, steps: die * 2 }));
  }
  const forward = stepTargets(state, color, tokenId, from, die);
  if (power !== 'astronaut') return forward;
  const back = backTarget(from, die, boardFor(state));
  return back === null ? forward : [...forward, { to: back, back: true }];
}

/**
 * Power ups: where an astronaut lands floating `die` squares backwards, or null if it can't. Never
 * back behind its own start square, and on its second lap never back into the first (it doesn't
 * give its extra lap back); from its home column it may float back out onto the track.
 */
export function backTarget(from: number, die: number, b: Board): number | null {
  if (from < 0 || from === b.home) return null;
  const to = from - die;
  const floor = isSecondLap(from, b) ? b.lap2First : 0;
  return to >= floor ? to : null;
}

/**
 * Tokens a move to `to` would capture, and shielded ones it would only knock the shield off (a
 * vampire captures those too). On
 * the track, any opponent on that square unless it is safe; in a home column (power ups: a vampire
 * in someone's, or the owner coming up their own), anyone else on that spot.
 */
function hitsAt(state: GameState, mover: Color, moverToken: number, to: number): { captures: LegalMove['captures']; breaks: LegalMove['captures'] } {
  const b = boardFor(state);
  const hits: LegalMove['captures'] = [];
  const abs = absoluteSquare(mover, to, b);
  if (abs !== null) {
    if (isSafeSquare(abs, b)) return { captures: [], breaks: [] };
    for (const seat of state.seats) {
      if (seat.color === mover) continue;
      state.tokens[seat.color].forEach((p, tokenId) => {
        if (absoluteSquare(seat.color, p, b) === abs) hits.push({ color: seat.color, tokenId });
      });
    }
  } else if (state.powerUps) {
    const spot = laneSpot(mover, to, b);
    if (spot) {
      for (const seat of state.seats) {
        if (seat.color === mover) continue;
        state.tokens[seat.color].forEach((p, tokenId) => {
          const there = laneSpot(seat.color, p, b);
          if (there && there.lane === spot.lane && there.step === spot.step) hits.push({ color: seat.color, tokenId });
        });
      }
    }
  }
  // A vampire goes straight through a shield: it captures shielded tokens too.
  const vampire = powerOf(state, mover, moverToken) === 'vampire';
  const shielded = (h: { color: Color; tokenId: number }) => !vampire && powerOf(state, h.color, h.tokenId) === 'shield';
  return { captures: hits.filter((h) => !shielded(h)), breaks: hits.filter(shielded) };
}

/**
 * Every (die, token) pair the current player may play right now: their own tokens, and with turn
 * sharing their partner's (marked with its `color`). Captures include a teammate's tokens: allowed, though rarely wise.
 */
export function legalMoves(state: GameState): LegalMove[] {
  if (state.finished || state.turn.phase !== 'moving') return [];
  const actor = currentColor(state);
  const moves: LegalMove[] = [];
  state.turn.queue.forEach((die, dieIndex) => {
    for (const color of movableColors(state, actor)) {
      state.tokens[color].forEach((from, tokenId) => {
        for (const { to: walked, lap, raid, steps, back } of tokenTargets(state, color, tokenId, die)) {
          const exit = portalExit(state, color, walked, boardFor(state));
          const to = exit ?? walked;
          const { captures, breaks } = hitsAt(state, color, tokenId, to);
          const orb = orbAt(state, color, to);
          moves.push({
            dieIndex,
            die,
            tokenId,
            from,
            to,
            ...(color !== actor && { color }),
            captures,
            ...(lap && { lap }),
            ...(raid && { raid }),
            ...(steps && { steps }),
            ...(back && { back }),
            ...(exit !== null && { portal: walked }),
            ...(breaks.length && { breaks }),
            ...(orb && { orb }),
          });
        }
      });
    }
  });
  return moves;
}

/**
 * Collapses moves that lead to the same outcome (same die value, tokens on the same square).
 * When only one remains the server can play it without asking. Tokens sharing a square but
 * with different moustaches (captures), or one with its extra lap used and one without, are
 * different choices: the player may want to send the clean-shaven one forward and keep the
 * macho one safe, so that is left to them.
 */
export function distinctChoices(moves: LegalMove[], state?: GameState): LegalMove[] {
  const actor = state && currentColor(state);
  const seen = new Map<string, LegalMove>();
  for (const m of moves) {
    const owner = m.color ?? actor;
    const kills = owner ? state?.kills?.[owner] : undefined;
    const laps = owner ? state?.extraLaps?.[owner] : undefined;
    // Power ups and the golden token: tokens with different powers, or the golden one, are different choices too.
    const power = owner && state ? (powerOf(state, owner, m.tokenId) ?? '') : '';
    const golden = owner && state && isGolden(state, owner, m.tokenId) ? 'g' : '';
    const key = `${m.color ?? ''}:${m.die}:${m.from}:${m.lap ? 'lap' : ''}:${m.raid ?? ''}:${m.back ? 'back' : ''}:${kills?.[m.tokenId] ?? 0}:${laps?.[m.tokenId] ?? 0}:${power}:${golden}`;
    if (!seen.has(key)) seen.set(key, m);
  }
  return [...seen.values()];
}

export function applyRoll(state: GameState, value: number): GameEvent[] {
  if (state.finished) throw new RuleError('GAME_OVER');
  if (state.turn.phase !== 'rolling') throw new RuleError('WRONG_PHASE');
  if (!Number.isInteger(value) || value < 1 || value > 6) throw new RuleError('BAD_DIE');
  const turn = state.turn;
  const color = currentColor(state);
  const events: GameEvent[] = [];
  const stats = statsOf(state, color);
  countRoll(stats, value);
  if (value === SIX) stats.sixes++;
  turn.queue.push(value);
  events.push({ type: 'roll', color, value, queue: [...turn.queue] });
  if (value === SIX) {
    // A six nobody can use (every token left is already in the home lane, where even the
    // first square + 6 overshoots) earns no extra roll: the turn is simply over.
    if (!movableColors(state, color).some((c) => state.tokens[c].some((_p, id) => tokenTargets(state, c, id, SIX).length > 0))) {
      events.push({ type: 'noMoves', color, discarded: [...turn.queue] });
      turn.queue = [];
      endTurn(state, events);
      return events;
    }
    turn.sixes++;
    if (turn.sixes >= MAX_SIXES) {
      // Nothing has moved during the rolling phase, so nullifying the turn is just dropping the queue.
      events.push({ type: 'penalty', color, queue: [...turn.queue] });
      turn.queue = [];
      turn.bonus = 0;
      endTurn(state, events);
    }
    return events;
  }
  turn.phase = 'moving';
  evaluateForfeit(state, events);
  return events;
}

/**
 * `lap`: take the token round the board again instead of into its home column (when it may).
 * `owner`: whose token, for a partner's under turn sharing; absent means the current player's own.
 * `raid`: power ups: a vampire turns into this colour's home column (when it may).
 * `back`: power ups: an astronaut floats backwards (when it may).
 * The move's effects on the board belong to the token (its moustache, its extra lap, the colour in
 * the events); the player's stats belong to whoever moved it.
 */
export function applyMove(state: GameState, dieIndex: number, tokenId: number, lap = false, owner?: Color, raid?: Color, back = false): GameEvent[] {
  if (state.finished) throw new RuleError('GAME_OVER');
  if (state.turn.phase !== 'moving') throw new RuleError('WRONG_PHASE');
  const actor = currentColor(state);
  const move = legalMoves(state).find(
    (m) =>
      m.dieIndex === dieIndex &&
      m.tokenId === tokenId &&
      Boolean(m.lap) === lap &&
      (m.color ?? actor) === (owner ?? actor) &&
      (m.raid ?? null) === (raid ?? null) &&
      Boolean(m.back) === back,
  );
  if (!move) throw new RuleError('ILLEGAL_MOVE');
  const turn = state.turn;
  const color = move.color ?? actor;
  const events: GameEvent[] = [];
  const b = boardFor(state);

  // A cloaked token's move is seen only by its owner (and teammate): see powers.ts eventsFor.
  const cloaked = powerOf(state, color, tokenId) === 'cloak';
  state.tokens[color][tokenId] = move.to;
  turn.queue.splice(dieIndex, 1);
  const kills = killsOf(state, color);
  events.push({
    type: 'move',
    color,
    tokenId,
    from: move.from,
    to: move.to,
    die: move.die,
    kills: kills[tokenId],
    ...(move.steps && { steps: move.steps }),
    ...(move.raid && { via: move.raid }),
    ...(cloaked && { cloaked: true as const }),
    ...(move.back && { back: true as const }),
    ...(move.portal !== undefined && { portal: move.portal }),
  });
  // The astronaut's one backward float spends the power.
  if (move.back) powersOf(state, color)[tokenId] = null;
  const mine = statsOf(state, actor);
  // Leaving base counts as 1; floating backwards travels nowhere.
  const squares = move.back ? 0 : move.from === BASE ? 1 : (move.steps ?? move.die);
  // A square moved for the partner (turn sharing) is help given, for "Guardian", not the mover's own travel.
  if (color === actor) mine.cells += squares;
  else mine.helped = (mine.helped ?? 0) + squares;
  if (move.lap) {
    // Going round again is a risk, and it uses up the token's extra lap.
    extraLapsOf(state, color)[tokenId] = 1;
    mine.risks = (mine.risks ?? 0) + 1;
  }

  // Power ups: a shield takes the hit instead of its token, and is gone.
  for (const c of move.breaks ?? []) {
    powersOf(state, c.color)[c.tokenId] = null;
    events.push({ type: 'shield', color, victim: c.color, tokenId: c.tokenId });
  }

  for (const c of move.captures) {
    const from = state.tokens[c.color][c.tokenId];
    // Caught on its second lap: it starts over from base like any captured token, extra lap back.
    if (isSecondLap(from, b) || raidOf(from)?.secondLap) extraLapsOf(state, c.color)[c.tokenId] = 0;
    killsOf(state, c.color)[c.tokenId] = 0;
    if (state.powers?.[c.color]) state.powers[c.color]![c.tokenId] = null;
    // A golden token goes back to its start square, not to base.
    const golden = isGolden(state, c.color, c.tokenId);
    if (isTeammate(state, color, c.color)) {
      // Friendly fire (Team-up): no bonus roll, and the capturer's moustache shrinks a level,
      // and it counts for "Backstabber" rather than as a capture (or first blood, or a revenge).
      kills[tokenId] = Math.max(0, moustacheLevel(kills[tokenId]) - 1);
      mine.friendlyFire = (mine.friendlyFire ?? 0) + 1;
      events.push({ type: 'capture', color, victim: c.color, tokenId: c.tokenId, from, friendly: true, ...(golden && { to: 0 }) });
    } else {
      const firstBlood = !state.firstBlood;
      state.firstBlood = true;
      const theirs = statsOf(state, c.color);
      mine.captures++;
      // The capturer's moustache grows (a clean-shaven one grows its first, counted for "Baby face");
      // the captured token goes home clean-shaven.
      if (kills[tokenId] === 0) mine.staches = (mine.staches ?? 0) + 1;
      kills[tokenId]++;
      if (firstBlood) mine.firstBlood = true;
      // Paying back a capture they made on us is a revenge; this one is now theirs to avenge.
      if ((mine.owed[c.color] ?? 0) > 0) {
        mine.owed[c.color]!--;
        mine.revenges++;
      }
      theirs.owed[actor] = (theirs.owed[actor] ?? 0) + 1;
      events.push({ type: 'capture', color, victim: c.color, tokenId: c.tokenId, from, ...(firstBlood && { firstBlood: true as const }), ...(golden && { to: 0 }) });
      turn.bonus++;
    }
    state.tokens[c.color][c.tokenId] = golden ? 0 : BASE;
  }

  // Power ups: landing on an orb takes its power (in place of any the token had); it comes back later.
  if (move.orb) {
    const square = absoluteSquare(color, move.to, b)!;
    state.orbs = (state.orbs ?? []).filter((o) => o.square !== square);
    state.orbsDue = [...(state.orbsDue ?? []), orbRespawnTurns(state)];
    powersOf(state, color)[tokenId] = move.orb;
    events.push({ type: 'power', color, tokenId, power: move.orb, square });
  }

  if (move.to === b.home) {
    // Home: the power is spent.
    if (state.powers?.[color]) state.powers[color]![tokenId] = null;
    events.push({ type: 'home', color, tokenId });
    // Every arrival counts, so a token back from a wildcard entry that makes it home again counts twice.
    mine.homeRuns = (mine.homeRuns ?? 0) + 1;
    // A token with a moustache (at least one capture) made it home: that counts for "most macho".
    if (kills[tokenId] > 0) mine.machoHome = (mine.machoHome ?? 0) + 1;
    if (allHome(state, color)) {
      state.ranks.push(color);
      events.push({ type: 'rank', color, rank: state.ranks.length });
      // Team-up ends when both partners are home; a classic game when one player is left.
      if (state.teams ? state.ranks.includes(TEAMMATE[color]!) : state.seats.filter((s) => !isPlayerDone(state, s.color)).length <= 1) {
        endGame(state, events, color);
        return events;
      }
      // Turn sharing: the turn goes on, the rest of the dice can still play for the partner, and
      // the arrival earns the mover a bonus roll like any other: they have someone left to roll for.
      if (!state.share) {
        turn.queue = [];
        turn.bonus = 0;
        endTurn(state, events);
        return events;
      }
      turn.bonus++;
    } else {
      // Reaching home earns a bonus roll, like a capture (not for the last token: that player is done).
      turn.bonus++;
    }
  }

  evaluateForfeit(state, events);
  return events;
}

/**
 * Ends the turn when the queue is spent or none of the remaining dice can move.
 * Dice are only discarded together: one die can become playable after another is used
 * (a 3 waiting on a 6 to bring a token out of base).
 */
function evaluateForfeit(state: GameState, events: GameEvent[]): void {
  const turn = state.turn;
  if (turn.queue.length === 0) {
    endTurn(state, events);
    return;
  }
  if (legalMoves(state).length === 0) {
    events.push({ type: 'noMoves', color: currentColor(state), discarded: [...turn.queue] });
    turn.queue = [];
    endTurn(state, events);
  }
}

function endTurn(state: GameState, events: GameEvent[]): void {
  const turn = state.turn;
  const color = currentColor(state);
  turn.queue = [];
  turn.sixes = 0;
  turn.phase = 'rolling';
  if (turn.bonus > 0 && takesTurns(state, color)) {
    turn.bonus--;
    events.push({ type: 'bonus', color });
    return;
  }
  turn.bonus = 0;
  const n = state.seats.length;
  for (let i = 1; i <= n; i++) {
    const next = (turn.seat + i) % n;
    if (takesTurns(state, state.seats[next].color)) {
      turn.seat = next;
      events.push({ type: 'turn', color: state.seats[next].color });
      tickOrbs(state, events);
      return;
    }
  }
}
