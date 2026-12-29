import {
  BlockVolume,
  CameraShakeType,
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  GameMode,
  ItemStack,
  Player,
  world,
  system,
} from "@minecraft/server";

const DIMENSION = "minecraft:overworld";
const ENTRANCE = { x: 0.5, y: 101, z: 0.5 };
const TIMER_SECONDS = 20 * 60;

const BREAKERS = [
  { label: "ポンプ室", x: -35, y: 102, z: 0 },
  { label: "資料室", x: 27, y: 102, z: 5 },
  { label: "冷凍倉庫", x: -4, y: 102, z: -39 },
];
const ARCHIVE_LOCK = { x: 17, y: 102, z: 1 };
const FINAL_SWITCH = { x: 5, y: 102, z: 35 };

const GATES = {
  archive: { from: { x: 19, y: 101, z: 2 }, to: { x: 19, y: 103, z: 4 } },
  north: { from: { x: -9, y: 101, z: -24 }, to: { x: -7, y: 105, z: -24 } },
  exit: { from: { x: 7, y: 101, z: 22 }, to: { x: 9, y: 105, z: 22 } },
};
const LIFT_DOOR = { from: { x: 7, y: 101, z: 35 }, to: { x: 9, y: 103, z: 35 } };
const LIFT_CAR = { x1: 6, x2: 10, z1: 36, z2: 40 };

// Glass water gauge in the hub north wall: window z=-6, shaft z=-7.
const WATER = { x1: 3, x2: 4, z: -7, baseY: 101, maxY: 104, maxLayers: 4 };
const FOG_TAG = "sump7_fog";
const SOUND_EMITTERS = [
  { x: 0.5, y: 103, z: -3.5 },
  { x: -9.5, y: 103, z: 0.5 },
  { x: -27.5, y: 103, z: -2.5 },
  { x: 0.5, y: 103, z: -10.5 },
  { x: -8, y: 103, z: -21 },
  { x: -21, y: 103, z: -21 },
  { x: 9.5, y: 103, z: 0.5 },
  { x: 27, y: 103, z: -2 },
  { x: 0.5, y: 103, z: 10.5 },
  { x: 8, y: 103, z: 28 },
  { x: 0.5, y: 103, z: -31 },
];

const PATROL = [
  [-27, 101, -2],
  [-17, 101, -5],
  [-14, 101, -2],
  [-9, 101, 0],
  [0, 101, 0],
  [9, 101, 0],
  [13, 101, 2],
  [17, 101, 3],
  [13, 101, 2],
  [9, 101, 0],
  [0, 101, 0],
  [0, 101, -10],
  [-7, 101, -16],
  [-8, 101, -20],
  [-7, 101, -16],
  [0, 101, -10],
  [0, 101, 0],
  [0, 101, 10],
  [4, 101, 17],
  [8, 101, 20],
  [4, 101, 17],
  [0, 101, 10],
  [0, 101, 0],
];

const NOTES = [
  {
    id: "intro",
    title: "第七排水槽 引継ぎメモ",
    body:
      "排水ポンプ停止。水位上昇中。\n3つのブレーカーを復旧し、南のエレベーターから脱出すること。\n\n・西：ポンプ室\n・東：資料室（暗証番号ロックあり）\n・北：冷凍倉庫\n\n※構内には「何か」がいる。\n奴は光を嫌う。ライトを当てれば怯むが、\n消すと追ってくる。見つからないうちは\nライトを消してやり過ごせ。\n\n——夜勤点検員 佐伯",
  },
  {
    id: "pump",
    title: "夜勤記録 ①",
    body:
      "ブレーカーAを投入。ポンプはまだ動かない。\n資料室のロックは 0421。前任者が使っていた番号だ。\n\n冷凍倉庫のシャッターは、ブレーカーを2つ入れると開くらしい。\nブレーカーBは資料室にある。\n\n……配管の奥で、何かが動く音がする。",
  },
  {
    id: "archive",
    title: "夜勤記録 ②",
    body:
      "ブレーカーBを投入。\n冷凍倉庫のブレーカーCを入れれば、南のエレベーターが起動するはずだ。\n\n奴は光を嫌う。\nライトを当てている間は動けない。\nだが、消せばまた追ってくる。\n\nさっき、こっちを見ていた。",
  },
  {
    id: "cold",
    title: "夜勤記録 ③",
    body:
      "ブレーカーCを投入。\n南のエレベーターのシャッターが開いた。\n\n水位が上がっている。急げ。\nこのメモを見つけたなら、南へ。\nエレベーターのスイッチを入れろ。\n\n——佐伯",
  },
  {
    id: "scribble",
    title: "壁の落書き",
    body: "0421\n——4月21日。第七排水槽で、最初に人が消えた日。",
  },
];

