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

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
