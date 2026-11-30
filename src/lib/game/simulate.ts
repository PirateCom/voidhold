import {
  BASH_LIMIT,
  BASH_WINDOW_MS,
  cleanFleet,
  ipmStrikeReport,
  normalizeAttackSpeed,
  resolveIpmStrike,
  settleAttack,
} from "./combat";
import {
  BUILDINGS,
  type BuildingId,
  type DefenceCounts,
  type DefenceId,
  PIRATE_FLIGHT_SECONDS,
  PIRATE_WAVE_CAP,
  FACILITIES,
  type FacilityId,
  GAME_HOUR_SECONDS,
  buildingCost,
  buildingTimeSeconds,
  crystalProductionPerHour,
  debrisFromWrecks,
  deuteriumProductionPerHour,
  fusionDeuteriumBurnPerHour,
  crawlerProductionBonus,
  workingCrawlers,
  deutEnergyDrain,
  mineEnergyDrain,
  attackFlightSeconds,
  attackFuel,
  deployFuel,
  ipmFlightSeconds,
  ipmRangeSystems,
  ipmSystemDistance,
  normalizeEconomySpeed,
  normalizeMinePct,
  harvestDebris,
  recyclerHarvestCapacity,
  maxPlanets,
  canColonizeSlot,
  colonizeSlotRange,
  rollMaxFields,
  planetTemperature,
  fleetFuelRoundTrip,
  hullSpeed,
  slowestHullSpeed,
  expeditionFleetCap,
  expeditionFlightSeconds,
  EXPEDITION_HOLD_SECONDS,
  EXPEDITION_SLOT,
  expeditionResourceAmount,
  rollExpeditionKind,
  counterEspionageChance,
  defenceSpec,
  defenceCost,
  defenceUnitCount,
  maxSiloBuild,
  UNIT_QUEUE_CAP,
  unitBuildSeconds,
  energyNow,
  espionageSees,
  facilitySpec,
  fieldsUsed,
  planetFieldCap,
  terraformerEnergy,
  formatEspionageReport,
  isBuildingId,
  isFacilityId,
  flightSeconds,
  formatLostGuns,
  harvestAmount,
  isDefenceId,
  mineProductionPerHour,
  pirateCombat,
  pirateIntervalSeconds,
  pirateWaveSize,
  progressToward,
  researchSpec,
  researchTechCost,
  shipSpec,
  SHIPS,
  unmetFacility,
  unmetResearch,
  unmetShipBuild,
  unmetDefenceBuild,
  combinedResearchLab,
  researchDurationSeconds,
  type ResearchId,
  STARTING_CRYSTAL,
  STARTING_ORE,
  STARTING_RAIDERS,
  type StarType,
  storageCap,
  cancelRefund,
  ASTEROID_BELT_REFILL_SECONDS,
  isAsteroidBeltSlot,
  miningBargeCount,
  miningHoldCapacity,
  miningRatePerHour,
} from "./catalog";

export type { BuildingId, DefenceId, ResearchId };

export type SimPlanet = {
  id: number;
  ownerId: string | null;
  galaxy?: number;
  system: number;
  slot: number;
  starType?: StarType;
  name: string;
  ore: number;
  crystal: number;
  deuterium: number;
  lastHarvestedAt: number;
  tempMin?: number;
  tempMax?: number;
  energyTech?: number;
  solarSatellites?: number;
  crawlers?: number;
  oreMine: number;
  crystalMine: number;
  deuteriumExtractor: number;
  oreMinePct?: number;
  crystalMinePct?: number;
  deuteriumExtractorPct?: number;
  powerPlant: number;
  fusionReactor: number;
  oreStorage: number;
  crystalStorage: number;
  deuteriumStorage: number;
  roboticsFactory: number;
  shipyard: number;
  researchLab: number;
  allianceDepot: number;
  missileSilo: number;
  naniteFactory: number;
  terraformer: number;
  lunarBase: number;
  phalanxSensor: number;
  stargate: number;
  spaceStation: number;
  maxFields?: number;
  upgradeBuilding: BuildingId | null;
  upgradeCompletesAt: number | null;
  smallShieldDome: number;
  largeShieldDome: number;
  rocketLauncher: number;
  lightLaser: number;
  heavyLaser: number;
  ionCannon: number;
  gaussCannon: number;
  plasmaTurret: number;
  antiballisticMissile: number;
  interplanetaryMissile: number;
  defenceBuilding: DefenceId | null;
  defencesQueued: number;
  defenceCompletesAt: number | null;
  shipBuilding?: string | null;
  shipsQueued?: number;
  shipCompletesAt?: number | null;
  debrisOre?: number;
  debrisCrystal?: number;
  economySpeed?: number;
  stellarMineMultiplier?: number;
  /** Docked hulls at this planet. The selected planet hangar is also mirrored on the empire. */
  ships?: Record<string, number>;
  /** Docked hulls on an ownerless world. Player fleets live on the empire instead. */
  garrison?: Record<string, number>;
  weaponsTech?: number;
  shieldingTech?: number;
  armourTech?: number;
};

export const EMPTY_FACILITIES = {
  roboticsFactory: 0,
  shipyard: 0,
  researchLab: 0,
  allianceDepot: 0,
  missileSilo: 0,
  naniteFactory: 0,
  terraformer: 0,
  lunarBase: 0,
  phalanxSensor: 0,
  stargate: 0,
  spaceStation: 0,
};

export function facilityLevel(planet: SimPlanet, id: FacilityId): number {
  switch (id) {
    case "robotics_factory":
      return planet.roboticsFactory;
    case "shipyard":
      return planet.shipyard;
    case "research_lab":
      return planet.researchLab;
    case "alliance_depot":
      return planet.allianceDepot;
    case "missile_silo":
      return planet.missileSilo;
    case "nanite_factory":
      return planet.naniteFactory;
    case "terraformer":
      return planet.terraformer;
    case "lunar_base":
      return planet.lunarBase;
    case "phalanx_sensor":
      return planet.phalanxSensor;
    case "stargate":
      return planet.stargate;
    case "space_station":
      return planet.spaceStation;
  }
}

export function facilitiesUsed(planet: SimPlanet): number {
  return FACILITIES.filter((facility) => !facility.moon).reduce(
    (sum, facility) => sum + facilityLevel(planet, facility.id),
    0,
  );
}

export function totalFieldsUsed(planet: SimPlanet): number {
  return fieldsUsed(
    planet.oreMine,
    planet.crystalMine,
    planet.powerPlant,
    planet.oreStorage,
    planet.crystalStorage,
    facilitiesUsed(planet),
    planet.deuteriumExtractor,
    planet.deuteriumStorage,
    planet.fusionReactor,
  );
}

export function planetFieldCapOf(planet: SimPlanet): number | null {
  if (planet.maxFields == null) return null;
  return planetFieldCap(planet.maxFields, planet.terraformer);
}

export const EMPTY_DEFENCES = {
  smallShieldDome: 0,
  largeShieldDome: 0,
  rocketLauncher: 0,
  lightLaser: 0,
  heavyLaser: 0,
  ionCannon: 0,
  gaussCannon: 0,
  plasmaTurret: 0,
  antiballisticMissile: 0,
  interplanetaryMissile: 0,
  defenceBuilding: null as DefenceId | null,
  defencesQueued: 0,
  defenceCompletesAt: null as number | null,
};

export function defenceOwned(planet: SimPlanet, id: DefenceId): number {
  switch (id) {
    case "small_shield_dome":
      return planet.smallShieldDome;
    case "large_shield_dome":
      return planet.largeShieldDome;
    case "rocket_launcher":
      return planet.rocketLauncher;
    case "light_laser":
      return planet.lightLaser;
    case "heavy_laser":
      return planet.heavyLaser;
    case "ion_cannon":
      return planet.ionCannon;
    case "gauss_cannon":
      return planet.gaussCannon;
    case "plasma_turret":
      return planet.plasmaTurret;
    case "antiballistic_missile":
      return planet.antiballisticMissile;
    case "interplanetary_missile":
      return planet.interplanetaryMissile;
  }
}

function applyDefence(planet: SimPlanet, id: DefenceId): SimPlanet {
  const next = { ...planet };
  switch (id) {
    case "small_shield_dome":
      next.smallShieldDome = 1;
      break;
    case "large_shield_dome":
      next.largeShieldDome = 1;
      break;
    case "rocket_launcher":
      next.rocketLauncher += 1;
      break;
    case "light_laser":
      next.lightLaser += 1;
      break;
    case "heavy_laser":
      next.heavyLaser += 1;
      break;
    case "ion_cannon":
      next.ionCannon += 1;
      break;
    case "gauss_cannon":
      next.gaussCannon += 1;
      break;
    case "plasma_turret":
      next.plasmaTurret += 1;
      break;
    case "antiballistic_missile":
      next.antiballisticMissile += 1;
      break;
    case "interplanetary_missile":
      next.interplanetaryMissile += 1;
      break;
  }
  return next;
}

export function defenceCountsOf(planet: SimPlanet): DefenceCounts {
  return {
    small_shield_dome: planet.smallShieldDome,
    large_shield_dome: planet.largeShieldDome,
    rocket_launcher: planet.rocketLauncher,
    light_laser: planet.lightLaser,
    heavy_laser: planet.heavyLaser,
    ion_cannon: planet.ionCannon,
    gauss_cannon: planet.gaussCannon,
    plasma_turret: planet.plasmaTurret,
    antiballistic_missile: planet.antiballisticMissile,
    interplanetary_missile: planet.interplanetaryMissile,
  };
}

export function applyDefenceCounts(planet: SimPlanet, counts: DefenceCounts): SimPlanet {
  return {
    ...planet,
    smallShieldDome: counts.small_shield_dome,
    largeShieldDome: counts.large_shield_dome,
    rocketLauncher: counts.rocket_launcher,
    lightLaser: counts.light_laser,
    heavyLaser: counts.heavy_laser,
    ionCannon: counts.ion_cannon,
    gaussCannon: counts.gauss_cannon,
    plasmaTurret: counts.plasma_turret,
    antiballisticMissile: counts.antiballistic_missile,
    interplanetaryMissile: counts.interplanetary_missile,
  };
}

export type SimEmpire = {
  userId: string;
  homePlanetId: number;
  propulsionLevel: number;
  energyTech: number;
  laserTech: number;
  ionTech: number;
  hyperspaceTech: number;
  plasmaTech: number;
  impulseDrive: number;
  hyperspaceDrive: number;
  espionageTech: number;
  computerTech: number;
  astrophysics: number;
  intergalacticResearchNetwork: number;
  gravitonTech: number;
  weaponsTech: number;
  shieldingTech: number;
  armourTech: number;
  raiders: number;
  raidersQueued: number;
  raiderCompletesAt: number | null;
  ships: Record<string, number>;
  shipBuilding: string | null;
  researchTech: ResearchId | null;
  researchCompletesAt: number | null;
  nextPirateAt: number | null;
  pirateRaidsEnabled: boolean;
  economySpeed?: number;
};

export const EMPTY_RESEARCH = {
  energyTech: 0,
  laserTech: 0,
  ionTech: 0,
  hyperspaceTech: 0,
  plasmaTech: 0,
  impulseDrive: 0,
  hyperspaceDrive: 0,
  espionageTech: 0,
  computerTech: 0,
  astrophysics: 0,
  intergalacticResearchNetwork: 0,
  gravitonTech: 0,
  weaponsTech: 0,
  shieldingTech: 0,
  armourTech: 0,
  researchTech: null as ResearchId | null,
};

export type FleetMission =
  | "attack"
  | "missile"
  | "return"
  | "espionage"
  | "espionage_return"
  | "harvest"
  | "harvest_return"
  | "colonize"
  | "colonize_return"
  | "expedition"
  | "expedition_hold"
  | "expedition_return"
  | "transport"
  | "transport_return"
  | "deploy"
  | "mine"
  | "mine_hold"
  | "mine_return"
  | "stronghold"
  | "stronghold_return";

export type SimFleet = {
  id: number;
  ownerId: string | null;
  originPlanetId: number | null;
  destPlanetId: number | null;
  destGalaxy?: number;
  destSystem?: number;
  destSlot?: number;
  raiders: number;
  composition?: Record<string, number>;
  flightSeconds?: number;
  mission: FleetMission;
  arrivesAt: number;
  cargoOre: number;
  cargoCrystal: number;
  cargoDeuterium?: number;
  launchedAt?: number;
  status: "en_route" | "completed";
  report: string | null;
};

export type SimReport = {
  title: string;
  body: string;
  lootOre: number;
  lootCrystal: number;
  createdAt: number;
};

export type SimBelt = {
  galaxy: number;
  system: number;
  beltSlot: 17 | 18;
  afterSlot: number;
  ore: number;
  crystal: number;
  capOre: number;
  capCrystal: number;
  emptiedAt: number | null;
  lastMinedAt: number;
};

