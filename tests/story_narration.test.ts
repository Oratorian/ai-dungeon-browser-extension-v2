import { afterEach, beforeEach, expect, it } from "vitest";
import { get } from "svelte/store";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { isStoryNarrationPassword } from "@/shared/story_narration";
import { Storage } from "@/storage";

const initialSettings = structuredClone(get(Storage.settings));
beforeEach(() => Storage.settings.set(structuredClone(initialSettings)));
afterEach(() => Storage.settings.set(structuredClone(initialSettings)));

it("accepts the exact case-sensitive password and pasted outer whitespace", () => {
  expect(isStoryNarrationPassword("RWUpxq9xsA")).toBe(true);
  expect(isStoryNarrationPassword(" \t\nRWUpxq9xsA\r\n ")).toBe(true);
});

it("rejects wrong case, partial passwords, inner whitespace and full URLs", () => {
  for (const value of ["", "   ", "rwupxq9xsa", "RWUPXQ9XSA", "RWUpxq9xsa", "RWUpxq9xs", "RWUpxq9xsA!",
    "RWUpxq 9xsA", "prefixRWUpxq9xsA", "https://play.aidungeon.com/scenario/RWUpxq9xsA"]) {
    expect(isStoryNarrationPassword(value)).toBe(false);
  }
});

it("starts AI Dungeon narration locked and disabled without changing LynxCatAI defaults", async () => {
  await Storage.load();
  expect(get(Storage.settings)).toMatchObject({ storyNarrationUnlocked: false, storyNarrationEnabled: false,
    lynxStoryNarration: true, secretTtsVoice: "M5" });
});

it("loads older settings with locked/off defaults while preserving narration preferences", async () => {
  await fakeBrowser.storage.local.set({ settings: { lynxStoryNarration: false, secretTtsVoice: "F3", volume: 37,
    novelTtsEnabled: true, novelTtsQueue: 7 } });
  await Storage.load();
  expect(get(Storage.settings)).toMatchObject({ storyNarrationUnlocked: false, storyNarrationEnabled: false,
    lynxStoryNarration: false, secretTtsVoice: "F3", volume: 37, novelTtsEnabled: true, novelTtsQueue: 7 });
});

it.each([true, false])("restores a saved unlock with narration enabled=%s after settings reload", async enabled => {
  await fakeBrowser.storage.local.set({ settings: { storyNarrationUnlocked: true, storyNarrationEnabled: enabled,
    lynxStoryNarration: false, secretTtsVoice: "M2" } });
  await Storage.load();
  Storage.settings.set(structuredClone(initialSettings));
  await Storage.load();
  expect(get(Storage.settings)).toMatchObject({ storyNarrationUnlocked: true, storyNarrationEnabled: enabled,
    lynxStoryNarration: false, secretTtsVoice: "M2" });
});
