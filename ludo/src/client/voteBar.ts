import { showError } from './app.js';
import { serverTime } from './clock.js';
import { vibrate } from './haptics.js';
import { emit } from './net.js';
import { play } from './sound.js';
import { state, subscribe } from './store.js';
import { esc } from './ui.js';

/**
 * A vote to abandon the game: a bar under the top for everyone in the game, with who asked, who
 * said yes so far and the time left; Yes and No for a player who hasn't answered. Returns the
 * clean-up for when the screen goes.
 */
export function bindVoteBar(voteBar: HTMLElement, gameId: () => string | undefined): () => void {
  let tick: ReturnType<typeof setInterval> | null = null;
  const stop = () => {
    if (tick) clearInterval(tick);
    tick = null;
  };
  const paint = () => {
    const v = state.abandonVote;
    if (!v || v.gameId !== gameId()) {
      voteBar.hidden = true;
      return stop();
    }
    const me = state.user?.id;
    const mine = v.voters.find((x) => x.userId === me);
    const yes = v.voters.filter((x) => x.vote === true).length;
    const left = Math.max(0, Math.ceil((v.endsAt - serverTime()) / 1000));
    const who = v.startedBy === me ? 'You want' : `${esc(v.startedByName)} wants`;
    const html = `
      <div class="vote-text"><b>🗳️ ${who} to abandon the game</b><small>No winner, not in the match history · ${yes}/${v.voters.length} yes · ${left}s</small></div>
      <div class="vote-who">${v.voters.map((x) => `<span class="vote-chip ${x.vote === true ? 'yes' : x.vote === false ? 'no' : 'wait'}" title="${esc(x.username)}">${x.vote === true ? '✓' : x.vote === false ? '✗' : '…'} ${esc(x.username)}</span>`).join('')}</div>
      ${mine && mine.vote === null ? '<div class="vote-actions"><button class="btn btn-danger" id="vote-yes">Yes, abandon</button><button class="btn btn-ghost" id="vote-no">No, play on</button></div>' : ''}`;
    if (voteBar.dataset.html !== html) {
      voteBar.dataset.html = html;
      voteBar.innerHTML = html;
      const answer = (yes: boolean) => async () => {
        const r = await emit('game:abandonAnswer', { gameId: v.gameId, yes });
        if (!r.ok) showError(r.error);
      };
      voteBar.querySelector<HTMLButtonElement>('#vote-yes')?.addEventListener('click', answer(true));
      voteBar.querySelector<HTMLButtonElement>('#vote-no')?.addEventListener('click', answer(false));
    }
    if (voteBar.hidden) {
      voteBar.hidden = false;
      if (mine && mine.vote === null) {
        play('tap');
        vibrate([30, 60, 30]);
      }
    }
    tick ??= setInterval(paint, 1000);
  };
  paint();
  const off = subscribe((changed) => changed.includes('abandonVote') && paint());
  return () => {
    off();
    stop();
  };
}
