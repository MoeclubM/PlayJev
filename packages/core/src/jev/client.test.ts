import { describe, expect, it } from "vitest";
import { evaluate } from "../jev/client";
import type { JevRequest } from "../types/api";

function stubFetch(capture: Record<string, string>) {
  return (async (_url: string, init: { headers: Record<string, string> }) => {
    Object.assign(capture, init.headers);
    return {
      ok: true,
      json: async () => ({ model: "jev-1.14.0", answers: {}, usage: {} }),
    };
  }) as unknown as typeof fetch;
}

describe("evaluate images header", () => {
  it("sends the images header only when needed", async () => {
    const plain: JevRequest = {
      state: "hi", model: "jev-latest",
      questions: { n: { type: "noul", instructions: "Is this urgent?" } },
    };
    const h1: Record<string, string> = {};
    await evaluate({ endpoint: "/api", apiKey: "k" }, plain, { fetchImpl: stubFetch(h1) });
    expect(h1["TypeSafe-Danger-Zone-Images"]).toBeUndefined();

    const withBox: JevRequest = {
      state: { photo: "img_1" }, model: "jev-preview",
      questions: { m: { type: "box", instructions: "the mug in `photo`" } },
      assets: { img_1: { type: "image", format: "jpg", data_base64: "AAAA" } },
    };
    const h2: Record<string, string> = {};
    await evaluate({ endpoint: "/api", apiKey: "k" }, withBox, { fetchImpl: stubFetch(h2) });
    expect(h2["TypeSafe-Danger-Zone-Images"]).toBe("true");
  });
});
