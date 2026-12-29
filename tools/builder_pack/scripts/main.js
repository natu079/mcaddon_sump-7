import {
  BlockVolume,
  CommandPermissionLevel,
  CustomCommandStatus,
  system,
  world,
} from "@minecraft/server";

const DIM = "minecraft:overworld";
let building = false;

// Each space is an inclusive rectangle carved from the solid deepslate core.
// height is the number of air blocks above the floor (floor is always y=100).
const SPACES = [
  { name: "hub", x1: -5, z1: -5, x2: 5, z2: 5, h: 5, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "pump", x1: -34, z1: -9, x2: -20, z2: 4, h: 5, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "archive", x1: 20, z1: -8, x2: 34, z2: 4, h: 5, wall: "sump7:rust_wall", ceil: "sump7:rust_wall" },
  { name: "cold", x1: -10, z1: -38, x2: 10, z2: -24, h: 5, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "elevator", x1: 1, z1: 22, x2: 15, z2: 34, h: 5, wall: "sump7:rust_wall", ceil: "sump7:rust_wall" },

  // West route (hub -> pump room), with a small dead-end alcove.
  { name: "west1", x1: -13, z1: -1, x2: -6, z2: 1, h: 4, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "westturn", x1: -16, z1: -6, x2: -13, z2: 1, h: 4, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "west2", x1: -19, z1: -6, x2: -17, z2: -4, h: 4, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "alcove", x1: -15, z1: 2, x2: -13, z2: 6, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },

  // North route (hub -> cold storage) and the pump maintenance loop ducts.
  { name: "north1", x1: -1, z1: -15, x2: 1, z2: -6, h: 4, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "north2", x1: -15, z1: -17, x2: 1, z2: -15, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "north3", x1: -9, z1: -24, x2: -7, z2: -18, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "ductA", x1: -29, z1: -22, x2: -27, z2: -9, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "ductB", x1: -29, z1: -22, x2: -13, z2: -20, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },
  { name: "ductC", x1: -15, z1: -22, x2: -13, z2: -15, h: 3, wall: "sump7:wet_wall", ceil: "sump7:wet_wall" },

  // East route (hub -> archive).
  { name: "east1", x1: 6, z1: -1, x2: 12, z2: 1, h: 4, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },
  { name: "east2", x1: 13, z1: -1, x2: 15, z2: 4, h: 3, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },
  { name: "east3", x1: 16, z1: 2, x2: 19, z2: 4, h: 3, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },

  // South route (hub -> elevator).
  { name: "south1", x1: -1, z1: 6, x2: 1, z2: 15, h: 4, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },
  { name: "south2", x1: -1, z1: 16, x2: 9, z2: 18, h: 3, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },
  { name: "south3", x1: 7, z1: 19, x2: 9, z2: 22, h: 3, wall: "sump7:rust_wall", ceil: "sump7:wet_wall" },

  // Elevator doorway and lift car behind the south wall.
  { name: "liftdoor", x1: 7, z1: 35, x2: 9, z2: 35, h: 3, wall: "sump7:rust_wall", ceil: "sump7:rust_wall" },
  { name: "lift", x1: 6, z1: 36, x2: 10, z2: 40, h: 4, wall: "sump7:rust_wall", ceil: "sump7:rust_wall" },
];

const GATES = [
  { from: { x: 19, y: 101, z: 2 }, to: { x: 19, y: 103, z: 4 } },
  { from: { x: -9, y: 101, z: -24 }, to: { x: -7, y: 105, z: -24 } },
  { from: { x: 7, y: 101, z: 22 }, to: { x: 9, y: 105, z: 22 } },
  { from: { x: 7, y: 101, z: 35 }, to: { x: 9, y: 103, z: 35 } },
];

const BREAKERS = [
  [-35, 102, 0],
  [27, 102, 5],
  [-4, 102, -39],
];
const LOCK = [17, 102, 1];
const FINAL_SWITCH = [5, 102, 35];
const NOTES = [
  { x: 4, y: 102, z: 6, id: "intro" },
  { x: -24, y: 102, z: 5, id: "pump" },
  { x: 30, y: 102, z: 5, id: "archive" },
  { x: 2, y: 102, z: -39, id: "cold" },
  { x: 22, y: 102, z: -9, id: "scribble" },
];

