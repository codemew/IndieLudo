import { describe, expect, it } from 'vitest';
import { accuracyOf, chance, count, dangerOf, explainTheirs, habitOf, hintsFor, ideaOf, isEndgame, isOpening, lessonsOf, movesOf, praiseFor, questionFor, questionOf, reasonFor, tell, termReason, verdictOf, wins, written } from '../src/server/chess/coach.js';
import { START_FEN, moveFromSan, parseFen, playLine, squareOf, toFen } from '../src/shared/chess/rules.js';
import { SKILLS } from '../src/shared/chess/skills.js';
import { tacticsIn, type TacticId } from '../src/shared/chess/tactics.js';
import { judged } from './chessHelpers.js';

const idea = (fen: string, line: string) => ideaOf(parseFen(fen), playLine(fen, line).moves);
const after = (line: string) => playLine(START_FEN, line).end;

describe('how good a move is', () => {
  it('chances, accuracy and names', () => {
    expect(chance(0)).toBe(50);
    expect(chance(100)).toBeCloseTo(59.1, 0);
    expect(chance(100_000)).toBe(chance(2000));
    expect(chance(-300) + chance(300)).toBeCloseTo(100);
    expect(accuracyOf(0)).toBeCloseTo(100, 0);
    expect(accuracyOf(10)).toBeGreaterThan(accuracyOf(20));
    expect(accuracyOf(100)).toBe(0);
    expect([0, 3, 8, 15, 40].map((x) => verdictOf(x, false))).toEqual(['best', 'good', 'inaccuracy', 'mistake', 'blunder']);
    expect(verdictOf(0, true)).toBe('great');
  });

  it('lines in writing, and what they win', () => {
    const p = after('e4 e5');
    expect(written(p, playLine(p, 'Nf3 Nc6 Bb5').moves)).toBe('2. Nf3 Nc6 3. Bb5');
    const q = after('e4');
    expect(written(q, playLine(q, 'c5 Nf3').moves)).toBe('1… c5 2. Nf3');
    expect(movesOf(q, ['c7c5', 'g1f3', 'nonsense', 'd7d6'])).toHaveLength(2);
    // Taking a guarded pawn with the queen wins a pawn and loses her.
    const g = after('e4 e5 Qh5 Nc6');
    expect(wins(g, playLine(g, 'Qxe5+').moves)).toBe(-8);
    expect(wins(g, playLine(g, 'Qxe5+ Nxe5').moves)).toBe(-8);
    expect(count(3)).toBe('three');
    expect(count(12)).toBe('12');
  });

  it('knows the opening from the endgame', () => {
    expect(isOpening(parseFen(START_FEN))).toBe(true);
    expect(isEndgame(parseFen(START_FEN))).toBe(false);
    expect(isEndgame(parseFen('4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 30'))).toBe(true);
    expect(isOpening(parseFen('4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 30'))).toBe(false);
  });
});

