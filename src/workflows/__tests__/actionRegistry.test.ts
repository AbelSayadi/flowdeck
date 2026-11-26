import { describe, expect, it } from "vitest";
import {
  ACTION_REGISTRY,
  getActionDef,
  getDefaultParamsForAction,
  interpolateTemplate,
} from "@/workflows/actionRegistry";

describe("workflow actionRegistry & templates", () => {
  it("interpolates built-in and custom workflow variables", () => {
    const out = interpolateTemplate(
      "Project={{project}} Input={{input}} Date={{date}} Unknown={{missing}}",
      { input: "ship polish", project: "FlowDeck" }
    );
    expect(out).toContain("Project=FlowDeck");
    expect(out).toContain("Input=ship polish");
    expect(out).toMatch(/Date=\d{4}-\d{2}-\d{2}/);
    expect(out).toContain("Unknown={{missing}}");
  });

  it("exposes condition and set_var logic actions with sensible defaults", () => {
    expect(getActionDef("set_var")?.category).toBe("Logic");
    expect(getActionDef("condition")?.category).toBe("Logic");

    const condDefaults = getDefaultParamsForAction("condition");
    expect(condDefaults.operator).toBe("not_empty");
    expect(condDefaults.onFalse).toBe("skip_next");
    expect(ACTION_REGISTRY.length).toBeGreaterThanOrEqual(12);
  });
});
