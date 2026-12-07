"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import type { Core, Member, Prepared, Snap, Store } from "@/lib/types";

export type CameraRequest = {
  title?: string;
  /** Set when the result is for a capsule; skips the caption step and sends nothing. */
  onPicked?: (p: Prepared) => void;
  /** Called with the new snap's id after it is sent. */
  onSent?: (snapId: string) => Promise<void>;
};
export type Tab = "home" | "archive" | "together" | "group";
export type AppState = {
  store: Store;
  core: Core;
  me: Member;
  today: string;
  snaps: Snap[];
  person: (id: string) => Member | undefined;
  dayOf: (userId: string) => string;
  loadMore: () => Promise<boolean>;
  /** Runs a change, reloads, and shows any error. Resolves to false if it failed. */
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  notify: (message: string) => void;
  openSnap: (s: Snap) => void;
  openCamera: (r?: CameraRequest) => void;
  openStory: (title: string, snaps: Snap[]) => void;
  goTo: (tab: Tab) => void;
};

export const AppContext = createContext<AppState | null>(null);
export const useApp = () => useContext(AppContext)!;

const never = () => () => {};
/** False on the server and first paint, so dates never mismatch. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);
