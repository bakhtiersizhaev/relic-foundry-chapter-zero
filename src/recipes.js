export const SHARDS = [
  {
    id: "kinetic",
    name: "Kinetic Iron",
    short: "Kinetic",
    key: "1",
    color: "#e08d47",
    hex: 0xe08d47
  },
  {
    id: "arc",
    name: "Arc Magnet",
    short: "Arc",
    key: "2",
    color: "#54d3ff",
    hex: 0x54d3ff
  },
  {
    id: "solar",
    name: "Solar Prism",
    short: "Solar",
    key: "3",
    color: "#ffd15c",
    hex: 0xffd15c
  },
  {
    id: "frost",
    name: "Frost Aegis",
    short: "Frost",
    key: "4",
    color: "#88d8ff",
    hex: 0x88d8ff
  }
];

export const SHARD_MAP = Object.fromEntries(SHARDS.map((s) => [s.id, s]));

export function recipeKey(a, b) {
  return [a, b].sort().join("+");
}

export const RECIPES = {
  "kinetic+kinetic": {
    key: "kinetic+kinetic",
    name: "Titan Ram",
    role: "Heavy knockback shove",
    ability: "knockback",
    cost: 35,
    damage: 18,
    knockback: 18.5,
    range: 2.9,
    cooldown: 1.45,
    slow: 0,
    chains: 0,
    tint: 0xf09b52,
    accent: 0xffbe73,
    accessory: "ram",
    description: "Slams approaching raiders sideways and backward toward the open bridge edges for ring-out kills."
  },
  "arc+arc": {
    key: "arc+arc",
    name: "Storm Coil",
    role: "Magnetic slow tether",
    ability: "tether",
    cost: 40,
    damage: 11,
    knockback: 7.5,
    range: 3.9,
    cooldown: 1.0,
    slow: 0.48,
    chains: 2,
    tint: 0x59cfff,
    accent: 0x3ce6d8,
    accessory: "coils",
    description: "Latches twin magnetic tethers onto raiders, yanking them off-line and slowing their advance."
  },
  "solar+solar": {
    key: "solar+solar",
    name: "Helios Lance",
    role: "High-DPS prism beam",
    ability: "beam",
    cost: 45,
    damage: 29,
    knockback: 4.5,
    range: 4.7,
    cooldown: 1.1,
    slow: 0,
    chains: 1,
    tint: 0xffcf5a,
    accent: 0xfff0a8,
    accessory: "prism",
    description: "Fires concentrated golden solar beams straight down the bridge lane to melt armored raiders."
  },
  "frost+frost": {
    key: "frost+frost",
    name: "Glacier Bastion",
    role: "Deep freeze nova",
    ability: "frost",
    cost: 35,
    damage: 13,
    knockback: 6.5,
    range: 3.2,
    cooldown: 1.65,
    slow: 0.62,
    chains: 4,
    tint: 0x89d6ff,
    accent: 0xdff6ff,
    accessory: "shield",
    description: "Radiates a wide crystalline frost pulse that heavily chills every raider inside its tile radius."
  },
  "arc+kinetic": {
    key: "arc+kinetic",
    name: "Vortex Hammer",
    role: "Yank & lateral eject",
    ability: "vortex",
    cost: 45,
    damage: 20,
    knockback: 21.0,
    range: 3.4,
    cooldown: 1.6,
    slow: 0.3,
    chains: 2,
    tint: 0x8db8ff,
    accent: 0xffa657,
    accessory: "hammer",
    description: "Pulls raiders off-center with arc force then hammers them toward the nearest open chasm drop."
  },
  "kinetic+solar": {
    key: "kinetic+solar",
    name: "Flare Breaker",
    role: "Fiery charge knockback",
    ability: "flare",
    cost: 45,
    damage: 25,
    knockback: 14.5,
    range: 3.4,
    cooldown: 1.35,
    slow: 0,
    chains: 1,
    tint: 0xff9b40,
    accent: 0xffe478,
    accessory: "ram_prism",
    description: "Blasts a solar shockwave that punches heavy Void Brutes backward with high impact damage."
  },
  "frost+kinetic": {
    key: "frost+kinetic",
    name: "Rime Bulwark",
    role: "Chill + pushback guard",
    ability: "bulwark",
    cost: 40,
    damage: 16,
    knockback: 14.0,
    range: 3.0,
    cooldown: 1.45,
    slow: 0.45,
    chains: 2,
    tint: 0x8bbcd9,
    accent: 0xe69f5c,
    accessory: "shield_ram",
    description: "Combines heavy shield shoves with a frost wave so slowed raiders slide relentlessly back."
  },
  "arc+solar": {
    key: "arc+solar",
    name: "Prism Conduit",
    role: "Refracted chain beam",
    ability: "chain",
    cost: 50,
    damage: 21,
    knockback: 5.5,
    range: 4.5,
    cooldown: 1.15,
    slow: 0.22,
    chains: 3,
    tint: 0xffe073,
    accent: 0x45e8ff,
    accessory: "prism_coils",
    description: "Refracts searing arc-solar rays across up to three nearby Void Raiders at once."
  },
  "arc+frost": {
    key: "arc+frost",
    name: "Static Permafrost",
    role: "Cryo-magnetic snare",
    ability: "snare",
    cost: 45,
    damage: 14,
    knockback: 8.5,
    range: 3.8,
    cooldown: 1.25,
    slow: 0.68,
    chains: 3,
    tint: 0x62dce8,
    accent: 0xbff2ff,
    accessory: "coils_shield",
    description: "Locks entire packs in a snapping cryo-magnetic field, buying huge time for knockback rams."
  },
  "frost+solar": {
    key: "frost+solar",
    name: "Aurora Ward",
    role: "Thermal shock burst",
    ability: "aurora",
    cost: 45,
    damage: 24,
    knockback: 11.0,
    range: 3.6,
    cooldown: 1.5,
    slow: 0.4,
    chains: 3,
    tint: 0xffe0a3,
    accent: 0x77ecff,
    accessory: "halo",
    description: "Triggers a shimmering aurora shockwave alternating cold stagger and hot radial blast damage."
  }
};

export function getRecipe(shardA, shardB) {
  return RECIPES[recipeKey(shardA, shardB)] ?? RECIPES["kinetic+kinetic"];
}

export const ALL_RECIPES = Object.values(RECIPES);
