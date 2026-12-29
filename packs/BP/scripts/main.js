import { BlockVolume, GameMode, ItemStack, world, system } from "@minecraft/server";

const DIMENSION = "minecraft:overworld";
const ENTRANCE = { x: 0.5, y: 101, z: 0.5 };
const TIMER_SECONDS = 20 * 60;

const BREAKERS = [
  { label: "ポンプ室", x: -27, y: 102, z: -9 },
  { label: "資料室", x: 27, y: 102, z: 9 },
  { label: "冷凍倉庫", x: -8, y: 102, z: -41 },
];
const ARCHIVE_LOCK = { x: 18, y: 102, z: -3 };
const FINAL_SWITCH = { x: 0, y: 102, z: 32 };

const GATES = {
  archive: { from: { x: 19, y: 101, z: -2 }, to: { x: 19, y: 105, z: 2 } },
  north: { from: { x: -2, y: 101, z: -25 }, to: { x: 2, y: 105, z: -25 } },
  exit: { from: { x: -2, y: 101, z: 19 }, to: { x: 2, y: 105, z: 19 } },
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
];

const NOTES = [
  {
    id: "intro",
    title: "第七排水槽調査記録",
    body:
      "排水ポンプが停止し、水位が上がっている。\n3つのブレーカーを復旧し、南のエレベーターから脱出しろ。\n\n・西: ポンプ室\n・東: 資料室（暗証番号が必要）\n・北: 冷凍倉庫\n\n※光を嫌う「何か」がいる。ライトを消してやり過ごせ。",
  },
  {
    id: "pump",
    title: "ポンプ室のメモ",
    body:
      "資料室のロックは 0421。\nブレーカーAを入れた。次は東だ。\n\n奥の冷凍倉庫へ続くシャッターは、2つ目のブレーカーで解除されるらしい。",
  },
  {
    id: "archive",
    title: "資料室の記録",
    body:
      "冷凍倉庫のブレーカーCを入れると、南のエレベーターが起動する。\n奴は光に集まる。ライトを消してやり過ごせ。",
  },
  {
    id: "cold",
    title: "冷凍倉庫のメモ",
    body: "ブレーカーC復旧。\n南のエレベーターへ急げ。\n\nあと少しだ。",
  },
];

const NOTE_BINDS = [
  { x: 4, y: 102, z: 7, id: "intro" },
  { x: -23, y: 102, z: -9, id: "pump" },
  { x: 24, y: 102, z: 9, id: "archive" },
  { x: -4, y: 102, z: -41, id: "cold" },
];

const DP = {
  STARTED: "sump7:started",
  HUNT_STARTED: "sump7:hunt_started",
  ARCHIVE_OPEN: "sump7:archive_open",
  NORTH_OPEN: "sump7:north_open",
  EXIT_OPEN: "sump7:exit_open",
  ESCAPED: "sump7:escaped",
};

let goalText = "";
let escaped = false;

function wd(key) {
  try {
    return world.getDynamicProperty(key);
  } catch {
    return undefined;
  }
}

function setWd(key, value) {
  try {
    world.setDynamicProperty(key, value);
  } catch {
    // ignore
  }
}

function getDim() {
  return world.getDimension(DIMENSION);
}

function run(cmd) {
  try {
    const res = getDim().runCommand(cmd);
    if ((res.successCount ?? 0) <= 0) {
      console.warn(`[sump7] command failed: ${cmd}`);
      return false;
    }
    return true;
  } catch (error) {
    console.warn(`[sump7] command error: ${cmd}: ${String(error)}`);
    return false;
  }
}

function encodeText(text) {
  return String(text).replace(/ /g, "_").replace(/\n/g, "｜");
}

function runQuiet(cmd) {
  try {
    return getDim().runCommand(cmd);
  } catch {
    return undefined;
  }
}

function clearHostileMobs() {
  let removed = 0;
  try {
    const monsters = getDim().getEntities({
      families: ["monster"],
      excludeTypes: ["horror_kit:stalker"],
    });
    for (const mob of monsters) {
      try {
        mob.remove();
        removed++;
      } catch {
        // Entity may have unloaded already.
      }
    }
  } catch {
    // Dimension not loaded yet.
  }
  if (removed > 0) console.log(`[sump7] cleared ${removed} hostile mobs`);
}

