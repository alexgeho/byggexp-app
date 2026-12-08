import {
  isDagbokOnly,
  isEgenkontrollOnly,
  isSoloMode,
  isSoloModule,
} from "../companyModules";

const snap = (plan, enabled) => ({ plan, enabled });

describe("solo plans", () => {
  it("the dagbok plan is Dagbok-only", () => {
    expect(isDagbokOnly(snap("dagbok", null))).toBe(true);
    expect(isEgenkontrollOnly(snap("dagbok", null))).toBe(false);
  });

  it("only dagbok (+ projects + core) enabled is Dagbok-only", () => {
    expect(
      isDagbokOnly(snap("pro", ["projects", "dagbok", "dashboard", "profile"])),
    ).toBe(true);
    expect(isDagbokOnly(snap(null, ["dagbok"]))).toBe(true);
  });

  it("dagbok next to another module is not solo", () => {
    expect(isDagbokOnly(snap("pro", ["projects", "dagbok", "shifts"]))).toBe(
      false,
    );
    expect(isDagbokOnly(snap("pro", ["projects", "dagbok", "kma"]))).toBe(
      false,
    );
  });

  it("without dagbok enabled it is not Dagbok-only", () => {
    expect(isDagbokOnly(snap("pro", ["projects", "dashboard"]))).toBe(false);
    expect(isDagbokOnly(snap(null, null))).toBe(false);
    expect(isDagbokOnly(null)).toBe(false);
  });

  it("egenkontroll keeps its rule (plan or only kma)", () => {
    expect(isEgenkontrollOnly(snap("egenkontroll", null))).toBe(true);
    expect(isEgenkontrollOnly(snap("pro", ["kma", "projects"]))).toBe(true);
    expect(isEgenkontrollOnly(snap("pro", ["kma", "dagbok"]))).toBe(false);
  });

  it("isSoloMode is either solo plan", () => {
    expect(isSoloMode(snap("dagbok", null))).toBe(true);
    expect(isSoloMode(snap("egenkontroll", null))).toBe(true);
    expect(isSoloMode(snap("pro", ["projects", "shifts", "dagbok"]))).toBe(
      false,
    );
  });

  it("isSoloModule is the one shared rule", () => {
    expect(isSoloModule(snap("x", ["tools"]), "x", "tools")).toBe(true);
    expect(isSoloModule(snap(null, ["tools", "billing"]), "x", "tools")).toBe(
      true,
    );
  });

  it("defaults to the loaded state (nothing loaded = not solo)", () => {
    expect(isDagbokOnly()).toBe(false);
    expect(isSoloMode()).toBe(false);
  });
});