export type SimWorld = {
  planets: SimPlanet[];
  empire: SimEmpire;
  fleets: SimFleet[];
  reports: SimReport[];
  belts?: SimBelt[];
};

export function planetLevel(planet: SimPlanet, id: BuildingId): number {
  if (id === "ore_mine") return planet.oreMine;
  if (id === "crystal_mine") return planet.crystalMine;
  if (id === "deuterium_extractor") return planet.deuteriumExtractor;
  if (id === "power_plant") return planet.powerPlant;
  if (id === "fusion_reactor") return planet.fusionReactor;
  if (id === "ore_storage") return planet.oreStorage;
  if (id === "crystal_storage") return planet.crystalStorage;
  if (id === "deuterium_storage") return planet.deuteriumStorage;
  return facilityLevel(planet, id);
}

function planetEnergy(planet: SimPlanet, fusion = planet.fusionReactor) {
  return energyNow(
    planet.oreMine,
    planet.crystalMine,
    planet.powerPlant,
    planet.starType,
    planet.deuteriumExtractor,
    fusion,
    planet.energyTech ?? 0,
    planet.solarSatellites ?? 0,
    planet.tempMin ?? 30,
    planet.tempMax ?? 30,
    planet.crawlers ?? 0,
    {
      ore: planet.oreMinePct,
      crystal: planet.crystalMinePct,
      deuterium: planet.deuteriumExtractorPct,
    },
  );
}

export function tickPlanet(planet: SimPlanet, at: number): SimPlanet {
  const speed = Math.max(1, planet.economySpeed ?? 1);
  const elapsed = Math.max(0, (at - planet.lastHarvestedAt) / 1000) * speed;
  const tempMax = planet.tempMax ?? 30;
  const orePct = normalizeMinePct(planet.oreMinePct) / 100;
  const crystalPct = normalizeMinePct(planet.crystalMinePct) / 100;
  const deutPct = normalizeMinePct(planet.deuteriumExtractorPct) / 100;
  const flareMul = planet.stellarMineMultiplier ?? 1;
  const synth = deuteriumProductionPerHour(planet.deuteriumExtractor, tempMax, planet.tempMin) * deutPct * flareMul;
  const burn = fusionDeuteriumBurnPerHour(planet.fusionReactor);
  const withFusion = planetEnergy(planet);
  const producedWith = (synth * withFusion.factor * elapsed) / GAME_HOUR_SECONDS;
  const burnAmt = (burn * elapsed) / GAME_HOUR_SECONDS;
  const fusionLive = planet.fusionReactor <= 0 || planet.deuterium + producedWith + 1e-9 >= burnAmt;
  const energy = fusionLive ? withFusion : planetEnergy(planet, 0);
  const factor = energy.factor;
  const mineDrainNow =
    Math.floor(mineEnergyDrain(planet.oreMine) * orePct) +
    Math.floor(mineEnergyDrain(planet.crystalMine) * crystalPct) +
    Math.floor(deutEnergyDrain(planet.deuteriumExtractor) * deutPct);
  const bonus = crawlerProductionBonus(
    workingCrawlers(
      planet.crawlers ?? 0,
      planet.oreMine,
      planet.crystalMine,
      planet.deuteriumExtractor,
      energy.output,
      mineDrainNow,
    ),
  );
  const deutAdd = Math.floor((synth * factor * bonus * elapsed) / GAME_HOUR_SECONDS);
  const deutBurn = fusionLive ? Math.floor((burn * elapsed) / GAME_HOUR_SECONDS) : 0;
  return {
    ...planet,
    ore: harvestAmount(
      planet.ore,
      mineProductionPerHour(planet.oreMine) * orePct * flareMul * factor * bonus,
      elapsed,
      storageCap(planet.oreStorage),
    ),
    crystal: harvestAmount(
      planet.crystal,
      crystalProductionPerHour(planet.crystalMine) * crystalPct * flareMul * factor * bonus,
      elapsed,
      storageCap(planet.crystalStorage),
    ),
    deuterium: Math.min(
      storageCap(planet.deuteriumStorage),
      Math.max(0, planet.deuterium + deutAdd - deutBurn),
    ),
    lastHarvestedAt: at,
  };
}

function completeUpgrade(planet: SimPlanet): SimPlanet {
  if (!planet.upgradeBuilding) return { ...planet, upgradeBuilding: null, upgradeCompletesAt: null };
  const next = { ...planet, upgradeBuilding: null, upgradeCompletesAt: null };
  if (planet.upgradeBuilding === "ore_mine") next.oreMine += 1;
  if (planet.upgradeBuilding === "crystal_mine") next.crystalMine += 1;
  if (planet.upgradeBuilding === "deuterium_extractor") next.deuteriumExtractor += 1;
  if (planet.upgradeBuilding === "power_plant") next.powerPlant += 1;
  if (planet.upgradeBuilding === "fusion_reactor") next.fusionReactor += 1;
  if (planet.upgradeBuilding === "ore_storage") next.oreStorage += 1;
  if (planet.upgradeBuilding === "crystal_storage") next.crystalStorage += 1;
  if (planet.upgradeBuilding === "deuterium_storage") next.deuteriumStorage += 1;
  if (planet.upgradeBuilding === "robotics_factory") next.roboticsFactory += 1;
  if (planet.upgradeBuilding === "shipyard") next.shipyard += 1;
  if (planet.upgradeBuilding === "research_lab") next.researchLab += 1;
  if (planet.upgradeBuilding === "alliance_depot") next.allianceDepot += 1;
  if (planet.upgradeBuilding === "missile_silo") next.missileSilo += 1;
  if (planet.upgradeBuilding === "nanite_factory") next.naniteFactory += 1;
  if (planet.upgradeBuilding === "terraformer") next.terraformer += 1;
  if (planet.upgradeBuilding === "lunar_base") next.lunarBase += 1;
  if (planet.upgradeBuilding === "phalanx_sensor") next.phalanxSensor += 1;
  if (planet.upgradeBuilding === "stargate") next.stargate += 1;
  if (planet.upgradeBuilding === "space_station") next.spaceStation += 1;
  return next;
}

export function planetUnitSeconds(planet: SimPlanet, id: string): number {
  const cost = shipSpec(id)?.cost ?? (isDefenceId(id) ? defenceCost(id) : { ore: 0, crystal: 0 });
  return unitBuildSeconds(cost, planet.roboticsFactory, planet.naniteFactory, planet.economySpeed ?? 1);
}

export function catchUpPlanet(planet: SimPlanet, at: number): SimPlanet {
  let next = planet;
  if (next.upgradeCompletesAt != null && next.upgradeCompletesAt <= at) {
    const due = next.upgradeCompletesAt;
    next = completeUpgrade(tickPlanet(next, due));
  }
  while (next.defencesQueued > 0 && next.defenceBuilding && next.defenceCompletesAt != null && next.defenceCompletesAt <= at) {
    const building = next.defenceBuilding;
    const due = next.defenceCompletesAt;
    next = applyDefence(next, building);
    const remaining = next.defencesQueued - 1;
    if (remaining > 0) {
      next = {
        ...next,
        defencesQueued: remaining,
        defenceCompletesAt: due + planetUnitSeconds(next, building) * 1000,
      };
    } else {
      next = { ...next, defenceBuilding: null, defenceCompletesAt: null, defencesQueued: 0 };
    }
  }
  return tickPlanet(next, at);
}

export function researchLevel(empire: SimEmpire, id: ResearchId): number {
  switch (id) {
    case "combustion_drive":
      return empire.propulsionLevel;
    case "energy_tech":
      return empire.energyTech;
    case "laser_tech":
      return empire.laserTech;
    case "ion_tech":
      return empire.ionTech;
    case "hyperspace_tech":
      return empire.hyperspaceTech;
    case "plasma_tech":
      return empire.plasmaTech;
    case "impulse_drive":
      return empire.impulseDrive;
    case "hyperspace_drive":
      return empire.hyperspaceDrive;
    case "espionage_tech":
      return empire.espionageTech;
    case "computer_tech":
      return empire.computerTech;
    case "astrophysics":
      return empire.astrophysics;
    case "intergalactic_research_network":
      return empire.intergalacticResearchNetwork;
    case "graviton_tech":
      return empire.gravitonTech;
    case "weapons_tech":
      return empire.weaponsTech;
    case "shielding_tech":
      return empire.shieldingTech;
    case "armour_tech":
      return empire.armourTech;
  }
}

function completeResearch(empire: SimEmpire): SimEmpire {
  const id = empire.researchTech ?? "combustion_drive";
  const next = { ...empire, researchTech: null, researchCompletesAt: null };
  switch (id) {
    case "combustion_drive":
      next.propulsionLevel += 1;
      break;
    case "energy_tech":
      next.energyTech += 1;
      break;
    case "laser_tech":
      next.laserTech += 1;
      break;
    case "ion_tech":
      next.ionTech += 1;
      break;
    case "hyperspace_tech":
      next.hyperspaceTech += 1;
      break;
    case "plasma_tech":
      next.plasmaTech += 1;
      break;
    case "impulse_drive":
      next.impulseDrive += 1;
      break;
    case "hyperspace_drive":
      next.hyperspaceDrive += 1;
      break;
    case "espionage_tech":
      next.espionageTech += 1;
      break;
    case "computer_tech":
      next.computerTech += 1;
      break;
    case "astrophysics":
      next.astrophysics += 1;
      break;
    case "intergalactic_research_network":
      next.intergalacticResearchNetwork += 1;
      break;
    case "graviton_tech":
      next.gravitonTech += 1;
      break;
    case "weapons_tech":
      next.weaponsTech += 1;
      break;
    case "shielding_tech":
      next.shieldingTech += 1;
      break;
    case "armour_tech":
      next.armourTech += 1;
      break;
  }
  return next;
}

function bumpShip(ships: Record<string, number> | undefined, id: string, n: number): Record<string, number> {
  const current = ships ?? {};
  return { ...current, [id]: Math.max(0, (current[id] ?? 0) + n) };
}

function beltFlightSlot(world: SimWorld, fleet: SimFleet): number {
  const belt = (world.belts ?? []).find(
    (row) =>
      row.galaxy === (fleet.destGalaxy ?? 1) &&
      row.system === (fleet.destSystem ?? 0) &&
      row.beltSlot === fleet.destSlot,
  );
  return belt?.afterSlot ?? fleet.destSlot ?? 17;
}

function miningReturnFlightMs(world: SimWorld, fleet: SimFleet): number {
  const origin = planetById(world, fleet.originPlanetId ?? world.empire.homePlanetId);
  const destSlot = beltFlightSlot(world, fleet);
  return (
    attackFlightSeconds(
      origin.system,
      origin.slot,
      fleet.destSystem ?? origin.system,
      destSlot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 1,
      fleet.destGalaxy ?? origin.galaxy ?? 1,
      hullSpeed("mining_barge", world.empire.impulseDrive, world.empire.hyperspaceDrive, world.empire.propulsionLevel),
      100,
    ) * 1000
  );
}

function sendMinerHome(world: SimWorld, fleet: SimFleet, at: number, report: string): SimWorld {
  const home = planetById(world, fleet.originPlanetId ?? world.empire.homePlanetId);
  const returning: SimFleet = {
    ...fleet,
    mission: "mine_return",
    destPlanetId: fleet.originPlanetId,
    destGalaxy: home.galaxy,
    destSystem: home.system,
    destSlot: home.slot,
    launchedAt: at,
    arrivesAt: at + miningReturnFlightMs(world, fleet),
    report,
  };
  return { ...world, fleets: world.fleets.map((row) => (row.id === fleet.id ? returning : row)) };
}

