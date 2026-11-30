-- Pirate stronghold strikes fly the wiki distance before combat. Bounty unloads on the return leg.

alter table public.fleets drop constraint if exists fleets_mission_check;
alter table public.fleets
  add constraint fleets_mission_check
  check (mission in (
    'attack',
    'return',
    'espionage',
    'espionage_return',
    'harvest',
    'harvest_return',
    'colonize',
    'colonize_return',
    'expedition',
    'expedition_hold',
    'expedition_return',
    'transport',
    'transport_return',
    'deploy',
    'mine',
    'mine_hold',
    'mine_return',
    'missile',
    'stronghold',
    'stronghold_return'
  ));

create or replace function private.resolve_stronghold_arrival(uid uuid, f public.fleets)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.empires%rowtype;
  origin public.planets%rowtype;
  sh public.pirate_strongholds%rowtype;
  comp jsonb := coalesce(f.composition, '{}'::jsonb);
  lf integer := greatest(coalesce((comp->>'light_fighter')::integer, 0), 0);
  hf integer := greatest(coalesce((comp->>'heavy_fighter')::integer, 0), 0);
  cr integer := greatest(coalesce((comp->>'cruiser')::integer, 0), 0);
  bs integer := greatest(coalesce((comp->>'battleship')::integer, 0), 0);
  bc integer := greatest(coalesce((comp->>'battlecruiser')::integer, 0), 0);
  bm integer := greatest(coalesce((comp->>'bomber')::integer, 0), 0);
  ds integer := greatest(coalesce((comp->>'destroyer')::integer, 0), 0);
  rp integer := greatest(coalesce((comp->>'reaper')::integer, 0), 0);
  weapons_mul numeric;
  fleet_atk bigint;
  dmg_hull bigint := 0;
  old_hull bigint;
  new_hull bigint;
  ratio numeric;
  bounty_ore bigint := 0;
  bounty_crystal bigint := 0;
  bounty_deut bigint := 0;
  cleared boolean := false;
  relic_drop text;
  rep_body text;
  flight integer;
begin
  select * into e from public.empires where user_id = uid;
  select * into origin from public.planets where id = f.origin_planet_id;
  flight := coalesce(nullif(f.flight_seconds, 0), 1);
  if origin.id is not null then
    flight := coalesce(
      nullif(f.flight_seconds, 0),
      private.wiki_travel_seconds(
        private.wiki_flight_distance(
          origin.galaxy, origin.system, origin.slot,
          coalesce(f.dest_galaxy, origin.galaxy),
          coalesce(f.dest_system, origin.system),
          coalesce(f.dest_slot, origin.slot)
        ),
        5000,
        100
      )
    );
  end if;

  select * into sh
  from public.pirate_strongholds
  where galaxy = f.dest_galaxy
    and system = f.dest_system
    and slot = f.dest_slot
    and expires_at > f.arrives_at
    and current_hull > 0
  for update;

  if not found then
    update public.fleets
    set
      mission = 'stronghold_return',
      cargo_ore = 0,
      cargo_crystal = 0,
      cargo_deuterium = 0,
      created_at = f.arrives_at,
      arrives_at = f.arrives_at + make_interval(secs => flight),
      report = 'The pirate stronghold was already gone when the fleet arrived.'
    where id = f.id;
    return;
  end if;

  weapons_mul := 1 + 0.1 * greatest(coalesce(e.weapons_tech, 0), 0);
  fleet_atk := floor((
    lf * 50 + hf * 150 + cr * 400 + bs * 1000 + bc * 700 + bm * 1000 + ds * 2000 + rp * 2800
  ) * weapons_mul)::bigint;

  old_hull := sh.current_hull;
  dmg_hull := least(old_hull, greatest(fleet_atk, 0) * 6);
  new_hull := greatest(0, old_hull - dmg_hull);
  cleared := (new_hull = 0);
  bounty_ore := floor(dmg_hull * 0.25)::bigint;
  bounty_crystal := floor(dmg_hull * 0.15)::bigint;

  if cleared then
    bounty_ore := bounty_ore + sh.vault_ore;
    bounty_crystal := bounty_crystal + sh.vault_crystal;
    bounty_deut := sh.vault_deuterium;
    relic_drop := (array['overclock_drill', 'phase_cloak', 'subspace_beacon', 'repair_nanites'])[1 + (sh.id % 4)];
    insert into public.empire_relics (user_id, relic_id, count)
    values (uid, relic_drop, 1)
    on conflict (user_id, relic_id) do update
      set count = public.empire_relics.count + 1;
    delete from public.pirate_strongholds where id = sh.id;
    rep_body := format(
      'Stronghold [%s:%s:%s] %s destroyed! Dealt %s hull damage. Claimed bounty + vault jackpot: %s ore, %s crystal, %s deuterium. Recovered Ancient Relic: %s.',
      sh.galaxy, sh.system, sh.slot, sh.name, dmg_hull, bounty_ore, bounty_crystal, bounty_deut, relic_drop
    );
  else
    ratio := new_hull::numeric / greatest(1, sh.max_hull)::numeric;
    update public.pirate_strongholds
    set
      current_hull = new_hull,
      ships = jsonb_build_object(
        'light_fighter', ceil(coalesce((sh.ships->>'light_fighter')::numeric, 0) * ratio)::int,
        'heavy_fighter', ceil(coalesce((sh.ships->>'heavy_fighter')::numeric, 0) * ratio)::int,
        'cruiser', ceil(coalesce((sh.ships->>'cruiser')::numeric, 0) * ratio)::int
      ),
      defenses = jsonb_build_object(
        'rocket_launcher', ceil(coalesce((sh.defenses->>'rocket_launcher')::numeric, 0) * ratio)::int,
        'light_laser', ceil(coalesce((sh.defenses->>'light_laser')::numeric, 0) * ratio)::int,
        'heavy_laser', ceil(coalesce((sh.defenses->>'heavy_laser')::numeric, 0) * ratio)::int
      )
    where id = sh.id;
    rep_body := format(
      'Struck %s at [%s:%s:%s] for %s hull damage (%s / %s hull remaining). Bounty in the holds: %s ore, %s crystal.',
      sh.name, sh.galaxy, sh.system, sh.slot, dmg_hull, new_hull, sh.max_hull, bounty_ore, bounty_crystal
    );
  end if;

  insert into public.battle_reports (user_id, title, body, loot_ore, loot_crystal)
  values (
    uid,
    case when cleared then 'Stronghold destroyed' else 'Stronghold strike' end,
    rep_body,
    bounty_ore,
    bounty_crystal
  );

  update public.fleets
  set
    mission = 'stronghold_return',
    cargo_ore = bounty_ore,
    cargo_crystal = bounty_crystal,
    cargo_deuterium = bounty_deut,
    created_at = f.arrives_at,
    arrives_at = f.arrives_at + make_interval(secs => flight),
    report = rep_body
  where id = f.id;
