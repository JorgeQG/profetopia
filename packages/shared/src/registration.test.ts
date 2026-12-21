import { describe, expect, it } from "vitest";
import { adminReviewSchema, normalizeChileanMobile, signUpSchema } from "./registration";

describe("celular chileno", () => {
  it("acepta las formas comunes", () => {
    expect(normalizeChileanMobile("9 1234 5678")).toBe("+56912345678");
    expect(normalizeChileanMobile("+56 9 1234 5678")).toBe("+56912345678");
    expect(normalizeChileanMobile("912345678")).toBe("+56912345678");
  });
  it("rechaza fijos y largos equivocados", () => {
    expect(normalizeChileanMobile("22 123 4567")).toBeNull();
    expect(normalizeChileanMobile("9 1234 567")).toBeNull();
  });
});

describe("esquemas", () => {
  it("el registro normaliza el correo", () => {
    const r = signUpSchema.parse({ kind: "guardian", fullName: " Ana ", email: " Ana@Example.COM ", password: "12345678" });
    expect(r.email).toBe("ana@example.com");
    expect(r.fullName).toBe("Ana");
  });
  it("rechazar exige motivo; verificar exige materias y vigencia", () => {
    expect(adminReviewSchema.safeParse({ decision: "reject", note: "" }).success).toBe(false);
    expect(adminReviewSchema.safeParse({ decision: "verify", approvedSubjects: [], validMonths: 12 }).success).toBe(false);
    expect(adminReviewSchema.safeParse({ decision: "verify", approvedSubjects: ["quimica"], validMonths: "12" }).success).toBe(true);
  });
});
