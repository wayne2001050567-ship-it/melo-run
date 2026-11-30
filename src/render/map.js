import { createStreetMap } from "./street-map.js";
import { createNightAlley } from "./night-alley.js";
export const MAP_FACTORIES = {
  street: createStreetMap,
  "night-alley": createNightAlley,
};
export function createMap(def) {
  return (MAP_FACTORIES[def.factory] || createStreetMap)(def);
}
