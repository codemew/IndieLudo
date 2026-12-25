import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createRequire } from 'node:module';
import { availableParallelism, setPriority } from 'node:os';

/** One line the engine thinks about: how good it is for whoever is to move, and the moves. */
export interface Line {
  /** Hundredths of a pawn. A mate counts as MATE minus the moves it takes. */
  cp: number;
  /** Mate in so many moves (negative: against whoever is to move). */
  mate?: number;
  depth: number;
  /** "e2e4" moves. */
  pv: string[];
}

export const MATE = 100_000;
export const cpOfMate = (n: number): number => (n > 0 ? MATE - n : -MATE - n);

/** What the engine's evaluation is made of, White's share minus Black's, in pawns (middlegame, endgame). */
export type TermName = 'Material' | 'Imbalance' | 'Initiative' | 'Pawns' | 'Knights' | 'Bishops' | 'Rooks' | 'Queens' | 'Mobility' | 'King safety' | 'Threats' | 'Passed' | 'Space';
export type Terms = Partial<Record<TermName, [number, number]>>;

export interface SearchOptions {
  /** How many of the best moves to return (default 1). */
  lines?: number;
  /** It stops at whichever comes first. At least one is needed. */
  nodes?: number;
  depth?: number;
  ms?: number;
  /** Look only at these moves. */
  only?: readonly string[];
  /** Before the work already waiting: someone is looking at the board. */
  urgent?: boolean;
}

export interface EngineOptions {
  /** How many run side by side (default: one less than the machine's cores, two at most). */
  size?: number;
  /** An engine with nothing to do for this long stops, and starts again when it is needed. */
  idleMs?: number;
  log?: (msg: string) => void;
  /** The engine's program (the stockfish package by default). */
  path?: string;
}

/** Work waiting for a free engine; more than this and new work is refused, so a slow machine never falls hopelessly behind. */
const MAX_WAITING = 40;
/** How long after its own time limit an engine may still take to answer before it counts as stuck. */
const GRACE_MS = 12_000;
/** Without a time limit of its own (nodes or depth only). */
const LONGEST_MS = 20_000;

export class EngineError extends Error {}

interface Job {
  commands: string[];
  done: (line: string) => boolean;
  lines: string[];
  timeoutMs: number;
  resolve: (lines: string[]) => void;
  reject: (err: Error) => void;
}

/** One Stockfish process, given one job at a time. */
class Worker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private buffer = '';
  private job: Job | null = null;
  private watchdog: NodeJS.Timeout | undefined;
  private idle: NodeJS.Timeout | undefined;

  constructor(private path: string, private idleMs: number, private onFree: () => void, private log: (msg: string) => void) {}

  get busy(): boolean {
    return this.job !== null;
  }

  run(job: Job): void {
    this.job = job;
    clearTimeout(this.idle);
    const fresh = !this.proc;
    try {
      this.proc ??= this.start();
    } catch (err) {
      return this.fail(err as Error);
    }
    this.watchdog = setTimeout(() => {
      this.log('[chess] the engine is stuck; starting a new one');
      this.stop();
      this.fail(new EngineError('timeout'));
    }, job.timeoutMs);
    // No contempt: the teacher wants the plain truth about a position, not a player's optimism.
    this.write([...(fresh ? ['setoption name Contempt value 0', 'setoption name Analysis Contempt value Off'] : []), ...job.commands]);
  }

  private write(commands: string[]): void {
    this.proc!.stdin.write(`${commands.join('\n')}\n`);
  }

  private start(): ChildProcessWithoutNullStreams {
    const p = spawn(process.execPath, [this.path], { stdio: 'pipe', env: { PATH: process.env.PATH } });
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d: string) => this.proc === p && this.read(d));
    p.stderr.resume();
    p.stdin.on('error', () => {});
    const gone = (why: string) => {
      if (this.proc !== p) return;
      this.proc = null;
      this.buffer = '';
      if (this.job) this.fail(new EngineError(why));
    };
    p.on('error', (err) => gone(err.message));
    p.on('exit', (code) => gone(`the engine stopped (${code})`));
    // Games and voice chat on this machine come first; thinking can wait a moment.
    try {
      if (p.pid) setPriority(p.pid, 10);
    } catch {
      /* not allowed here: then it is as important as the rest */
    }
    return p;
  }

  private read(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop()!;
    for (const line of lines) {
      const { job } = this;
      if (!job) return;
      job.lines.push(line);
      if (!job.done(line)) continue;
      this.settle();
      job.resolve(job.lines);
      this.onFree();
    }
  }

  private settle(): void {
    clearTimeout(this.watchdog);
    this.job = null;
    this.idle = setTimeout(() => this.stop(), this.idleMs);
    this.idle.unref();
  }

  private fail(err: Error): void {
    const { job } = this;
    if (!job) return;
    this.settle();
    job.reject(err);
    this.onFree();
  }

  stop(): void {
    clearTimeout(this.idle);
    const p = this.proc;
    this.proc = null;
    this.buffer = '';
    p?.kill('SIGKILL');
  }

  /** The server is closing: whoever waits is told. */
  close(): void {
    clearTimeout(this.watchdog);
    this.stop();
    const { job } = this;
    this.job = null;
    job?.reject(new EngineError('closed'));
  }
}