const NOTE_BINDS = [
  { x: 4, y: 102, z: 6, id: "intro" },
  { x: -24, y: 102, z: 5, id: "pump" },
  { x: 30, y: 102, z: 5, id: "archive" },
  { x: 2, y: 102, z: -39, id: "cold" },
  { x: 22, y: 102, z: -9, id: "scribble" },
];

const DP = {
  STARTED: "sump7:started",
  HUNT_STARTED: "sump7:hunt_started",
  ARCHIVE_OPEN: "sump7:archive_open",
  NORTH_OPEN: "sump7:north_open",
  EXIT_OPEN: "sump7:exit_open",
  LIFT_OPEN: "sump7:lift_open",
  ESCAPED: "sump7:escaped",
};

let goalText = "";
let escaped = false;
let lastBreakerCount = null;
let huntPending = false;
let lastWaterStage = 0;
let endingStarted = false;
let liftOpened = false;
let ambientAt = 0;
let silhouetteCooldown = false;
const fogApplied = new Map();
const playerZones = new Map();
const pendingMessages = [];
let titleBusyUntil = 0;
const TITLE_FADE_IN = 6;
const TITLE_FADE_OUT = 14;
const TITLE_SCENES = {
  intro: {
    title: "§8§l第七排水槽 — SUMP 7",
    subtitle: "§7排水ポンプ停止 — 水位上昇中",
    fadeIn: 10,
    stay: 72,
    fadeOut: 16,
  },
  breaker_a: {
    title: "§a§lブレーカーA 復旧",
    subtitle: "§7ポンプ室に電気が戻る",
    fadeIn: 6,
    stay: 50,
    fadeOut: 14,
  },
  breaker_b: {
    title: "§a§lブレーカーB 復旧",
    subtitle: "§7北のシャッターが開く",
    fadeIn: 6,
    stay: 50,
    fadeOut: 14,
  },
  breaker_c: {
    title: "§a§lブレーカーC 復旧",
    subtitle: "§7南のシャッターが開く",
    fadeIn: 6,
    stay: 50,
    fadeOut: 14,
  },
  elevator: {
    title: "§e§lエレベーター起動",
    subtitle: "§7扉が開いた。中へ入れ。",
    fadeIn: 6,
    stay: 55,
    fadeOut: 14,
  },
  ascent: {
    title: "§e§l上昇開始",
    subtitle: "§7エレベーターが地上へ向かう",
    fadeIn: 6,
    stay: 55,
    fadeOut: 14,
  },
  success: {
    title: "§6§l脱出成功！",
    subtitle: "§fおめでとう！",
    fadeIn: 6,
    stay: 52,
    fadeOut: 14,
  },
  lock: {
    title: "§aロック解除",
    subtitle: "§7扉が開いた音がする",
    fadeIn: 6,
    stay: 52,
    fadeOut: 14,
  },
  caught: {
    title: "§4§l捕まった…",
    subtitle: "§7闇にのまれた",
    fadeIn: 2,
    stay: 20,
    fadeOut: 8,
  },
};
let lastTitleScene = "intro";
let fogWarned = false;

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

function runQuiet(cmd) {
  try {
    return getDim().runCommand(cmd);
  } catch {
    return undefined;
  }
}

