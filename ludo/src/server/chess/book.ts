import { readFileSync } from 'node:fs';
import { START_FEN, keyOf, moveFrom, parseFen, play, type Pos } from '../../shared/chess/rules.js';

interface Node {
  /** The opening's name, when a named line ends here. */
  name?: string;
  /** What theory plays next, and the names of the lines that go there. */
  next: Map<string, Set<string>>;
}

/**
 * The openings (content/chess/openings.tsv, from Lichess, public domain): what a position is called,
 * and which moves theory knows from there. Read when chess is first played, not when the server starts.
 */
export class OpeningBook {
  private nodes = new Map<string, Node>();

  constructor(file: URL | string = new URL('../../../content/chess/openings.tsv', import.meta.url)) {
    const start = parseFen(START_FEN);
    // Most lines share their beginning: each position is worked out once.
    const seen = new Map<string, { pos: Pos; key: string }>([['', { pos: start, key: keyOf(start) }]]);
    this.nodes.set(keyOf(start), { next: new Map() });
    for (const row of readFileSync(file, 'utf8').trim().split('\n')) {
      const [, name, line] = row.split('\t');
      let path = '';
      let at = seen.get('')!;
      for (const uci of line.split(' ')) {
        path += uci;
        const node = this.nodes.get(at.key)!;
        node.next.set(uci, (node.next.get(uci) ?? new Set()).add(name));
        let then = seen.get(path);
        if (!then) {
          const pos = play(at.pos, moveFrom(at.pos, uci)!);
          then = { pos, key: keyOf(pos) };
          seen.set(path, then);
          if (!this.nodes.has(then.key)) this.nodes.set(then.key, { next: new Map() });
        }
        at = then;
      }
      // The first name given to a position is the usual one.
      const end = this.nodes.get(at.key)!;
      end.name ??= name;
    }
  }

  nameOf(key: string): string | undefined {
    return this.nodes.get(key)?.name;
  }

  has(key: string, uci: string): boolean {
    return Boolean(this.nodes.get(key)?.next.has(uci));
  }

  /** Theory's moves here; `names`: only on the way to an opening whose name starts like one of these. */
  moves(key: string, names?: readonly string[]): { uci: string; lines: number }[] {
    const out: { uci: string; lines: number }[] = [];
    for (const [uci, set] of this.nodes.get(key)?.next ?? []) {
      const lines = names ? [...set].filter((n) => names.some((x) => n.startsWith(x))).length : set.size;
      if (lines) out.push({ uci, lines });
    }
    return out;
  }
}
