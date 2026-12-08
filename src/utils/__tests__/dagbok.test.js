import {
  clearPrefilled,
  daysNewestFirst,
  emptyDagbokForm,
  entryToForm,
  formToPayload,
  hasContent,
  isFormDirty,
  mergePrefill,
  parseCrewCount,
  signedLine,
  weatherCrewLine,
  workLine,
  ymdToDate,
} from "../dagbok";

// dateLocale reads the language off the i18n instance — stub it under jest.
jest.mock("../../i18n", () => ({
  __esModule: true,
  default: { language: "sv" },
}));

const prefill = {
  weather: "Molnigt",
  temperature: "+4°C",
  crewCount: 3,
  personnel: "Anna, Bo, Cecilia",
};

describe("mergePrefill", () => {
  it("fills the empty crew fields, never the weather (owner 08.12)", () => {
    const form = emptyDagbokForm("2026-12-08");
    expect(mergePrefill(form, prefill)).toEqual({
      ...form,
      crewCount: "3",
      personnel: "Anna, Bo, Cecilia",
    });
  });

  it("never overwrites what the user typed", () => {
    const form = {
      ...emptyDagbokForm("2026-12-08"),
      weather: "Sol",
      crewCount: "5",
    };
    const next = mergePrefill(form, prefill);
    expect(next.weather).toBe("Sol");
    expect(next.crewCount).toBe("5");
    expect(next.temperature).toBe("");
    expect(next.personnel).toBe("Anna, Bo, Cecilia");
  });

  it("whitespace-only counts as empty", () => {
    const form = { ...emptyDagbokForm(), personnel: "  " };
    expect(mergePrefill(form, prefill).personnel).toBe("Anna, Bo, Cecilia");
  });

  it("skips empty prefill parts and a crew of 0", () => {
    const form = emptyDagbokForm();
    const next = mergePrefill(form, {
      weather: "",
      temperature: null,
      crewCount: 0,
      personnel: "",
    });
    expect(next).toBe(form);
  });

  it("does not touch the long text fields or the date", () => {
    const form = { ...emptyDagbokForm("2026-12-01"), notes: "" };
    const next = mergePrefill(form, {
      ...prefill,
      notes: "x",
      date: "2026-01-01",
      workPerformed: "y",
    });
    expect(next.notes).toBe("");
    expect(next.workPerformed).toBe("");
    expect(next.date).toBe("2026-12-01");
  });

  it("returns the form unchanged without a prefill", () => {
    const form = emptyDagbokForm();
    expect(mergePrefill(form, null)).toBe(form);
    expect(mergePrefill(form, undefined)).toBe(form);
  });
});

describe("clearPrefilled (date changed on a new day)", () => {
  it("clears untouched prefilled values, keeps edited ones", () => {
    const form = {
      ...emptyDagbokForm(),
      weather: "Molnigt",
      temperature: "+7°C",
      crewCount: "3",
    };
    const next = clearPrefilled(form, {
      weather: "Molnigt",
      temperature: "+4°C",
      crewCount: "3",
    });
    expect(next.weather).toBe("");
    expect(next.temperature).toBe("+7°C");
    expect(next.crewCount).toBe("");
  });

  it("then a new prefill fills the cleared fields only", () => {
    const form = { ...emptyDagbokForm(), crewCount: "3", personnel: "Jag" };
    const cleared = clearPrefilled(form, { crewCount: "3" });
    const next = mergePrefill(cleared, { ...prefill, crewCount: 5 });
    expect(next.crewCount).toBe("5");
    expect(next.personnel).toBe("Jag");
  });

  it("returns the same form when nothing was prefilled", () => {
    const form = emptyDagbokForm();
    expect(clearPrefilled(form, {})).toBe(form);
    expect(clearPrefilled(form, undefined)).toBe(form);
  });
});

