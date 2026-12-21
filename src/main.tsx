import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/nunito/500.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "./styles.css";
import { App } from "./app/App";
import { cleanSwaps, requestPersistence } from "./db/db";
import { ROUTINES } from "./data/routines";

void requestPersistence();
void cleanSwaps(new Set(Object.values(ROUTINES).flatMap((r) => r.items.map((i) => i.exerciseId))));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
