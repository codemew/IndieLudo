import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     created_at INTEGER NOT NULL,
     last_seen INTEGER NOT NULL,
     games_played INTEGER NOT NULL DEFAULT 0,
     wins INTEGER NOT NULL DEFAULT 0
   );
   CREATE TABLE devices (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     token_hash TEXT NOT NULL UNIQUE,
     user_agent TEXT NOT NULL DEFAULT '',
     ip_first_seen TEXT NOT NULL DEFAULT '',
     verified_at INTEGER NOT NULL,
     last_seen INTEGER NOT NULL
   );
   CREATE TABLE sessions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     token_hash TEXT NOT NULL UNIQUE,
     user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
     device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
     is_admin INTEGER NOT NULL DEFAULT 0,
     user_agent TEXT NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL,
     last_seen INTEGER NOT NULL
   );
   CREATE INDEX sessions_user ON sessions(user_id);
   CREATE TABLE lobbies (
     id TEXT PRIMARY KEY,
     data TEXT NOT NULL
   );
   CREATE TABLE games (
     id TEXT PRIMARY KEY,
     lobby_id TEXT NOT NULL,
     state_json TEXT NOT NULL,
     version INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     finished INTEGER NOT NULL DEFAULT 0
   );`,
  // Profile avatars (shared/avatars.ts ids; '' = none, the initial is shown).
  `ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT '';`,
  // Server settings changed from the admin panel (the creation password), and the accounts that
  // entered the creation password once and may create lobbies without it (hosts.ts).
  `CREATE TABLE settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );
   CREATE TABLE trusted_hosts (
     user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     granted_at INTEGER NOT NULL
   );`,
  // Whether others see this player's phone, browser and network in the Users tab (1 = shown).
  `ALTER TABLE users ADD COLUMN show_device INTEGER NOT NULL DEFAULT 1;`,
  // The match history lists finished games newest first.
  `CREATE INDEX games_history ON games (finished, updated_at);`,
  // Which game a saved game is (shared/games.ts): everything saved before there were others is Ludo.
  `ALTER TABLE games ADD COLUMN kind TEXT NOT NULL DEFAULT 'ludo';`,
  // The chess school: what each player has learned, their games against the computer, and the
  // positions they went wrong in, which come back as exercises (chess/learner.ts).
  `CREATE TABLE chess_learners (
     user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     data TEXT NOT NULL
   );
   CREATE TABLE chess_games (
     id TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     finished INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL
   );
   CREATE INDEX chess_games_user ON chess_games (user_id, finished, updated_at);
   CREATE TABLE chess_cards (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     fen TEXT NOT NULL,
     best TEXT NOT NULL,
     played TEXT NOT NULL,
     skill TEXT NOT NULL,
     box INTEGER NOT NULL DEFAULT 0,
     due_at INTEGER NOT NULL,
     UNIQUE (user_id, fen)
   );
   CREATE INDEX chess_cards_due ON chess_cards (user_id, due_at);`,
  // When a device entered the learning code (the chess school is open on it); null: it hasn't.
  `ALTER TABLE devices ADD COLUMN learning_at INTEGER;`,
];

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // SQLite ships with foreign keys off; without this, deleting a user would leave its sessions behind.
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 3000;');
  migrate(db);
  return db;
}

function migrate(db: DB): void {
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}