// Wall blocks are replaced by matching wall+spray-paint tiles.
const GRAFFITI = [
  { x: -4, y: 102, z: -6, block: "sump7:graffiti_seven" },
  { x: 2, y: 102, z: 6, block: "sump7:graffiti_arrow_left" },
  { x: -9, y: 102, z: 2, block: "sump7:graffiti_arrow_left" },
  { x: -11, y: 102, z: -2, block: "sump7:graffiti_run" },
  { x: -30, y: 102, z: 5, block: "sump7:graffiti_run" },
  { x: 2, y: 102, z: -10, block: "sump7:graffiti_seven" },
  { x: -6, y: 102, z: -18, block: "sump7:graffiti_run" },
  { x: -11, y: 102, z: -32, block: "sump7:graffiti_seven" },
  { x: 11, y: 102, z: -30, block: "sump7:graffiti_run" },
  { x: 10, y: 102, z: 2, block: "sump7:graffiti_arrow_right" },
  { x: 16, y: 102, z: 5, block: "sump7:graffiti_0421" },
  { x: 24, y: 102, z: -9, block: "sump7:graffiti_tally" },
  { x: 35, y: 102, z: -4, block: "sump7:graffiti_tally" },
  { x: -2, y: 102, z: 10, block: "sump7:graffiti_tally" },
  { x: 4, y: 102, z: 19, block: "sump7:graffiti_arrow_right" },
  { x: 16, y: 102, z: 28, block: "sump7:graffiti_arrow_up" },
  { x: 2, y: 102, z: 35, block: "sump7:graffiti_tally" },
  { x: 5, y: 102, z: 38, block: "sump7:graffiti_arrow_up" },
];

// Ceiling lamps: y = 101 + space height (replaces the ceiling block).
const LAMPS = [
  [0, 106, 0], [3, 106, 3],
  [-27, 106, -2], [-27, 106, -7],
  [27, 106, -1], [30, 106, 2],
  [-5, 106, -31], [5, 106, -31],
  [8, 106, 28], [8, 106, 32],
  [-10, 105, 0],
  [-18, 105, -5],
  [0, 105, -11],
  [9, 105, 0],
  [0, 105, 10],
  [-14, 104, 4],
  [-7, 104, -16],
  [-8, 104, -21],
  [-21, 104, -21],
  [14, 104, 2],
  [17, 104, 3],
  [4, 104, 17],
  [8, 104, 20],
  [8, 105, 38],
];

// Recessed glass water gauge in the hub north wall (x 2..4, z=-6 window, z=-7 shaft).
const WATER_WINDOW = { x1: 3, x2: 4, z: -6, y1: 101, y2: 104 };
const WATER_SHAFT = { x1: 3, x2: 4, z: -7, y1: 101, y2: 105 };

const PROPS = [
  [-4, 101, 4, "minecraft:barrel"],
  [-33, 101, 3, "minecraft:barrel"],
  [-32, 101, 3, "minecraft:barrel"],
  [33, 101, -7, "minecraft:barrel"],
  [33, 101, -6, "minecraft:barrel"],
  [-9, 101, -37, "minecraft:barrel"],
  [9, 101, -37, "minecraft:barrel"],
  [14, 101, 33, "minecraft:barrel"],
  [13, 101, 33, "minecraft:barrel"],
];

function wait(ticks) {
  return new Promise((resolve) => system.runTimeout(resolve, ticks));
}

function fill(dim, x1, y1, z1, x2, y2, z2, block) {
  const from = { x: Math.min(x1, x2), y: Math.min(y1, y2), z: Math.min(z1, z2) };
  const to = { x: Math.max(x1, x2), y: Math.max(y1, y2), z: Math.max(z1, z2) };
  dim.fillBlocks(new BlockVolume(from, to), block);
}