export function tickAsteroidMining(world: SimWorld, until: number): SimWorld {
  let belts = [...(world.belts ?? [])];
  let fleets = [...world.fleets];
  let next: SimWorld = { ...world, belts, fleets };

  belts = belts.map((belt) => {
    if (belt.emptiedAt != null && belt.emptiedAt + ASTEROID_BELT_REFILL_SECONDS * 1000 <= until) {
      return {
        ...belt,
        ore: belt.capOre,
        crystal: belt.capCrystal,
        emptiedAt: null,
        lastMinedAt: Math.max(belt.lastMinedAt, belt.emptiedAt + ASTEROID_BELT_REFILL_SECONDS * 1000),
      };
    }
    return belt;
  });
  next = { ...next, belts };

  for (let i = 0; i < belts.length; i++) {
    let belt = belts[i];
    let last = belt.lastMinedAt;
    let guard = 0;
    while (last < until && guard < 40) {
      guard += 1;
      const miners = fleets.filter(
        (fleet) =>
          fleet.status === "en_route" &&
          fleet.mission === "mine_hold" &&
          (fleet.destGalaxy ?? 1) === belt.galaxy &&
          (fleet.destSystem ?? 0) === belt.system &&
          fleet.destSlot === belt.beltSlot,
      );
      const remaining = belt.ore + belt.crystal;
      if (miners.length === 0) {
        last = until;
        break;
      }
      if (remaining <= 0) {
        belt = { ...belt, ore: 0, crystal: 0, emptiedAt: belt.emptiedAt ?? last, lastMinedAt: last };
        for (const miner of miners) {
          next = sendMinerHome(next, miner, last, "The asteroid belt was exhausted.");
        }
        fleets = next.fleets;
        break;
      }
      const rates = miners.map((miner) => {
        const barges = miningBargeCount(miner.composition);
        const speed = miner.ownerId === world.empire.userId ? (world.empire.economySpeed ?? 1) : 1;
        return miningRatePerHour(barges, speed) / (GAME_HOUR_SECONDS * 1000);
      });
      const totalRate = rates.reduce((sum, rate) => sum + rate, 0);
      if (totalRate <= 0) {
        last = until;
        break;
      }
      let timeToFull = Number.POSITIVE_INFINITY;
      miners.forEach((miner, index) => {
        const cap = miningHoldCapacity(miningBargeCount(miner.composition));
        const left = Math.max(0, cap - miner.cargoOre - miner.cargoCrystal);
        if (rates[index] > 0) timeToFull = Math.min(timeToFull, left / rates[index]);
      });
      const timeToEmpty = remaining / totalRate;
      const step = Math.min(until - last, timeToEmpty, timeToFull);
      if (step <= 0) break;
      const extracted = step * totalRate;
      const oreShare = belt.ore / remaining;
      const takeOre = Math.min(belt.ore, Math.floor(extracted * oreShare));
      const takeCrystal = Math.min(belt.crystal, Math.floor(extracted - takeOre));
      let givenOre = 0;
      let givenCrystal = 0;
      fleets = fleets.map((fleet) => {
        const index = miners.findIndex((miner) => miner.id === fleet.id);
        if (index < 0) return fleet;
        const share = totalRate > 0 ? rates[index] / totalRate : 0;
        const addOre = Math.floor(takeOre * share);
        const addCrystal = Math.floor(takeCrystal * share);
        givenOre += addOre;
        givenCrystal += addCrystal;
        return { ...fleet, cargoOre: fleet.cargoOre + addOre, cargoCrystal: fleet.cargoCrystal + addCrystal };
      });
      belt = {
        ...belt,
        ore: belt.ore - givenOre,
        crystal: belt.crystal - givenCrystal,
        lastMinedAt: last + step,
      };
      last += step;
      next = { ...next, fleets, belts: belts.map((row, idx) => (idx === i ? belt : row)) };
      for (const miner of fleets.filter((fleet) => miners.some((row) => row.id === fleet.id))) {
        const cap = miningHoldCapacity(miningBargeCount(miner.composition));
        if (miner.cargoOre + miner.cargoCrystal >= cap && miner.mission === "mine_hold") {
          next = sendMinerHome(next, miner, last, "The mining barges filled their holds.");
        }
      }
      fleets = next.fleets;
      if (belt.ore + belt.crystal <= 0) {
        belt = { ...belt, ore: 0, crystal: 0, emptiedAt: last };
        for (const miner of fleets.filter(
          (fleet) =>
            fleet.mission === "mine_hold" &&
            fleet.destSlot === belt.beltSlot &&
            (fleet.destSystem ?? 0) === belt.system,
        )) {
          next = sendMinerHome(next, miner, last, "The asteroid belt was exhausted.");
        }
        fleets = next.fleets;
        break;
      }
    }
    belt = { ...belt, lastMinedAt: last };
    belts[i] = belt;
    next = { ...next, belts, fleets };
  }
  return next;
}

function restoreReturningShips(empire: SimEmpire, fleet: SimFleet): SimEmpire {
  const composition = fleet.composition;
  const useComposition =
    fleet.mission !== "expedition_return" &&
    composition != null &&
    Object.values(composition).some((n) => n > 0);
  if (useComposition) {
    let ships = empire.ships;
    let raiders = empire.raiders;
    for (const [id, n] of Object.entries(composition)) {
      if (n <= 0) continue;
      ships = bumpShip(ships, id, n);
      if (id === "small_cargo") raiders += n;
    }
    return { ...empire, ships, raiders };
  }
  return {
    ...empire,
    raiders: empire.raiders + fleet.raiders,
    ships: bumpShip(empire.ships, "small_cargo", fleet.raiders),
  };
}

function planetAtCoords(world: SimWorld, galaxy: number, system: number, slot: number): SimPlanet | null {
  return (
    world.planets.find(
      (planet) => (planet.galaxy ?? 1) === galaxy && planet.system === system && planet.slot === slot,
    ) ?? null
  );
}

function ownedPlanetCount(world: SimWorld): number {
  return world.planets.filter((planet) => planet.ownerId === world.empire.userId).length;
}

function inFlightColonizeCount(world: SimWorld, exceptFleetId?: number): number {
  return world.fleets.filter(
    (fleet) =>
      fleet.status === "en_route" &&
      fleet.ownerId === world.empire.userId &&
      fleet.mission === "colonize" &&
      fleet.id !== exceptFleetId,
  ).length;
}

function newColonyPlanet(
  world: SimWorld,
  ownerId: string,
  galaxy: number,
  system: number,
  slot: number,
  at: number,
): SimPlanet {
  const fields = rollMaxFields(slot, Math.random(), Math.random());
  const offset = Math.floor(Math.random() * 21) - 10;
  const temp = planetTemperature(slot, offset);
  return {
    id: Math.max(0, ...world.planets.map((p) => p.id)) + 1,
    ownerId,
    galaxy,
    system,
    slot,
    name: "Colony",
    ore: 500,
    crystal: 500,
    deuterium: 0,
    lastHarvestedAt: at,
    tempMin: temp.min,
    tempMax: temp.max,
    maxFields: fields,
    oreMine: 0,
    crystalMine: 0,
    deuteriumExtractor: 0,
    powerPlant: 0,
    fusionReactor: 0,
    oreStorage: 0,
    crystalStorage: 0,
    deuteriumStorage: 0,
    ...EMPTY_FACILITIES,
    upgradeBuilding: null,
    upgradeCompletesAt: null,
    ...EMPTY_DEFENCES,
    ships: {},
  };
}

export function catchUpEmpire(empire: SimEmpire, at: number): SimEmpire {
  let next = { ...empire, ships: empire.ships ?? {} };
  if (next.researchCompletesAt != null && next.researchCompletesAt <= at) {
    next = completeResearch(next);
  }
  return next;
}

function completePlanetShips(
  planet: SimPlanet,
  empire: SimEmpire,
  at: number,
): { planet: SimPlanet; empire: SimEmpire } {
  let nextPlanet: SimPlanet = {
    ...planet,
    shipsQueued: planet.shipsQueued ?? 0,
    shipBuilding: planet.shipBuilding ?? null,
    shipCompletesAt: planet.shipCompletesAt ?? null,
  };
  const nextEmpire: SimEmpire = { ...empire, ships: { ...empire.ships } };
  while (
    (nextPlanet.shipsQueued ?? 0) > 0 &&
    nextPlanet.shipCompletesAt != null &&
    nextPlanet.shipCompletesAt <= at
  ) {
    const hull = nextPlanet.shipBuilding || "small_cargo";
    const base =
      nextPlanet.ships ?? (nextPlanet.id === nextEmpire.homePlanetId ? nextEmpire.ships : {});
    const docked = bumpShip(base, hull, 1);
    const remaining = (nextPlanet.shipsQueued ?? 1) - 1;
    nextPlanet = {
      ...nextPlanet,
      ships: docked,
      shipsQueued: remaining,
      shipCompletesAt: remaining > 0 ? nextPlanet.shipCompletesAt + planetUnitSeconds(nextPlanet, hull) * 1000 : null,
      shipBuilding: remaining > 0 ? nextPlanet.shipBuilding : null,
    };
    if (nextPlanet.id === nextEmpire.homePlanetId) {
      nextEmpire.ships = docked;
      if (hull === "small_cargo") nextEmpire.raiders += 1;
    }
  }
  return { planet: nextPlanet, empire: nextEmpire };
}

function mirrorSelectedYard(world: SimWorld): SimWorld {
  const planet = planetById(world, world.empire.homePlanetId);
  return {
    ...world,
    empire: {
      ...world.empire,
      shipBuilding: planet.shipBuilding ?? null,
      raidersQueued: planet.shipsQueued ?? 0,
      raiderCompletesAt: planet.shipCompletesAt ?? null,
    },
  };
}

function planetById(world: SimWorld, id: number): SimPlanet {
  const planet = world.planets.find((p) => p.id === id);
  if (!planet) throw new Error("Planet not found");
  return planet;
}

function replacePlanet(world: SimWorld, planet: SimPlanet): SimWorld {
  return { ...world, planets: world.planets.map((p) => (p.id === planet.id ? planet : p)) };
}

function hangarShips(world: SimWorld, planetId: number): Record<string, number> {
  const planet = planetById(world, planetId);
  if (planet.id === world.empire.homePlanetId) return { ...(world.empire.ships ?? {}) };
  return { ...(planet.ships ?? {}) };
}

function setHangar(world: SimWorld, planetId: number, ships: Record<string, number>): SimWorld {
  const planet = planetById(world, planetId);
  const nextPlanet = { ...planet, ships };
  let empire = world.empire;
  if (planet.id === empire.homePlanetId) {
    empire = { ...empire, ships, raiders: ships.small_cargo ?? 0 };
  }
  return replacePlanet({ ...world, empire }, nextPlanet);
}

