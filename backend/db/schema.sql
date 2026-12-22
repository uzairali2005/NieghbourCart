CREATE TABLE IF NOT EXISTS users (
  user_id         SERIAL PRIMARY KEY,
  username        VARCHAR(50)  NOT NULL UNIQUE,
  password_hash   VARCHAR(100) NOT NULL,
  role            VARCHAR(10)  NOT NULL CHECK (role IN ('Admin', 'Rider')),
  account_status  VARCHAR(10)  NOT NULL DEFAULT 'Active'
                  CHECK (account_status IN ('Active', 'Inactive')),
  failed_attempts INTEGER      NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Stores login sessions (used by the connect-pg-simple package)
CREATE TABLE IF NOT EXISTS session (
  sid    VARCHAR      PRIMARY KEY,
  sess   JSON         NOT NULL,
  expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expire_idx ON session (expire);