function encodeText(text) {
  return String(text).replace(/ /g, "_").replace(/\n/g, "｜");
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

function reserveTitle(durationTicks) {
  const until = system.currentTick + Math.max(0, durationTicks);
  if (until > titleBusyUntil) titleBusyUntil = until;
}

function titleBusy() {
  return system.currentTick < titleBusyUntil;
}

function titleAll(title, subtitle, stayDuration = 50) {
  reserveTitle(TITLE_FADE_IN + stayDuration + TITLE_FADE_OUT);
  for (const player of world.getPlayers()) {
    try {
      player.onScreenDisplay.setTitle(title, {
        fadeInDuration: TITLE_FADE_IN,
        stayDuration,
        fadeOutDuration: TITLE_FADE_OUT,
        subtitle,
      });
    } catch {
      // ignore
    }
  }
}

function showTitleCard(target, spec) {
  const players = target ? [target] : world.getPlayers();
  reserveTitle(spec.fadeIn + spec.stay + spec.fadeOut);
  for (const player of players) {
    try {
      player.onScreenDisplay.setTitle(spec.title, {
        fadeInDuration: spec.fadeIn,
        stayDuration: spec.stay,
        fadeOutDuration: spec.fadeOut,
        subtitle: spec.subtitle,
      });
    } catch {
      // ignore
    }
  }
}

function configureKits() {
  // The map is a stealth exploration experience: disable natural hostile
  // spawns and clear any vanilla monsters that were already present.
  runQuiet("gamerule doMobSpawning false");
  clearHostileMobs();
  // Keep the key rooms loaded so off-screen breakers and gates stay readable.
  for (const cmd of [
    "tickingarea add circle -27 102 -2 2 sump_pump",
    "tickingarea add circle 27 102 -2 2 sump_archive",
    "tickingarea add circle 0 102 -31 2 sump_cold",
    "tickingarea add circle 8 102 28 2 sump_elevator",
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
    run(
      `escape_kit:note_text ${note.id} "${encodeText(note.title)}" "${encodeText(note.body)}"`
    );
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

function playAt(soundId, location, volume, pitch) {
  try {
    getDim().playSound(soundId, location, { volume, pitch });
  } catch {
    // ignore
  }
}

function deliverMessage(text, playerId) {
  for (const player of world.getPlayers()) {
    try {
      if (playerId && player.id !== playerId) continue;
      player.sendMessage(text);
    } catch {
      // ignore
    }
  }
}

function announce(text) {
  if (titleBusy()) {
    pendingMessages.push({ text });
    return;
  }
  deliverMessage(text);
}

function messagePlayer(player, text) {
  if (titleBusy()) {
    pendingMessages.push({ text, playerId: player.id });
    return;
  }
  try {
    player.sendMessage(text);
  } catch {
    // ignore
  }
}

function flushPendingMessages() {
  if (titleBusy() || pendingMessages.length === 0) return;
  const queue = pendingMessages.splice(0, pendingMessages.length);
  for (const item of queue) {
    deliverMessage(item.text, item.playerId);
  }
}

function fogForBreakers(breakers) {
  return breakers >= 2 ? "sump7:flood" : "sump7:facility";
}

function applyFog(player, fogId, force = false) {
  if (!force && fogApplied.get(player.id) === fogId) return;
  try {
    try {
      player.fogSettings.remove(FOG_TAG);
    } catch {
      // ignore
    }
    player.fogSettings.push(fogId, FOG_TAG);
    fogApplied.set(player.id, fogId);
  } catch (error) {
    if (!fogWarned) {
      fogWarned = true;
      console.warn(`[sump7] fog unavailable: ${String(error)}`);
    }
  }
}

function checkZoneMessages(player, breakers) {
  try {
    const loc = player.location;
    let zones = playerZones.get(player.id);
    if (!zones) {
      zones = new Set();
      playerZones.set(player.id, zones);
    }
    const inside = (x1, z1, x2, z2) =>
      loc.x >= x1 && loc.x <= x2 + 1 && loc.z >= z1 && loc.z <= z2 + 1;
    if (!zones.has("cold") && inside(-10, -38, 10, -24)) {
      zones.add("cold");
      messagePlayer(player, "§8冷気と、かすかな腐敗臭がする…");
      playAt("ambient.cave", { x: loc.x, y: loc.y + 1, z: loc.z }, 0.35, 0.65);
    }
    if (!zones.has("archive") && inside(20, -8, 34, 4)) {
      zones.add("archive");
      messagePlayer(player, "§8棚の奥で、紙が擦れる音がした…");
    }
    if (!zones.has("elevator") && inside(1, 22, 15, 34)) {
      zones.add("elevator");
      if (breakers < 3) {
        messagePlayer(player, "§7エレベーターは動かない。ブレーカーが足りないようだ。");
      }
    }
  } catch {
    // ignore
  }
}

function playArchiveSilhouette() {
  if (silhouetteCooldown) return;
  silhouetteCooldown = true;
  system.runTimeout(() => {
    silhouetteCooldown = false;
    if (escaped) return;
    try {
      const dim = getDim();
      const pos = { x: 27.5, y: 101, z: -2.5 };
      const ghost = dim.spawnEntity("horror_kit:stalker", pos);
      try {
        ghost.teleport(pos, {
          dimension: dim,
          rotation: { x: 0, y: 90 },
          checkForBlocks: false,
        });
      } catch {
        // ignore
      }
      playAt("ambient.cave", { x: pos.x, y: 102, z: pos.z }, 0.6, 0.55);
      system.runTimeout(() => {
        try {
          ghost.remove();
        } catch {
          // ignore
        }
      }, 18);
    } catch {
      // ignore
    }
  }, 25);
  announce("§8ゲートの奥で、何かが横切った気がした…");
}

function openGate(gate) {
  try {
    getDim().fillBlocks(new BlockVolume(gate.from, gate.to), "minecraft:air");
    playAll("random.click", 0.55, 0.65);
    playAll("block.iron_door.open", 0.55, 0.55);
    return true;
  } catch (error) {
    console.warn(`[sump7] openGate failed: ${String(error)}`);
    return false;
  }
}

function waterStageFor(breakers, escapedNow) {
  if (escapedNow) return WATER.maxLayers;
  return Math.max(1, Math.min(WATER.maxLayers, 1 + Math.max(0, breakers)));
}

function applyWaterStage(stage) {
  const layers = Math.max(1, Math.min(WATER.maxLayers, stage));
  for (let y = WATER.baseY; y <= WATER.maxY; y++) {
    const layer = y - WATER.baseY + 1;
    const type = layer <= layers ? "minecraft:water" : "minecraft:air";
    try {
      getDim().fillBlocks(
        new BlockVolume(
          { x: WATER.x1, y, z: WATER.z },
          { x: WATER.x2, y, z: WATER.z }
        ),
        type
      );
    } catch (error) {
      console.warn(`[sump7] water update failed: ${String(error)}`);
      return;
    }
  }
}

function goalFor(breakers, escapedNow, liftOpenNow = false) {
  if (escapedNow) return "脱出成功";
  if (breakers >= 3) {
    return liftOpenNow ? "エレベーターに乗り込め" : "エレベーターを作動させて脱出";
  }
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
    const leftover = container.addItem(new ItemStack("horror_kit:battery", 2));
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
    lastTitleScene = "intro";
    reserveTitle(10 + 72 + 16);
    player.onScreenDisplay.setTitle("§8§l第七排水槽 — SUMP 7", {
      fadeInDuration: 10,
      stayDuration: 72,
      fadeOutDuration: 16,
      subtitle: "§7排水ポンプ停止 — 水位上昇中",
    });
    player.playSound("ambient.cave", { volume: 0.3, pitch: 0.7 });
    messagePlayer(player, "§8第七排水槽 — SUMP 7");
    messagePlayer(
      player,
      "§7排水ポンプが止まり、水位が上がっている。3つのブレーカーを復旧して南のエレベーターから脱出しろ。"
    );
    messagePlayer(
      player,
      "§7予備バッテリー×2を支給。インベントリのクラフトでライトとバッテリーを組み合わせると残量が100%に戻る。"
    );
    messagePlayer(player, "§8ジャンプスケアのテスト: チャットで /horror_kit:jumpscare");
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
  applyFog(player, fogForBreakers(countBreakers()), true);
  if (initialSpawn) {
    startGameIfNeeded(player);
  } else {
    const breakers = countBreakers();
    if (escaped || wd(DP.ESCAPED) === true) return;
    run("escape_kit:reset");
    startTimer();
    goalText = "";
    setGoal(goalFor(breakers, false, liftOpened), true);
    run("horror_kit:reset");
    if (breakers >= 1) {
      const ok = run("horror_kit:hunt_start");
      setWd(DP.HUNT_STARTED, ok);
      if (!ok) setWd(DP.HUNT_STARTED, true);
    }
  }
}

function scheduleHunt(delayTicks) {
  if (huntPending || escaped || wd(DP.HUNT_STARTED) === true) return;
  huntPending = true;
  system.runTimeout(() => {
    huntPending = false;
    if (escaped || wd(DP.HUNT_STARTED) === true) return;
    const ok = run("horror_kit:hunt_start");
    setWd(DP.HUNT_STARTED, ok || true);
    if (ok) {
      console.log("[sump7] hunt started");
      announce("§8何かが目を覚ました…");
      playAll("ambient.cave", 0.45, 0.55);
    }
  }, Math.max(1, delayTicks));
}

function onBreakerReached(n) {
  if (n === 1) {
    lastTitleScene = "breaker_a";
    titleAll("§a§lブレーカーA 復旧", "§7ポンプ室に電気が戻る", 50);
    playAll("ambient.cave", 0.4, 0.7);
    announce("§8遠くで、何かが動く音がした…");
    scheduleHunt(50);
  } else if (n === 2) {
    lastTitleScene = "breaker_b";
    titleAll("§a§lブレーカーB 復旧", "§7北のシャッターが開く", 50);
    playAll("block.iron_door.close", 0.35, 0.55);
  } else if (n === 3) {
    lastTitleScene = "breaker_c";
    titleAll("§a§lブレーカーC 復旧", "§7南のシャッターが開く", 50);
    // Low jumpscare: a shutter slams somewhere behind the player after a beat.
    system.runTimeout(() => {
      if (escaped) return;
      for (const player of world.getPlayers()) {
        try {
          player.playSound("block.iron_door.close", { volume: 0.75, pitch: 0.55 });
          player.camera.addShake({
            duration: 0.6,
            intensity: 0.22,
            type: CameraShakeType.Rotational,
          });
        } catch {
          // ignore
        }
      }
      announce("§8背後でシャッターが閉まる音がした…");
    }, 80);
  }
}

function openLiftDoor() {
  if (liftOpened || escaped) return;
  liftOpened = true;
  setWd(DP.LIFT_OPEN, true);
  try {
    getDim().fillBlocks(new BlockVolume(LIFT_DOOR.from, LIFT_DOOR.to), "minecraft:air");
  } catch (error) {
    console.warn(`[sump7] lift door open failed: ${String(error)}`);
  }
  goalText = "";
  setGoal(goalFor(countBreakers(), false, true), true);
  lastTitleScene = "elevator";
  titleAll("§e§lエレベーター起動", "§7扉が開いた。中へ入れ。", 55);
  playAll("block.iron_door.open", 0.7, 0.55);
  playAll("note.pling", 0.55, 0.7);
  announce("§7エレベーターの扉が開いた。中へ入れ。");
  console.log("[sump7] lift door open");
}

function playerInLift(player) {
  try {
    const loc = player.location;
    return (
      loc.x >= LIFT_CAR.x1 &&
      loc.x < LIFT_CAR.x2 + 1 &&
      loc.z >= LIFT_CAR.z1 &&
      loc.z < LIFT_CAR.z2 + 1
    );
  } catch {
    return false;
  }
}

function startAscent() {
  if (endingStarted || escaped) return;
  endingStarted = true;
  escaped = true;
  setWd(DP.ESCAPED, true);
  try {
    getDim().fillBlocks(new BlockVolume(LIFT_DOOR.from, LIFT_DOOR.to), "minecraft:iron_bars");
  } catch {
    // ignore
  }
  run("horror_kit:hunt_stop");
  goalText = "";
  setGoal("脱出中…", true);
  lastTitleScene = "ascent";
  titleAll("§e§l上昇開始", "§7エレベーターが地上へ向かう", 55);
  playAll("block.iron_door.close", 0.8, 0.7);
  system.runTimeout(() => {
    playAll("note.pling", 0.5, 0.9);
  }, 30);
  console.log("[sump7] ascent started");
  system.runTimeout(() => {
    run("escape_kit:success");
    lastTitleScene = "success";
    reserveTitle(6 + 52 + 14);
    goalText = "";
    setGoal("脱出成功", true);
    system.runTimeout(() => {
      announce("§8エレベーターは静かに地上へ上がっていく。");
      playAll("ambient.cave", 0.25, 0.6);
    }, 85);
    system.runTimeout(() => {
      announce("§8モニターの向こうで、第七排水槽が濁った水に沈んでいくのが見えた。");
      playAll("random.splash", 0.35, 0.7);
    }, 145);
    system.runTimeout(() => {
      announce("§8——第七排水槽は、静かに水没した。");
      playAll("ambient.cave", 0.25, 0.55);
    }, 205);
    system.runTimeout(() => {
      announce("§7手元には、佐伯が残したメモだけが残っている。");
    }, 265);
  }, 80);
}

function stalkerNearAnyPlayer(range) {
  try {
    const stalkers = getDim().getEntities({ type: "horror_kit:stalker" });
    if (stalkers.length === 0) return false;
    for (const player of world.getPlayers()) {
      try {
        const ploc = player.location;
        for (const s of stalkers) {
          try {
            const sloc = s.location;
            const dx = sloc.x - ploc.x;
            const dy = sloc.y - ploc.y;
            const dz = sloc.z - ploc.z;
            if (Math.hypot(dx, dy, dz) <= range) return true;
          } catch {
            // ignore entity
          }
        }
      } catch {
        // ignore player
      }
    }
  } catch {
    // ignore
  }
  return false;
}

function tick() {
  // Keep the facility free of vanilla hostile mobs, even in chunks that load
  // after the initial cleanup.
  clearHostileMobs();
  const breakers = countBreakers();
  const wasEscaped = escaped || wd(DP.ESCAPED) === true;
  escaped = wasEscaped;
  flushPendingMessages();

  if (lastBreakerCount === null) {
    lastBreakerCount = breakers;
    if (breakers >= 1 && wd(DP.HUNT_STARTED) !== true && !escaped) {
      scheduleHunt(20);
    }
  } else if (breakers > lastBreakerCount) {
    for (let n = lastBreakerCount + 1; n <= breakers; n++) {
      onBreakerReached(n);
    }
    lastBreakerCount = breakers;
  }

  // Archive gate opens when the code lock is unlocked.
  if (wd(DP.ARCHIVE_OPEN) !== true) {
    const lock = getBlock(ARCHIVE_LOCK.x, ARCHIVE_LOCK.y, ARCHIVE_LOCK.z);
    if (lock?.typeId === "escape_kit:code_lock_open") {
      if (openGate(GATES.archive)) {
        setWd(DP.ARCHIVE_OPEN, true);
        console.log("[sump7] archive gate open");
        lastTitleScene = "lock";
        // The lock UI shows its own title; wait it out before sending chat text.
        reserveTitle(80);
        announce("§7奥で重い扉が開く音がした…");
        playArchiveSilhouette();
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

  if (!escaped) setGoal(goalFor(breakers, false, liftOpened));

  // Rising water in the hub gauge.
  const stage = waterStageFor(breakers, escaped);
  if (stage !== lastWaterStage) {
    const previous = lastWaterStage;
    applyWaterStage(stage);
    lastWaterStage = stage;
    if (previous > 0 && stage > previous) {
      announce("§b排水溝の水位が上がった…");
      playAll("random.splash", 0.45, 0.8);
    }
  }

  // Per-player fog stage and zone hints.
  for (const player of world.getPlayers()) {
    try {
      applyFog(player, fogForBreakers(breakers));
      checkZoneMessages(player, breakers);
    } catch {
      // ignore player leaving
    }
  }

  // Positional ambient sewer / facility sounds. Stay quiet while the stalker
  // is close so the heartbeat cue remains audible.
  if (
    !escaped &&
    world.getPlayers().length > 0 &&
    system.currentTick >= ambientAt &&
    !stalkerNearAnyPlayer(22)
  ) {
    ambientAt = system.currentTick + 400 + Math.floor(Math.random() * 300);
    const sounds = [
      ["random.splash", 0.28, 0.85],
      ["block.iron_door.open", 0.22, 0.5],
      ["random.click", 0.26, 0.6],
      ["block.iron_door.close", 0.2, 0.45],
      ["random.splash", 0.22, 1.15],
    ];
    const pick = sounds[Math.floor(Math.random() * sounds.length)];
    const emitter =
      SOUND_EMITTERS[Math.floor(Math.random() * SOUND_EMITTERS.length)];
    if (emitter) playAt(pick[0], emitter, pick[1], pick[2]);
  }

  if (
    !escaped &&
    wd(DP.ESCAPED) !== true &&
    breakers >= 3 &&
    !liftOpened &&
    isSwitchOnAt(FINAL_SWITCH)
  ) {
    openLiftDoor();
  }

  if (liftOpened && !escaped && !endingStarted) {
    for (const player of world.getPlayers()) {
      if (playerInLift(player)) {
        startAscent();
        break;
      }
    }
  }
}

system.beforeEvents.startup.subscribe((event) => {
  event.customCommandRegistry.registerCommand(
    {
      name: "sump7:title",
      description:
        "Replay an existing SUMP 7 title for screenshots (scene: intro, breaker_a, breaker_b, breaker_c, elevator, ascent, success, lock, caught; omit to replay the last title)",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      optionalParameters: [
        { name: "scene", type: CustomCommandParamType.String },
      ],
    },
    (origin, sceneRaw) => {
      const requested = sceneRaw
        ? String(sceneRaw).trim().toLowerCase()
        : lastTitleScene || "intro";
      const spec = TITLE_SCENES[requested];
      if (!spec) {
        return {
          status: CustomCommandStatus.Failure,
          message:
            "Unknown scene. Use: intro, breaker_a, breaker_b, breaker_c, elevator, ascent, success, lock, caught",
        };
      }
      const source = origin.sourceEntity;
      const target = source instanceof Player ? source : undefined;
      system.run(() => showTitleCard(target, spec));
      return { status: CustomCommandStatus.Success };
    }
  );
});

world.afterEvents.worldLoad.subscribe(() => {
  goalText = "";
  escaped = wd(DP.ESCAPED) === true;
  liftOpened = wd(DP.LIFT_OPEN) === true;
  endingStarted = escaped;
  lastBreakerCount = null;
  huntPending = false;
  lastWaterStage = 0;
  ambientAt = 0;
  silhouetteCooldown = false;
  pendingMessages.length = 0;
  titleBusyUntil = 0;
  lastTitleScene = "intro";
  fogApplied.clear();
  playerZones.clear();
  fogWarned = false;
  console.log("[sump7] loaded");
  system.runTimeout(() => configureKits(), 5);
});

world.afterEvents.playerSpawn.subscribe((event) => {
  const player = event.player;
  const initial = event.initialSpawn;
  system.run(() => setupPlayer(player, initial));
});

world.afterEvents.playerLeave.subscribe((event) => {
  fogApplied.delete(event.playerId);
  playerZones.delete(event.playerId);
});

system.runInterval(tick, 10);
