import { resyncGame } from './app.js';
import { installInstallPrompt } from './install.js';
import { installKeyboardAvoidance } from './keyboard.js';
import { installNetworkListeners } from './net.js';
import { installOrientationLock } from './fullscreen.js';
import { installRotateHint } from './rotateHint.js';
import { tidyUpdateUrl } from './update.js';
import { register, go } from './router.js';
import { adminScreen } from './screens/admin.js';
import { businessScreen } from './screens/business.js';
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
register('results', resultsScreen);
register('match', matchScreen);
register('admin', adminScreen);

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
