import { describe, expect, it } from "vitest";
import { formatClp } from "./platform";

describe("formatClp", () => {
  it("separa miles con punto", () => {
    expect(formatClp(0)).toBe("$0");
    expect(formatClp(900)).toBe("$900");
    expect(formatClp(35000)).toBe("$35.000");
    expect(formatClp(1234567)).toBe("$1.234.567");
  });

  it("muestra negativos", () => {
    expect(formatClp(-5000)).toBe("-$5.000");
  });

  it("rechaza montos no enteros", () => {
    expect(() => formatClp(10.5)).toThrow(RangeError);
  });
});
