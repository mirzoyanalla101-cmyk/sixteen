-- The only table. No users, no IPs, no timestamps beyond creation: a short id
-- and the packed share code it stands for.
create table if not exists links (
  id         text primary key,
  code       text not null unique,      -- 'b' + 112..324 base64url chars
  created_at timestamptz not null default now()
);
