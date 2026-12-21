import { describe, expect, it } from "vitest";
import { canTransition, holdsCalendar, isTerminal } from "./booking-state";
import {
  ackDeadline,
  blockedRange,
  divRoundHalfUp,
  effectiveCommissionPct,
  lessonSubtotalClp,
  formatRating,
  listingScore,
  ratingIsPassing,
  netOfVatClp,
  priceSplit,
  tierFor,
  type PriceTier,
} from "./pricing";

describe("divRoundHalfUp", () => {
  it("redondea mitad hacia arriba con enteros", () => {
    expect(divRoundHalfUp(5, 2)).toBe(3);
    expect(divRoundHalfUp(4, 2)).toBe(2);
    expect(divRoundHalfUp(7, 3)).toBe(2);
    expect(divRoundHalfUp(8, 3)).toBe(3);
    expect(divRoundHalfUp(0, 7)).toBe(0);
  });

  it("rechaza lo que no es entero", () => {
    expect(() => divRoundHalfUp(1.5, 2)).toThrow();
    expect(() => divRoundHalfUp(1, 0)).toThrow();
  });
});

describe("lessonSubtotalClp", () => {
  it("valor por alumno-hora × alumnos × duración", () => {
    expect(lessonSubtotalClp(18_000, 1, 60)).toBe(18_000);
    expect(lessonSubtotalClp(18_000, 1, 90)).toBe(27_000);
    expect(lessonSubtotalClp(15_000, 3, 120)).toBe(90_000);
  });

  it("redondea al peso, mitad hacia arriba", () => {
    // 12.345 × 90 / 60 = 18.517,5 → 18.518
    expect(lessonSubtotalClp(12_345, 1, 90)).toBe(18_518);
  });
});

describe("tierFor", () => {
  const tiers: PriceTier[] = [
    { modalityGroup: "online", minParty: 1, perLearnerHourClp: 18_000 },
    { modalityGroup: "online", minParty: 2, perLearnerHourClp: 15_000 },
    { modalityGroup: "in_person", minParty: 1, perLearnerHourClp: 22_000 },
  ];

  it("toma el mayor tramo que no supera el número de alumnos", () => {
    expect(tierFor(tiers, "online", 1)?.perLearnerHourClp).toBe(18_000);
    expect(tierFor(tiers, "online", 4)?.perLearnerHourClp).toBe(15_000);
    expect(tierFor(tiers, "in_person", 3)?.perLearnerHourClp).toBe(22_000);
  });

  it("sin tramo de esa modalidad, la clase no se ofrece", () => {
    expect(tierFor(tiers.filter((t) => t.modalityGroup === "online"), "in_person", 1)).toBeNull();
  });
});

describe("priceSplit", () => {
  it("ejemplo: clase de $27.000 al 20%", () => {
    const s = priceSplit(27_000, 20);
    expect(s.netTotalClp).toBe(22_689);
    expect(s.saleVatClp).toBe(4_311);
    expect(s.commissionClp).toBe(4_538);
    expect(s.providerPayoutClp).toBe(18_151);
  });

  it("si las clases resultan exentas (IVA 0), el neto es el total", () => {
    const s = priceSplit(27_000, 20, 0);
    expect(s.netTotalClp).toBe(27_000);
    expect(s.saleVatClp).toBe(0);
  });

  it("las partes siempre suman el total", () => {
    for (let total = 1; total < 200_000; total += 997) {
      for (const pct of [7, 15, 20, 23, 30]) {
        const s = priceSplit(total, pct);
        expect(s.saleVatClp + s.commissionClp + s.providerPayoutClp).toBe(total);
        expect(s.providerPayoutClp).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("total cero", () => {
    expect(netOfVatClp(0)).toBe(0);
  });
});

describe("effectiveCommissionPct", () => {
  it("puja más recargo vigente", () => {
    expect(effectiveCommissionPct(20, 5, true)).toBe(25);
    expect(effectiveCommissionPct(20, 5, false)).toBe(20);
  });

  it("el lanzamiento reemplaza la tasa, aunque haya recargo", () => {
    expect(effectiveCommissionPct(25, 5, true, true)).toBe(7);
  });
});

describe("listingScore", () => {
  it("la nota pesa más que la comisión", () => {
    expect(listingScore(6.9, 40, 15)).toBeGreaterThan(listingScore(4.9, 40, 30));
  });

  it("sin reseñas cuenta como 4,0", () => {
    expect(listingScore(null, 0, 20)).toBe(listingScore(5.5, 10, 20));
  });
});

describe("agenda", () => {
  const start = new Date("2027-03-01T15:00:00Z");

  it("a domicilio aparta el margen antes y después", () => {
    const r = blockedRange(start, 90, "at_client", 30);
    expect(r.from.toISOString()).toBe("2027-03-01T14:30:00.000Z");
    expect(r.to.toISOString()).toBe("2027-03-01T17:00:00.000Z");
  });

  it("online y donde el profe no apartan margen", () => {
    const r = blockedRange(start, 60, "online", 30);
    expect(r.from.toISOString()).toBe("2027-03-01T15:00:00.000Z");
    expect(r.to.toISOString()).toBe("2027-03-01T16:00:00.000Z");
  });

  it("plazo para acusar recibo: 12 h o el inicio, lo que ocurra primero", () => {
    const paid = new Date("2027-03-01T08:00:00Z");
    expect(ackDeadline(paid, new Date("2027-03-03T15:00:00Z")).toISOString()).toBe("2027-03-01T20:00:00.000Z");
    expect(ackDeadline(paid, start).toISOString()).toBe(start.toISOString());
  });
});

describe("máquina de estados", () => {
  it("pagar confirma; vencida es terminal", () => {
    expect(canTransition("pending_payment", "confirmed")).toBe(true);
    expect(canTransition("expired", "confirmed")).toBe(false);
    expect(isTerminal("expired")).toBe(true);
  });

  it("el checkout ya ocupa la agenda", () => {
    expect(holdsCalendar("pending_payment")).toBe(true);
    expect(holdsCalendar("cancelled")).toBe(false);
  });
});

describe("notas de 1 a 7", () => {
  it("se muestran con un decimal y coma, redondeando mitad hacia arriba", () => {
    expect(formatRating(6.85)).toBe("6,9");
    expect(formatRating(7)).toBe("7,0");
    expect(formatRating(3.95)).toBe("4,0");
  });
  it("aprueba desde 4,0", () => {
    expect(ratingIsPassing(4)).toBe(true);
    expect(ratingIsPassing(3.94)).toBe(false);
    expect(ratingIsPassing(3.95)).toBe(true);
  });
});
