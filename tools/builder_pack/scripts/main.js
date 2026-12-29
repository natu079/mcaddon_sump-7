import {
  BlockVolume,
  CommandPermissionLevel,
  CustomCommandStatus,
  system,
  world,
} from "@minecraft/server";

const DIM = "minecraft:overworld";
const OW = "minecraft:overworld";
let building = false;

const ROOMS = {
  hub: [-6, -6, 6, 6],
  west_corr: [-18, -2, -7, 2],
  pump: [-34, -8, -19, 8],
  east_corr: [7, -2, 18, 2],
  archive: [19, -8, 34, 8],
  north_corr: [-2, -24, 2, -7],
  cold: [-12, -40, 12, -25],
  south_corr: [-2, 7, 2, 18],
  elevator: [-8, 19, 8, 31],
};

const GATES = [
  { from: { x: 19, y: 101, z: -2 }, to: { x: 19, y: 105, z: 2 }, block: "minecraft:iron_bars" },
  { from: { x: -2, y: 101, z: -25 }, to: { x: 2, y: 105, z: -25 }, block: "minecraft:iron_bars" },
  { from: { x: -2, y: 101, z: 19 }, to: { x: 2, y: 105, z: 19 }, block: "minecraft:iron_bars" },
];

const BREAKERS = [
  [-27, 102, -9],
  [27, 102, 9],
  [-8, 102, -41],
];
const LOCK = [18, 102, -3];
const FINAL_SWITCH = [0, 102, 32];
const NOTES = [
  [4, 102, 7],
  [-23, 102, -9],
  [24, 102, 9],
  [-4, 102, -41],
];
const LOCKERS = [
  [-5, 101, 5],
  [-33, 101, 7],
  [33, 101, 7],
  [11, 101, -39],
  [-7, 101, 29],
];

const NOTES_DATA = {
  intro: {
    title: "第七排水槽 調査記録",
    body:
      "排水ポンプが停止し、水位が上がっている。\n3つのブレーカーを復旧し、南のエレベーターから脱出しろ。\n\n・西: ポンプ室\n・東: 資料室（暗証番号が必要）\n・北: 冷凍倉庫\n\n※光を嫌う「何か」がいる。ロッカーに隠れればやり過ごせる。",
  },
  pump: {
    title: "ポンプ室のメモ",
    body:
      "資料室のロックは 0421。\nブレーカーAを入れた。次は東だ。\n\n奥の冷凍倉庫へ続くシャッターは、2つ目のブレーカーで解除されるらしい。",
  },
  archive: {
    title: "資料室の記録",
    body:
      "冷凍倉庫のブレーカーCを入れると、南のエレベーターが起動する。\n奴は光に集まる。ライトを消してロッカーに隠れろ。",
  },
  cold: {
    title: "冷凍倉庫のメモ",
    body: "ブレーカーC復旧。\n南のエレベーターへ急げ。\n\nあと少しだ。",
  },
};

const PATROL = [
  [-12, 101, 0],
  [-26, 101, 0],
  [-12, 101, 0],
  [0, 101, 0],
  [12, 101, 0],
  [0, 101, 0],
  [0, 101, -14],
  [0, 101, 0],
  [0, 101, 12],
  [0, 101, 0],
].map(([x, y, z]) => ({ x, y, z, dimension: OW }));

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

function setWorld(key, value) {
  world.setDynamicProperty(key, value);
}

