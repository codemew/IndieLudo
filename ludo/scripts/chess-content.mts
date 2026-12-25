/**
 * Makes content/chess/puzzles.csv and openings.tsv from Lichess's open data (both are CC0, public
 * domain: https://database.lichess.org and https://github.com/lichess-org/chess-openings).
 *
 *   npx tsx scripts/chess-content.mts <lichess_db_puzzle.csv> <folder with a.tsv … e.tsv>
 *
 * Only needed to change the selection; the results are part of the repository.
 */
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { START_FEN, moveFrom, parseFen, play, playLine, uciOf, type Move } from '../src/shared/chess/rules.js';
import type { SkillId } from '../src/shared/chess/skills.js';
import { tacticsIn } from '../src/shared/chess/tactics.js';

const [, , puzzleFile, openingDir] = process.argv;
if (!puzzleFile || !openingDir) throw new Error('usage: chess-content.mts <puzzles.csv> <openings folder>');

/** Rating bands, and how many puzzles of each skill to keep in one. */
const BANDS = [0, 800, 1100, 1400, 1700, 2000, 2300, 2600, 4000];
const KEEP: Partial<Record<SkillId, number>> = { hanging: 30, mate1: 34, mate2: 34, mate3: 26, fork: 34, pin: 30, discovered: 24, skewer: 20, threats: 22, kingattack: 24, sacrifice: 22 };
const KEEP_OTHER = 16;

/** The skills a puzzle trains, by Lichess's labels, the most specific first. */
const FROM: [SkillId, (t: Set<string>) => boolean][] = [
  ['smothered', (t) => t.has('smotheredMate')],
  ['backrank', (t) => t.has('backRankMate')],
  ['mate1', (t) => t.has('mateIn1')],
  ['between', (t) => t.has('intermezzo')],
  ['zugzwang', (t) => t.has('zugzwang')],
  ['quiet', (t) => t.has('quietMove')],
  ['clearance', (t) => t.has('clearance') || t.has('interference')],
  ['defender', (t) => t.has('capturingDefender')],
  ['trapped', (t) => t.has('trappedPiece')],
  ['deflection', (t) => t.has('deflection')],
  ['decoy', (t) => t.has('attraction')],
  ['skewer', (t) => t.has('skewer')],
  ['discovered', (t) => t.has('discoveredAttack') || t.has('discoveredCheck') || t.has('doubleCheck')],
  ['mate2', (t) => t.has('mateIn2')],
  ['mate3', (t) => t.has('mateIn3') || t.has('mateIn4')],
  ['pin', (t) => t.has('pin')],
  ['fork', (t) => t.has('fork')],
  ['promotion', (t) => t.has('promotion')],
  ['f7', (t) => t.has('attackingF2F7')],
  ['passed', (t) => t.has('advancedPawn') && t.has('endgame')],
  ['hanging', (t) => t.has('hangingPiece')],
  ['threats', (t) => t.has('defensiveMove')],
  ['rookend', (t) => t.has('rookEndgame')],
  ['opposition', (t) => t.has('pawnEndgame')],
  ['kingattack', (t) => t.has('kingsideAttack') || t.has('exposedKing') || t.has('queensideAttack')],
  ['sacrifice', (t) => t.has('sacrifice')],
];

interface Puzzle { id: string; fen: string; moves: string; rating: number; score: number; skills: SkillId[]; opening: string }
const heaps = new Map<string, Puzzle[]>();
const openings = new Map<string, Puzzle[]>();
const push = (map: Map<string, Puzzle[]>, key: string, p: Puzzle, keep: number) => {
  const list = map.get(key) ?? map.set(key, []).get(key)!;
  list.push(p);
  if (list.length > keep * 40) list.sort((a, b) => b.score - a.score).splice(keep * 20);
};

