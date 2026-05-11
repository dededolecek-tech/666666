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

-- Energy Orbit seed data generated from current JSON fallback database
-- Review before running in production.
begin;
insert into organizations (id, name, plan) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:organization:demo'), 'Energy Orbit Demo Organization', 'mvp') on conflict (id) do nothing;
insert into projects (id, organization_id, name, type) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:project:default'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:organization:demo'), 'Default Energy Portfolio', 'demo') on conflict (id) do nothing;
insert into sites (id, project_id, name, location) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Building A'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:project:default'), 'Building A', '') on conflict (id) do nothing;
insert into sites (id, project_id, name, location) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Factory Line 2'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:project:default'), 'Factory Line 2', '') on conflict (id) do nothing;
insert into sites (id, project_id, name, location) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Office Tower'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:project:default'), 'Office Tower', '') on conflict (id) do nothing;
insert into sites (id, project_id, name, location) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:NREL PVDAQ System 4 - Golden CO'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:project:default'), 'NREL PVDAQ System 4 - Golden CO', '') on conflict (id) do nothing;
insert into devices (id, site_id, external_id, name, type, status, last_seen_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Building A:Main Meter 01'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Building A'), '', 'Main Meter 01', 'meter', 'online', '2026-05-01T09:45:51.583Z') on conflict (id) do update set last_seen_at = excluded.last_seen_at, status = excluded.status;
insert into devices (id, site_id, external_id, name, type, status, last_seen_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Factory Line 2:Compressor'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Factory Line 2'), '', 'Compressor', 'meter', 'online', '2026-05-01T08:45:51.583Z') on conflict (id) do update set last_seen_at = excluded.last_seen_at, status = excluded.status;
insert into devices (id, site_id, external_id, name, type, status, last_seen_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Office Tower:HVAC'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:Office Tower'), '', 'HVAC', 'meter', 'online', '2026-05-01T07:45:51.583Z') on conflict (id) do update set last_seen_at = excluded.last_seen_at, status = excluded.status;
insert into devices (id, site_id, external_id, name, type, status, last_seen_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:site:NREL PVDAQ System 4 - Golden CO'), '', 'x-Si Fixed Solar Array 1kW', 'csv', 'online', '2020-04-26T22:00:00.000Z') on conflict (id) do update set last_seen_at = excluded.last_seen_at, status = excluded.status;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:Building A:Main Meter 01:2026-05-01T09:45:51.583Z:manual'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Building A:Main Meter 01'), '2026-05-01T09:45:51.583Z', 128.4, 83.46, 'manual', '', null, '[]'::jsonb, '{"legacy_id":1,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Smart meter baseline') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:Factory Line 2:Compressor:2026-05-01T08:45:51.583Z:manual'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Factory Line 2:Compressor'), '2026-05-01T08:45:51.583Z', 76.2, 49.53, 'manual', '', null, '[]'::jsonb, '{"legacy_id":2,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'High-load production equipment') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:Office Tower:HVAC:2026-05-01T07:45:51.583Z:manual'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:Office Tower:HVAC'), '2026-05-01T07:45:51.583Z', 42.8, 27.82, 'manual', '', null, '[]'::jsonb, '{"legacy_id":3,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Off-hours HVAC watch') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-26T22:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-26T22:00:00.000Z', 0.07, 0.05, 'csv', '', null, '[]'::jsonb, '{"legacy_id":4,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 70.5 W; POA irradiance 169.3 W/m2; module temp 13.3 C; ambient temp 13.6 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-26T23:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-26T23:00:00.000Z', 0.29, 0.19, 'csv', '', null, '[]'::jsonb, '{"legacy_id":5,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 287.8 W; POA irradiance 416.9 W/m2; module temp 25.5 C; ambient temp 17.3 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T00:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T00:00:00.000Z', 0.5, 0.32, 'csv', '', null, '[]'::jsonb, '{"legacy_id":6,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 498.1 W; POA irradiance 661.1 W/m2; module temp 35.6 C; ambient temp 19.0 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T01:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T01:00:00.000Z', 0.66, 0.43, 'csv', '', null, '[]'::jsonb, '{"legacy_id":7,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 659.8 W; POA irradiance 869.7 W/m2; module temp 39.5 C; ambient temp 19.9 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T02:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T02:00:00.000Z', 0.76, 0.49, 'csv', '', null, '[]'::jsonb, '{"legacy_id":8,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 757.7 W; POA irradiance 1014.5 W/m2; module temp 47.2 C; ambient temp 21.3 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T03:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T03:00:00.000Z', 0.81, 0.53, 'csv', '', null, '[]'::jsonb, '{"legacy_id":9,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 810.5 W; POA irradiance 1085.1 W/m2; module temp 48.0 C; ambient temp 21.8 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T04:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T04:00:00.000Z', 0.81, 0.53, 'csv', '', null, '[]'::jsonb, '{"legacy_id":10,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 813.0 W; POA irradiance 1082.0 W/m2; module temp 49.3 C; ambient temp 23.1 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T05:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T05:00:00.000Z', 0.76, 0.5, 'csv', '', null, '[]'::jsonb, '{"legacy_id":11,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 762.5 W; POA irradiance 988.0 W/m2; module temp 44.3 C; ambient temp 23.7 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T06:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T06:00:00.000Z', 0.66, 0.43, 'csv', '', null, '[]'::jsonb, '{"legacy_id":12,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 661.1 W; POA irradiance 838.5 W/m2; module temp 43.5 C; ambient temp 24.2 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T07:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T07:00:00.000Z', 0.42, 0.27, 'csv', '', null, '[]'::jsonb, '{"legacy_id":13,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 422.1 W; POA irradiance 529.8 W/m2; module temp 36.9 C; ambient temp 25.0 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T08:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T08:00:00.000Z', 0.25, 0.16, 'csv', '', null, '[]'::jsonb, '{"legacy_id":14,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 247.8 W; POA irradiance 328.3 W/m2; module temp 32.9 C; ambient temp 24.1 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:reading:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW:2020-04-27T09:00:00.000Z:csv'), uuid_generate_v5(uuid_ns_url(), 'energy-orbit:device:NREL PVDAQ System 4 - Golden CO:x-Si Fixed Solar Array 1kW'), '2020-04-27T09:00:00.000Z', 0.09, 0.06, 'csv', '', null, '[]'::jsonb, '{"legacy_id":15,"site_id":"","connector_id":"","raw_energy_kwh":null}'::jsonb, 'Real NREL PVDAQ system_id=4 2020-04-27 hourly aggregate; avg AC power 92.9 W; POA irradiance 141.7 W/m2; module temp 26.5 C; ambient temp 23.8 C') on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;
insert into import_batches (id, source, mode, imported_rows, rejected_rows, error_snapshot, created_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:batch:1'), 'NREL PVDAQ real solar dataset - system 4 - 2020-04-27', 'append', 12, 0, '[]'::jsonb, '2026-05-01T15:21:26.681Z') on conflict (id) do nothing;
insert into audit_logs (id, action, detail, ip, created_at) values (uuid_generate_v5(uuid_ns_url(), 'energy-orbit:audit:1:2026-05-01T15:21:26.681Z'), 'energy.import', 'Imported 12 rows, rejected 0', '::ffff:127.0.0.1', '2026-05-01T15:21:26.681Z') on conflict (id) do nothing;
commit;
