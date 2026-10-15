import { describe, expect, it } from "vitest";
import { TEMPLATES, contentLocaleFor } from "./index";
import { lintProject } from "../lint/rules";
import { serializeRequest } from "../schema/serialize";
import {
  buildCurl,
  buildPython,
  IMAGES_HEADER,
  requestNeedsImagesHeader,
  validateImage,
} from "../jev/assets";
import { de } from "../i18n/locales/de";
import { en } from "../i18n/locales/en";
import { fr } from "../i18n/locales/fr";
import { ja } from "../i18n/locales/ja";
import { zhCN } from "../i18n/locales/zh-CN";
import { zhTW } from "../i18n/locales/zh-TW";
import type { Dictionary, Locale } from "../i18n/core";

const DICTS: Record<Locale, Dictionary> = { "zh-CN": zhCN, "zh-TW": zhTW, en, ja, de, fr };

describe("seed templates", () => {
  it("ships 8 templates with unique ids", () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(ids).toHaveLength(8);
    expect(new Set(ids).size).toBe(8);
  });

  it("every template name/description key exists in all 6 dictionaries", () => {
    for (const tpl of TEMPLATES) {
      for (const [locale, dict] of Object.entries(DICTS) as [Locale, Dictionary][]) {
        expect(dict[tpl.nameKey], `${tpl.nameKey} @ ${locale}`).toBeTypeOf("string");
        expect(dict[tpl.descriptionKey], `${tpl.descriptionKey} @ ${locale}`).toBeTypeOf("string");
      }
    }
  });


  it("builds in every UI locale without lint errors", () => {
    const locales: Locale[] = ["zh-CN", "zh-TW", "en", "ja", "de", "fr"];
    for (const tpl of TEMPLATES) {
      for (const locale of locales) {
        const project = tpl.build(locale);
        const errors = lintProject(project).filter((i) => i.level === "error");
        expect(errors, `${tpl.id} @ ${locale} (${contentLocaleFor(locale)})`).toHaveLength(0);
      }
    }
  });

  it("embeds valid images that are all referenced", () => {
    for (const tpl of TEMPLATES) {
      const project = tpl.build("en");
      const images = project.images ?? {};
      for (const [ref, image] of Object.entries(images)) {
        expect(validateImage(image), `${tpl.id} image ${ref}`).toBe(null);
        // Every embedded image must be referenced or the API returns 400.
        const serialized = serializeRequest(project);
        expect(serialized.assets?.[ref], `${tpl.id} image ${ref} referenced`).toBeDefined();
      }
    }
  });

  it("found-dog template needs the images header on jev-latest", () => {
    const tpl = TEMPLATES.find((t) => t.id === "found-dog-images")!;
    const project = tpl.build("en");
    expect(project.model).toBe("jev-latest");
    const request = serializeRequest(project);
    expect(Object.keys(request.assets ?? {})).toHaveLength(2);
    expect(requestNeedsImagesHeader(request)).toBe(true);
  });

  it("every template produces runnable copy snippets (model + auth + conditional images header)", () => {
    // End-to-end: the same chain the TopBar copy menu runs
    // (build -> serialize -> override settings model -> buildCurl/buildPython).
    for (const tpl of TEMPLATES) {
      const project = tpl.build("en");
      const request = { ...serializeRequest(project), model: project.model };
      for (const snippet of [buildCurl(request), buildPython(request)]) {
        expect(snippet, `${tpl.id} auth`).toContain("TYPESAFE_API_KEY");
        // buildCurl is compact JSON; buildPython embeds indented JSON inside a
        // json.loads("...") string literal, so quotes come backslash-escaped.
        const flat = snippet.replace(/\\/g, "");
        const hasModel =
          flat.includes(`"model":"${project.model}"`) ||
          flat.includes(`"model": "${project.model}"`);
        expect(hasModel, `${tpl.id} model ${project.model}`).toBe(true);
        const needsHeader = requestNeedsImagesHeader(request);
        if (needsHeader) {
          expect(snippet, `${tpl.id} images header`).toContain(IMAGES_HEADER);
          // The body must carry the referenced assets or the API returns 400.
          expect(request.assets, `${tpl.id} assets`).toBeDefined();
          for (const ref of Object.keys(request.assets ?? {})) {
            expect(snippet, `${tpl.id} asset ${ref} in body`).toContain(ref);
          }
        } else {
          expect(snippet, `${tpl.id} no images header`).not.toContain(IMAGES_HEADER);
        }
      }
    }
  });

  it("mug box template pins jev-preview with a box question", () => {
    const tpl = TEMPLATES.find((t) => t.id === "mug-box-locate")!;
    const project = tpl.build("en");
    expect(project.model).toBe("jev-preview");
    expect(project.questions.some((q) => q.type === "box")).toBe(true);
    const request = serializeRequest(project);
    expect(request.assets?.["img_kitchen"]).toMatchObject({ type: "image", format: "png" });
    expect(requestNeedsImagesHeader(request)).toBe(true);
  });
});