async function build() {
  if (building) return "already building";
  building = true;
  const dim = world.getDimension(DIM);
  const log = (m) => console.log(`[sump7-builder] ${m}`);
  try {
    log("start");
    // Solid deepslate core, split into strips to stay within fill limits.
    for (let x = -37; x <= 37; x += 10) {
      fill(dim, x, 99, -43, Math.min(37, x + 9), 108, 33, "minecraft:deepslate");
      await wait(1);
    }
    log("solid core done");

    // Carve interior spaces.
    for (const [x1, z1, x2, z2] of Object.values(ROOMS)) {
      fill(dim, x1, 101, z1, x2, 105, z2, "minecraft:air");
    }
    await wait(1);
    log("rooms carved");

    // Floors and ceiling trim.
    for (const [name, [x1, z1, x2, z2]] of Object.entries(ROOMS)) {
      const floor =
        name === "cold"
          ? "minecraft:polished_blackstone"
          : name.includes("corr")
            ? "minecraft:deepslate_tiles"
            : "minecraft:polished_deepslate";
      fill(dim, x1, 100, z1, x2, 100, z2, floor);
    }
    await wait(1);
    log("floors done");

    // Wall trims and small pipes.
    fill(dim, -6, 100, -6, 6, 100, -6, "minecraft:deepslate_tiles");
    // Pipes along wall tops.
    fill(dim, -33, 105, -8, -20, 105, -8, "minecraft:copper_block");
    fill(dim, -33, 105, 8, -20, 105, 8, "minecraft:oxidized_copper");
    fill(dim, 20, 105, 8, 33, 105, 8, "minecraft:copper_block");
    fill(dim, -11, 105, -40, 11, 105, -40, "minecraft:oxidized_copper");
    fill(dim, -7, 105, 31, 7, 105, 31, "minecraft:copper_block");
    // Corridor ribs.
    for (const x of [-16, -10, 10, 16]) {
      fill(dim, x, 100, -2, x, 100, 2, "minecraft:deepslate_tiles");
      set(dim, x, 102, -2, "minecraft:deepslate_tiles");
      set(dim, x, 102, 2, "minecraft:deepslate_tiles");
    }
    for (const z of [-22, -17, -12, 10, 14, 24, 28]) {
      fill(dim, -2, 100, z, 2, 100, z, "minecraft:deepslate_tiles");
    }
    await wait(1);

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
        gate.block
      );
    }

    // Breakers, lock, final switch.
    for (const [x, y, z] of BREAKERS) set(dim, x, y, z, "escape_kit:switch_off");
    set(dim, LOCK[0], LOCK[1], LOCK[2], "escape_kit:code_lock");
    set(dim, FINAL_SWITCH[0], FINAL_SWITCH[1], FINAL_SWITCH[2], "escape_kit:switch_off");
    // Notes on walls.
    for (const [x, y, z] of NOTES) set(dim, x, y, z, "escape_kit:note_block");
    // Hiding lockers.
    for (const [x, y, z] of LOCKERS) set(dim, x, y, z, "horror_kit:hiding_locker");
    // Final switch block visible marker: redstone lamp beside it? use a soul lantern on wall? skip.
    await wait(1);

    // Dim lights.
    const lights = [
      [5, 101, -5],
      [-32, 101, -6],
      [32, 101, -6],
      [-10, 101, -27],
      [10, 101, -38],
      [6, 101, 29],
      [1, 101, -15],
      [10, 101, 1],
      [-10, 101, -1],
      [1, 101, 15],
    ];
    for (const [x, y, z] of lights) set(dim, x, y, z, "minecraft:soul_lantern");
    // Crates / barrels / small props.
    const props = [
      [-33, 101, -6, "minecraft:barrel"],
      [-32, 101, -6, "minecraft:barrel"],
      [33, 101, -6, "minecraft:barrel"],
      [32, 101, -6, "minecraft:barrel"],
      [-11, 101, -38, "minecraft:barrel"],
      [10, 101, -27, "minecraft:barrel"],
      [7, 101, 30, "minecraft:barrel"],
    ];
    for (const [x, y, z, b] of props) set(dim, x, y, z, b);
    // Puddles.
    for (const [x, z] of [[-12, 1], [-13, 1], [9, -1], [10, -1], [0, -18], [1, -18], [25, -3], [26, -3]]) {
      set(dim, x, 100, z, "minecraft:light_blue_stained_glass");
    }
    // Wall details: iron bars vents.
    for (const [x, y, z] of [[-6, 104, -6], [6, 104, -6], [-34, 104, 0], [34, 104, 0], [-12, 104, -40], [12, 104, -40]]) {
      set(dim, x, y, z, "minecraft:iron_bars");
    }
    await wait(1);

    // World state / kit configuration.
    setWorld("horror_kit:patrol", JSON.stringify(PATROL));
    setWorld("horror_kit:hunt_active", false);
    setWorld("horror_kit:autogive", true);
    setWorld("horror_kit:drain_seconds", 420);
    setWorld("horror_kit:last_caught", undefined);
    setWorld("escape_kit:goal", "ブレーカーを復旧する (0/3)");
    setWorld("escape_kit:timer_end", undefined);
    setWorld("escape_kit:result", undefined);
    setWorld("escape_kit:last_switch", undefined);
    setWorld("escape_kit:last_unlock", undefined);
    setWorld("escape_kit:lock_codes", JSON.stringify({ [`${OW}|${LOCK[0]},${LOCK[1]},${LOCK[2]}`]: "0421" }));
    setWorld("escape_kit:notes", JSON.stringify(NOTES_DATA));
    setWorld(
      "escape_kit:note_bind",
      JSON.stringify({
        [`${OW}|4,102,7`]: "intro",
        [`${OW}|-23,102,-9`]: "pump",
        [`${OW}|24,102,9`]: "archive",
        [`${OW}|-4,102,-41`]: "cold",
      })
    );
    setWorld("sump7:started", false);
    setWorld("sump7:hunt_started", false);
    setWorld("sump7:archive_open", false);
    setWorld("sump7:north_open", false);
    setWorld("sump7:exit_open", false);
    setWorld("sump7:escaped", false);
    setWorld("sump7:last_goal", "");

    // World spawn / rules via commands (best effort).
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
    (origin) => {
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