let first = true;
for await (const line of createInterface({ input: createReadStream(puzzleFile), crlfDelay: Infinity })) {
  if (first || !line) {
    first = false;
    continue;
  }
  const [id, fen, moves, r, dev, pop, plays, themes, , tags] = line.split(',');
  const rating = Number(r);
  // Liked, played a lot, and with a rating that has settled.
  if (Number(pop) < 88 || Number(plays) < (rating > 2300 ? 400 : 1500) || Number(dev) > 95 || !themes) continue;
  const t = new Set(themes.split(' '));
  const skills = FROM.flatMap(([s, is]) => (is(t) ? [s] : []));
  if (!skills.length) continue;
  const p: Puzzle = { id, fen, moves, rating, score: Number(pop) + Math.log10(Number(plays)) * 4, skills, opening: (tags ?? '').split(' ')[0] };
  const band = BANDS.findLastIndex((b) => rating >= b);
  // Under the first skill named only, so the rare ones get theirs and one puzzle isn't kept five times.
  push(heaps, `${skills[0]}|${band}`, p, KEEP[skills[0]] ?? KEEP_OTHER);
  if (p.opening && t.has('opening') && rating < 2000) push(openings, p.opening, p, 14);
}

const kept = new Map<string, Puzzle>();
for (const [key, list] of heaps) {
  const n = KEEP[key.split('|')[0] as SkillId] ?? KEEP_OTHER;
  for (const p of list.sort((a, b) => b.score - a.score).slice(0, n)) kept.set(p.id, p);
}
/** The openings of the course (content in src/shared/chess/openings.ts), by Lichess's names. */
const COURSE = ['Italian_Game', 'Ruy_Lopez', 'Scotch_Game', 'Four_Knights_Game', 'Kings_Gambit', 'Vienna_Game', 'Sicilian_Defense', 'French_Defense', 'Caro-Kann_Defense', 'Scandinavian_Defense', 'Pirc_Defense', 'Russian_Game', 'Philidor_Defense', 'Queens_Gambit_Declined', 'Queens_Gambit_Accepted', 'Slav_Defense', 'Kings_Indian_Defense', 'Nimzo-Indian_Defense', 'Grunfeld_Defense', 'Indian_Defense', 'Queens_Pawn_Game', 'London_System', 'English_Opening', 'Dutch_Defense', 'Benoni_Defense', 'Alekhine_Defense', 'Modern_Defense'];
for (const name of COURSE) for (const p of (openings.get(name) ?? []).sort((a, b) => b.score - a.score).slice(0, 14)) kept.set(p.id, p);

// Our own look at each one: a tactic the labels left out is added, and a move that isn't legal would show here.
const out: string[] = [];
for (const p of [...kept.values()].sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1))) {
  const line: Move[] = [];
  let pos = parseFen(p.fen);
  const start = [pos];
  for (const u of p.moves.split(' ')) {
    const m = moveFrom(pos, u);
    if (!m) throw new Error(`${p.id}: ${u}`);
    line.push(m);
    start.push((pos = play(pos, m)));
  }
  for (const x of tacticsIn(start[1], line.slice(1), line[0])) {
    const s = x.id === 'mate' ? null : x.id === 'doublecheck' ? 'discovered' : x.id;
    if (s && !p.skills.includes(s)) p.skills.push(s);
  }
  out.push([p.id, p.fen, p.moves, p.rating, p.skills.slice(0, 4).join(' '), COURSE.includes(p.opening) ? p.opening : ''].join(','));
}
writeFileSync(new URL('../content/chess/puzzles.csv', import.meta.url), `id,fen,moves,rating,skills,opening\n${out.join('\n')}\n`);

const names: string[] = [];
for (const f of 'abcde') {
  for (const row of readFileSync(`${openingDir}/${f}.tsv`, 'utf8').trim().split('\n').slice(1)) {
    const [eco, name, pgn] = row.split('\t');
    names.push([eco, name, playLine(START_FEN, pgn).moves.map(uciOf).join(' ')].join('\t'));
  }
}
writeFileSync(new URL('../content/chess/openings.tsv', import.meta.url), `${names.join('\n')}\n`);
const per = new Map<string, number>();
for (const p of kept.values()) per.set(p.skills[0], (per.get(p.skills[0]) ?? 0) + 1);
console.log(`${kept.size} puzzles, ${names.length} openings`, Object.fromEntries(per));