describe("form <-> entry", () => {
  const entry = {
    _id: "e1",
    projectId: "p1",
    date: "2026-12-08",
    weather: "Sol",
    temperature: "-2°C",
    crewCount: 4,
    personnel: "A, B",
    workPerformed: "Gjutning",
    deviations: null,
    materials: "Betong",
    notes: undefined,
  };

  it("entryToForm turns everything into strings", () => {
    const form = entryToForm(entry);
    expect(form.date).toBe("2026-12-08");
    expect(form.crewCount).toBe("4");
    expect(form.deviations).toBe("");
    expect(form.notes).toBe("");
  });

  it("formToPayload trims text and makes crewCount a number", () => {
    const body = formToPayload(
      { ...entryToForm(entry), weather: " Sol ", crewCount: " 12 " },
      "p1",
    );
    expect(body).toEqual({
      projectId: "p1",
      date: "2026-12-08",
      weather: "Sol",
      temperature: "-2°C",
      crewCount: 12,
      personnel: "A, B",
      workPerformed: "Gjutning",
      deviations: "",
      hinder: "",
      materials: "Betong",
      notes: "",
    });
  });

  it("formToPayload: empty crew is null, no projectId on update", () => {
    const body = formToPayload({ ...emptyDagbokForm("2026-12-08") });
    expect(body.crewCount).toBeNull();
    expect(body).not.toHaveProperty("projectId");
  });

  it("parseCrewCount", () => {
    expect(parseCrewCount("7")).toBe(7);
    expect(parseCrewCount(" 7 pers")).toBe(7);
    expect(parseCrewCount("")).toBeNull();
    expect(parseCrewCount(null)).toBeNull();
    expect(parseCrewCount(3)).toBe(3);
  });

  it("isFormDirty / hasContent", () => {
    expect(isFormDirty(entryToForm(entry), entry)).toBe(false);
    expect(isFormDirty({ ...entryToForm(entry), notes: "x" }, entry)).toBe(
      true,
    );
    expect(
      isFormDirty({ ...entryToForm(entry), date: "2026-12-09" }, entry),
    ).toBe(true);
    // A new day: the date alone is not a change.
    expect(isFormDirty(emptyDagbokForm("2026-12-08"), null)).toBe(false);
    expect(isFormDirty({ ...emptyDagbokForm(), weather: "Sol" }, null)).toBe(
      true,
    );
    expect(hasContent(emptyDagbokForm())).toBe(false);
    expect(hasContent({ ...emptyDagbokForm(), notes: "x" })).toBe(true);
  });
});

describe("formatting", () => {
  it("signedLine: name and local time, empty when unsigned", () => {
    const at = new Date(2026, 11, 8, 14, 5);
    expect(
      signedLine({ signedAt: at.toISOString(), signedByName: "Roger E" }),
    ).toBe("Roger E, 2026-12-08 14:05");
    expect(signedLine({ signedAt: at.toISOString(), signedByName: "" })).toBe(
      "2026-12-08 14:05",
    );
    expect(signedLine({ signedAt: null, signedByName: "X" })).toBe("");
    expect(signedLine(null)).toBe("");
  });

  it("weatherCrewLine joins only what is there", () => {
    const crew = (n) => `${n} pers.`;
    expect(
      weatherCrewLine(
        { weather: "Sol", temperature: "+3°C", crewCount: 4 },
        crew,
      ),
    ).toBe("Sol · +3°C · 4 pers.");
    expect(weatherCrewLine({ weather: "", crewCount: 0 }, crew)).toBe("");
    expect(weatherCrewLine({ temperature: "+1" }, crew)).toBe("+1");
  });

  it("workLine: first line of the first filled text", () => {
    expect(workLine({ workPerformed: "Gjutning\nform" })).toBe("Gjutning");
    expect(workLine({ workPerformed: " ", deviations: "Regn" })).toBe("Regn");
    expect(workLine({})).toBe("");
  });

  it("ymdToDate is local midnight", () => {
    const d = ymdToDate("2026-12-08");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([
      2026, 11, 8, 0,
    ]);
    expect(ymdToDate("")).toBeNull();
    expect(ymdToDate("08.12.2026")).toBeNull();
  });

  it("daysNewestFirst", () => {
    expect(
      daysNewestFirst([
        { date: "2026-12-01" },
        { date: "2026-12-08" },
        { date: "2026-12-03" },
      ]).map((e) => e.date),
    ).toEqual(["2026-12-08", "2026-12-03", "2026-12-01"]);
    expect(daysNewestFirst(null)).toEqual([]);
  });
});
