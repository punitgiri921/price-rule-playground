import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./styles.css";
import { Simulator } from "@/components/simulator/Simulator";
import { Toaster } from "@/components/ui/sonner";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Simulator />
    <Toaster position="top-right" />
  </StrictMode>,
);
