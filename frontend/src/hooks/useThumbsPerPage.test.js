import { renderHook, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Fake matchMedia driven by a settable width; the hook reads it at import time.
function installMatchMedia(width) {
  const state = { width, listeners: new Set() };
  window.matchMedia = (query) => {
    const min = Number(/min-width: (\d+)px/.exec(query)[1]);
    return {
      get matches() {
        return state.width >= min;
      },
      addEventListener: (_type, fn) => state.listeners.add(fn),
      removeEventListener: (_type, fn) => state.listeners.delete(fn),
    };
  };
  return state;
}

async function loadHook() {
  vi.resetModules();
  return (await import("./useThumbsPerPage")).default;
}

describe("useThumbsPerPage", () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it.each([
    [1440, 5],
    [1000, 4],
    [700, 3],
    [500, 2],
    [320, 1],
  ])("shows the right number of thumbnails at %ipx", async (width, expected) => {
    installMatchMedia(width);
    const useThumbsPerPage = await loadHook();
    const { result } = renderHook(() => useThumbsPerPage());
    expect(result.current).toBe(expected);
  });

  it("updates when the width changes", async () => {
    const state = installMatchMedia(1440);
    const useThumbsPerPage = await loadHook();
    const { result } = renderHook(() => useThumbsPerPage());
    act(() => {
      state.width = 320;
      state.listeners.forEach((fn) => fn());
    });
    expect(result.current).toBe(1);
  });

  it("keeps the desktop count of 5 when matchMedia is missing", async () => {
    window.matchMedia = undefined;
    const useThumbsPerPage = await loadHook();
    const { result } = renderHook(() => useThumbsPerPage());
    expect(result.current).toBe(5);
  });
});
