export const BALANCE = Object.freeze({
  reaction: 4,
  points: 100,
  answerCoins: 5,
  speedEvery: 5,
  speedStep: 0.1,
  maxSpeed: 3.5,
  shieldMax: 1,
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
export const MAPS = {
  studioStreet: {
    id: "studioStreet",
    name: "迷錄小街",
    factory: "street",
    modelUrl: null,
    palette: { sky: 0xdcebf0, road: 0xe9e5d8, green: 0x8fa78b },
  },
};
export const ITEMS = {
  shield: { id: "shield", label: "護盾", symbol: "◇", color: "#8dafce" },
  slow: { id: "slow", label: "沙漏", symbol: "⌛", color: "#e6c86f" },
  double: { id: "double", label: "雙倍", symbol: "ϟ", color: "#e6b66f" },
};
