import { describe, expect, it } from "vitest";
import { parseLocation } from "../navigation";

describe("query-param navigation", () => {
  it("parses valid tabs", () => {
    expect(parseLocation("?tab=predictions").tab).toBe("predictions");
    expect(parseLocation("?tab=statin").tab).toBe("statin");
  });

  it("parses utility pages", () => {
    expect(parseLocation("?page=methods").page).toBe("methods");
    expect(parseLocation("?page=reviewer").page).toBe("reviewer");
  });

  it("falls back to Overview for an invalid tab with a notice", () => {
    const state = parseLocation("?tab=not-real");
    expect(state.tab).toBeNull();
    expect(state.page).toBeNull();
    expect(state.notice).toContain("Unknown tab");
  });

  it("falls back to 404 for an invalid page", () => {
    const state = parseLocation("?page=not-real");
    expect(state.page).toBe("404");
    expect(state.notice).toContain("Unknown page");
  });

  it("defaults to Overview", () => {
    expect(parseLocation("")).toEqual({ tab: null, page: null, notice: null });
  });
});
