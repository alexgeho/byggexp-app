import { shortPersonName } from "../personName";

describe("shortPersonName", () => {
  it("keeps the first name and the last name's initial", () => {
    expect(shortPersonName("Roger Eriksson")).toBe("Roger E.");
    expect(shortPersonName("Hadjie Angela Lind")).toBe("Hadjie L.");
  });
  it("leaves one word and empty values alone", () => {
    expect(shortPersonName("Adam")).toBe("Adam");
    expect(shortPersonName("  ")).toBe("");
    expect(shortPersonName(undefined)).toBe("");
  });
});