function resolveFleet(world: SimWorld, fleet: SimFleet, at: number): SimWorld {
  if (fleet.status !== "en_route" || fleet.arrivesAt > at) return world;

  if (
    fleet.mission === "attack" &&
    !fleet.ownerId &&
    fleet.destPlanetId === world.empire.homePlanetId
  ) {
    const fought = applyPirateWave(world, fleet.arrivesAt, fleet.raiders);
    return {
      ...fought,
      fleets: fought.fleets.map((row) => (row.id === fleet.id ? { ...row, status: "completed" } : row)),
    };
  }

  const origin = planetById(world, fleet.originPlanetId!);
  const destSlot = fleet.destSlot ?? (fleet.destPlanetId != null ? planetById(world, fleet.destPlanetId).slot : EXPEDITION_SLOT);

  if (fleet.mission === "missile") {
    const dest = planetById(world, fleet.destPlanetId!);
    const origin = planetById(world, fleet.originPlanetId ?? world.empire.homePlanetId);
    const tickedDest = tickPlanet(dest, fleet.arrivesAt);
    const attackerWeapons = fleet.ownerId === world.empire.userId ? world.empire.weaponsTech : 0;
    const defenderArmour = tickedDest.ownerId === world.empire.userId ? world.empire.armourTech : 0;
    const strike = resolveIpmStrike({
      missiles: fleet.raiders,
      abm: tickedDest.antiballisticMissile,
      defenses: defenceCountsOf(tickedDest),
      weaponsTech: attackerWeapons,
      armourTech: defenderArmour,
    });
    const wrecked = applyDefenceCounts(tickedDest, strike.defenses);
    const originLabel = `[${origin.galaxy ?? 1}:${origin.system}:${origin.slot}]`;
    const destLabel = `[${wrecked.galaxy ?? 1}:${wrecked.system}:${wrecked.slot}] ${wrecked.name}`;
    const body = ipmStrikeReport({
      attackerName: fleet.ownerId === world.empire.userId ? "you" : "A commander",
      origin: originLabel,
      dest: destLabel,
      launched: strike.launched,
      intercepted: strike.intercepted,
      hits: strike.hits,
      destroyed: strike.destroyed,
    });
    const done: SimFleet = { ...fleet, status: "completed", report: body };
    return {
      ...replacePlanet(world, wrecked),
      fleets: world.fleets.map((row) => (row.id === fleet.id ? done : row)),
      reports: [
        { title: "Missile strike", body, lootOre: 0, lootCrystal: 0, createdAt: fleet.arrivesAt },
        ...world.reports,
      ],
    };
  }

  if (fleet.mission === "mine") {
    const belts = [...(world.belts ?? [])];
    const index = belts.findIndex(
      (belt) =>
        belt.galaxy === (fleet.destGalaxy ?? 1) &&
        belt.system === (fleet.destSystem ?? origin.system) &&
        belt.beltSlot === fleet.destSlot,
    );
    if (index >= 0 && belts[index].lastMinedAt < fleet.arrivesAt) {
      belts[index] = { ...belts[index], lastMinedAt: fleet.arrivesAt };
    }
    const holding: SimFleet = {
      ...fleet,
      mission: "mine_hold",
      arrivesAt: fleet.arrivesAt + ASTEROID_BELT_REFILL_SECONDS * 2000,
    };
    return tickAsteroidMining(
      { ...world, belts, fleets: world.fleets.map((row) => (row.id === fleet.id ? holding : row)) },
      fleet.arrivesAt,
    );
  }

  if (fleet.mission === "mine_hold") {
    return tickAsteroidMining(world, Math.max(at, fleet.arrivesAt));
  }
  const destSystem = fleet.destSystem ?? origin.system;
  const destGalaxy = fleet.destGalaxy ?? origin.galaxy ?? 0;

  if (fleet.mission === "expedition") {
    const holding: SimFleet = {
      ...fleet,
      mission: "expedition_hold",
      arrivesAt: fleet.arrivesAt + EXPEDITION_HOLD_SECONDS * 1000,
    };
    return { ...world, fleets: world.fleets.map((f) => (f.id === fleet.id ? holding : f)) };
  }

  if (fleet.mission === "expedition_hold") {
    const kind = rollExpeditionKind(Math.random());
    const flight = expeditionFlightSeconds(
      origin.system,
      origin.slot,
      destSystem,
      destSlot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 0,
      destGalaxy,
      world.empire.impulseDrive,
      world.empire.hyperspaceDrive,
    );
    if (kind === "delay") {
      const delayed: SimFleet = {
        ...fleet,
        arrivesAt: fleet.arrivesAt + EXPEDITION_HOLD_SECONDS * 1000,
        report: "The void stretched. The expedition is delayed.",
      };
      return { ...world, fleets: world.fleets.map((f) => (f.id === fleet.id ? delayed : f)) };
    }
    let raiders = fleet.raiders;
    let cargoOre = 0;
    let cargoCrystal = 0;
    let cargoDeuterium = 0;
    let report = "The expedition found empty space.";
    if (kind === "lost") {
      const lost: SimFleet = { ...fleet, status: "completed", raiders: 0, report: "The fleet was lost in the void." };
      return {
        ...world,
        fleets: world.fleets.map((f) => (f.id === fleet.id ? lost : f)),
        reports: [
          {
            title: "Expedition lost",
            body: "Contact with the expedition fleet ended. The ships did not return.",
            lootOre: 0,
            lootCrystal: 0,
            createdAt: fleet.arrivesAt,
          },
          ...world.reports,
        ],
      };
    }
    if (kind === "pirates" || kind === "aliens") {
      const fraction = kind === "pirates" ? 0.33 : 0.5;
      const lostShips = Math.min(raiders, Math.max(1, Math.floor(raiders * fraction)));
      raiders -= lostShips;
      report =
        kind === "pirates"
          ? `Pirates struck. ${lostShips} small cargo lost.`
          : `Aliens struck. ${lostShips} small cargo lost.`;
      if (raiders < 1) {
        const wiped: SimFleet = { ...fleet, status: "completed", raiders: 0, report };
        return {
          ...world,
          fleets: world.fleets.map((f) => (f.id === fleet.id ? wiped : f)),
          reports: [
            {
              title: "Expedition defeated",
              body: report,
              lootOre: 0,
              lootCrystal: 0,
              createdAt: fleet.arrivesAt,
            },
            ...world.reports,
          ],
        };
      }
    } else if (kind === "resources") {
      const amount = expeditionResourceAmount(raiders, Math.random());
      const pick = Math.floor(Math.random() * 3);
      if (pick === 0) {
        cargoOre = amount;
        report = `The holders found ${amount.toLocaleString()} ore.`;
      } else if (pick === 1) {
        cargoCrystal = amount;
        report = `The holders found ${amount.toLocaleString()} crystal.`;
      } else {
        cargoDeuterium = amount;
        report = `The holders found ${amount.toLocaleString()} deuterium.`;
      }
    } else if (kind === "ships") {
      const extra = 1 + Math.floor(Math.random() * 3);
      raiders += extra;
      report = `The expedition recovered ${extra} small cargo.`;
    }
    const returning: SimFleet = {
      ...fleet,
      mission: "expedition_return",
      raiders,
      cargoOre,
      cargoCrystal,
      cargoDeuterium,
      arrivesAt: fleet.arrivesAt + flight * 1000,
      report,
    };
    return { ...world, fleets: world.fleets.map((f) => (f.id === fleet.id ? returning : f)) };
  }

  if (fleet.mission === "attack") {
    const dest = planetById(world, fleet.destPlanetId!);
    const tickedDest = catchUpPlanet(dest, fleet.arrivesAt);
    const launched =
      fleet.composition && Object.values(fleet.composition).some((n) => n > 0)
        ? fleet.composition
        : { small_cargo: fleet.raiders };
    const settled = settleAttack({
      attackers: launched,
      defenderShips: tickedDest.garrison ?? {},
      defenderDefenses: defenceCountsOf(tickedDest),
      attackerTech: {
        weapons: world.empire.weaponsTech,
        shielding: world.empire.shieldingTech,
        armour: world.empire.armourTech,
      },
      defenderTech: {
        weapons: tickedDest.weaponsTech ?? 0,
        shielding: tickedDest.shieldingTech ?? 0,
        armour: tickedDest.armourTech ?? 0,
      },
      ore: tickedDest.ore,
      crystal: tickedDest.crystal,
      deuterium: tickedDest.deuterium,
      seed: fleet.id,
    });
    const looted: SimPlanet = applyDefenceCounts(
      {
        ...tickedDest,
        ore: tickedDest.ore - settled.plunder.ore,
        crystal: tickedDest.crystal - settled.plunder.crystal,
        deuterium: tickedDest.deuterium - settled.plunder.deuterium,
        debrisOre: (tickedDest.debrisOre ?? 0) + settled.debris.ore,
        debrisCrystal: (tickedDest.debrisCrystal ?? 0) + settled.debris.crystal,
        garrison: settled.defenderShips,
      },
      settled.defenses,
    );
    const duration =
      fleet.flightSeconds ??
      flightSeconds(
        origin.system,
        origin.slot,
        dest.system,
        dest.slot,
        world.empire.propulsionLevel,
        origin.galaxy ?? 0,
        dest.galaxy ?? 0,
      );
    const withPlanet = replacePlanet(world, looted);
    const survivors = cleanFleet(settled.survivors);
    if (Object.keys(survivors).length === 0) {
      const lost: SimFleet = {
        ...fleet,
        status: "completed",
        raiders: 0,
        composition: {},
        report: settled.report,
      };
      return {
        ...withPlanet,
        fleets: withPlanet.fleets.map((f) => (f.id === fleet.id ? lost : f)),
        reports: [
          {
            title: `Attack on ${dest.name}`,
            body: settled.report,
            lootOre: 0,
            lootCrystal: 0,
            createdAt: fleet.arrivesAt,
          },
          ...withPlanet.reports,
        ],
      };
    }
    const returning: SimFleet = {
      ...fleet,
      mission: "return",
      raiders: survivors.small_cargo ?? 0,
      composition: survivors,
      cargoOre: settled.plunder.ore,
      cargoCrystal: settled.plunder.crystal,
      cargoDeuterium: settled.plunder.deuterium,
      arrivesAt: fleet.arrivesAt + duration * 1000,
      report: settled.report,
    };
    return {
      ...withPlanet,
      fleets: withPlanet.fleets.map((f) => (f.id === fleet.id ? returning : f)),
    };
  }

  if (fleet.mission === "espionage" && isAsteroidBeltSlot(fleet.destSlot) && fleet.destPlanetId == null) {
    const ticked = tickAsteroidMining(world, fleet.arrivesAt);
    const belt = (ticked.belts ?? []).find(
      (row) =>
        row.galaxy === (fleet.destGalaxy ?? 1) &&
        row.system === (fleet.destSystem ?? origin.system) &&
        row.beltSlot === fleet.destSlot,
    );
    const miners = ticked.fleets.filter(
      (row) =>
        row.status === "en_route" &&
        row.mission === "mine_hold" &&
        row.destSlot === fleet.destSlot &&
        (row.destSystem ?? 0) === (fleet.destSystem ?? origin.system),
    );
    const minerLines =
      miners.length === 0
        ? "None"
        : miners
            .map((row) => {
              const n = miningBargeCount(row.composition);
              const cap = miningHoldCapacity(n);
              const fill = cap > 0 ? Math.round(((row.cargoOre + row.cargoCrystal) / cap) * 100) : 0;
              return `${row.ownerId ?? "unknown"}: ${n} barge${n === 1 ? "" : "s"} (${fill}% full)`;
            })
            .join("\n");
    const body = [
      `Espionage report from asteroid belt [${fleet.destGalaxy ?? 1}:${fleet.destSystem}:${fleet.destSlot}]`,
      "",
      "Resources at probe arrival",
      `Ore: ${belt?.ore ?? 0}`,
      `Crystal: ${belt?.crystal ?? 0}`,
      "",
      "Miners",
      minerLines,
    ].join("\n");
    const destSlot = belt?.afterSlot ?? origin.slot;
    const duration = flightSeconds(
      origin.system,
      origin.slot,
      fleet.destSystem ?? origin.system,
      destSlot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 0,
      fleet.destGalaxy ?? origin.galaxy ?? 0,
      hullSpeed("espionage_probe", 0, 0, world.empire.propulsionLevel),
    );
    const returning: SimFleet = {
      ...fleet,
      mission: "espionage_return",
      destPlanetId: origin.id,
      destGalaxy: origin.galaxy,
      destSystem: origin.system,
      destSlot: origin.slot,
      launchedAt: fleet.arrivesAt,
      arrivesAt: fleet.arrivesAt + duration * 1000,
      report: body,
    };
    return {
      ...ticked,
      fleets: ticked.fleets.map((row) => (row.id === fleet.id ? returning : row)),
      reports: [{ title: "Espionage report", body, lootOre: 0, lootCrystal: 0, createdAt: fleet.arrivesAt }, ...ticked.reports],
    };
  }

  if (fleet.mission === "espionage") {
    const dest = planetById(world, fleet.destPlanetId!);
    const tickedDest = catchUpPlanet(dest, fleet.arrivesAt);
    const yourEsp = world.empire.espionageTech;
    const enemyEsp = 0;
    const probes = fleet.raiders;
    const sees = espionageSees(probes, yourEsp, enemyEsp);
    const chance = counterEspionageChance(yourEsp, enemyEsp, probes);
    const detected = Math.random() < chance;
    const guns = defenceUnitCount(defenceCountsOf(tickedDest));
    const destroyed = detected && guns > 0;
    const body = formatEspionageReport(
      {
        name: tickedDest.name,
        coords: `[${tickedDest.galaxy ?? 1}:${tickedDest.system}:${tickedDest.slot}]`,
        ore: tickedDest.ore,
        crystal: tickedDest.crystal,
        deuterium: tickedDest.deuterium,
        fleet: {},
        defense: defenceCountsOf(tickedDest),
        buildings: {
          ore_mine: tickedDest.oreMine,
          crystal_mine: tickedDest.crystalMine,
          deuterium_extractor: tickedDest.deuteriumExtractor,
          power_plant: tickedDest.powerPlant,
          fusion_reactor: tickedDest.fusionReactor,
          ore_storage: tickedDest.oreStorage,
          crystal_storage: tickedDest.crystalStorage,
          deuterium_storage: tickedDest.deuteriumStorage,
          robotics_factory: tickedDest.roboticsFactory,
          shipyard: tickedDest.shipyard,
          research_lab: tickedDest.researchLab,
          alliance_depot: tickedDest.allianceDepot,
          missile_silo: tickedDest.missileSilo,
          nanite_factory: tickedDest.naniteFactory,
          terraformer: tickedDest.terraformer,
          space_station: tickedDest.spaceStation,
        },
        research: {},
      },
      sees,
      detected,
      destroyed,
    );
    const duration = flightSeconds(
      origin.system,
      origin.slot,
      dest.system,
      dest.slot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 0,
      dest.galaxy ?? 0,
      hullSpeed("espionage_probe", 0, 0, world.empire.propulsionLevel),
    );
    if (destroyed) {
      const dead: SimFleet = { ...fleet, status: "completed", raiders: 0, report: body };
      return {
        ...world,
        fleets: world.fleets.map((f) => (f.id === fleet.id ? dead : f)),
        reports: [{ title: "Espionage report", body, lootOre: 0, lootCrystal: 0, createdAt: fleet.arrivesAt }, ...world.reports],
      };
    }
    const returning: SimFleet = {
      ...fleet,
      mission: "espionage_return",
      arrivesAt: fleet.arrivesAt + duration * 1000,
      report: body,
    };
    return {
      ...world,
      fleets: world.fleets.map((f) => (f.id === fleet.id ? returning : f)),
      reports: [{ title: "Espionage report", body, lootOre: 0, lootCrystal: 0, createdAt: fleet.arrivesAt }, ...world.reports],
    };
  }

  if (fleet.mission === "espionage_return") {
    const home = catchUpPlanet(origin, fleet.arrivesAt);
    const completed: SimFleet = { ...fleet, status: "completed" };
    return {
      ...replacePlanet(world, home),
      empire: {
        ...world.empire,
        ships: bumpShip(world.empire.ships, "espionage_probe", fleet.raiders),
      },
      fleets: world.fleets.map((f) => (f.id === fleet.id ? completed : f)),
    };
  }

  if (fleet.mission === "harvest") {
    const destGalaxy = fleet.destGalaxy ?? origin.galaxy ?? 1;
    const destSystem = fleet.destSystem ?? origin.system;
    const destSlot = fleet.destSlot ?? origin.slot;
    const dest =
      fleet.destPlanetId != null ? planetById(world, fleet.destPlanetId) : planetAtCoords(world, destGalaxy, destSystem, destSlot);
    const recyclers = fleet.composition?.recycler ?? 0;
    const cap = recyclerHarvestCapacity(recyclers);
    let nextWorld = world;
    let take = { ore: 0, crystal: 0 };
    if (dest) {
      const tickedDest = catchUpPlanet(dest, fleet.arrivesAt);
      take = harvestDebris(tickedDest.debrisOre ?? 0, tickedDest.debrisCrystal ?? 0, cap);
      nextWorld = replacePlanet(world, {
        ...tickedDest,
        debrisOre: Math.max(0, (tickedDest.debrisOre ?? 0) - take.ore),
        debrisCrystal: Math.max(0, (tickedDest.debrisCrystal ?? 0) - take.crystal),
      });
    }
    const duration = attackFlightSeconds(
      origin.system,
      origin.slot,
      destSystem,
      destSlot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 1,
      destGalaxy,
      hullSpeed("recycler", world.empire.impulseDrive, world.empire.hyperspaceDrive, world.empire.propulsionLevel),
      100,
    );
    const body =
      take.ore + take.crystal > 0
        ? `Recyclers harvested ${take.ore} ore and ${take.crystal} crystal.`
        : "The debris field was empty.";
    const returning: SimFleet = {
      ...fleet,
      mission: "harvest_return",
      arrivesAt: fleet.arrivesAt + duration * 1000,
      cargoOre: take.ore,
      cargoCrystal: take.crystal,
      report: body,
    };
    return { ...nextWorld, fleets: nextWorld.fleets.map((f) => (f.id === fleet.id ? returning : f)) };
  }

  if (fleet.mission === "colonize") {
    const destGalaxy = fleet.destGalaxy ?? origin.galaxy ?? 1;
    const destSystem = fleet.destSystem ?? origin.system;
    const destSlot = fleet.destSlot ?? origin.slot;
    const occupier = planetAtCoords(world, destGalaxy, destSystem, destSlot);
    const ships = fleet.composition?.colony_ship ?? 0;
    const cap = maxPlanets(world.empire.astrophysics);
    const slotsUsed = ownedPlanetCount(world) + inFlightColonizeCount(world, fleet.id);
    const duration = attackFlightSeconds(
      origin.system,
      origin.slot,
      destSystem,
      destSlot,
      world.empire.propulsionLevel,
      origin.galaxy ?? 1,
      destGalaxy,
      hullSpeed("colony_ship", world.empire.impulseDrive, world.empire.hyperspaceDrive, world.empire.propulsionLevel),
      100,
    );
    const blocked =
      occupier != null ||
      destSlot === EXPEDITION_SLOT ||
      !canColonizeSlot(destSlot, world.empire.astrophysics) ||
      slotsUsed >= cap;
    if (blocked) {
      const returning: SimFleet = {
        ...fleet,
        mission: "colonize_return",
        arrivesAt: fleet.arrivesAt + duration * 1000,
        report: occupier
          ? "The slot was already occupied. The colony ship is returning."
          : "Colonization failed. The colony ship is returning.",
      };
      return { ...world, fleets: world.fleets.map((f) => (f.id === fleet.id ? returning : f)) };
    }
    const colony = newColonyPlanet(world, world.empire.userId, destGalaxy, destSystem, destSlot, fleet.arrivesAt);
    const leftover = Math.max(0, ships - 1);
    const body = `Colonized [${destGalaxy}:${destSystem}:${destSlot}]. The colony ship was consumed.`;
    if (leftover < 1) {
      const done: SimFleet = { ...fleet, destPlanetId: colony.id, status: "completed", composition: {}, report: body };
      return {
        ...world,
        planets: [...world.planets, colony],
        fleets: world.fleets.map((f) => (f.id === fleet.id ? done : f)),
        reports: [{ title: "Colony founded", body, lootOre: 0, lootCrystal: 0, createdAt: fleet.arrivesAt }, ...world.reports],
      };
    }
    const returning: SimFleet = {
      ...fleet,
      destPlanetId: colony.id,
      mission: "colonize_return",
      composition: { colony_ship: leftover },
      arrivesAt: fleet.arrivesAt + duration * 1000,
      report: body,
    };
    return {
      ...world,
      planets: [...world.planets, colony],
      fleets: world.fleets.map((f) => (f.id === fleet.id ? returning : f)),
    };
  }

  if (fleet.mission === "deploy") {
    const dest = planetById(world, fleet.destPlanetId!);
    const ticked = catchUpPlanet(dest, fleet.arrivesAt);
    let ships = { ...(dest.id === world.empire.homePlanetId ? world.empire.ships : ticked.ships ?? {}) };
    const composition = fleet.composition ?? {};
    if (Object.values(composition).some((n) => n > 0)) {
      for (const [id, n] of Object.entries(composition)) {
        if (n > 0) ships = bumpShip(ships, id, n);
      }
    } else {
      ships = bumpShip(ships, "small_cargo", fleet.raiders);
    }
    const parked: SimPlanet = {
      ...ticked,
      ships,
      ore: Math.min(storageCap(ticked.oreStorage), ticked.ore + fleet.cargoOre),
      crystal: Math.min(storageCap(ticked.crystalStorage), ticked.crystal + fleet.cargoCrystal),
      deuterium: Math.min(storageCap(ticked.deuteriumStorage), ticked.deuterium + (fleet.cargoDeuterium ?? 0)),
    };
    let next = replacePlanet(world, parked);
    if (parked.id === next.empire.homePlanetId) {
      next = {
        ...next,
        empire: { ...next.empire, ships, raiders: ships.small_cargo ?? 0 },
      };
    }
    const completed: SimFleet = { ...fleet, status: "completed" };
    return {
      ...next,
      fleets: next.fleets.map((f) => (f.id === fleet.id ? completed : f)),
      reports: [
        {
          title: "Fleet deployed",
          body: `Stationed at ${parked.name}.`,
          lootOre: fleet.cargoOre,
          lootCrystal: fleet.cargoCrystal,
          createdAt: fleet.arrivesAt,
        },
        ...next.reports,
      ],
    };
  }

  const home = catchUpPlanet(origin, fleet.arrivesAt);
  const cappedHome: SimPlanet = {
    ...home,
    ore: Math.min(storageCap(home.oreStorage), home.ore + fleet.cargoOre),
    crystal: Math.min(storageCap(home.crystalStorage), home.crystal + fleet.cargoCrystal),
    deuterium: Math.min(storageCap(home.deuteriumStorage), home.deuterium + (fleet.cargoDeuterium ?? 0)),
  };
  const destName =
    fleet.destSlot === EXPEDITION_SLOT || fleet.mission === "expedition_return"
      ? "Outer space"
      : fleet.mission === "harvest_return"
        ? "the debris field"
        : fleet.mission === "colonize_return"
          ? "the colony site"
          : fleet.mission === "mine_return"
            ? "the asteroid belt"
          : fleet.destPlanetId != null
          ? planetById(world, fleet.destPlanetId).name
          : "the void";
  const completed: SimFleet = { ...fleet, status: "completed" };
  let next = replacePlanet(world, cappedHome);
  next = setHangar(next, origin.id, (() => {
    let ships = hangarShips(next, origin.id);
    const composition = fleet.composition;
    const useComposition =
      fleet.mission !== "expedition_return" &&
      composition != null &&
      Object.values(composition).some((n) => n > 0);
    if (useComposition) {
      for (const [id, n] of Object.entries(composition)) {
        if (n > 0) ships = bumpShip(ships, id, n);
      }
    } else {
      ships = bumpShip(ships, "small_cargo", fleet.raiders);
    }
    return ships;
  })());
  return {
    ...next,
    fleets: next.fleets.map((f) => (f.id === fleet.id ? completed : f)),
    reports: [
      {
        title:
          fleet.mission === "harvest_return"
            ? "Harvest returned"
            : fleet.mission === "colonize_return"
              ? "Colony ship returned"
              : fleet.mission === "mine_return"
                ? "Mining barge returned"
              : `Fleet returned from ${destName}`,
        body: fleet.report ?? "The small cargo dumped their holds.",
        lootOre: fleet.cargoOre,
        lootCrystal: fleet.cargoCrystal,
        createdAt: fleet.arrivesAt,
      },
      ...world.reports,
    ],
  };
}