function set(dim, x, y, z, block) {
  try {
    dim.setBlockType({ x, y, z }, block);
  } catch (error) {
    console.warn(`[sump7-builder] set ${x},${y},${z} ${block}: ${String(error)}`);
  }
}

async function build() {
  if (building) return "already building";
  building = true;
  const dim = world.getDimension(DIM);
  const log = (m) => console.log(`[sump7-builder] ${m}`);
  try {
    log("start");
    const minX = Math.min(...SPACES.map((s) => s.x1)) - 3;
    const maxX = Math.max(...SPACES.map((s) => s.x2)) + 3;
    const minZ = Math.min(...SPACES.map((s) => s.z1)) - 3;
    const maxZ = Math.max(...SPACES.map((s) => s.z2)) + 3;
    log(`core bounds x ${minX}..${maxX} z ${minZ}..${maxZ}`);

    // Solid deepslate core, split into strips to stay within fill limits.
    for (let x = minX; x <= maxX; x += 10) {
      fill(dim, x, 99, minZ, Math.min(maxX, x + 9), 108, maxZ, "minecraft:deepslate");
      await wait(1);
    }
    log("solid core done");

    // Carve the rooms and corridors.
    for (const s of SPACES) {
      fill(dim, s.x1, 101, s.z1, s.x2, 100 + s.h, s.z2, "minecraft:air");
    }
    await wait(1);
    log("spaces carved");

    // Floor tiles.
    for (const s of SPACES) {
      fill(dim, s.x1, 100, s.z1, s.x2, 100, s.z2, "sump7:drain_tile");
    }
    await wait(1);
    log("floors done");

    const replaceIf = (x, y, z, from, to) => {
      try {
        if (dim.getBlock({ x, y, z })?.typeId === from) {
          dim.setBlockType({ x, y, z }, to);
        }
      } catch {
        // ignore
      }
    };

    for (const s of SPACES) {
      for (let y = 101; y <= 100 + s.h; y++) {
        for (let x = s.x1 - 1; x <= s.x2 + 1; x++) {
          replaceIf(x, y, s.z1 - 1, "minecraft:deepslate", s.wall);
          replaceIf(x, y, s.z2 + 1, "minecraft:deepslate", s.wall);
        }
        for (let z = s.z1; z <= s.z2; z++) {
          replaceIf(s.x1 - 1, y, z, "minecraft:deepslate", s.wall);
          replaceIf(s.x2 + 1, y, z, "minecraft:deepslate", s.wall);
        }
      }
      const ceilY = 101 + s.h;
      for (let x = s.x1 - 1; x <= s.x2 + 1; x++) {
        for (let z = s.z1 - 1; z <= s.z2 + 1; z++) {
          replaceIf(x, ceilY, z, "minecraft:deepslate", s.ceil);
        }
      }
      await wait(1);
    }
    log("wall lining done");

    // Water gauge: glass window in the hub wall + filled shaft behind it.
    for (let x = WATER_WINDOW.x1; x <= WATER_WINDOW.x2; x++) {
      for (let y = WATER_WINDOW.y1; y <= WATER_WINDOW.y2; y++) {
        set(dim, x, y, WATER_WINDOW.z, "minecraft:glass");
      }
    }
    for (let x = WATER_SHAFT.x1; x <= WATER_SHAFT.x2; x++) {
      for (let y = WATER_SHAFT.y1; y <= WATER_SHAFT.y2; y++) {
        set(dim, x, y, WATER_SHAFT.z, "minecraft:air");
      }
      set(dim, x, WATER_SHAFT.y1, WATER_SHAFT.z, "minecraft:water");
    }
    log("water gauge done");

    // Spray-paint graffiti on walls.
    for (const g of GRAFFITI) set(dim, g.x, g.y, g.z, g.block);

    // Overhead pipe runs (top row of rooms and selected corridors).
    fill(dim, -33, 105, -9, -21, 105, -9, "sump7:pipe");
    fill(dim, -33, 105, 4, -21, 105, 4, "sump7:pipe");
    fill(dim, 21, 105, -8, 33, 105, -8, "sump7:pipe");
    fill(dim, 21, 105, 4, 33, 105, 4, "sump7:pipe");
    fill(dim, -9, 105, -38, 9, 105, -38, "sump7:pipe");
    fill(dim, -9, 105, -25, 9, 105, -25, "sump7:pipe");
    fill(dim, 2, 105, 34, 14, 105, 34, "sump7:pipe");
    fill(dim, 15, 105, 23, 15, 105, 33, "sump7:pipe");
    // Narrow corridor pipes (thick sewer atmosphere).
    fill(dim, -12, 103, -1, -7, 103, -1, "sump7:pipe");
    fill(dim, -13, 103, -6, -13, 103, -2, "sump7:pipe");
    fill(dim, 1, 103, -14, 1, 103, -7, "sump7:pipe");
    fill(dim, 7, 103, -1, 11, 103, -1, "sump7:pipe");
    fill(dim, 2, 103, 16, 8, 103, 16, "sump7:pipe");
    fill(dim, -26, 103, -22, -16, 103, -22, "sump7:pipe");
    await wait(1);
    log("pipes done");

    // Gates (iron bars).
    for (const gate of GATES) {
      fill(
        dim,
        gate.from.x,
        gate.from.y,
        gate.from.z,
        gate.to.x,
        gate.to.y,
        gate.to.z,
        "minecraft:iron_bars"
      );
    }

    // Breakers, code lock and final switch.
    for (const [x, y, z] of BREAKERS) set(dim, x, y, z, "escape_kit:switch_off");
    set(dim, LOCK[0], LOCK[1], LOCK[2], "escape_kit:code_lock");
    set(dim, FINAL_SWITCH[0], FINAL_SWITCH[1], FINAL_SWITCH[2], "escape_kit:switch_off");

    // Notes.
    for (const n of NOTES) set(dim, n.x, n.y, n.z, "escape_kit:note_block");

    // Dim ceiling emergency lamps.
    for (const [x, y, z] of LAMPS) set(dim, x, y, z, "sump7:emergency_lamp");

    // Props and floor drains.
    for (const [x, y, z, block] of PROPS) set(dim, x, y, z, block);
    const grates = [
      [-12, 0], [-11, 0], [-8, 0], [8, 0], [10, 0],
      [-17, -5], [-18, -5],
      [0, -10], [-7, -16], [-8, -21], [-14, -18], [-14, -21], [-21, -21],
      [14, 1], [17, 3],
      [0, 11], [4, 17], [8, 20],
      [-27, 2], [27, -3], [-3, -31], [3, -31], [8, 28],
      [4, 3], [-5, -3],
    ];
    for (const [x, z] of grates) set(dim, x, 100, z, "sump7:drain_grate");
    await wait(1);

    // World rules.
    for (const cmd of [
      "gamerule doMobSpawning false",
      "gamerule doDaylightCycle false",
      "gamerule doWeatherCycle false",
      "gamerule keepInventory true",
      "gamerule commandBlockOutput false",
      "time set midnight",
      "weather clear",
      "setworldspawn 0 101 0",
    ]) {
      try {
        dim.runCommand(cmd);
      } catch (error) {
        console.warn(`[sump7-builder] command ${cmd}: ${String(error)}`);
      }
    }
    try {
      for (const mob of dim.getEntities({
        families: ["monster"],
        excludeTypes: ["horror_kit:stalker"],
      })) {
        mob.remove();
      }
    } catch {
      // no monsters present
    }
    log("DONE");
    return "built";
  } finally {
    building = false;
  }
}

system.beforeEvents.startup.subscribe((event) => {
  event.customCommandRegistry.registerCommand(
    {
      name: "sump7_build:build",
      description: "Build the SUMP 7 facility (dev only)",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    },
    () => {
      system.run(() => {
        build()
          .then((msg) => console.log(`[sump7-builder] result: ${msg}`))
          .catch((err) => console.error(`[sump7-builder] failed: ${String(err)}`));
      });
      return { status: CustomCommandStatus.Success };
    }
  );
});

world.afterEvents.worldLoad.subscribe(() => {
  console.log("[sump7-builder] loaded");
});
