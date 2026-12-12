-- ============================================================================
-- NEBULA — Phase 07: Persistent Memory Schema & Row Level Security
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. USERS / PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default 'Observer',
  avatar_url text,
  seeded_initial_universe boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'Observer'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. GALAXIES
-- ----------------------------------------------------------------------------
create table if not exists public.galaxies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  designation text not null,
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  position_x double precision not null default 0,
  position_y double precision not null default 0,
  position_z double precision not null default 0,
  tilt_x double precision not null default 0,
  tilt_y double precision not null default 0,
  tilt_z double precision not null default 0,
  radius double precision not null default 6.5,
  morphology text not null,
  core_structure text not null,
  base_particle_count integer not null default 3400,
  rotation_speed double precision not null default 0.03,
  palette jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists idx_galaxies_user on public.galaxies(user_id);

alter table public.galaxies enable row level security;

create policy "Users can manage their own galaxies"
  on public.galaxies for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. NODES
-- ----------------------------------------------------------------------------
create table if not exists public.nodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  galaxy_id uuid not null references public.galaxies(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  node_type text not null check (
    node_type in ('Knowledge', 'Idea', 'Project', 'Person', 'Experience', 'Resource', 'Research')
  ),
  importance smallint not null default 3 check (importance between 1 and 5),
  is_favorite boolean not null default false,
  created_date date not null default current_date,
  updated_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_nodes_user on public.nodes(user_id);
create index if not exists idx_nodes_galaxy on public.nodes(galaxy_id);

alter table public.nodes enable row level security;

create policy "Users can select their own nodes"
  on public.nodes for select
  using (auth.uid() = user_id);

create policy "Users can insert nodes into their own galaxies"
  on public.nodes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.galaxies g
      where g.id = galaxy_id and g.user_id = auth.uid()
    )
  );

create policy "Users can update their own nodes"
  on public.nodes for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.galaxies g
      where g.id = galaxy_id and g.user_id = auth.uid()
    )
  );

create policy "Users can delete their own nodes"
  on public.nodes for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. TAGS & NODE_TAGS
-- ----------------------------------------------------------------------------
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index if not exists idx_tags_user on public.tags(user_id);

alter table public.tags enable row level security;

create policy "Users can manage their own tags"
  on public.tags for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.node_tags (
  node_id uuid not null references public.nodes(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (node_id, tag_id)
);

create index if not exists idx_node_tags_node on public.node_tags(node_id);

alter table public.node_tags enable row level security;

create policy "Users can manage their own node_tags"
  on public.node_tags for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.nodes n where n.id = node_id and n.user_id = auth.uid())
    and exists (select 1 from public.tags t where t.id = tag_id and t.user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 5. CONNECTIONS (cascades cleanly when source or target node is deleted)
-- ----------------------------------------------------------------------------
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_node_id uuid not null references public.nodes(id) on delete cascade,
  target_node_id uuid not null references public.nodes(id) on delete cascade,
  relationship_type text not null check (
    relationship_type in (
      'Related to',
      'Depends on',
      'Inspired by',
      'Part of',
      'Developed from',
      'Contradicts',
      'References'
    )
  ),
  description text,
  created_at timestamptz not null default now(),
  check (source_node_id <> target_node_id)
);

create index if not exists idx_connections_user on public.connections(user_id);
create index if not exists idx_connections_source on public.connections(source_node_id);
create index if not exists idx_connections_target on public.connections(target_node_id);

alter table public.connections enable row level security;

create policy "Users can view their own connections"
  on public.connections for select
  using (auth.uid() = user_id);

create policy "Users can insert connections between their own nodes"
  on public.connections for insert
  with check (
    auth.uid() = user_id
    and source_node_id <> target_node_id
    and exists (select 1 from public.nodes s where s.id = source_node_id and s.user_id = auth.uid())
    and exists (select 1 from public.nodes t where t.id = target_node_id and t.user_id = auth.uid())
  );

create policy "Users can update their own connections"
  on public.connections for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own connections"
  on public.connections for delete
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. ATTACHMENTS (Images, PDFs, Documents, Reference Links)
-- ----------------------------------------------------------------------------
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  node_id uuid not null references public.nodes(id) on delete cascade,
  kind text not null check (kind in ('image', 'pdf', 'document', 'link')),
  name text not null check (char_length(trim(name)) > 0),
  url text not null,
  storage_path text,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_attachments_node on public.attachments(node_id);
create index if not exists idx_attachments_user on public.attachments(user_id);

alter table public.attachments enable row level security;

create policy "Users can manage attachments on their own nodes"
  on public.attachments for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.nodes n where n.id = node_id and n.user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 7. ACTIVITY HISTORY
-- ----------------------------------------------------------------------------
create table if not exists public.activity_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  label text not null,
  detail text not null default '',
  target_node_id uuid references public.nodes(id) on delete set null,
  target_galaxy_id uuid references public.galaxies(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_user_created
  on public.activity_history(user_id, created_at desc);

alter table public.activity_history enable row level security;

create policy "Users can manage their own activity history"
  on public.activity_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. PRIVATE STORAGE BUCKET FOR ATTACHMENTS
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('nebula-attachments', 'nebula-attachments', false)
on conflict (id) do nothing;

create policy "Users can read their own attachment objects"
  on storage.objects for select
  using (
    bucket_id = 'nebula-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can upload their own attachment objects"
  on storage.objects for insert
  with check (
    bucket_id = 'nebula-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own attachment objects"
  on storage.objects for delete
  using (
    bucket_id = 'nebula-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
