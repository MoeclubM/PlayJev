import { describe, expect, it } from "vitest";
import type { JevRequest } from "../types/api";
import type { ProjectImage } from "../types/project";
import {
  buildCurl,
  buildPython,
  findUsedRefs,
  imageFileBytes,
  modelSupportsBox,
  modelSupportsImages,
  parseDataUrl,
  requestNeedsImagesHeader,
  validateImage,
} from "./assets";

function image(overrides: Partial<ProjectImage> = {}): ProjectImage {
  return { name: "a.jpg", format: "jpg", dataBase64: "AAAA", width: 800, height: 600, ...overrides };
}

describe("validateImage", () => {
  it("accepts a normal image", () => {
    expect(validateImage(image())).toBe(null);
  });

  it("rejects images outside the side limits", () => {
    expect(validateImage(image({ width: 100, height: 600 }))).toBe("too_small_side");
    expect(validateImage(image({ width: 1600, height: 600 }))).toBe("too_large_side");
  });

  it("rejects 256x256 (below the 78,400 pixel minimum)", () => {
    expect(validateImage(image({ width: 256, height: 256 }))).toBe("too_few_pixels");
  });

  it("rejects oversized files", () => {
    // 16 MiB + 1 byte of decoded data
    const big = "A".repeat(Math.ceil(((16 * 1024 * 1024 + 1) * 4) / 3));
    expect(validateImage(image({ width: 1568, height: 1568, dataBase64: big }))).toBe("file_too_large");
  });
});

describe("imageFileBytes", () => {
  it("decodes base64 length to file bytes", () => {
    expect(imageFileBytes(image({ dataBase64: "AAAA" }))).toBe(3);
    expect(imageFileBytes(image({ dataBase64: "AAA=" }))).toBe(2);
    expect(imageFileBytes(image({ dataBase64: "AA==" }))).toBe(1);
  });
});

describe("findUsedRefs", () => {
  const request: JevRequest = {
    state: { photo: "img_aaa" },
    model: "jev-preview",
    questions: {
      q: { type: "noul", instructions: "Is the dog in `photo` the same as in img_bbb?" },
    },
  };

  it("matches whole values and mid-sentence references", () => {
    expect(findUsedRefs(request, ["img_aaa", "img_bbb", "img_zzz"])).toEqual(new Set(["img_aaa", "img_bbb"]));
  });

  it("ignores object keys", () => {
    const keyed: JevRequest = {
      state: "nothing here",
      model: "jev-latest",
      questions: { img_aaa: { type: "noul", instructions: "plain text" } },
    };
    expect(findUsedRefs(keyed, ["img_aaa"])).toEqual(new Set());
  });
});

describe("requestNeedsImagesHeader", () => {
  it("is true with assets or box questions only", () => {
    const plain: JevRequest = {
      state: "x",
      model: "jev-latest",
      questions: { n: { type: "noul", instructions: "Is this urgent?" } },
    };
    expect(requestNeedsImagesHeader(plain)).toBe(false);
    expect(
      requestNeedsImagesHeader({
        ...plain,
        assets: { img_1: { type: "image", format: "jpg", data_base64: "AAAA" } },
      })
    ).toBe(true);
    expect(
      requestNeedsImagesHeader({
        ...plain,
        questions: { m: { type: "box", instructions: "the mug in `photo`" } },
      })
    ).toBe(true);
  });
});

describe("model gates", () => {
  it("box needs jev-preview or jev-1.14", () => {
    expect(modelSupportsBox("jev-preview")).toBe(true);
    expect(modelSupportsBox("jev-1.14.0")).toBe(true);
    expect(modelSupportsBox("jev-latest")).toBe(false);
    expect(modelSupportsBox("jev-1.13.0")).toBe(false);
  });

  it("images work on jev-latest/preview and 1.13+", () => {
    expect(modelSupportsImages("jev-latest")).toBe(true);
    expect(modelSupportsImages("jev-preview")).toBe(true);
    expect(modelSupportsImages("jev-1.13.0")).toBe(true);
    expect(modelSupportsImages("jev-1.14.0")).toBe(true);
    expect(modelSupportsImages("jev-1.12.0")).toBe(false);
  });
});

describe("parseDataUrl", () => {
  it("parses png/jpeg data URLs and rejects the rest", () => {
    expect(parseDataUrl("data:image/png;base64,AAAA")).toEqual({ format: "png", dataBase64: "AAAA" });
    expect(parseDataUrl("data:image/jpeg;base64,AAAA")).toEqual({ format: "jpeg", dataBase64: "AAAA" });
    expect(parseDataUrl("data:image/gif;base64,AAAA")).toBe(null);
    expect(parseDataUrl("not-a-data-url")).toBe(null);
  });
});

describe("buildCurl", () => {
  const plain: JevRequest = {
    state: "hi",
    model: "jev-latest",
    questions: { n: { type: "noul", instructions: "Is this urgent?" } },
  };

  it("emits auth + content-type headers and the JSON body", () => {
    const curl = buildCurl(plain);
    expect(curl).toContain("https://api.typesafe.ai/v1/systemone");
    expect(curl).toContain("Authorization: Bearer $TYPESAFE_API_KEY");
    expect(curl).toContain('"model":"jev-latest"');
    expect(curl).not.toContain("TypeSafe-Danger-Zone-Images");
  });

  it("adds the images header for box/asset requests and honors a custom upstream", () => {
    const boxed: JevRequest = {
      state: { photo: "img_1" },
      model: "jev-preview",
      questions: { m: { type: "box", instructions: "the mug in `photo`" } },
      assets: { img_1: { type: "image", format: "jpg", data_base64: "AAAA" } },
    };
    const curl = buildCurl(boxed, "https://mirror.example/v1/systemone");
    expect(curl).toContain("TypeSafe-Danger-Zone-Images: true");
    expect(curl).toContain("https://mirror.example/v1/systemone");
  });

  it("shell-escapes single quotes in the body", () => {
    const tricky: JevRequest = {
      state: "it's quoted",
      model: "jev-latest",
      questions: { n: { type: "noul", instructions: "Say 'hi'?" } },
    };
    // The body must stay inside one single-quoted shell string.
    expect(buildCurl(tricky)).toContain(`'\\''`);
  });
});

describe("buildPython", () => {
  it("emits a stdlib-only snippet with env-var auth", () => {
    const request: JevRequest = {
      state: "hi",
      model: "jev-latest",
      questions: { n: { type: "noul", instructions: "Is this urgent?" } },
    };
    const py = buildPython(request);
    expect(py).toContain("import urllib.request");
    expect(py).toContain(`os.environ['TYPESAFE_API_KEY']`);
    expect(py).toContain("jev-latest");
    expect(py).not.toContain("TypeSafe-Danger-Zone-Images");
  });

  it("adds the images header for box/asset requests", () => {
    const request: JevRequest = {
      state: { photo: "img_1" },
      model: "jev-preview",
      questions: { m: { type: "box", instructions: "the mug in `photo`" } },
      assets: { img_1: { type: "image", format: "jpg", data_base64: "AAAA" } },
    };
    expect(buildPython(request)).toContain('"TypeSafe-Danger-Zone-Images": "true"');
  });
});
