import { resyncGame } from './app.js';
import { installInstallPrompt } from './install.js';
import { installKeyboardAvoidance } from './keyboard.js';
import { installNetworkListeners } from './net.js';
import { installOrientationLock } from './fullscreen.js';
import { installRotateHint } from './rotateHint.js';
import { tidyUpdateUrl } from './update.js';
import { toast } from './ui.js';
import { register, go, type ScreenFn } from './router.js';
import { adminScreen } from './screens/admin.js';
import { businessScreen } from './screens/business.js';
import { chessScreen } from './screens/chess.js';
import { gameScreen } from './screens/game.js';
import { gateScreen } from './screens/gate.js';
import { homeScreen } from './screens/home.js';
import { lobbyScreen } from './screens/lobby.js';
import { offlineScreen } from './screens/offline.js';
import { resultsScreen } from './screens/results.js';
import { matchScreen } from './screens/match.js';
import { signupScreen } from './screens/signup.js';
import { snakesScreen } from './screens/snakes.js';
import { splashScreen } from './screens/splash.js';
import { installUnlockListeners } from './sound.js';
import { startLobbyMusic } from './lobbyMusic.js';
import { state } from './store.js';
import { installTalkUi } from './talkUi.js';
import { installWakeLock } from './wakelock.js';

register('splash', splashScreen);
register('offline', offlineScreen);
register('gate', gateScreen);
register('signup', signupScreen);
register('home', homeScreen);
register('lobby', lobbyScreen);
register('game', gameScreen);
register('snakes', snakesScreen);
register('business', businessScreen);
register('chess', chessScreen);
// The chess school is open on devices that entered the learning code. With its books it is as big as all the rest together, so it is loaded when someone goes there.
register('school', forLearners(() => import('./screens/school.js').then((m) => m.schoolScreen)));
register('training', forLearners(() => import('./screens/training.js').then((m) => m.trainingScreen)));
register('lesson', forLearners(() => import('./screens/lesson.js').then((m) => m.lessonScreen)));
register('drill', forLearners(() => import('./screens/drill.js').then((m) => m.drillScreen)));
register('classic', forLearners(() => import('./screens/classic.js').then((m) => m.classicScreen)));
register('results', resultsScreen);
register('match', matchScreen);
register('admin', adminScreen);

/** A screen of the chess school, whose program comes when it is first shown. (Without the learning code the server refuses it anyway.) */
function forLearners(load: () => Promise<ScreenFn>): ScreenFn {
  return (root, params) => {
    if (!state.learning) return void queueMicrotask(() => go('home'));
    let gone = false;
    let cleanup: (() => void) | void;
    root.innerHTML = '<div class="empty"><span class="spinner"></span></div>';
    load().then(
      (screen) => {
        if (gone) return;
        root.innerHTML = '';
        cleanup = screen(root, params);
      },
      () => {
        if (gone) return;
        toast('Couldn’t load this page. Check your connection, or update the app.', 'error', 4000);
        go('home');
      },
    );
    return () => {
      gone = true;
      cleanup?.();
    };
  };
}

installUnlockListeners();
startLobbyMusic();
installWakeLock();
installKeyboardAvoidance();
installInstallPrompt();
installRotateHint();
installOrientationLock();
installTalkUi();
tidyUpdateUrl();
installNetworkListeners(() => void resyncGame());

// Block pinch/double-tap zoom gestures that slip past the viewport meta on iOS.
document.addEventListener('gesturestart', (e) => e.preventDefault());

go('splash');