export function catchUpWorld(world: SimWorld, at: number): SimWorld {
  let empire = catchUpEmpire(world.empire, at);
  const planets = world.planets.map((p) => {
    const tagged = {
      ...p,
      energyTech: empire.energyTech,
      solarSatellites: empire.ships.solar_satellite ?? 0,
      crawlers: empire.ships.crawler ?? 0,
      economySpeed: empire.economySpeed ?? 1,
    };
    if (p.id !== world.empire.homePlanetId && p.ownerId !== world.empire.userId) return tagged;
    const built = completePlanetShips(catchUpPlanet(tagged, at), empire, at);
    empire = built.empire;
    return built.planet;
  });
  let next: SimWorld = { ...world, empire, planets };

  let guard = 0;
  while (guard < 50) {
    const due = next.fleets
      .filter((f) => {
        if (f.status !== "en_route" || f.arrivesAt > at) return false;
        if (f.mission === "mine_hold") return false;
        if (f.mission === "attack" && f.ownerId && f.ownerId !== next.empire.userId) return false;
        return true;
      })
      .sort((a, b) => a.arrivesAt - b.arrivesAt)[0];
    if (!due) {
      next = tickAsteroidMining(next, at);
      break;
    }
    next = tickAsteroidMining(next, due.arrivesAt);
    const live = next.fleets.find((row) => row.id === due.id);
    if (!live || live.status !== "en_route" || live.arrivesAt > at) {
      guard += 1;
      continue;
    }
    next = resolveFleet(next, live, at);
    guard += 1;
  }

  return mirrorSelectedYard(resolveDuePirates(next, at));
}

function applyPirateWave(world: SimWorld, at: number, shipCount?: number): SimWorld {
  const planet = planetById(world, world.empire.homePlanetId);
  const counts = defenceCountsOf(planet);
  const ships = shipCount ?? pirateWaveSize(defenceUnitCount(counts));
  const result = pirateCombat(counts, ships, planet.ore, planet.crystal);
  const looted = applyDefenceCounts(planet, result.counts);
  const hull = shipSpec("light_fighter");
  const wreck = debrisFromWrecks(result.piratesLost, hull?.cost.ore ?? 3000, hull?.cost.crystal ?? 1000);
  const nextPlanet: SimPlanet = {
    ...looted,
    ore: planet.ore - result.loot.ore,
    crystal: planet.crystal - result.loot.crystal,
    debrisOre: (planet.debrisOre ?? 0) + wreck.ore,
    debrisCrystal: (planet.debrisCrystal ?? 0) + wreck.crystal,
  };
  const held = result.piratesLeft <= 0;
  const body = [
    `${ships} pirate hull${ships === 1 ? "" : "s"} ATK ${result.pirateAtk} DEF ${result.pirateDef}.`,
    `Planet ATK ${result.planetAtk} DEF ${result.planetDef}.`,
    `Destroyed ${result.piratesLost} pirate${result.piratesLost === 1 ? "" : "s"}.`,
    `Guns lost: ${formatLostGuns(result.lost)}.`,
    `Debris +${wreck.ore.toLocaleString()} ore +${wreck.crystal.toLocaleString()} crystal.`,
    held
      ? "The hold held."
      : `Looted ${result.loot.ore.toLocaleString()} ore, ${result.loot.crystal.toLocaleString()} crystal.`,
  ].join(" ");
  const remainingUnits = defenceUnitCount(result.counts);
  return {
    ...replacePlanet(world, nextPlanet),
    empire: {
      ...world.empire,
      nextPirateAt: at + pirateIntervalSeconds(remainingUnits) * 1000,
    },
    reports: [
      {
        title: held ? "Pirate raid repelled" : "Pirate raid",
        body,
        lootOre: result.loot.ore,
        lootCrystal: result.loot.crystal,
        createdAt: at,
      },
      ...world.reports,
    ],
  };
}

