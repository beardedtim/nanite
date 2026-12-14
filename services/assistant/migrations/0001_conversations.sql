-- Each User's Conversations with the Assistant, and their Messages in order.
create table conversations (
  id          text primary key,
  user_id     text not null,
  created_at  timestamptz(3) not null default now()
);

create table messages (
  id               text primary key,
  conversation_id  text not null references conversations,
  position         int not null,
  role             text not null check (role in ('user', 'assistant')),
  parts            jsonb not null,
  -- How the Assistant's Message stands (the JSON of a Reply outcome); null for the User's.
  outcome          jsonb null check ((role = 'assistant') = (outcome is not null)),
  created_at       timestamptz(3) not null,
  unique (conversation_id, position)
);

-- Reply IDs the browser ended (Stopped while Waiting) before the service stored them. A late
-- request for one gets 409 and stores nothing.
create table retired_replies (
  id               text primary key,
  conversation_id  text not null references conversations
);
