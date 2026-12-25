import type { Side } from '../../shared/chess/rules.js';
import type { CoachNote } from '../../shared/chess/school.js';
import type { Move } from '../../shared/chess/rules.js';
import { Stage } from '../board/stage.js';
import { bindViewButton } from '../look.js';
import { isMuted, setMuted } from '../sound.js';
import { $, el, esc, setHtml } from '../ui.js';
import { ChessBoard, chessStage } from './board.js';

export interface Frame {
  root: HTMLElement;
  board: ChessBoard;
  /** The cards above and below the board, the moves, what is said, and the buttons. */
  them: HTMLElement;
  me: HTMLElement;
  strip: HTMLElement;
  talk: HTMLElement;
  foot: HTMLElement;
  title: (eyebrow: string, title: string) => void;
  /** Buttons at the bottom: the first is the main one. */
  buttons: (list: readonly FrameButton[]) => void;
  /** What the teacher says, newest first; their squares and arrows go on the board. */
  say: (notes: readonly CoachNote[]) => void;
  destroy: () => void;
}

export interface FrameButton {
  id: string;
  label: string;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  onClick: () => void;
}

export interface FrameOptions {
  eyebrow: string;
  title: string;
  side: Side;
  back: () => void;
  mine: () => Side | null;
  onMove: (uci: string, m: Move) => void;
  /** Another button in the top bar. */
  menu?: () => void;
}

const FACE: Record<CoachNote['tone'], string> = { info: '🦉', idea: '🦉', good: '🦉', warn: '🦉', bad: '🦉', trap: '🪤', star: '⭐' };

/** One thing the teacher says. What gives an answer away waits behind a button. */
export function noteHtml(n: CoachNote, i: number): string {
  return `<article class="cnote tone-${n.tone}" data-note="${i}">
      <span class="cnote-face" aria-hidden="true">${FACE[n.tone]}</span>
      <div class="cnote-main">
        ${n.title ? `<b class="cnote-title">${esc(n.title)}</b>` : ''}
        <p>${esc(n.text)}</p>
        ${n.more ? `<button class="cnote-more" aria-expanded="false">${n.later ? 'Show me' : 'Tell me more'}</button><p class="cnote-rest" hidden>${esc(n.more)}</p>` : ''}
      </div>
    </article>`;
}

/**
 * The page every chess screen of the school is made of: a bar on top, the board with a card on
 * either side of it, the moves, the teacher, and buttons. On a wide window the board is on the left
 * and all the rest beside it.
 */
export function chessFrame(root: HTMLElement, o: FrameOptions): Frame {
  root.classList.add('screen-chess');
  root.innerHTML = `
    <header class="topbar chess-top">
      <button class="icon-btn" id="back" aria-label="Back">‹</button>
      <div class="topbar-title"><div class="eyebrow" id="eyebrow"></div><div class="lobby-name" id="title"></div></div>
      <button class="icon-btn view-btn" id="view"></button>
      <button class="icon-btn" id="sound" aria-label="Sound"></button>
      ${o.menu ? '<button class="icon-btn" id="menu" aria-label="Menu">☰</button>' : ''}
    </header>
    <div class="ct">
      <div class="ct-card ct-them" id="them"></div>
      <div class="ct-board" id="board-wrap"></div>
      <div class="ct-card ct-me" id="me"></div>
      <div class="ct-strip" id="strip" hidden></div>
      <section class="ct-talk" id="talk" aria-live="polite"></section>
      <footer class="ct-foot" id="foot"></footer>
    </div>`;
  const stage = new Stage({ ...chessStage(), wrap: $(root, '#board-wrap') });
  const board = new ChessBoard(stage, { side: o.side, mine: o.mine, onMove: o.onMove });
  const offView = bindViewButton($<HTMLButtonElement>(root, '#view'));
  const paintSound = () => ($(root, '#sound').textContent = isMuted() ? '🔇' : '🔊');
  paintSound();
  $(root, '#sound').onclick = () => {
    setMuted(!isMuted());
    paintSound();
  };
  $(root, '#back').onclick = o.back;
  if (o.menu) $(root, '#menu').onclick = o.menu;
  const talk = $(root, '#talk');
  let notes: readonly CoachNote[] = [];
  const onBoard = (n: CoachNote | undefined) =>
    board.show(n ? { marks: n.marks, arrows: n.arrows, tone: n.tone === 'bad' || n.tone === 'warn' || (n.tone === 'trap' && Boolean(n.arrows?.length)) ? 'bad' : 'good' } : {});
  talk.onclick = (e) => {
    const box = (e.target as Element).closest<HTMLElement>('.cnote');
    if (!box) return;
    const n = notes[Number(box.dataset.note)];
    const more = (e.target as Element).closest<HTMLElement>('.cnote-more');
    if (more) {
      const rest = $(box, '.cnote-rest');
      rest.hidden = false;
      more.remove();
      onBoard(n);
    } else if (!n.later || !box.querySelector('.cnote-more')) onBoard(n);
  };
  const title = (eyebrow: string, text: string) => {
    $(root, '#eyebrow').textContent = eyebrow;
    $(root, '#title').textContent = text;
  };
  title(o.eyebrow, o.title);
  const foot = $(root, '#foot');
  let actions: readonly FrameButton[] = [];
  foot.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act]');
    actions.find((a) => a.id === b?.dataset.act)?.onClick();
  };
  return {
    root,
    board,
    them: $(root, '#them'),
    me: $(root, '#me'),
    strip: $(root, '#strip'),
    talk,
    foot,
    title,
    buttons(list) {
      actions = list;
      setHtml(foot, list.map((b, i) => `<button class="btn btn-${b.kind ?? (i ? 'ghost' : 'primary')}" data-act="${b.id}" id="act-${b.id}"${b.disabled ? ' disabled' : ''}>${b.label}</button>`).join(''));
    },
    say(list) {
      const same = JSON.stringify(list) === JSON.stringify(notes);
      notes = list;
      if (same) return;
      talk.innerHTML = list.map(noteHtml).join('');
      talk.scrollTop = 0;
      onBoard(list.find((n) => !n.later && (n.arrows?.length || n.marks?.length)));
    },
    destroy() {
      board.destroy();
      stage.destroy();
      offView();
    },
  };
}

/** The pieces a side has taken, small, and how far ahead it is. */
export function takenHtml(taken: readonly string[], lead: number): string {
  const icon: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };
  const text = taken.map((x) => icon[x.toLowerCase()]).join('');
  return `<span class="ct-taken" aria-label="${taken.length} pieces taken">${text}</span>${lead > 0 ? `<span class="ct-lead">+${lead}</span>` : ''}`;
}

/** A few pieces of paper for a good moment. */
export function sparkle(root: HTMLElement): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = el('<div class="ct-sparkle" aria-hidden="true"></div>');
  for (let i = 0; i < 18; i++) layer.appendChild(el(`<i style="--x:${(Math.random() * 100).toFixed(0)}%;--d:${(Math.random() * 0.4).toFixed(2)}s;--h:${Math.floor(Math.random() * 360)}">★</i>`));
  root.appendChild(layer);
  setTimeout(() => layer.remove(), 1900);
}