describe('what a move is for', () => {
  it.each([
    ['r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 'O-O', 'castle'],
    [START_FEN, 'e4', 'center'],
    [START_FEN, 'Nf3', 'develop'],
    ['4k3/8/8/8/8/8/8/3rK3 w - - 0 1', 'Kxd1', 'hanging'],
    ['4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a8=Q+', 'promotion'],
    ['4k3/8/8/3P4/8/8/8/4K3 w - - 0 40', 'd6', 'passed'],
    ['4k3/8/8/3P4/8/8/8/4K3 w - - 0 40', 'Kd2', 'kingend'],
    ['4k3/ppp2ppp/8/8/8/8/PPP2PPP/R3K3 w - - 0 30', 'Rd1', 'files'],
    ['4k3/ppp2ppp/8/8/8/8/PPP2PPP/3RK3 w - - 0 30', 'Rd7', 'files'],
    ['r4rk1/pppq1ppp/3b4/8/8/3B4/PPPQ1PPP/R4RK1 w - - 0 20', 'h3', 'backrank'],
  ])('%s %s', (fen, san, skill) => {
    expect(idea(fen, san).skill).toBe(skill);
  });

  it('knights on holes, pawns that strike, taking back, getting out of check', () => {
    expect(idea('r1bq1rk1/pp3ppp/3p4/4p3/4P3/2N5/PPP2PPP/R2Q1RK1 w - - 0 14', 'Nd5').skill).toBe('outpost');
    expect(idea('r1bq1rk1/ppp2ppp/3p1n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 0 14', 'd4').text).toBe('strikes at their pawns');
    const p = after('e4 d5 exd5');
    expect(ideaOf(p, playLine(p, 'Qxd5').moves, [], playLine(after('e4 d5'), 'exd5').moves[0])).toMatchObject({ skill: 'count', text: 'takes back' });
    const c = after('e4 e5 d4 exd4 Qxd4 Bb4+');
    expect(ideaOf(c, playLine(c, 'c3').moves)).toMatchObject({ skill: 'threats', text: 'blocks the check' });
    expect(ideaOf(c, playLine(c, 'Kd1').moves).text).toBe('brings the king out of check');
    expect(idea('r2q1rk1/ppp2ppp/8/8/8/8/PPP2PPP/R2QR1K1 w - - 0 20', 'Qxd8 Rfxd8').skill).toBe('trades');
  });

  it('stopping a threat is about the threat', () => {
    // The knight on f3 is attacked by a pawn: moving it away takes care of that.
    const p = after('Nc3 e5 Nf3 e4');
    const threat = playLine({ ...p, turn: 'b' }, 'exf3').moves;
    expect(ideaOf(p, playLine(p, 'Nd4').moves, threat)).toMatchObject({ skill: 'threats' });
    expect(ideaOf(p, playLine(p, 'a3').moves, threat).skill).not.toBe('threats');
  });
});

describe('telling a tactic', () => {
  it('every kind has its words and its question, from both sides', () => {
    const kinds: Record<TacticId, [string, string]> = {
      mate: ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#'],
      hanging: ['4k3/8/8/8/8/8/8/3rK3 w - - 0 1', 'Kxd1'],
      count: ['4k3/2p5/3r4/4P3/8/8/8/4K3 w - - 0 1', 'exd6'],
      fork: ['r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'Nc7+ Kd7 Nxa8'],
      pin: ['4k3/4q3/8/8/8/8/5PPP/R3K1R1 w - - 0 1', 'Kf1'],
      skewer: ['8/8/8/3k3q/8/8/8/R3K3 w - - 0 1', 'Ra5+ Kc4 Rxh5'],
      discovered: ['3qk3/5ppp/8/8/8/3B4/5PPP/3RK3 w - - 0 1', 'Bb5+ Ke7 Rxd8'],
      doublecheck: ['4k3/8/8/4N3/8/8/8/4RK2 w - - 0 1', 'Ng6+'],
      defender: ['5rk1/5ppp/5n2/6B1/8/3Q4/2B2PPP/6K1 w - - 0 1', 'Bxf6'],
      deflection: ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Kd2'],
      decoy: ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Kd2'],
      trapped: ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Kd2'],
      between: ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Kd2'],
      promotion: ['4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a8=Q+'],
    };
    for (const [id, [fen, line]] of Object.entries(kinds) as [TacticId, [string, string]][]) {
      const p = parseFen(fen);
      const found = tacticsIn(p, playLine(p, line).moves).find((t) => t.id === id) ?? { id, ply: 0, by: { s: squareOf('d5'), role: 'n' as const }, targets: [{ s: squareOf('e8'), role: 'k' as const }, { s: squareOf('a8'), role: 'r' as const }], ...(id === 'mate' && { mate: 2 }) };
      for (const who of ['you', 'they'] as const) expect(tell(found, who), id).toMatch(/^[A-Z].*\.$/);
      expect(questionFor(id), id).toMatch(/\?$|\.$/);
    }
    const [mate] = tacticsIn(parseFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), playLine('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#').moves);
    expect(tell(mate, 'you')).toBe('That is checkmate on the back rank.');
    expect(tell({ ...mate, pattern: 'smothered', mate: 2 }, 'you')).toBe('That is mate in two, smothered by its own pieces.');
    for (const s of SKILLS) expect(questionOf(s.id).length).toBeGreaterThan(5);
  });
});

describe('why a move was wrong', () => {
  it('a piece put where it can be taken', () => {
    const r = reasonFor(judged('r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 0 3', 'Qxe5+', { best: 'Nf3', reply: 'Nxe5', lost: 45 }));
    expect(r).toMatchObject({ skill: 'hanging', concrete: true, marks: [squareOf('e5')] });
    expect(r.text).toBe('On e5 your queen can be taken by the knight on c6, and nothing guards it.');
    // Guarded, but by a bad trade.
    const g = reasonFor(judged('4k3/4p3/3p4/8/5P2/2B5/6PP/4K3 w - - 0 1', 'Be5', { best: 'Bd2', reply: 'dxe5 fxe5', lost: 30 }));
    expect(g).toMatchObject({ skill: 'count', concrete: true });
    expect(g.text).toContain('what you get back is worth less');
  });

  it('their threat was overlooked', () => {
    const p = after('Nc3 e5 Nf3 e4');
    const r = reasonFor(judged(toFen(p), 'a3', { best: 'Nd4', reply: 'exf3', threat: 'exf3', lost: 25 }));
    expect(r).toMatchObject({ skill: 'threats', concrete: true });
    expect(r.text).toContain('They were already threatening exf3');
  });

  it('a guard that walked away', () => {
    // The knight on f3 holds e5; when it goes, the pawn falls to the knight on c6.
    const r = reasonFor(judged('r1bqkb1r/pppp1ppp/2n2n2/4P3/8/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 6', 'Ng1', { best: 'exf6', reply: 'Nxe5', lost: 25 }));
    expect(r).toMatchObject({ skill: 'defender', concrete: true });
    expect(r.text).toContain('was guarding e5');
  });

  it('a mate allowed, a mate still threatened, a mate missed', () => {
    const allowed = reasonFor(judged(toFen(after('f3 e5')), 'g4', { best: 'e4', reply: 'Qh4#', replyMate: 1, lost: 50 }));
    expect(allowed).toMatchObject({ skill: 'mate1', concrete: true });
    expect(allowed.text).toContain('This lets them mate you: 2… Qh4#');
    const p = after('e4 e5 Bc4 Nc6 Qh5');
    const still = reasonFor(judged(toFen(p), 'Nf6', { best: 'Qe7', reply: 'Qxf7#', replyMate: 1, threat: 'Qxf7#', lost: 50 }));
    expect(still).toMatchObject({ skill: 'threats' });
    expect(still.text).toContain('still there');
    const missed = reasonFor(judged('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'h3', { best: 'Rd8#', mate: 1, lost: 50 }));
    expect(missed).toMatchObject({ skill: 'backrank', missed: true });
    expect(missed.text).toBe('You had a mate in one here.');
  });

  it('a trick allowed, a trick missed', () => {
    const allows = reasonFor(judged('4k3/5ppp/8/3n4/8/8/P4PPP/R3K2R w KQ - 0 1', 'a3', { best: 'O-O', reply: 'Nc3', lost: 1 }));
    expect(allows.concrete).toBe(false);
    const fork = reasonFor(judged('r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'h3', { best: 'Nc7+ Kd7 Nxa8', lost: 40 }));
    expect(fork).toMatchObject({ skill: 'fork', missed: true, concrete: true });
    const forked = reasonFor(judged('4k3/5ppp/8/3n4/8/8/P4PPP/R3K3 w - - 0 1', 'Kd2', { best: 'Kf1', reply: 'Nc3 h3 Nb1+ Rxb1', lost: 12 }));
    expect(forked.text.length).toBeGreaterThan(10);
  });

  it('nothing on the board: a plan, or a habit', () => {
    const plan = reasonFor(judged('4k3/ppp2ppp/8/8/8/8/PPP2PPP/R3K3 w - - 0 30', 'h3', { best: 'Rd1', lost: 8 }));
    expect(plan).toMatchObject({ skill: 'files', concrete: false });
    expect(plan.text).toContain('A better plan was a move that puts a rook on the open d-file.');
    const take = reasonFor(judged('r1bqkbnr/ppp2ppp/2p5/4N3/4P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', 'h6', { lost: 8 }));
    expect(take.concrete).toBe(false);
    const nothing = reasonFor(judged('4k3/8/8/8/8/8/8/R3K3 w - - 0 60', 'Ra2', { lost: 8 }));
    expect(nothing).toMatchObject({ skill: 'plan', text: 'There was something better.' });
    const which = reasonFor(judged('4k3/8/8/3p4/8/2N2N2/8/3QK3 w - - 0 60', 'Qxd5', { best: 'Nxd5', lost: 8 }));
    expect(which.text.length).toBeGreaterThan(5);
  });

  it.each([
    ['e4 e5', 'Qf3', 'queenout'],
    ['e4 e5 Qh5 Nc6', 'Qxh7', 'grab'],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Bb3', 'repeat'],
    ['e4 e5 Nf3 Nc6', 'Ke2', 'castle'],
    ['e4 e5', 'a3', 'develop'],
    ['e4 e5', 'g4', 'develop'],
  ])('habits: %s %s', (line, san, skill) => {
    const p = after(line);
    expect(habitOf({ before: p, played: moveFromSan(p, san)!, lines: [] })?.skill).toBe(skill);
  });

  it('a place for the bishop is no pawn move for nothing', () => {
    const p = after('e4 c5 Nf3');
    expect(habitOf({ before: p, played: moveFromSan(p, 'g6')!, lines: [] })).toBeNull();
  });

  it('walls, double pawns, bishops given away', () => {
    const wall = parseFen('r1bq1rk1/ppp2ppp/2np1n2/4p3/4P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 15');
    expect(habitOf({ before: wall, played: moveFromSan(wall, 'g4')!, lines: [] })?.skill).toBe('kingsafety');
    const pawns = parseFen('r4rk1/ppp2ppp/8/3p4/2P1P3/8/PP3PPP/R4RK1 w - - 0 20');
    expect(habitOf({ before: pawns, played: moveFromSan(pawns, 'cxd5')!, lines: [] })).toBeNull();
    const twice = parseFen('r4rk1/ppp2ppp/8/2n5/3P4/8/PP1P1PPP/R4RK1 w - - 0 20');
    expect(habitOf({ before: twice, played: moveFromSan(twice, 'dxc5')!, lines: [] })).toBeNull();
    const doubled = parseFen('r4rk1/ppp2ppp/8/3n4/2P5/8/PP1P1PPP/R4RK1 w - - 0 20');
    expect(habitOf({ before: doubled, played: moveFromSan(doubled, 'cxd5')!, lines: [] })?.skill).toBe('pawns');
    const bishop = parseFen('r4rk1/ppp2ppp/2n5/1B6/8/8/PPP2PPP/R4RK1 w - - 0 20');
    expect(habitOf({ before: bishop, played: moveFromSan(bishop, 'Bxc6')!, lines: [] })?.skill).toBe('bishops');
  });

  it('the engine’s evaluation has the last word on quiet moves', () => {
    expect(termReason({ 'King safety': [0.5, 0] }, { 'King safety': [-0.4, 0] }, 'w', false)).toMatchObject({ skill: 'kingsafety' });
    // For Black the signs are the other way round, and in the endgame the other column counts.
    expect(termReason({ Pawns: [0, -0.6] }, { Pawns: [0, 0.1] }, 'b', true)).toMatchObject({ skill: 'pawns' });
    expect(termReason({ Pawns: [0.1, 0] }, { Pawns: [0.1, 0] }, 'w', false)).toBeNull();
  });
});

describe('what they want', () => {
  const p = after('Nc3 e5 Nf3 e4');
  const turned = { ...p, turn: 'b' as const };
  it('says what is attacked, or that mate is coming', () => {
    expect(dangerOf(p, { moves: playLine(turned, 'exf3').moves })).toMatchObject({ skill: 'threats', text: 'They threaten to take your knight on f3.', marks: [squareOf('f3')] });
    expect(dangerOf(p, { moves: playLine(turned, 'd5').moves })).toBeNull();
    expect(dangerOf(p, null)).toBeNull();
    const q = after('e4 e5 Bc4 Nc6 Qh5');
    const w = { ...q, turn: 'w' as const };
    expect(dangerOf(q, { mate: 1, moves: playLine(w, 'Qxf7#').moves })).toMatchObject({ skill: 'mate1', text: 'They threaten mate with Qxf7#.' });
    expect(dangerOf(q, { mate: 3, moves: playLine(w, 'Nf3').moves })?.text).toContain('mating attack');
    const f = parseFen('4k3/5ppp/8/3n4/8/8/P3KPPP/3Q4 w - - 0 1');
    expect(dangerOf(f, { moves: playLine({ ...f, turn: 'b' }, 'Nc3+ Ke1 Nxd1').moves })?.skill).toBe('fork');
  });

  it('says what a move of theirs is about', () => {
    const at = (line: string, san: string) => {
      const x = after(line);
      return explainTheirs(x, moveFromSan(x, san)!);
    };
    expect(at('Nc3 e5 Nf3', 'e4')).toBe('It attacks your knight on f3.');
    expect(at('e4 e5 Bc4 Nc6', 'Qh5')).toContain('It attacks your pawn on');
    expect(at('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Qxf7#')).toBe('Checkmate.');
    expect(at('e4 e5 d4 exd4 Qxd4', 'Bb4+')).toBe('Check.');
    expect(at('e4 e5 Nf3 Nc6', 'Ke2')).toBe('Now their king can’t castle any more.');
    expect(at('e4 e5', 'Qf3')).toContain('Their queen is out early');
    expect(at('e4 e5 Nf3 d6', 'Ng1')).toContain('goes back home');
    expect(at('e4 e5 Nf3 d6', 'Nh4').length).toBeGreaterThan(5);
    expect(at('e4 e5', 'Nf3')).toContain('pawn on e5');
    expect(at('e4 e5 d4', 'exd4')).toBe('It takes your pawn on d4.');
  });
});

describe('help', () => {
  const texts = (fen: string, line: string, danger = null as Parameters<typeof hintsFor>[2]) => {
    const p = parseFen(fen);
    return hintsFor(p, [{ cp: 0, moves: playLine(p, line).moves }], danger);
  };
  it('comes in steps, and names the move only at the very end', () => {
    for (const h of [
      texts('r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'Nc7+ Kd7 Nxa8'),
      texts('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#'),
      texts('4k3/ppp2ppp/8/8/8/8/PPP2PPP/R3K3 w - - 0 30', 'Rd1'),
      texts(toFen(after('Nc3 e5 Nf3 e4')), 'Nd4', { skill: 'threats', text: 'They threaten to take your knight on f3.', marks: [21], arrows: [] }),
    ]) {
      expect(h).toHaveLength(4);
      expect(h[0].marks).toEqual([]);
      expect(h[3].text).toMatch(/is the move/);
      expect(h[3].arrows).toHaveLength(1);
      for (const step of h.slice(0, 3)) expect(step.text).not.toContain(h[3].text.split(' ')[0]);
    }
    const check = texts(toFen(after('e4 e5 d4 exd4 Qxd4 Bb4+')), 'c3');
    expect(check).toHaveLength(3);
    expect(check[0].text).toContain('three ways out');
    expect(hintsFor(parseFen(START_FEN), [], null)).toEqual([]);
  });
});

describe('praise, and what a move shows about the player', () => {
  it('says what was good, and nothing when there is nothing to say', () => {
    expect(praiseFor(judged('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8#', { best: 'Rd8#', lost: 0 }), 'best', true)?.text).toBe('Checkmate!');
    expect(praiseFor(judged('r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'Nc7+', { best: 'Nc7+ Kd7 Nxa8', lost: 0 }), 'best', false)?.text).toMatch(/^You saw it! A fork/);
    expect(praiseFor(judged(START_FEN, 'Nf3', { best: 'Nf3', lost: 0 }), 'best', true)?.text).toBe('Good. It brings out a new piece.');
    expect(praiseFor(judged(START_FEN, 'Nf3', { best: 'Nf3', lost: 0 }), 'best', false)).toBeNull();
    expect(praiseFor(judged(START_FEN, 'Nf3', { best: 'Nf3', lost: 0 }), 'great', false)?.text).toContain('only good move');
    const saved = judged(toFen(after('Nc3 e5 Nf3 e4')), 'Nd4', { best: 'Nd4', threat: 'exf3', lost: 0 });
    expect(praiseFor(saved, 'best', true)?.skill).toBe('threats');
    expect(lessonsOf(saved, 'best', null)).toContainEqual({ skill: 'threats', ok: true });
  });

  it('good moves count for a skill, mistakes against it', () => {
    expect(lessonsOf(judged('r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', 'Nc7+', { best: 'Nc7+ Kd7 Nxa8', lost: 0 }), 'best', null)).toEqual([{ skill: 'fork', ok: true }]);
    expect(lessonsOf(judged(START_FEN, 'Nf3', { best: 'Nf3', lost: 0 }), 'book', null)).toEqual([]);
    expect(lessonsOf(judged(toFen(after('e4 e5 Nf3 Nc6')), 'Bc4', { best: 'Bc4', lost: 0 }), 'book', null)).toEqual([{ skill: 'develop', ok: true }]);
    const j = judged('4k3/5ppp/8/3n4/8/8/P3KPPP/3Q4 w - - 0 1', 'h3', { best: 'Qxd5', reply: 'Nc3+ Ke1 Nxd1', lost: 40 });
    const r = reasonFor(j);
    const l = lessonsOf(j, 'blunder', r);
    expect(l.every((x) => !x.ok)).toBe(true);
    expect(l.map((x) => x.skill)).toContain('fork');
    expect(lessonsOf(j, 'inaccuracy', { ...r, concrete: false })).toEqual([]);
  });
});
