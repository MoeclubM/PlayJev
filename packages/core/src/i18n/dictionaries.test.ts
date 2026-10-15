import { describe, expect, it } from "vitest";
import { de } from "./locales/de";
import { en } from "./locales/en";
import { fr } from "./locales/fr";
import { ja } from "./locales/ja";
import { zhCN } from "./locales/zh-CN";
import { zhTW } from "./locales/zh-TW";
import type { Dictionary, Locale } from "./core";

const DICTS: Record<Locale, Dictionary> = { "zh-CN": zhCN, "zh-TW": zhTW, en, ja, de, fr };

const keysOf = (dict: Dictionary) => Object.keys(dict).sort();

describe("i18n dictionaries", () => {
  const base = keysOf(en);

  it("every locale has exactly the same key set as en", () => {
    for (const [locale, dict] of Object.entries(DICTS) as [Locale, Dictionary][]) {
      const keys = keysOf(dict);
      const missing = base.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !base.includes(k));
      expect(missing, `${locale} is missing keys`).toEqual([]);
      expect(extra, `${locale} has keys unknown to en`).toEqual([]);
    }
  });

  it("no value is an empty string and no value looks like a raw key", () => {
    for (const [locale, dict] of Object.entries(DICTS) as [Locale, Dictionary][]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), `${locale} ${key} is empty`).not.toBe("");
        // A leftover untranslated entry would show up as the key itself.
        expect(value, `${locale} ${key} still holds the raw key`).not.toBe(key);
      }
    }
  });
});
