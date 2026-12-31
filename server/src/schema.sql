PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mascot INTEGER NOT NULL DEFAULT 1,
  default_language TEXT,
  default_stack TEXT,
  connected_json TEXT NOT NULL DEFAULT '{}',
  pokes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  language TEXT NOT NULL,
  stack TEXT,
  source_code TEXT,
  source_filename TEXT,
  constraints TEXT,
  expected_behaviour TEXT,
  scenario TEXT,
  matches_scenario INTEGER NOT NULL DEFAULT 0,
  repo_json TEXT,
  issue_json TEXT,
  examples_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coding_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_id TEXT NOT NULL REFERENCES challenges(id),
  number INTEGER NOT NULL,
  status TEXT NOT NULL,
  stage TEXT,
  final_implementation_id TEXT,
  shipped_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, number)
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES coding_sessions(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  kind TEXT NOT NULL,
  prompt TEXT,
  status TEXT NOT NULL,
  selected_ids_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  UNIQUE (session_id, idx)
);

CREATE TABLE IF NOT EXISTS implementations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES coding_sessions(id) ON DELETE CASCADE,
  round_idx INTEGER NOT NULL,
  parent_id TEXT,
  mock_key TEXT,
  title TEXT NOT NULL,
  family TEXT,
  summary TEXT,
  difference TEXT,
  code TEXT NOT NULL,
  filename TEXT,
  code_lang TEXT,
  stats_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  strengths_json TEXT NOT NULL DEFAULT '[]',
  tradeoffs_json TEXT NOT NULL DEFAULT '[]',
  pattern TEXT,
  origin TEXT NOT NULL,
  code_stage TEXT NOT NULL DEFAULT 'full',
  current_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS implementation_versions (
  id TEXT PRIMARY KEY,
  implementation_id TEXT NOT NULL REFERENCES implementations(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  code TEXT NOT NULL,
  parent_version INTEGER,
  restored_from INTEGER,
  note TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (implementation_id, version)
);

CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES coding_sessions(id) ON DELETE CASCADE,
  round_idx INTEGER NOT NULL,
  implementation_id TEXT NOT NULL REFERENCES implementations(id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (session_id, round_idx, implementation_id)
);

CREATE TABLE IF NOT EXISTS decision_events (
  id TEXT PRIMARY KEY,
  decision_id TEXT NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
  previous TEXT,
  next TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS validation_reports (
  implementation_id TEXT PRIMARY KEY REFERENCES implementations(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES coding_sessions(id) ON DELETE CASCADE,
  round_idx INTEGER NOT NULL,
  outcome TEXT,
  report_json TEXT NOT NULL,
  simulated INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_implementations (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  implementation_id TEXT NOT NULL REFERENCES implementations(id) ON DELETE CASCADE,
  saved_at TEXT NOT NULL,
  via TEXT NOT NULL,
  PRIMARY KEY (user_id, implementation_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT,
  type TEXT NOT NULL,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS llm_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  provider TEXT NOT NULL,
  base_url TEXT NOT NULL,
  model TEXT NOT NULL,
  protocol TEXT NOT NULL,
  api_key TEXT,
  sample_count TEXT NOT NULL DEFAULT '3',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_llm_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'default',
  provider TEXT NOT NULL DEFAULT 'nvidia-nim',
  base_url TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  protocol TEXT NOT NULL DEFAULT 'chat_completions',
  api_key TEXT,
  sample_count TEXT NOT NULL DEFAULT '3',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS execution_validations (
  id TEXT PRIMARY KEY,
  implementation_id TEXT NOT NULL REFERENCES implementations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verdict TEXT NOT NULL,
  mode TEXT NOT NULL,
  stdout TEXT NOT NULL DEFAULT '',
  stderr TEXT NOT NULL DEFAULT '',
  exit_code INTEGER,
  duration_ms INTEGER NOT NULL,
  summary TEXT NOT NULL,
  language TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_challenges_user ON challenges(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON coding_sessions(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_impl_session ON implementations(session_id, round_idx);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_exec_val_impl ON execution_validations(implementation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_decisions_session ON decisions(session_id, round_idx);
CREATE INDEX IF NOT EXISTS idx_reports_session ON validation_reports(session_id, round_idx);
CREATE INDEX IF NOT EXISTS idx_auth_expires ON auth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_exec_val_user ON execution_validations(user_id, created_at);

CREATE TABLE IF NOT EXISTS taste_memories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  source_id TEXT,
  outcome TEXT NOT NULL,
  polarity TEXT NOT NULL,
  language TEXT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  traits_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  vector_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_taste_source ON taste_memories(user_id, source, source_id);
CREATE INDEX IF NOT EXISTS idx_taste_user ON taste_memories(user_id, created_at);

CREATE TABLE IF NOT EXISTS implementation_taste_matches (
  implementation_id TEXT PRIMARY KEY REFERENCES implementations(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  reason TEXT NOT NULL,
  matched_memory_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pinecone_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  api_key TEXT,
  host TEXT,
  index_name TEXT,
  namespace TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sprite_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  api_url TEXT,
  api_key TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sprite_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  api_key TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS box_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token TEXT,
  folder_id TEXT NOT NULL DEFAULT '0',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_contexts (
  session_id TEXT PRIMARY KEY REFERENCES coding_sessions(id) ON DELETE CASCADE,
  brief TEXT NOT NULL,
  box_file_id TEXT,
  box_url TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES coding_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_session_messages ON session_messages(session_id, created_at);

CREATE TABLE IF NOT EXISTS repo_connections (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  account TEXT,
  full_name TEXT,
  default_branch TEXT,
  language TEXT,
  url TEXT,
  token TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, provider)
);
