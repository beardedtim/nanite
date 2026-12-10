create table notes (
  id              uuid primary key default uuidv7(),
  title           text not null,
  body            text not null,
  created_at      timestamptz(3) not null,
  updated_at      timestamptz(3) not null,
  unknown_fields  jsonb not null default '{}'  -- fields this version of the API does not know, kept for the client
);
