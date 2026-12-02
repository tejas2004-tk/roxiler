CREATE TYPE user_role AS ENUM ('admin', 'user', 'owner');

CREATE TABLE users (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (char_length(name) BETWEEN 20 AND 60),
    email text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
    address text NOT NULL CHECK (char_length(address) BETWEEN 1 AND 400),
    password_hash text NOT NULL,
    role user_role NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, role)
);

CREATE TABLE stores (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (char_length(name) BETWEEN 20 AND 60),
    email text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
    address text NOT NULL CHECK (char_length(address) BETWEEN 1 AND 400),
    owner_id integer UNIQUE,
    owner_role user_role GENERATED ALWAYS AS ('owner'::user_role) STORED,
    FOREIGN KEY (owner_id, owner_role) REFERENCES users (id, role),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ratings (
    store_id integer NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
    user_id integer NOT NULL,
    user_role user_role GENERATED ALWAYS AS ('user'::user_role) STORED,
    score smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (store_id, user_id),
    FOREIGN KEY (user_id, user_role) REFERENCES users (id, role) ON DELETE CASCADE
);

CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

CREATE INDEX users_role_idx ON users (role);
CREATE INDEX ratings_user_idx ON ratings (user_id);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expiration_idx ON sessions (expires_at);

CREATE VIEW store_scores AS
SELECT store_id, round(avg(score), 2)::float8 AS rating, count(*)::integer AS rating_count
FROM ratings
GROUP BY store_id;
