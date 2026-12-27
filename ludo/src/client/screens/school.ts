import { GAMES } from '../../shared/chess/games.js';
import { LESSONS, lessonsFor } from '../../shared/chess/lessons.js';
import { OPENINGS, openingOf } from '../../shared/chess/openings.js';
import type { Side } from '../../shared/chess/rules.js';
import { HELPS, LEVELS, helpFor, type Help, type SchoolHome } from '../../shared/chess/school.js';
import { DRILLED, GROUP_NAME, SKILLS, STAGES, skillOf, stageOf, streakFor, type SkillGroup, type SkillId } from '../../shared/chess/skills.js';
import { STRENGTH_MAX, STRENGTH_MIN, STYLES, isStyle, styleOf, type StyleId } from '../../shared/chess/styles.js';
import { TIPS } from '../../shared/chess/tips.js';
import { TRAPS } from '../../shared/chess/traps.js';
import { showError } from '../app.js';
import { stepCard, takeStep } from '../chess/steps.js';
import { whenText } from '../history.js';
import { emit } from '../net.js';
import { go } from '../router.js';
import { play } from '../sound.js';
import { state, update } from '../store.js';
import { $, centreIn, el, esc, modal } from '../ui.js';
import { openTraining, startTraining } from './training.js';

const TABS = [
  ['plan', '🧭 Today'],
  ['styles', '⚔️ Opponents'],
  ['lessons', '🎓 Lessons'],
  ['skills', '🧩 Skills'],
  ['openings', '📖 Openings'],
  ['traps', '🪤 Traps'],
  ['classics', '🏛️ Classics'],
  ['games', '📓 My games'],
] as const;
type Tab = (typeof TABS)[number][0];
let tab: Tab = 'plan';

