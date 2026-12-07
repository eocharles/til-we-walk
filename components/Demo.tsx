"use client";
import { useState } from "react";
import { demoStore } from "@/lib/store-demo";
import { App } from "./App";
import { useMounted } from "./context";

export function Demo({ today }: { today?: string }) {
  return useMounted() ? <Ready today={today} /> : null;
}

function Ready({ today }: { today?: string }) {
  const [store] = useState(() => demoStore(today));
  return <App store={store} />;
}