end;
$$;

revoke all on function private.resolve_stronghold_arrival(uuid, public.fleets) from public, anon, authenticated;

create or replace function private.resolve_due_strongholds(uid uuid, at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.fleets%rowtype;
begin
  loop
    select * into f
    from public.fleets
    where status = 'en_route'
      and mission = 'stronghold'
      and arrives_at <= at
      and owner_id = uid
    order by arrives_at
    limit 1
    for update skip locked;
    exit when not found;
    perform private.resolve_stronghold_arrival(uid, f);
  end loop;
end;
$$;

revoke all on function private.resolve_due_strongholds(uuid, timestamptz) from public, anon, authenticated;

create or replace function private.catch_up(uid uuid, at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.resolve_due_strongholds(uid, at);
  perform private.resolve_due_missiles(uid, at);
  perform private.catch_up_pre_missile(uid, at);
end;
$$;

create or replace function public.strike_pirate_stronghold(p_stronghold_id bigint, p_ships jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  at timestamptz := timezone('utc', now());
  e public.empires%rowtype;
  home public.planets%rowtype;
  sh public.pirate_strongholds%rowtype;
  ships jsonb := '{}'::jsonb;
  rec record;
  have integer;
  total integer := 0;
  distance integer;
  fuel bigint := 0;
  slowest integer;
  spd integer;
  flight integer;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  perform private.catch_up(uid, at);
  select * into e from public.empires where user_id = uid for update;
  select * into home from public.planets where id = e.home_planet_id for update;
  if home.ships is null then
    home.ships := coalesce(e.ships, '{}'::jsonb);
  end if;

  select * into sh
  from public.pirate_strongholds
  where id = p_stronghold_id and expires_at > at and current_hull > 0
  for update;
  if not found then
    raise exception 'That pirate stronghold is no longer active.';
  end if;

  for rec in
    select key, greatest(value::integer, 0) as n
    from jsonb_each_text(coalesce(p_ships, '{}'::jsonb))
  loop
    if rec.n <= 0 then
      continue;
    end if;
    if rec.key not in (
      'light_fighter', 'heavy_fighter', 'cruiser', 'battleship',
      'battlecruiser', 'bomber', 'destroyer', 'reaper'
    ) then
      continue;
    end if;
    have := coalesce((home.ships->>rec.key)::integer, 0);
    if have < rec.n then
      raise exception 'Not enough docked combat ships for this strike.';
    end if;
    ships := ships || jsonb_build_object(rec.key, rec.n);
    total := total + rec.n;
  end loop;
  if total < 1 then
    raise exception 'Select at least one combat ship to strike the stronghold.';
  end if;

  distance := private.wiki_flight_distance(
    home.galaxy, home.system, home.slot, sh.galaxy, sh.system, sh.slot
  );
  slowest := null;
  for rec in select key, value::integer as n from jsonb_each_text(ships) loop
    fuel := fuel + private.fleet_fuel_round_trip(rec.n, private.ship_fuel(rec.key, e.impulse_drive, e.hyperspace_drive), distance);
    spd := private.ship_speed(rec.key, e.impulse_drive, e.hyperspace_drive, e.propulsion_level);
    if spd <= 0 then
      raise exception 'That hull cannot fly.';
    end if;
    if slowest is null or spd < slowest then
      slowest := spd;
    end if;
  end loop;
  if home.deuterium < fuel then
    raise exception 'Not enough resources.';
  end if;

  flight := private.wiki_travel_seconds(distance, slowest, 100);

  for rec in select key, value::integer as n from jsonb_each_text(ships) loop
    home.ships := private.bump_ship(home.ships, rec.key, -rec.n);
    e.ships := private.bump_ship(coalesce(e.ships, '{}'::jsonb), rec.key, -rec.n);
  end loop;

  update public.planets
  set
    ships = home.ships,
    deuterium = home.deuterium - fuel
  where id = home.id;
  update public.empires
  set
    ships = e.ships,
    raiders = coalesce((e.ships->>'small_cargo')::integer, e.raiders)
  where user_id = uid;

  insert into public.fleets (
    owner_id, origin_planet_id, dest_planet_id, dest_galaxy, dest_system, dest_slot,
    raiders, mission, arrives_at, composition, flight_seconds
  )
  values (
    uid,
    home.id,
    null,
    sh.galaxy,
    sh.system,
    sh.slot,
    0,
    'stronghold',
    at + make_interval(secs => flight),
    ships,
    flight
  );

  return public.get_mechanics_state();
end;
$$;

create or replace function public.recall_fleet(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := (select auth.uid());
  at timestamptz := timezone('utc', now());
  f public.fleets%rowtype;
  origin public.planets%rowtype;
  e public.empires%rowtype;
  flown double precision;
  dest_slot smallint;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  perform private.catch_up(uid, at);
  select * into f from public.fleets where id = p_id for update;
  if not found or f.owner_id is distinct from uid or f.status <> 'en_route' then
    raise exception 'Fleet not found.';
  end if;
  if f.mission not in ('attack', 'expedition', 'espionage', 'harvest', 'colonize', 'deploy', 'mine', 'mine_hold', 'stronghold') then
    raise exception 'That fleet cannot be recalled.';
  end if;
  if f.mission <> 'mine_hold' and f.arrives_at <= at then
    raise exception 'The fleet already reached its target.';
  end if;

  select * into origin from public.planets where id = f.origin_planet_id;
  select * into e from public.empires where user_id = uid;
  if f.mission = 'mine_hold' then
    dest_slot := private.belt_flight_slot(coalesce(f.dest_galaxy, origin.galaxy), coalesce(f.dest_system, origin.system), coalesce(f.dest_slot, 17));
    flown := private.wiki_travel_seconds(
      private.wiki_flight_distance(origin.galaxy, origin.system, origin.slot, coalesce(f.dest_galaxy, origin.galaxy), coalesce(f.dest_system, origin.system), dest_slot),
      private.ship_speed('mining_barge', e.impulse_drive, e.hyperspace_drive, e.propulsion_level),
      100
    );
  else
    flown := greatest(extract(epoch from (at - f.created_at)), 1);
  end if;

  update public.fleets
  set
    mission = case
      when f.mission = 'expedition' then 'expedition_return'
      when f.mission = 'espionage' then 'espionage_return'
      when f.mission = 'harvest' then 'harvest_return'
      when f.mission = 'colonize' then 'colonize_return'
      when f.mission = 'deploy' then 'return'
      when f.mission in ('mine', 'mine_hold') then 'mine_return'
      else 'return'
    end,
    dest_planet_id = f.origin_planet_id,
    dest_galaxy = origin.galaxy,
    dest_system = origin.system,
    dest_slot = origin.slot,
    created_at = at,
    arrives_at = at + make_interval(secs => flown),
    report = case when f.mission = 'mine_hold' then 'Mining barge recalled with loaded cargo.' else 'Fleet recalled.' end
  where id = f.id;

  return private.empire_state_json(uid, timezone('utc', now()));
end;
$$;
