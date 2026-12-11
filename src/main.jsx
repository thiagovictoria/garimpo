import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";
import "./styles.css";

// tema salvo neste navegador (padrao: escuro)
try { document.documentElement.dataset.tema = localStorage.getItem("garimpo-tema") === "claro" ? "claro" : "escuro"; } catch { document.documentElement.dataset.tema = "escuro"; }

// Listas abrem sempre para baixo (styles.css). Se a lista estiver perto do fim da tela, rola um pouco antes
// de abrir, para as opcoes caberem embaixo dela.
document.addEventListener("pointerdown", (e) => {
  const s = e.target instanceof Element && e.target.closest("select");
  if (!s || s.disabled) return;
  const precisa = Math.min(s.options.length * 38 + 16, window.innerHeight * 0.55) + 12;
  s.style.scrollMarginBottom = precisa + "px";
  s.style.scrollMarginTop = "80px";
  s.scrollIntoView({ block: "nearest" });
}, true);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