/** The chess school's front page: how far the player has come, what to do next, and everything there is to learn. */
export function schoolScreen(root: HTMLElement, params?: Record<string, unknown>): () => void {
  let gone = false;
  if (TABS.some(([t]) => t === params?.tab)) tab = params!.tab as Tab;
  root.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="back" aria-label="Home">‹</button>
      <div class="topbar-title"><div class="eyebrow">♟️ Chess school</div><div class="lobby-name" id="stage"></div></div>
      <button class="icon-btn" id="about" aria-label="About the school">?</button>
    </header>
    <section class="school-body" id="body"><div class="empty"><span class="spinner"></span></div></section>`;
  $(root, '#back').onclick = () => go('home');
  $(root, '#about').onclick = () => about();
  const body = $(root, '#body');

  async function load(): Promise<void> {
    if (state.school?.rating != null) paint(state.school);
    const r = await emit<SchoolHome>('chess:home', {});
    if (gone) return;
    if (!r.ok || !r.data) {
      showError(r.ok ? 'INTERNAL' : r.error);
      // An admin has closed it on this device since: the code is asked for again.
      if (!r.ok && r.error === 'LEARNING_LOCKED') update({ learning: false, school: null, training: null });
      if (!state.school) go('home');
      return;
    }
    update({ school: r.data });
    if (r.data.rating === null) return welcome();
    paint(r.data);
    if (isStyle(params?.style)) startSheet(params.style);
    if (typeof params?.opening === 'string') openingSheet(params.opening);
    params = undefined;
  }

  /** The first visit: how well do you play? */
  function welcome(): void {
    $(root, '#stage').textContent = 'Welcome';
    body.innerHTML = `
      <div class="school-hello">
        <div class="hello-owl" aria-hidden="true">🦉</div>
        <h2>I’m Professor Hoot</h2>
        <p>I’ll sit beside you while you play the computer. I won’t play for you: I’ll ask the right questions, tell you why a move was good or bad, and remember what you still want to learn.</p>
        <h3>How well do you play now?</h3>
        <div class="levels">${LEVELS.map((l) => `<button class="level" data-level="${l.id}"><span>${l.icon}</span><b>${l.name}</b></button>`).join('')}</div>
        <p class="muted small">Not sure? Pick the lower one. It adjusts itself within a few games.</p>
      </div>`;
    body.querySelectorAll<HTMLElement>('.level').forEach((b) => {
      b.onclick = async () => {
        play('insight');
        const r = await emit<SchoolHome>('chess:level', { level: Number(b.dataset.level) });
        if (gone) return;
        if (!r.ok || !r.data) return showError(r.ok ? 'INTERNAL' : r.error);
        update({ school: r.data });
        tab = 'plan';
        paint(r.data);
      };
    });
  }

  function paint(h: SchoolHome): void {
    const rating = h.rating ?? 0;
    const stage = STAGES[h.stage - 1];
    const after = STAGES.find((s) => s.n === h.stage + 1);
    const part = after ? Math.max(4, Math.min(100, ((rating - stage.from) / (after.from - stage.from)) * 100)) : 100;
    $(root, '#stage').textContent = `${stage.icon} ${stage.name}`;
    const learned = h.skills.filter((s) => s.learned).length;
    body.innerHTML = `
      <div class="school-hero">
        <div class="hero-main">
          <div class="hero-rating"><b>${rating}</b><small>your rating</small></div>
          <div class="hero-side">
            <div class="hero-goal">${esc(stage.goal)}</div>
            <div class="hero-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(part)}" aria-label="On the way to ${after?.name ?? 'the top'}"><i style="width:${part}%"></i></div>
            <div class="hero-next">${after ? `${after.icon} ${after.name} at ${after.from}` : 'The top. Now it is about staying there.'}</div>
          </div>
        </div>
        <div class="hero-facts">
          <span>🧩 ${h.puzzles} <small>exercises</small></span><span>⭐ ${learned}/${SKILLS.length} <small>skills</small></span><span>🔥 ${h.days} <small>day${h.days === 1 ? '' : 's'} in a row</small></span>
        </div>
      </div>
      ${h.current ? `<button class="my-lobby-card" id="resume"><div><div class="eyebrow">Your game goes on</div><div class="lobby-name">${styleOf(h.current.style).face} ${h.current.purpose ? 'An exercise' : styleOf(h.current.style).name} · ${h.current.moves} move${h.current.moves === 1 ? '' : 's'}</div></div><span class="chev">Resume ▶</span></button>` : ''}
      <button class="btn btn-primary btn-xl" id="play">♟️ Play the computer</button>
      <nav class="school-tabs" role="tablist" aria-label="School">${TABS.map(([id, name]) => `<button role="tab" class="chip" data-tab="${id}" aria-selected="false">${name}${id === 'plan' && h.cardsDue ? `<i class="tab-dot">${h.cardsDue}</i>` : ''}</button>`).join('')}</nav>
      <div class="school-panel" id="panel" role="tabpanel"></div>`;
    $(root, '#play').onclick = () => startSheet(h.nextStyle);
    const resume = body.querySelector<HTMLElement>('#resume');
    if (resume) resume.onclick = () => void openTraining(h.current!.id);
    const tabs = [...body.querySelectorAll<HTMLElement>('[data-tab]')];
    const show = (t: Tab) => {
      tab = t;
      for (const b of tabs) {
        const on = b.dataset.tab === t;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', String(on));
        if (on) centreIn(b.parentElement!, b);
      }
      PANELS[t]($(root, '#panel'), h);
    };
    for (const b of tabs) {
      b.onclick = () => {
        play('tap');
        show(b.dataset.tab as Tab);
      };
    }
    show(tab);
  }

  void load();
  return () => {
    gone = true;
  };
}

// ---------- the panels ----------

const PANELS: Record<Tab, (box: HTMLElement, h: SchoolHome) => void> = {
  plan(box, h) {
    box.innerHTML = `
      ${h.insights.length ? `<div class="insights"><b>🦉 What I’ve noticed</b><ul>${h.insights.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      <div class="steps">${h.plan.map((s, i) => stepCard(s, i)).join('')}</div>`;
    box.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => {
      b.onclick = () => {
        const s = h.plan[Number(b.dataset.step)];
        if (s.kind === 'style') return startSheet(s.id);
        if (s.kind === 'opening') return openingSheet(s.id);
        void takeStep(s);
      };
    });
  },

  styles(box, h) {
    box.innerHTML = `<p class="muted small">Every way of playing there is, one after the other. They play at your level, and grow with you.</p><div class="style-list">${STYLES.map((s) => {
      const r = h.styles.find((x) => x.id === s.id)!;
      const next = s.id === h.nextStyle;
      return `<button class="style-card${next ? ' next' : ''}" data-style="${s.id}"><span class="style-face">${s.face}</span><span class="step-main"><b>${s.name}</b><span>${s.title}</span><small>${s.about}</small></span><span class="style-score">${r.met ? `${r.won}<i>–</i>${r.drawn}<i>–</i>${r.lost}` : next ? '<em>Next</em>' : ''}${r.best ? `<small>beaten at ${r.best}</small>` : ''}</span></button>`;
    }).join('')}</div>`;
    box.querySelectorAll<HTMLElement>('[data-style]').forEach((b) => (b.onclick = () => startSheet(b.dataset.style as StyleId)));
  },

  lessons(box, h) {
    box.innerHTML = STAGES.map((s) => {
      const list = LESSONS.filter((l) => l.stage === s.n);
      const done = list.filter((l) => h.lessons.includes(l.id)).length;
      return `<details class="stage-box"${s.n === h.stage ? ' open' : ''}><summary><span>${s.icon} ${s.name}</span><small>${done}/${list.length}</small></summary><p class="muted small">${s.goal}.</p><div class="lesson-list">${list.map((l) => `<button class="lesson-row${h.lessons.includes(l.id) ? ' done' : ''}" data-lesson="${l.id}"><span>${l.icon}</span><span class="step-main"><b>${esc(l.title)}</b><span>${esc(l.gives)}</span></span><i>${h.lessons.includes(l.id) ? '✓' : '›'}</i></button>`).join('')}</div></details>`;
    }).join('');
    box.querySelectorAll<HTMLElement>('[data-lesson]').forEach((b) => (b.onclick = () => go('lesson', { id: b.dataset.lesson })));
  },

  skills(box, h) {
    const groups = Object.keys(GROUP_NAME) as SkillGroup[];
    box.innerHTML = `<button class="btn btn-ghost" id="mix">🧩 Mixed exercises, picked for you</button>${groups
      .map(
        (g) =>
          `<h3 class="skill-head">${GROUP_NAME[g]}</h3><div class="skill-list">${SKILLS.filter((s) => s.group === g)
            .map((s) => {
              const r = h.skills.find((x) => x.id === s.id)!;
              const part = r.learned ? 100 : Math.min(95, (r.streak / streakFor(s.id)) * 100);
              return `<button class="skill${r.learned ? ' learned' : ''}${r.missed && !r.learned ? ' weak' : ''}" data-skill="${s.id}"><span class="skill-icon">${s.icon}</span><b>${s.name}</b><span class="skill-bar"><i style="width:${part}%"></i></span></button>`;
            })
            .join('')}</div>`,
      )
      .join('')}`;
    $(box, '#mix').onclick = () => go('drill', {});
    box.querySelectorAll<HTMLElement>('[data-skill]').forEach((b) => (b.onclick = () => skillSheet(b.dataset.skill as SkillId, h)));
  },

  openings(box, h) {
    const row = (o: (typeof OPENINGS)[number]) => {
      const done = h.openings.find((x) => x.id === o.id)?.done;
      return `<button class="lesson-row${done ? ' done' : ''}" data-opening="${o.id}"><span>${o.side === 'w' ? '♔' : '♚'}</span><span class="step-main"><b>${esc(o.name)}</b><span>${esc(o.idea)}</span></span><i>${done ? '✓' : '›'}</i></button>`;
    };
    const part = (title: string, test: (o: (typeof OPENINGS)[number]) => boolean) => `<h3 class="skill-head">${title}</h3><div class="lesson-list">${OPENINGS.filter(test).sort((a, b) => a.stage - b.stage).map(row).join('')}</div>`;
    box.innerHTML = `<p class="muted small">One for White and an answer to 1.e4 and to 1.d4: that is enough for years.</p>${part('For White', (o) => o.side === 'w')}${part('Against 1.e4', (o) => o.against === 'e4')}${part('Against 1.d4', (o) => o.against === 'd4')}`;
    box.querySelectorAll<HTMLElement>('[data-opening]').forEach((b) => (b.onclick = () => openingSheet(b.dataset.opening!)));
  },

  traps(box, h) {
    const list = TRAPS.map((t) => ({ t, r: h.traps.find((x) => x.id === t.id)! }));
    const known = list.filter((x) => x.r.learned).length;
    box.innerHTML = `<p class="muted small">Fall into them here, and never again anywhere else. Avoid one twice in a row and it counts as learned: ${known} of ${list.length} so far.</p><div class="trap-list">${list
      .map(({ t, r }, i) => {
        const met = r.fell + r.avoided > 0;
        return `<button class="trap${r.learned ? ' learned' : r.fell ? ' weak' : ''}" data-trap="${t.id}"><span>${r.learned ? '🏅' : '🪤'}</span><b>${met ? esc(t.name) : `Trap ${i + 1}`}</b><small>${met ? `${r.avoided}× avoided · ${r.fell}× caught` : `${STAGES[t.stage - 1].icon} ${t.by === 'w' ? 'you are Black' : 'you are White'}`}</small></button>`;
      })
      .join('')}</div>`;
    box.querySelectorAll<HTMLElement>('[data-trap]').forEach((b) => (b.onclick = () => void startTraining({ trap: b.dataset.trap })));
  },

  classics(box) {
    box.innerHTML = `<div class="lesson-list">${GAMES.map((g) => `<button class="lesson-row" data-classic="${g.id}"><span>🏛️</span><span class="step-main"><b>${esc(g.title)}</b><span>${esc(g.white)} – ${esc(g.black)}, ${esc(g.where)}</span><small>${esc(g.moral)}</small></span><i>›</i></button>`).join('')}</div>`;
    box.querySelectorAll<HTMLElement>('[data-classic]').forEach((b) => (b.onclick = () => go('classic', { id: b.dataset.classic })));
  },

  games(box, h) {
    if (!h.past.length) {
      box.innerHTML = '<div class="empty"><p class="muted">Your games against the computer show up here, to look at again.</p></div>';
      return;
    }
    box.innerHTML = `${ratingLine(h.history)}<div class="lesson-list">${h.past
      .map((g) => {
        const s = styleOf(g.style);
        return `<button class="lesson-row past-${g.score === 1 ? 'won' : g.score === 0 ? 'lost' : 'drawn'}" data-game="${g.id}"><span>${s.face}</span><span class="step-main"><b>${g.score === 1 ? 'Won' : g.score === 0 ? 'Lost' : 'Drawn'} against ${s.name} (${g.strength})</b><span>${g.accuracy}% accurate · ${g.moves} moves${g.opening ? ` · ${esc(g.opening)}` : ''}</span><small>${esc(whenText(g.at))}</small></span><i>›</i></button>`;
      })
      .join('')}</div>`;
    box.querySelectorAll<HTMLElement>('[data-game]').forEach((b) => (b.onclick = () => void openTraining(b.dataset.game!)));
  },
};

