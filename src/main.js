import "./style.css";
import "./ui/lobby.css";
import "./learning/learning.css";
import "./ui/results.css";
import { Game } from "./ui/session.js";
new Game(document.querySelector("#app"));
if (import.meta.env.PROD && !import.meta.env.VITE_PRIVATE_PREVIEW && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error) => console.warn("Offline cache unavailable", error));
  });
}
