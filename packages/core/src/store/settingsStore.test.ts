import { describe, expect, it } from "vitest";
import { createSettingsStore, DEFAULT_THEME, THEME_MODES } from "./settingsStore";
import type { KeyValueStorage } from "../platform/types";

/** Minimal in-memory KeyValueStorage for store tests. */
function memoryStorage(seed?: Record<string, string>): { storage: KeyValueStorage; map: Map<string, string> } {
  const map = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    map,
    storage: {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    },
  };
}

describe("settings store theme", () => {
  it("defaults to auto", () => {
    const store = createSettingsStore(memoryStorage().storage);
    expect(store.getState().theme).toBe("auto");
    expect(DEFAULT_THEME).toBe("auto");
    expect(THEME_MODES).toEqual(["auto", "light", "dark"]);
  });

  it("switches and persists the chosen mode", () => {
    const { storage, map } = memoryStorage();
    const store = createSettingsStore(storage);
    store.getState().setTheme("dark");
    expect(store.getState().theme).toBe("dark");
    const persisted = JSON.parse(map.get("playjev.settings.v1")!);
    expect(persisted.state.theme).toBe("dark");
  });

  it("keeps a stored mode through rehydration", () => {
    const { storage } = memoryStorage({
      "playjev.settings.v1": JSON.stringify({ state: { theme: "light" }, version: 2 }),
    });
    const store = createSettingsStore(storage);
    expect(store.getState().theme).toBe("light");
  });

  it("defaults to auto when a legacy (v1) blob has no theme", () => {
    const { storage } = memoryStorage({
      "playjev.settings.v1": JSON.stringify({ state: { locale: "en", jev: { apiKey: "k" } }, version: 1 }),
    });
    const store = createSettingsStore(storage);
    expect(store.getState().theme).toBe("auto");
    expect(store.getState().jev.apiKey).toBe("k");
  });
});