/** The rating over the last games: one line, its first and last value written beside it. */
function ratingLine(list: readonly number[]): string {
  if (list.length < 3) return '';
  const [lo, hi] = [Math.min(...list), Math.max(...list)];
  const y = (v: number) => 44 - ((v - lo) / Math.max(40, hi - lo)) * 36;
  const x = (i: number) => 4 + (i / (list.length - 1)) * 292;
  return `<figure class="rating-line" aria-label="Your rating over the last ${list.length} games: from ${list[0]} to ${list.at(-1)}"><figcaption>Your rating, last ${list.length} games</figcaption><svg viewBox="0 0 300 52" preserveAspectRatio="none" aria-hidden="true"><path class="cc-line" d="${list.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/></svg><span>${list[0]}</span><span>${list.at(-1)}</span></figure>`;
}

// ---------- sheets ----------

/** Before a game: against whom, with which colour, how strong, and how much the teacher talks. */
export function startSheet(first: StyleId): void {
  const h = state.school;
  const rating = h?.rating ?? 700;
  let style = first;
  let side = '';
  let help: Help = helpFor(rating);
  const auto = Math.max(STRENGTH_MIN, Math.min(STRENGTH_MAX, Math.round((rating + 30) / 50) * 50));
  let strength = auto;
  const stage = stageOf(rating);
  const body = el(`
    <div class="start-sheet">
      <div class="start-styles" role="radiogroup" aria-label="Opponent">${STYLES.map((s) => `<button class="start-style" role="radio" data-style="${s.id}" aria-label="${s.name}: ${s.title}">${s.face}</button>`).join('')}</div>
      <div class="start-about" id="about-style"></div>
      <div class="mode-switch" role="radiogroup" aria-label="Your colour">${[['w', '♔ White'], ['', '🎲 Either'], ['b', '♚ Black']].map(([v, t]) => `<button class="mode-opt" role="radio" data-side="${v}">${t}</button>`).join('')}</div>
      <div class="rule-slider"><label for="strength"><b>Strength</b><small id="strength-note"></small></label><div class="slider-row"><input type="range" id="strength" min="${STRENGTH_MIN}" max="${STRENGTH_MAX}" step="50" value="${strength}" /><output id="strength-out"></output></div></div>
      <div class="help-pick" role="radiogroup" aria-label="The teacher">${HELPS.map((x) => `<button class="help-opt" role="radio" data-help="${x.id}"><span>${x.icon}</span><span><b>${x.name}</b><small>${x.text}</small></span></button>`).join('')}</div>
    </div>`);
  const mark = (sel: string, test: (b: HTMLElement) => boolean) =>
    body.querySelectorAll<HTMLElement>(sel).forEach((b) => {
      b.classList.toggle('on', test(b));
      b.setAttribute('aria-checked', String(test(b)));
    });
  const paint = () => {
    const s = styleOf(style);
    mark('[data-style]', (b) => b.dataset.style === style);
    mark('[data-side]', (b) => b.dataset.side === side);
    mark('[data-help]', (b) => b.dataset.help === help);
    $(body, '#about-style').innerHTML = `<b>${s.face} ${s.name}, ${s.title.toLowerCase()}</b><p>${s.about}</p><p class="muted small">🦉 ${esc(s.beat[stage === 1 ? 0 : stage <= 3 ? 1 : 2][0])}</p>`;
    $(body, '#strength-out').textContent = String(strength);
    $(body, '#strength-note').textContent = strength === auto ? 'Matched to you' : strength > auto + 300 ? 'Much stronger than you' : strength > auto ? 'Stronger than you' : strength < auto - 300 ? 'Much weaker than you' : 'Weaker than you';
  };
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-style], [data-side], [data-help]');
    if (!b) return;
    play('tap');
    if (b.dataset.style) style = b.dataset.style as StyleId;
    if (b.dataset.side !== undefined) side = b.dataset.side;
    if (b.dataset.help) help = b.dataset.help as Help;
    paint();
  });
  const slider = $<HTMLInputElement>(body, '#strength');
  slider.oninput = () => {
    strength = Number(slider.value);
    paint();
  };
  paint();
  modal({
    title: 'Play the computer',
    body,
    actions: [{ label: 'Cancel' }, { label: '♟️ Start', kind: 'primary', onClick: () => startTraining({ style, strength, help, ...(side && { side }) }) }],
  });
}

