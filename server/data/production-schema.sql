-- Energy Orbit production database schema

-- Version: 2026.05.01-enterprise-v1

create extension if not exists pgcrypto;

create extension if not exists "uuid-ossp";

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'demo',
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  username text not null,
  email text,
  password_hash text not null,
  role text not null default 'VIEWER',
  created_at timestamptz not null default now(),
  unique (organization_id, username)
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  type text,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists sites (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  location text,
  created_at timestamptz not null default now()
);

create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites(id) on delete cascade,
  external_id text,
  name text not null,
  type text not null,
  status text not null default 'online',
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (site_id, name)
);

create table if not exists energy_readings (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references devices(id) on delete cascade,
  timestamp timestamptz not null,
  energy_kwh numeric(14, 4) not null,
  cost numeric(14, 4) not null default 0,
  source text not null default 'manual',
  ingestion_key text,
  quality_score numeric(5, 2),
  quality_flags jsonb not null default '[]'::jsonb,
  raw_payload jsonb,
  remark text,
  batch_id uuid,
  created_at timestamptz not null default now(),
  unique (device_id, timestamp, source)
);

create table if not exists device_connectors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  protocol text not null,
  site_name text,
  device_name text,
  device_external_id text,
  status text not null default 'ready',
  calibration_multiplier numeric(10, 5) not null default 1,
  calibration_offset_kwh numeric(14, 4) not null default 0,
  expected_interval_minutes integer not null default 15,
  last_seen_at timestamptz,
  total_accepted integer not null default 0,
  total_rejected integer not null default 0,
  average_quality_score numeric(5, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists alerts (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references devices(id) on delete set null,
  reading_id uuid references energy_readings(id) on delete set null,
  severity text not null,
  status text not null default 'open',
  message text not null,
  assignee text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table if not exists work_orders (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid references alerts(id) on delete set null,
  title text not null,
  status text not null default 'todo',
  assignee_role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table if not exists import_batches (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  mode text not null,
  imported_rows integer not null default 0,
  rejected_rows integer not null default 0,
  error_snapshot jsonb,
  created_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  prefix text not null,
  status text not null default 'active',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  source text not null,
  status text not null default 'queued',
  priority text not null default 'normal',
  record_count integer not null default 0,
  accepted_count integer not null default 0,
  rejected_count integer not null default 0,
  quality_score numeric(5, 2),
  message text,
  payload_preview jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  action text not null,
  detail text,
  ip text,
  created_at timestamptz not null default now()
);

create table if not exists sync_logs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  status text not null,
  message text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);

create table if not exists forecast_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete cascade,
  method text not null,
  horizon_days integer not null,
  accuracy_score numeric(5, 2),
  confidence text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete cascade,
  key text not null,
  value text not null,
  unique (project_id, key)
);

create index if not exists idx_energy_readings_timestamp on energy_readings(timestamp desc);

create index if not exists idx_energy_readings_device_time on energy_readings(device_id, timestamp desc);

create index if not exists idx_energy_readings_source on energy_readings(source);

create index if not exists idx_devices_status on devices(status);

create index if not exists idx_alerts_status_created on alerts(status, created_at desc);

create index if not exists idx_audit_logs_created on audit_logs(created_at desc);

create index if not exists idx_ingestion_jobs_status_created on ingestion_jobs(status, created_at desc);

create index if not exists idx_sync_logs_created on sync_logs(created_at desc);

create index if not exists idx_import_batches_created on import_batches(created_at desc);

create or replace view v_energy_daily as
select
  date_trunc('day', er.timestamp) as day,
  s.name as site_name,
  d.name as device_name,
  sum(er.energy_kwh) as energy_kwh,
  sum(er.cost) as cost,
  avg(coalesce(er.quality_score, 100)) as average_quality_score,
  count(*) as reading_count
from energy_readings er
join devices d on d.id = er.device_id
join sites s on s.id = d.site_id
group by 1, 2, 3;

create or replace view v_device_health as
select
  d.id as device_id,
  d.name as device_name,
  d.status,
  d.last_seen_at,
  count(er.id) as reading_count,
  max(er.timestamp) as last_reading_at,
  avg(coalesce(er.quality_score, 100)) as average_quality_score
from devices d
left join energy_readings er on er.device_id = d.id
group by d.id, d.name, d.status, d.last_seen_at;