function configureKits() {
  // The map is a stealth exploration experience: disable natural hostile
  // spawns and clear any vanilla monsters that were already present.
  runQuiet("gamerule doMobSpawning false");
  clearHostileMobs();
  // Keep the key rooms loaded so off-screen breakers and gates stay readable.
  for (const cmd of [
    "tickingarea add circle -27 102 -9 2 sump_pump",
    "tickingarea add circle 27 102 9 2 sump_archive",
    "tickingarea add circle -8 102 -41 2 sump_cold",
    "tickingarea add circle 0 102 32 2 sump_elevator",
    "tickingarea add circle 0 102 0 2 sump_hub",
  ]) {
    try {
      getDim().runCommand(cmd);
    } catch {
      // Already exists or cannot be added; existing areas are enough.
    }
  }
  run("horror_kit:patrol_clear");
  for (const [x, y, z] of PATROL) {
    run(`horror_kit:patrol_add ${x} ${y} ${z}`);
  }
  run("horror_kit:autogive 1");
  run("horror_kit:drain 420");
  run(
    `escape_kit:code ${ARCHIVE_LOCK.x} ${ARCHIVE_LOCK.y} ${ARCHIVE_LOCK.z} "0421"`
  );
  for (const note of NOTES) {
    run(`escape_kit:note_text ${note.id} ${encodeText(note.title)} ${encodeText(note.body)}`);
  }
  for (const bind of NOTE_BINDS) {
    run(`escape_kit:note_bind ${bind.x} ${bind.y} ${bind.z} ${bind.id}`);
  }
  console.log("[sump7] kits configured");
}

function getBlock(x, y, z) {
  try {
    return getDim().getBlock({ x, y, z });
  } catch {
    return undefined;
  }
}

function isSwitchOnAt(pos) {
  return getBlock(pos.x, pos.y, pos.z)?.typeId === "escape_kit:switch_on";
}

function countBreakers() {
  let count = 0;
  for (const b of BREAKERS) {
    if (isSwitchOnAt(b)) count++;
  }
  return count;
}

function playAll(soundId, volume, pitch) {
  for (const player of world.getPlayers()) {
    try {
      player.playSound(soundId, { volume, pitch });
    } catch {
      // ignore
    }
  }
}

function announce(text) {
  for (const player of world.getPlayers()) {
    try {
      player.sendMessage(text);
    } catch {
      // ignore
    }
  }
}

function openGate(gate) {
  try {
    getDim().fillBlocks(new BlockVolume(gate.from, gate.to), "minecraft:air");
    playAll("random.click", 0.55, 0.65);
    return true;
  } catch (error) {
    console.warn(`[sump7] openGate failed: ${String(error)}`);
    return false;
  }
}

function goalFor(breakers, escapedNow) {
  if (escapedNow) return "脱出成功";
  if (breakers >= 3) return "エレベーターを作動させて脱出";
  return `ブレーカー復旧（${breakers}／3）`;
}

function setGoal(text, force = false) {
  if (!force && text === goalText) return;
  goalText = text;
  run(`escape_kit:goal ${text}`);
}

function startTimer() {
  run(`escape_kit:timer_start ${TIMER_SECONDS}`);
}

function ensureFlashlight(player) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    const container = inv?.container;
    if (!container) return;
    let has = false;
    for (let i = 0; i < container.size; i++) {
      if (container.getItem(i)?.typeId === "horror_kit:flashlight") {
        has = true;
        break;
      }
    }
    if (!has) {
      const leftover = container.addItem(new ItemStack("horror_kit:flashlight", 1));
      if (leftover) player.dimension.spawnItem(leftover, player.location);
    }
  } catch {
    // ignore
  }
}

function giveStarterSupplies(player) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    const container = inv?.container;
    if (!container) return;
    const leftover = container.addItem(new ItemStack("horror_kit:battery", 3));
    if (leftover) player.dimension.spawnItem(leftover, player.location);
  } catch {
    // ignore
  }
}