function skillSheet(id: SkillId, h: SchoolHome): void {
  const s = skillOf(id);
  const r = h.skills.find((x) => x.id === id)!;
  // The deeper tips open up as the skill is learned.
  const depth = r.learned ? (r.streak >= 2 * streakFor(id) ? 3 : 2) : 1;
  const names = ['The basics', 'Going further', 'For masters'];
  const lessons = lessonsFor(id).slice(0, 2);
  const body = el(`
    <div class="skill-sheet">
      <p>${esc(s.what)}</p>
      <p class="muted small">${r.learned ? '⭐ Learned' : `${r.streak} of ${streakFor(id)} in a row`} · handled ${r.ok}×, missed ${r.missed}×</p>
      ${TIPS[id].map((list, i) => `<div class="tip-tier${i < depth ? '' : ' locked'}"><b>${i < depth ? '' : '🔒 '}${names[i]}</b>${i < depth ? `<ul>${list.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="muted small">Opens when you handle it reliably.</p>'}</div>`).join('')}
    </div>`);
  modal({
    title: `${s.icon} ${s.name}`,
    body,
    actions: [
      { label: 'Close' },
      ...(lessons[0] ? [{ label: `🎓 ${lessons[0].title}`, onClick: () => go('lesson', { id: lessons[0].id }) }] : []),
      ...(DRILLED.includes(id) ? [{ label: '🧩 Exercises', kind: 'primary' as const, onClick: () => go('drill', { skill: id }) }] : []),
    ],
  });
}

export function openingSheet(id: string): void {
  const o = openingOf(id);
  if (!o) return;
  const list = (title: string, items: readonly string[]) => `<div class="tip-tier"><b>${title}</b><ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  const body = el(`
    <div class="skill-sheet">
      <p>${esc(o.idea)}</p>
      <p class="line-text">${o.line.map(([san], i) => `${i % 2 ? '' : `<i>${i / 2 + 1}.</i>`}${esc(san)}`).join(' ')}</p>
      ${list('♔ What White wants', o.white)}${list('♚ What Black wants', o.black)}${list('⚠️ Watch out', o.watch)}
      <button class="btn btn-ghost" id="opening-drill">🧩 Tactics that come up in it</button>
    </div>`);
  const learn = (side: Side) => startTraining({ opening: id, side });
  const other: Side = o.side === 'w' ? 'b' : 'w';
  const m = modal({
    title: `📖 ${o.name}`,
    body,
    actions: [{ label: 'Close' }, { label: `Learn it as ${other === 'w' ? 'White' : 'Black'}`, onClick: () => learn(other) }, { label: `Learn it as ${o.side === 'w' ? 'White' : 'Black'}`, kind: 'primary', onClick: () => learn(o.side) }],
  });
  $(body, '#opening-drill').onclick = () => {
    m.close();
    go('drill', { opening: id });
  };
}

function about(): void {
  modal({
    title: '🦉 How the school works',
    body: `<ul class="how-list">
      <li><b>I sit beside you</b> when you play the computer: a question before the move, a reason after it, and a second try when something went wrong. I never simply play for you.</li>
      <li><b>I adjust.</b> A beginner hears more, a strong player less and deeper. What you have learned I stop repeating.</li>
      <li><b>Your mistakes come back</b> as exercises: tomorrow, in three days, in a week, until you know them.</li>
      <li><b>Every style, one by one:</b> trickster, attacker, wall, trader, squeezer… Each teaches you something else.</li>
      <li><b>Only against the computer.</b> In games with friends I keep quiet, and so does the engine.</li>
      <li>Ratings are my estimate, not an official Elo. Games with hints count less.</li>
    </ul>`,
    actions: [{ label: 'Got it', kind: 'primary' }],
  });
}
