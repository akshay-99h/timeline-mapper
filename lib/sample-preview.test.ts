import { describe, expect, it } from "vitest";

import { mapTheme, OFFLINE_MAP_THEME } from "./mapstyle";
import { SAMPLE_NAME } from "./sample";
import { useApp } from "./store";

describe("sample preview", () => {
  it("opens the complete sample directly without changing the saved name", () => {
    const original = useApp.getState();
    try {
      useApp.setState({ lastName: "My saved journey" });
      useApp.getState().loadSamplePreview();
      const preview = useApp.getState();

      expect(preview.step).toBe(2);
      expect(preview.currentConfig().mapThemeId).toBe(OFFLINE_MAP_THEME.id);
      expect(mapTheme(preview.currentConfig().mapThemeId).style).toMatchObject({
        sources: { grid: { type: "geojson", data: expect.any(Object) } },
      });
      expect(preview.journeyName).toBe(SAMPLE_NAME);
      expect(preview.lastName).toBe("My saved journey");
      expect(preview.data?.points.length).toBeGreaterThan(2);
      expect(preview.rangeStart).toBe(preview.data?.summary.start);
      expect(preview.rangeEnd).toBe(preview.data?.summary.end);
    } finally {
      useApp.setState(original, true);
    }
  });
});
