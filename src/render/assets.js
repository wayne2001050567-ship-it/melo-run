import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const loader = new GLTFLoader();
// Public model paths are relative to the deployed app, including repository subpaths.
export async function loadAsset(url) {
  return loader.loadAsync(url);
}
export async function loadModel(url) {
  return (await loadAsset(url)).scene;
}