function resolveDuePirates(world: SimWorld, at: number): SimWorld {
  let next = world;
  if (next.empire.pirateRaidsEnabled === false) {
    if (next.empire.nextPirateAt == null) return next;
    return {
      ...next,
      empire: { ...next.empire, nextPirateAt: null },
    };
  }
  const home = planetById(next, next.empire.homePlanetId);
  if (next.empire.nextPirateAt == null) {
    const units = defenceUnitCount(defenceCountsOf(home));
    return {
      ...next,
      empire: {
        ...next.empire,
        nextPirateAt: at + pirateIntervalSeconds(units) * 1000,
      },
    };
  }

  let waves = 0;
  while (next.empire.nextPirateAt != null && next.empire.nextPirateAt <= at && waves < PIRATE_WAVE_CAP) {
    next = applyPirateWave(next, next.empire.nextPirateAt);
    waves += 1;
  }
  if (next.empire.nextPirateAt != null && next.empire.nextPirateAt <= at) {
    const units = defenceUnitCount(defenceCountsOf(planetById(next, next.empire.homePlanetId)));
    next = {
      ...next,
      empire: {
        ...next.empire,
        nextPirateAt: at + pirateIntervalSeconds(units) * 1000,
      },
    };
  }
  return next;
}

export function spawnPirates(world: SimWorld, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  const ships = pirateWaveSize(defenceUnitCount(defenceCountsOf(planet)));
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: null,
    originPlanetId: planet.id,
    destPlanetId: planet.id,
    destGalaxy: planet.galaxy,
    destSystem: planet.system,
    destSlot: planet.slot,
    raiders: ships,
    mission: "attack",
    arrivesAt: at + PIRATE_FLIGHT_SECONDS * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...caught,
    empire: {
      ...caught.empire,
      nextPirateAt:
        caught.empire.pirateRaidsEnabled === false
          ? null
          : at +
            PIRATE_FLIGHT_SECONDS * 1000 +
            pirateIntervalSeconds(defenceUnitCount(defenceCountsOf(planet))) * 1000,
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function recallFleet(world: SimWorld, fleetId: number, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const fleet = caught.fleets.find((row) => row.id === fleetId);
  if (!fleet || fleet.status !== "en_route") throw new Error("Fleet not found.");
  if (fleet.ownerId !== caught.empire.userId) throw new Error("Fleet not found.");
  if (
    fleet.mission !== "attack" &&
    fleet.mission !== "expedition" &&
    fleet.mission !== "espionage" &&
    fleet.mission !== "harvest" &&
    fleet.mission !== "colonize" &&
    fleet.mission !== "deploy" &&
    fleet.mission !== "mine" &&
    fleet.mission !== "mine_hold"
  ) {
    throw new Error("That fleet cannot be recalled.");
  }
  if (fleet.arrivesAt <= at) throw new Error("The fleet already reached its target.");
  const origin = planetById(caught, fleet.originPlanetId ?? caught.empire.homePlanetId);
  const flown = Math.max(1, at - (fleet.launchedAt ?? at));
  const homeMs = fleet.mission === "mine_hold" ? miningReturnFlightMs(caught, fleet) : flown;
  const recalled: SimFleet = {
    ...fleet,
    mission:
      fleet.mission === "expedition"
        ? "expedition_return"
        : fleet.mission === "espionage"
          ? "espionage_return"
          : fleet.mission === "harvest"
            ? "harvest_return"
            : fleet.mission === "colonize"
              ? "colonize_return"
              : fleet.mission === "deploy"
                ? "return"
                : fleet.mission === "mine" || fleet.mission === "mine_hold"
                  ? "mine_return"
            : "return",
    destPlanetId: origin.id,
    destGalaxy: origin.galaxy,
    destSystem: origin.system,
    destSlot: origin.slot,
    launchedAt: at,
    arrivesAt: at + homeMs,
    report: fleet.mission === "mine_hold" ? "Mining barge recalled with loaded cargo." : "Fleet recalled.",
  };
  return { ...caught, fleets: caught.fleets.map((row) => (row.id === fleetId ? recalled : row)) };
}

export function startUpgrade(world: SimWorld, building: BuildingId, at: number): SimWorld {
  if (!isBuildingId(building)) throw new Error("Unknown structure.");
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  if (planet.upgradeBuilding) throw new Error("An upgrade is already running.");
  if (building === "research_lab" && caught.empire.researchCompletesAt) {
    throw new Error("Research lab is in use.");
  }
  if (isFacilityId(building)) {
    const spec = facilitySpec(building);
    if (spec.disabled) throw new Error("That facility is not available.");
    if (spec.moon) throw new Error("Moon facilities wait for a moon.");
    const missing = unmetFacility(
      building,
      (id) => facilityLevel(planet, id),
      (id) => researchLevel(caught.empire, id),
    );
    if (missing.length > 0) throw new Error(`Needs ${missing[0].name} ${missing[0].level}.`);
  }
  if (building === "fusion_reactor") {
    if (researchLevel(caught.empire, "energy_tech") < 3) throw new Error("Needs Energy technology 3.");
    if (planet.deuteriumExtractor < 5) throw new Error("Needs Deuterium extractor 5.");
  }
  if (
    planet.maxFields != null &&
    totalFieldsUsed(planet) >= planetFieldCap(planet.maxFields, planet.terraformer)
  ) {
    throw new Error("No free fields.");
  }
  const level = planetLevel(planet, building);
  const cost = buildingCost(building, level);
  if (building === "terraformer" && planetEnergy(planet).output < terraformerEnergy(level)) {
    throw new Error("Need more energy.");
  }
  if (planet.ore < cost.ore || planet.crystal < cost.crystal || planet.deuterium < cost.deuterium) {
    throw new Error("Not enough resources.");
  }
  const duration = buildingTimeSeconds(
    building,
    level,
    planet.roboticsFactory,
    planet.naniteFactory,
    caught.empire.economySpeed,
  );
  const upgraded: SimPlanet = {
    ...planet,
    ore: planet.ore - cost.ore,
    crystal: planet.crystal - cost.crystal,
    deuterium: planet.deuterium - cost.deuterium,
    upgradeBuilding: building,
    upgradeCompletesAt: at + duration * 1000,
  };
  return replacePlanet(caught, upgraded);
}

export function cancelUpgrade(world: SimWorld, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  if (!planet.upgradeBuilding) throw new Error("Nothing is being built.");
  const level = planetLevel(planet, planet.upgradeBuilding);
  const cost = buildingCost(planet.upgradeBuilding, level);
  const refund = cancelRefund(
    cost,
    progressToward(
      planet.upgradeCompletesAt,
      buildingTimeSeconds(
        planet.upgradeBuilding,
        level,
        planet.roboticsFactory,
        planet.naniteFactory,
        caught.empire.economySpeed,
      ) * 1000,
      at,
    ),
  );
  return replacePlanet(caught, {
    ...planet,
    ore: Math.min(storageCap(planet.oreStorage), planet.ore + refund.ore),
    crystal: Math.min(storageCap(planet.crystalStorage), planet.crystal + refund.crystal),
    deuterium: Math.min(storageCap(planet.deuteriumStorage), planet.deuterium + refund.deuterium),
    upgradeBuilding: null,
    upgradeCompletesAt: null,
  });
}

export function resetEmpire(world: SimWorld, at: number): SimWorld {
  const home = planetById(world, world.empire.homePlanetId);
  return {
    planets: world.planets.map((planet) =>
      planet.id === home.id
        ? {
            ...planet,
            ore: STARTING_ORE,
            crystal: STARTING_CRYSTAL,
            deuterium: 0,
            lastHarvestedAt: at,
            oreMine: 1,
            crystalMine: 1,
            deuteriumExtractor: 0,
            powerPlant: 1,
            fusionReactor: 0,
            oreStorage: 0,
            crystalStorage: 0,
            deuteriumStorage: 0,
            ...EMPTY_FACILITIES,
            upgradeBuilding: null,
            upgradeCompletesAt: null,
            shipBuilding: null,
            shipsQueued: 0,
            shipCompletesAt: null,
            ...EMPTY_DEFENCES,
          }
        : planet,
    ),
    empire: {
      ...world.empire,
      propulsionLevel: 0,
      ...EMPTY_RESEARCH,
      raiders: STARTING_RAIDERS,
      raidersQueued: 0,
      raiderCompletesAt: null,
      ships: {},
      shipBuilding: null,
      researchCompletesAt: null,
      nextPirateAt: null,
      pirateRaidsEnabled: true,
    },
    fleets: world.fleets.filter((fleet) => fleet.ownerId !== world.empire.userId),
    reports: [],
  };
}

export function startResearch(world: SimWorld, id: ResearchId, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  if (caught.empire.researchCompletesAt) throw new Error("Research already running.");
  const planet = planetById(caught, caught.empire.homePlanetId);
  if (planet.upgradeBuilding === "research_lab") throw new Error("Research lab is being upgraded.");
  const level = researchLevel(caught.empire, id);
  const missing = unmetResearch(
    id,
    (research) => researchLevel(caught.empire, research),
    planet.researchLab,
  );
  if (missing.length > 0) throw new Error(`Needs ${missing[0].name} ${missing[0].level}.`);
  const cost = researchTechCost(id, level);
  if (planet.ore < cost.ore || planet.crystal < cost.crystal || planet.deuterium < cost.deuterium) {
    throw new Error("Not enough resources.");
  }
  const spec = researchSpec(id);
  const otherLabs = caught.planets
    .filter((row) => row.ownerId === caught.empire.userId && row.id !== planet.id)
    .map((row) => row.researchLab);
  const combined = combinedResearchLab(
    planet.researchLab,
    otherLabs,
    caught.empire.intergalacticResearchNetwork,
    spec.lab,
  );
  return {
    ...replacePlanet(caught, {
      ...planet,
      ore: planet.ore - cost.ore,
      crystal: planet.crystal - cost.crystal,
      deuterium: planet.deuterium - cost.deuterium,
    }),
    empire: {
      ...caught.empire,
      researchTech: id,
      researchCompletesAt: at + researchDurationSeconds(level, combined, planet.researchLab) * 1000,
    },
  };
}

export function queueDefence(world: SimWorld, id: DefenceId, count: number, at: number): SimWorld {
  if (!isDefenceId(id)) throw new Error("Unknown defence.");
  if (count < 1) throw new Error("Build at least one.");
  if (count > UNIT_QUEUE_CAP) throw new Error("Yard queue holds at most 999.");
  const spec = defenceSpec(id);
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  if (planet.defencesQueued > 0 && planet.defenceBuilding && planet.defenceBuilding !== id) {
    throw new Error("Defence yard occupied.");
  }
  if (planet.defencesQueued + count > UNIT_QUEUE_CAP) throw new Error("Yard queue holds at most 999.");
  const pendingSame = planet.defenceBuilding === id ? planet.defencesQueued : 0;
  if (spec.unique && defenceOwned(planet, id) + pendingSame + count > 1) {
    throw new Error("Only one of those domes fits on this world.");
  }
  const blocked = unmetDefenceBuild(
    spec,
    planet.shipyard,
    planet.missileSilo,
    (research) => researchLevel(caught.empire, research),
  )[0];
  if (blocked) throw new Error(`Needs ${blocked.name} ${blocked.level}.`);
  if (id === "antiballistic_missile" || id === "interplanetary_missile") {
    const pendingAbm = planet.defenceBuilding === "antiballistic_missile" ? planet.defencesQueued : 0;
    const pendingIpm = planet.defenceBuilding === "interplanetary_missile" ? planet.defencesQueued : 0;
    const room = maxSiloBuild(
      id,
      planet.missileSilo,
      planet.antiballisticMissile + pendingAbm,
      planet.interplanetaryMissile + pendingIpm,
    );
    if (count > room) throw new Error("Missile silo is full.");
  }
  const ore = spec.cost.ore * count;
  const crystal = spec.cost.crystal * count;
  const deuterium = spec.cost.deuterium * count;
  if (planet.ore < ore || planet.crystal < crystal || planet.deuterium < deuterium) {
    throw new Error("Not enough resources.");
  }
  const startsNow = planet.defencesQueued === 0;
  return replacePlanet(caught, {
    ...planet,
    ore: planet.ore - ore,
    crystal: planet.crystal - crystal,
    deuterium: planet.deuterium - deuterium,
    defenceBuilding: id,
    defencesQueued: planet.defencesQueued + count,
    defenceCompletesAt: startsNow ? at + planetUnitSeconds(planet, id) * 1000 : planet.defenceCompletesAt,
  });
}

export function cancelDefence(world: SimWorld, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  if (!planet.defenceBuilding || planet.defencesQueued < 1) throw new Error("Nothing is being built.");
  const spec = defenceSpec(planet.defenceBuilding);
  const n = planet.defencesQueued;
  return replacePlanet(caught, {
    ...planet,
    ore: Math.min(storageCap(planet.oreStorage), planet.ore + spec.cost.ore * n),
    crystal: Math.min(storageCap(planet.crystalStorage), planet.crystal + spec.cost.crystal * n),
    deuterium: Math.min(storageCap(planet.deuteriumStorage), planet.deuterium + spec.cost.deuterium * n),
    defenceBuilding: null,
    defencesQueued: 0,
    defenceCompletesAt: null,
  });
}

export function queueShip(world: SimWorld, id: string, count: number, at: number): SimWorld {
  if (count < 1) throw new Error("Build at least one.");
  if (count > UNIT_QUEUE_CAP) throw new Error("Yard queue holds at most 999.");
  const caught = catchUpWorld(world, at);
  const hull = shipSpec(id);
  if (!hull) throw new Error("Unknown hull.");
  const planet = planetById(caught, caught.empire.homePlanetId);
  const blocked = unmetShipBuild(
    hull,
    planet.shipyard,
    (research) => researchLevel(caught.empire, research),
  )[0];
  if (blocked) throw new Error(`Needs ${blocked.name} ${blocked.level}.`);
  const queued = planet.shipsQueued ?? 0;
  const busy = planet.shipBuilding || "small_cargo";
  if (queued > 0 && busy !== id) throw new Error("Shipyard occupied.");
  if (queued + count > UNIT_QUEUE_CAP) throw new Error("Yard queue holds at most 999.");
  const ore = hull.cost.ore * count;
  const crystal = hull.cost.crystal * count;
  const deuterium = hull.cost.deuterium * count;
  if (planet.ore < ore || planet.crystal < crystal || planet.deuterium < deuterium) {
    throw new Error("Not enough resources.");
  }
  const startsNow = queued === 0;
  return mirrorSelectedYard(
    replacePlanet(caught, {
      ...planet,
      ore: planet.ore - ore,
      crystal: planet.crystal - crystal,
      deuterium: planet.deuterium - deuterium,
      shipBuilding: id,
      shipsQueued: queued + count,
      shipCompletesAt: startsNow ? at + planetUnitSeconds(planet, id) * 1000 : planet.shipCompletesAt,
    }),
  );
}

export function queueRaiders(world: SimWorld, count: number, at: number): SimWorld {
  return queueShip(world, "small_cargo", count, at);
}

export function sendAttack(
  world: SimWorld,
  destPlanetId: number,
  ships: Record<string, number>,
  at: number,
  speedPercent = 100,
): SimWorld {
  const speed = normalizeAttackSpeed(speedPercent);
  const fleetShips = cleanFleet(ships);
  const total = Object.values(fleetShips).reduce((sum, n) => sum + n, 0);
  if (total < 1) throw new Error("Send at least one ship.");
  for (const id of Object.keys(fleetShips)) {
    if (hullSpeed(id) <= 0) throw new Error("That hull cannot fly.");
  }
  const caught = catchUpWorld(world, at);
  const origin = planetById(caught, caught.empire.homePlanetId);
  const dest = planetById(caught, destPlanetId);
  if (dest.slot === EXPEDITION_SLOT) throw new Error("Outer space cannot be attacked.");
  if (dest.id === origin.id || dest.ownerId === caught.empire.userId) {
    throw new Error("Cannot attack your own planet.");
  }
  const docked: Record<string, number> = { ...caught.empire.ships, small_cargo: caught.empire.raiders };
  for (const [id, n] of Object.entries(fleetShips)) {
    if ((docked[id] ?? 0) < n) throw new Error("Not enough ships.");
  }
  if (dest.ownerId) {
    const since = at - BASH_WINDOW_MS;
    const recent = caught.fleets.filter(
      (fleet) =>
        fleet.ownerId === caught.empire.userId &&
        fleet.destPlanetId === dest.id &&
        (fleet.mission === "attack" || fleet.mission === "return") &&
        (fleet.launchedAt ?? 0) > since,
    ).length;
    const counter = caught.fleets.some(
      (fleet) =>
        fleet.ownerId === dest.ownerId &&
        fleet.destPlanetId === origin.id &&
        (fleet.mission === "attack" || fleet.mission === "return") &&
        (fleet.launchedAt ?? 0) > since,
    );
    if (recent >= BASH_LIMIT && !counter) {
      throw new Error("Bash protection: that planet was already attacked 6 times in 24 hours.");
    }
  }
  const fromGalaxy = origin.galaxy ?? 1;
  const toGalaxy = dest.galaxy ?? 1;
  const slowest = slowestHullSpeed(
    fleetShips,
    caught.empire.impulseDrive,
    caught.empire.hyperspaceDrive,
    caught.empire.propulsionLevel,
  );
  const duration = attackFlightSeconds(
    origin.system,
    origin.slot,
    dest.system,
    dest.slot,
    caught.empire.propulsionLevel,
    fromGalaxy,
    toGalaxy,
    slowest,
    speed,
  );
  const fuel = attackFuel(
    fleetShips,
    fromGalaxy,
    origin.system,
    origin.slot,
    toGalaxy,
    dest.system,
    dest.slot,
    caught.empire.impulseDrive,
    speed,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  let nextShips = caught.empire.ships;
  for (const [id, n] of Object.entries(fleetShips)) nextShips = bumpShip(nextShips, id, -n);
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: dest.id,
    destGalaxy: dest.galaxy,
    destSystem: dest.system,
    destSlot: dest.slot,
    raiders: fleetShips.small_cargo ?? 0,
    composition: fleetShips,
    flightSeconds: duration,
    mission: "attack",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      raiders: caught.empire.raiders - (fleetShips.small_cargo ?? 0),
      ships: nextShips,
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function sendIpm(world: SimWorld, destPlanetId: number, count: number, at: number): SimWorld {
  const missiles = Math.floor(count);
  if (missiles < 1) throw new Error("Launch at least one interplanetary missile.");
  const caught = catchUpWorld(world, at);
  const origin = planetById(caught, caught.empire.homePlanetId);
  const dest = planetById(caught, destPlanetId);
  if (dest.id === origin.id || dest.ownerId === caught.empire.userId) {
    throw new Error("Cannot strike your own planet.");
  }
  if ((dest.galaxy ?? 1) !== (origin.galaxy ?? 1)) {
    throw new Error("Interplanetary missiles stay in this galaxy.");
  }
  const range = ipmRangeSystems(caught.empire.impulseDrive);
  const systems = ipmSystemDistance(origin.system, dest.system);
  if (systems > range) {
    throw new Error(`Impulse drive range is ${range} system${range === 1 ? "" : "s"}.`);
  }
  if (origin.interplanetaryMissile < missiles) throw new Error("Not enough interplanetary missiles.");
  const duration = ipmFlightSeconds(
    origin.system,
    dest.system,
    normalizeEconomySpeed(caught.empire.economySpeed),
  );
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: dest.id,
    destGalaxy: dest.galaxy,
    destSystem: dest.system,
    destSlot: dest.slot,
    raiders: missiles,
    composition: { interplanetary_missile: missiles },
    flightSeconds: duration,
    mission: "missile",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, interplanetaryMissile: origin.interplanetaryMissile - missiles }),
    fleets: [...caught.fleets, fleet],
  };
}

export function sendDeploy(
  world: SimWorld,
  galaxy: number,
  system: number,
  slot: number,
  ships: Record<string, number>,
  cargo: { ore: number; crystal: number; deuterium: number },
  speedPercent: number,
  at: number,
): SimWorld {
  const speed = normalizeAttackSpeed(speedPercent);
  const fleetShips = cleanFleet(ships);
  const total = Object.values(fleetShips).reduce((sum, n) => sum + n, 0);
  if (total < 1) throw new Error("Send at least one ship.");
  for (const id of Object.keys(fleetShips)) {
    if (hullSpeed(id) <= 0) throw new Error("That hull cannot fly.");
  }
  const caught = catchUpWorld(world, at);
  const origin = planetById(caught, caught.empire.homePlanetId);
  const dest = caught.planets.find(
    (planet) => (planet.galaxy ?? 1) === galaxy && planet.system === system && planet.slot === slot,
  );
  if (!dest || dest.ownerId !== caught.empire.userId) throw new Error("Deploy only among your own planets.");
  if (dest.id === origin.id) throw new Error("That is the planet you are sending from.");
  const docked: Record<string, number> = { ...caught.empire.ships, small_cargo: caught.empire.raiders };
  for (const [id, n] of Object.entries(fleetShips)) {
    if ((docked[id] ?? 0) < n) throw new Error("Not enough ships.");
  }
  const capacity = Object.entries(fleetShips).reduce((sum, [id, n]) => {
    const spec = shipSpec(id);
    return sum + n * (spec?.cargo ?? 0);
  }, 0);
  const loadOre = Math.max(0, Math.floor(cargo.ore || 0));
  const loadCrystal = Math.max(0, Math.floor(cargo.crystal || 0));
  const loadDeut = Math.max(0, Math.floor(cargo.deuterium || 0));
  if (loadOre + loadCrystal + loadDeut > capacity) throw new Error("Not enough cargo space.");
  const fromGalaxy = origin.galaxy ?? 1;
  const toGalaxy = dest.galaxy ?? 1;
  const slowest = slowestHullSpeed(
    fleetShips,
    caught.empire.impulseDrive,
    caught.empire.hyperspaceDrive,
    caught.empire.propulsionLevel,
  );
  const duration = attackFlightSeconds(
    origin.system,
    origin.slot,
    dest.system,
    dest.slot,
    caught.empire.propulsionLevel,
    fromGalaxy,
    toGalaxy,
    slowest,
    speed,
  );
  const fuel = deployFuel(
    fleetShips,
    fromGalaxy,
    origin.system,
    origin.slot,
    toGalaxy,
    dest.system,
    dest.slot,
    caught.empire.impulseDrive,
    speed,
  );
  if (origin.ore < loadOre || origin.crystal < loadCrystal || origin.deuterium < loadDeut + fuel) {
    throw new Error("Not enough resources.");
  }
  let nextShips = caught.empire.ships;
  for (const [id, n] of Object.entries(fleetShips)) nextShips = bumpShip(nextShips, id, -n);
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: dest.id,
    destGalaxy: dest.galaxy,
    destSystem: dest.system,
    destSlot: dest.slot,
    raiders: fleetShips.small_cargo ?? 0,
    composition: fleetShips,
    flightSeconds: duration,
    mission: "deploy",
    arrivesAt: at + duration * 1000,
    cargoOre: loadOre,
    cargoCrystal: loadCrystal,
    cargoDeuterium: loadDeut,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  let next = replacePlanet(caught, {
    ...origin,
    ore: origin.ore - loadOre,
    crystal: origin.crystal - loadCrystal,
    deuterium: origin.deuterium - loadDeut - fuel,
    ships: nextShips,
  });
  next = {
    ...next,
    empire: {
      ...next.empire,
      raiders: nextShips.small_cargo ?? 0,
      ships: nextShips,
    },
    fleets: [...next.fleets, fleet],
  };
  return next;
}

export function sendRaid(world: SimWorld, destPlanetId: number, ships: number, at: number): SimWorld {
  if (ships < 1) throw new Error("Send at least one small cargo.");
  return sendAttack(world, destPlanetId, { small_cargo: ships }, at, 100);
}

export function sendColonize(
  world: SimWorld,
  galaxy: number,
  system: number,
  slot: number,
  ships: number,
  at: number,
): SimWorld {
  if (ships < 1) throw new Error("Send at least one colony ship.");
  if (slot === EXPEDITION_SLOT) throw new Error("Outer space cannot be colonized.");
  const caught = catchUpWorld(world, at);
  if (caught.empire.astrophysics < 1) throw new Error("Needs Astronomy 1.");
  if (!canColonizeSlot(slot, caught.empire.astrophysics)) {
    const range = colonizeSlotRange(caught.empire.astrophysics);
    throw new Error(`Astronomy only allows slots ${range.min}–${range.max}.`);
  }
  const docked = caught.empire.ships.colony_ship ?? 0;
  if (docked < ships) throw new Error("Not enough colony ships.");
  if (planetAtCoords(caught, galaxy, system, slot)) throw new Error("That slot is already occupied.");
  const reserved = ownedPlanetCount(caught) + inFlightColonizeCount(caught);
  if (reserved >= maxPlanets(caught.empire.astrophysics)) {
    throw new Error("No free colony slots. Research more Astronomy.");
  }
  const origin = planetById(caught, caught.empire.homePlanetId);
  const slowest = hullSpeed("colony_ship", caught.empire.impulseDrive, caught.empire.hyperspaceDrive, caught.empire.propulsionLevel);
  const duration = attackFlightSeconds(
    origin.system,
    origin.slot,
    system,
    slot,
    caught.empire.propulsionLevel,
    origin.galaxy ?? 1,
    galaxy,
    slowest,
    100,
  );
  const fuel = attackFuel(
    { colony_ship: ships },
    origin.galaxy ?? 1,
    origin.system,
    origin.slot,
    galaxy,
    system,
    slot,
    caught.empire.impulseDrive,
    100,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: null,
    destGalaxy: galaxy,
    destSystem: system,
    destSlot: slot,
    raiders: 0,
    composition: { colony_ship: ships },
    flightSeconds: duration,
    mission: "colonize",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      ships: bumpShip(caught.empire.ships, "colony_ship", -ships),
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function selectPlanet(world: SimWorld, planetId: number): SimWorld {
  const planet = planetById(world, planetId);
  if (planet.ownerId !== world.empire.userId) throw new Error("That is not your planet.");
  if (planet.id === world.empire.homePlanetId) return mirrorSelectedYard(world);
  const old = planetById(world, world.empire.homePlanetId);
  let next = replacePlanet(world, { ...old, ships: { ...world.empire.ships } });
  const incoming = planetById(next, planet.id).ships ?? {};
  next = {
    ...next,
    empire: {
      ...next.empire,
      homePlanetId: planet.id,
      ships: { ...incoming },
      raiders: incoming.small_cargo ?? 0,
    },
  };
  return mirrorSelectedYard(next);
}

export function sendMine(
  world: SimWorld,
  galaxy: number,
  system: number,
  beltSlot: number,
  barges: number,
  at: number,
): SimWorld {
  if (barges < 1) throw new Error("Send at least one mining barge.");
  if (!isAsteroidBeltSlot(beltSlot)) throw new Error("No asteroid belt at that coordinate.");
  const caught = catchUpWorld(world, at);
  const belt = (caught.belts ?? []).find(
    (row) => row.galaxy === galaxy && row.system === system && row.beltSlot === beltSlot,
  );
  if (!belt) throw new Error("No asteroid belt at that coordinate.");
  const docked = caught.empire.ships.mining_barge ?? 0;
  if (docked < barges) throw new Error("Not enough mining barges.");
  const origin = planetById(caught, caught.empire.homePlanetId);
  const destSlot = belt.afterSlot;
  const slowest = hullSpeed(
    "mining_barge",
    caught.empire.impulseDrive,
    caught.empire.hyperspaceDrive,
    caught.empire.propulsionLevel,
  );
  const duration = attackFlightSeconds(
    origin.system,
    origin.slot,
    system,
    destSlot,
    caught.empire.propulsionLevel,
    origin.galaxy ?? 1,
    galaxy,
    slowest,
    100,
  );
  const fuel = attackFuel(
    { mining_barge: barges },
    origin.galaxy ?? 1,
    origin.system,
    origin.slot,
    galaxy,
    system,
    destSlot,
    caught.empire.impulseDrive,
    100,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: null,
    destGalaxy: galaxy,
    destSystem: system,
    destSlot: beltSlot,
    raiders: barges,
    composition: { mining_barge: barges },
    flightSeconds: duration,
    mission: "mine",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      ships: bumpShip(caught.empire.ships, "mining_barge", -barges),
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function sendHarvest(
  world: SimWorld,
  galaxy: number,
  system: number,
  slot: number,
  recyclers: number,
  at: number,
): SimWorld {
  if (recyclers < 1) throw new Error("Send at least one recycler.");
  if (slot === EXPEDITION_SLOT) throw new Error("Outer space has no debris field.");
  const caught = catchUpWorld(world, at);
  const docked = caught.empire.ships.recycler ?? 0;
  if (docked < recyclers) throw new Error("Not enough recyclers.");
  const origin = planetById(caught, caught.empire.homePlanetId);
  const destGalaxy = galaxy;
  const destSystem = system;
  const destSlot = slot;
  const dest = planetAtCoords(caught, destGalaxy, destSystem, destSlot);
  const slowest = hullSpeed("recycler", caught.empire.impulseDrive, caught.empire.hyperspaceDrive, caught.empire.propulsionLevel);
  const duration = attackFlightSeconds(
    origin.system,
    origin.slot,
    destSystem,
    destSlot,
    caught.empire.propulsionLevel,
    origin.galaxy ?? 1,
    destGalaxy,
    slowest,
    100,
  );
  const fuel = attackFuel(
    { recycler: recyclers },
    origin.galaxy ?? 1,
    origin.system,
    origin.slot,
    destGalaxy,
    destSystem,
    destSlot,
    caught.empire.impulseDrive,
    100,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: dest?.id ?? null,
    destGalaxy,
    destSystem,
    destSlot,
    raiders: 0,
    composition: { recycler: recyclers },
    flightSeconds: duration,
    mission: "harvest",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      ships: bumpShip(caught.empire.ships, "recycler", -recyclers),
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function sendSpy(world: SimWorld, destPlanetId: number, probes: number, at: number): SimWorld {
  if (probes < 1) throw new Error("Send at least one probe.");
  const caught = catchUpWorld(world, at);
  const docked = caught.empire.ships.espionage_probe ?? 0;
  if (docked < probes) throw new Error("Not enough espionage probes.");
  if (researchLevel(caught.empire, "espionage_tech") < 2) throw new Error("Needs Espionage technology 2.");
  const origin = planetById(caught, caught.empire.homePlanetId);
  const dest = planetById(caught, destPlanetId);
  if (dest.id === origin.id) throw new Error("Cannot spy on your own planet.");
  const duration = flightSeconds(
    origin.system,
    origin.slot,
    dest.system,
    dest.slot,
    caught.empire.propulsionLevel,
    origin.galaxy ?? 0,
    dest.galaxy ?? 0,
    hullSpeed("espionage_probe", 0, 0, caught.empire.propulsionLevel),
  );
  const fuel = fleetFuelRoundTrip(
    probes,
    origin.galaxy ?? 1,
    origin.system,
    origin.slot,
    dest.galaxy ?? 1,
    dest.system,
    dest.slot,
    "espionage_probe",
    caught.empire.impulseDrive,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: dest.id,
    destGalaxy: dest.galaxy,
    destSystem: dest.system,
    destSlot: dest.slot,
    raiders: probes,
    mission: "espionage",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      ships: bumpShip(caught.empire.ships, "espionage_probe", -probes),
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function sendExpedition(
  world: SimWorld,
  galaxy: number,
  system: number,
  ships: number,
  at: number,
): SimWorld {
  if (ships < 1) throw new Error("Send at least one small cargo.");
  const caught = catchUpWorld(world, at);
  if (caught.empire.astrophysics < 1) throw new Error("Needs Astronomy 1.");
  const cap = expeditionFleetCap(caught.empire.astrophysics);
  const active = caught.fleets.filter(
    (fleet) =>
      fleet.status === "en_route" &&
      (fleet.mission === "expedition" ||
        fleet.mission === "expedition_hold" ||
        fleet.mission === "expedition_return"),
  ).length;
  if (active >= cap) throw new Error("No free expedition slots.");
  if (caught.empire.raiders < ships) throw new Error("Not enough small cargo.");
  const origin = planetById(caught, caught.empire.homePlanetId);
  const duration = expeditionFlightSeconds(
    origin.system,
    origin.slot,
    system,
    EXPEDITION_SLOT,
    caught.empire.propulsionLevel,
    origin.galaxy ?? 0,
    galaxy,
    caught.empire.impulseDrive,
    caught.empire.hyperspaceDrive,
  );
  const fuel = fleetFuelRoundTrip(
    ships,
    origin.galaxy ?? 1,
    origin.system,
    origin.slot,
    galaxy,
    system,
    EXPEDITION_SLOT,
    "small_cargo",
    caught.empire.impulseDrive,
  );
  if (origin.deuterium < fuel) throw new Error("Not enough resources.");
  const fleet: SimFleet = {
    id: Math.max(0, ...caught.fleets.map((f) => f.id)) + 1,
    ownerId: caught.empire.userId,
    originPlanetId: origin.id,
    destPlanetId: null,
    destGalaxy: galaxy,
    destSystem: system,
    destSlot: EXPEDITION_SLOT,
    raiders: ships,
    mission: "expedition",
    arrivesAt: at + duration * 1000,
    cargoOre: 0,
    cargoCrystal: 0,
    cargoDeuterium: 0,
    launchedAt: at,
    status: "en_route",
    report: null,
  };
  return {
    ...replacePlanet(caught, { ...origin, deuterium: origin.deuterium - fuel }),
    empire: {
      ...caught.empire,
      raiders: caught.empire.raiders - ships,
      ships: bumpShip(caught.empire.ships, "small_cargo", -ships),
    },
    fleets: [...caught.fleets, fleet],
  };
}

export function livePlanet(planet: SimPlanet, at: number) {
  const preview = catchUpPlanet(planet, at);
  const tempMax = preview.tempMax ?? 30;
  const orePct = normalizeMinePct(preview.oreMinePct) / 100;
  const crystalPct = normalizeMinePct(preview.crystalMinePct) / 100;
  const deutPct = normalizeMinePct(preview.deuteriumExtractorPct) / 100;
  const flareMul = preview.stellarMineMultiplier ?? 1;
  const synth = deuteriumProductionPerHour(preview.deuteriumExtractor, tempMax, preview.tempMin) * deutPct * flareMul;
  const burn = fusionDeuteriumBurnPerHour(preview.fusionReactor);
  const withFusion = planetEnergy(preview);
  const fusionLive =
    preview.fusionReactor <= 0 || preview.deuterium > 0 || synth * withFusion.factor >= burn;
  const energy = fusionLive ? withFusion : planetEnergy(preview, 0);
  const factor = energy.factor;
  const mineDrainNow =
    Math.floor(mineEnergyDrain(preview.oreMine) * orePct) +
    Math.floor(mineEnergyDrain(preview.crystalMine) * crystalPct) +
    Math.floor(deutEnergyDrain(preview.deuteriumExtractor) * deutPct);
  const bonus = crawlerProductionBonus(
    workingCrawlers(
      preview.crawlers ?? 0,
      preview.oreMine,
      preview.crystalMine,
      preview.deuteriumExtractor,
      energy.output,
      mineDrainNow,
    ),
  );
  const speed = preview.economySpeed ?? 1;
  return {
    ...preview,
    energy,
    orePerHour: mineProductionPerHour(preview.oreMine) * orePct * flareMul * factor * bonus * speed,
    crystalPerHour: crystalProductionPerHour(preview.crystalMine) * crystalPct * flareMul * factor * bonus * speed,
    deuteriumPerHour: (synth * factor * bonus - (fusionLive ? burn : 0)) * speed,
    oreCap: storageCap(preview.oreStorage),
    crystalCap: storageCap(preview.crystalStorage),
    deuteriumCap: storageCap(preview.deuteriumStorage),
  };
}

export function fillResources(world: SimWorld, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  return replacePlanet(caught, {
    ...planet,
    ore: storageCap(planet.oreStorage),
    crystal: storageCap(planet.crystalStorage),
    deuterium: storageCap(planet.deuteriumStorage),
    lastHarvestedAt: at,
  });
}

const DEBUG_FLEET_COUNTS: Record<string, number> = Object.fromEntries(
  SHIPS.map((ship) => [
    ship.id,
    ship.id === "espionage_probe" ? 50 : ship.id === "colony_ship" ? 10 : ship.id === "deathstar" ? 1 : 20,
  ]),
);

export function grantDebugFleet(world: SimWorld, at: number): SimWorld {
  const caught = catchUpWorld(world, at);
  const planet = planetById(caught, caught.empire.homePlanetId);
  return replacePlanet(
    {
      ...caught,
      empire: {
        ...caught.empire,
        ships: { ...DEBUG_FLEET_COUNTS },
        raiders: DEBUG_FLEET_COUNTS.small_cargo,
        propulsionLevel: Math.max(caught.empire.propulsionLevel, 6),
        energyTech: Math.max(caught.empire.energyTech, 1),
        impulseDrive: Math.max(caught.empire.impulseDrive, 5),
        espionageTech: Math.max(caught.empire.espionageTech, 2),
        astrophysics: Math.max(caught.empire.astrophysics, 1),
        shieldingTech: Math.max(caught.empire.shieldingTech, 2),
      },
    },
    {
      ...planet,
      deuterium: Math.max(planet.deuterium, Math.min(storageCap(planet.deuteriumStorage), 50000)),
    },
  );
}

export { BUILDINGS };
