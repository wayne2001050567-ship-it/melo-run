export const BALANCE = Object.freeze({
  clearScore: 10000,
  reaction: 4,
  points: 100,
  answerCoins: 5,
  feverEvery: 10,
  feverDuration: 10,
  speedEvery: 5,
  speedStep: 0.1,
  speedSmoothing: 0.45,
  slowSmoothing: 0.35,
  slowWeight: 0.05,
  slowCooldown: 60,
  slowDuration: 8,
  slowFactor: 0.6,
  doubleDuration: 10,
  itemChance: 0.4,
  coinChance: 0.8,
  pickupProgress: 0.38,
  laneDuration: 0.16,
});
export const CHARACTERS = {
  melo: {
    id: "melo",
    name: "奶蛙",
    factory: "gltf",
    modelUrl: "./models/sunny-wobble.glb",
    animation: "Running",
    height: 1.9,
    runScale: 1.35,
    rotationY: Math.PI,
    lobby: {
      rotationY: 0,
      tagline: "帶著音樂，一起向前。",
      idle: {
        bones: {
          spine: "mixamorig:Spine2",
          head: "mixamorig:Head",
          leftArm: "mixamorig:LeftArm",
          rightArm: "mixamorig:RightArm",
        },
      },
    },
  },
};
CHARACTERS.mysteryStudent = {
  id: "mysteryStudent",
  name: "神秘女國中生",
  availableByDefault: true,
  factory: "gltf",
  modelUrl: "./models/mystery-student.glb",
  animation: "Running",
  height: 1.9,
  runScale: 1.35,
  rotationY: Math.PI,
  inPlaceAnimation: true,
  lobby: {
    rotationY: 0,
    poseAnimation: "Walking",
    tagline: "跟著節奏，一起出發。",
  },
};
CHARACTERS.mengmeng = {
  id: "mengmeng",
  name: "萌萌",
  price: 300,
  factory: "gltf",
  modelUrl: "./models/mengmeng.glb",
  animation: "Walking",
  inPlaceAnimation: true,
  height: 1.9,
  runScale: 1.35,
  rotationY: Math.PI,
  lobby: { rotationY: 0, poseAnimation: "Walking", tagline: "踩著拍子，漫步迷錄夜巷。" },
};
// Only offer characters with both model and shop portrait.
export const fanfanInstalled = typeof __FANFAN_INSTALLED__ === "undefined" || __FANFAN_INSTALLED__;
if (fanfanInstalled) CHARACTERS.fanfan = {
  id: "fanfan",
  name: "凡凡",
  price: 300,
  factory: "gltf",
  modelUrl: "./models/fanfan.glb",
  animation: "Running",
  height: 1.9,
  runScale: 1.35,
  rotationY: Math.PI,
  lobby: { rotationY: 0, animation: "LobbyIdle", tagline: "放學了，跟著貝斯跑進夜巷！" },
};
export const INSTRUMENTS = {
  acoustic: { id: "acoustic", name: "蜂蜜木吉他", price: 150, color: "#ffb84d" },
  electric: { id: "electric", name: "櫻桃電吉他", price: 220, color: "#fa4d49" },
  bass: { id: "bass", name: "薄荷貝斯", price: 250, color: "#42d8c1" },
};
export const MAPS = {
  studioStreet: {
    id: "studioStreet",
    name: "迷錄小街",
    factory: "street",
    modelUrl: null,
    palette: { sky: 0xdcebf0, road: 0xe9e5d8, green: 0x8fa78b },
    environment: {
      sky: 0xdcebf0,
      ground: 0x8d977a,
      hemi: 2.4,
      sun: 2,
      sunColor: 0xfff0d7,
      fogNear: 25,
      fogFar: 105,
      night: false,
    },
  },
};
export const DEFAULT_MAP_ID = "meloNightAlley";
MAPS.meloNightAlley = {
  id: "meloNightAlley",
  name: "迷錄夜巷",
  factory: "night-alley",
  modelUrl: "./models/melo-studio.glb",
  frontRotationY: 0,
  palette: { sky: 0x263746, road: 0x827868, green: 0x66846b },
  environment: {
    sky: 0x263746,
    ground: 0x847254,
    hemi: 1.65,
    sun: 2.25,
    sunColor: 0xffdca2,
    fogNear: 32,
    fogFar: 96,
    night: true,
  },
  fallback: MAPS.studioStreet,
};
export const ITEMS = {
  slow: { id: "slow", label: "沙漏", symbol: "⌛", color: "#e6c86f" },
  double: { id: "double", label: "雙倍", symbol: "ϟ", color: "#e6b66f" },
};
