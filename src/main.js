import "./style.css";
import "./ui/lobby.css";
import { Game } from "./ui/session.js";
new Game(document.querySelector("#app"));
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error) => console.warn("Offline cache unavailable", error));
  });
}