/**
 * The chess engine behind the teacher and the computer opponents: Stockfish, in processes of its
 * own, so it never holds up the game server, and talked to in plain text (the UCI protocol). It
 * only runs here: no phone gets it, and games between people never use it.
 */
export class ChessEngine {
  private workers: Worker[];
  private waiting: Job[] = [];
  private closed = false;

  constructor(opts: EngineOptions = {}) {
    const size = opts.size ?? Math.max(1, Math.min(2, availableParallelism() - 1));
    const path = opts.path ?? createRequire(import.meta.url).resolve('stockfish/src/stockfish.js');
    this.workers = Array.from({ length: size }, () => new Worker(path, opts.idleMs ?? 5 * 60_000, () => this.next(), opts.log ?? (() => {})));
  }

  private next(): void {
    for (const w of this.workers) {
      if (!this.waiting.length) return;
      if (!w.busy) w.run(this.waiting.shift()!);
    }
  }

  private ask(commands: string[], done: (line: string) => boolean, timeoutMs: number, urgent = false): Promise<string[]> {
    if (this.closed) return Promise.reject(new EngineError('closed'));
    if (this.waiting.length >= MAX_WAITING) return Promise.reject(new EngineError('busy'));
    return new Promise((resolve, reject) => {
      const job: Job = { commands, done, lines: [], timeoutMs, resolve, reject };
      if (urgent) this.waiting.unshift(job);
      else this.waiting.push(job);
      this.next();
    });
  }

  /** The best moves here, best first; none when the game is over. */
  async search(fen: string, opts: SearchOptions): Promise<Line[]> {
    const count = Math.max(1, opts.lines ?? 1);
    const go = ['go', ...(opts.depth ? [`depth ${opts.depth}`] : []), ...(opts.nodes ? [`nodes ${opts.nodes}`] : []), ...(opts.ms ? [`movetime ${opts.ms}`] : []), ...(opts.only?.length ? [`searchmoves ${opts.only.join(' ')}`] : [])].join(' ');
    const out = await this.ask([`setoption name MultiPV value ${count}`, `position fen ${fen}`, go], (l) => l.startsWith('bestmove'), (opts.ms ?? LONGEST_MS) + GRACE_MS, opts.urgent);
    return readLines(out, count);
  }

  /** What the position's evaluation is made of, without looking ahead; null when the engine gives none. */
  async terms(fen: string, urgent = false): Promise<{ terms: Terms; total: number } | null> {
    const out = await this.ask([`position fen ${fen}`, 'eval'], (l) => /^(Total evaluation|Final evaluation)/.test(l), GRACE_MS, urgent);
    return readTerms(out);
  }

  close(): void {
    this.closed = true;
    for (const j of this.waiting.splice(0)) j.reject(new EngineError('closed'));
    for (const w of this.workers) w.close();
  }
}

/** The last complete set of lines the engine printed. */
export function readLines(out: readonly string[], count: number): Line[] {
  const best = new Map<number, Line>();
  let depth = 0;
  for (const l of out) {
    const m = /^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) (upperbound |lowerbound )?.*? pv (.+?)(?: bmc .*)?$/.exec(l);
    if (!m) continue;
    const [, d, n, kind, score, bound, pv] = m;
    // For the best move only an exact score will do. The last of several often has just a limit ("no better than this"), and that is near enough.
    if (bound && n === '1') continue;
    // A new round of deeper lines starts at the top again: moves can change places, so older ones further down are stale only once they are replaced.
    depth = Math.max(depth, Number(d));
    const value = Number(score);
    best.set(Number(n), { cp: kind === 'mate' ? cpOfMate(value) : value, ...(kind === 'mate' && { mate: value }), depth: Number(d), pv: pv.trim().split(/\s+/) });
  }
  const seen = new Set<string>();
  return [...best.entries()]
    .sort(([a], [b]) => a - b)
    .slice(0, count)
    .map(([, l]) => l)
    .filter((l) => !seen.has(l.pv[0]) && seen.add(l.pv[0]))
    .sort((a, b) => b.cp - a.cp);
}

function readTerms(out: readonly string[]): { terms: Terms; total: number } | null {
  const terms: Terms = {};
  let total: number | null = null;
  for (const l of out) {
    const row = /^\s*([A-Z][A-Za-z ]+?)\s*\|.*\|.*\|\s*(-?[\d.]+)\s+(-?[\d.]+)\s*$/.exec(l);
    if (row && row[1] !== 'Total' && row[1] !== 'Variant') terms[row[1] as TermName] = [Number(row[2]), Number(row[3])];
    const sum = /^Total evaluation: (-?[\d.]+)/.exec(l);
    if (sum) total = Number(sum[1]);
  }
  return total === null || !Object.keys(terms).length ? null : { terms, total };
}