function startGameIfNeeded(player) {
  if (wd(DP.STARTED) === true) return;
  setWd(DP.STARTED, true);
  setWd(DP.ESCAPED, false);
  escaped = false;
  giveStarterSupplies(player);
  startTimer();
  setGoal(goalFor(countBreakers(), false), true);
  try {
    player.sendMessage("§8第七排水槽 — SUMP 7");
    player.sendMessage(
      "§7排水ポンプが止まり、水位が上がっている。3つのブレーカーを復旧して南のエレベーターから脱出しろ。"
    );
    player.sendMessage(
      "§7予備バッテリー×3を支給。インベントリのクラフトでライトとバッテリーを組み合わせると残量が100%に戻る。"
    );
    player.sendMessage("§8ジャンプスケアのテスト: チャットで /horror_kit:jumpscare");
  } catch {
    // ignore
  }
}

function setupPlayer(player, initialSpawn) {
  try {
    player.setGameMode(GameMode.Adventure);
  } catch {
    // ignore
  }
  try {
    player.teleport(ENTRANCE, {
      dimension: getDim(),
      rotation: { x: 0, y: 180 },
      checkForBlocks: false,
      keepVelocity: false,
    });
  } catch {
    // ignore
  }
  ensureFlashlight(player);
  if (initialSpawn) {
    startGameIfNeeded(player);
  } else {
    const breakers = countBreakers();
    if (escaped || wd(DP.ESCAPED) === true) return;
    run("escape_kit:reset");
    startTimer();
    goalText = "";
    setGoal(goalFor(breakers, false), true);
    run("horror_kit:reset");
    if (breakers >= 1) {
      const ok = run("horror_kit:hunt_start");
      setWd(DP.HUNT_STARTED, ok);
      if (!ok) setWd(DP.HUNT_STARTED, true);
    }
  }
}

function tick() {
  // Keep the facility free of vanilla hostile mobs, even in chunks that load
  // after the initial cleanup.
  clearHostileMobs();
  const breakers = countBreakers();
  escaped = escaped || wd(DP.ESCAPED) === true;

  // Archive gate opens when the code lock is unlocked.
  if (wd(DP.ARCHIVE_OPEN) !== true) {
    const lock = getBlock(ARCHIVE_LOCK.x, ARCHIVE_LOCK.y, ARCHIVE_LOCK.z);
    if (lock?.typeId === "escape_kit:code_lock_open") {
      if (openGate(GATES.archive)) {
        setWd(DP.ARCHIVE_OPEN, true);
        console.log("[sump7] archive gate open");
        announce("§7奥で重い扉が開く音がした…");
      }
    }
  }

  // North gate opens after two breakers.
  if (wd(DP.NORTH_OPEN) !== true && breakers >= 2) {
    if (openGate(GATES.north)) {
      setWd(DP.NORTH_OPEN, true);
      console.log("[sump7] north gate open");
      announce("§7北のシャッターが開いた。冷凍倉庫へ続いている…");
    }
  }

  // Exit gate opens after all three breakers.
  if (wd(DP.EXIT_OPEN) !== true && breakers >= 3) {
    if (openGate(GATES.exit)) {
      setWd(DP.EXIT_OPEN, true);
      console.log("[sump7] exit gate open");
      announce("§7南のエレベーターへのシャッターが開いた！");
    }
  }

  // Start the stalker after the first breaker.
  if (wd(DP.HUNT_STARTED) !== true && breakers >= 1) {
    const ok = run("horror_kit:hunt_start");
    setWd(DP.HUNT_STARTED, ok || true);
    if (ok) {
      console.log("[sump7] hunt started");
      announce("§8何かが目を覚ました…");
    }
  }

  if (!escaped) setGoal(goalFor(breakers, false));

  if (
    !escaped &&
    wd(DP.ESCAPED) !== true &&
    breakers >= 3 &&
    isSwitchOnAt(FINAL_SWITCH)
  ) {
    if (run("escape_kit:success")) {
      escaped = true;
      setWd(DP.ESCAPED, true);
      run("horror_kit:hunt_stop");
      setGoal(goalFor(breakers, true));
      console.log("[sump7] escape success");
    }
  }
}

world.afterEvents.worldLoad.subscribe(() => {
  goalText = "";
  escaped = wd(DP.ESCAPED) === true;
  console.log("[sump7] loaded");
  system.runTimeout(() => configureKits(), 5);
});

world.afterEvents.playerSpawn.subscribe((event) => {
  const player = event.player;
  const initial = event.initialSpawn;
  system.run(() => setupPlayer(player, initial));
});

system.runInterval(tick, 10);
