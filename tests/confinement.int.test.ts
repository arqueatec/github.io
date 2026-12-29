/** Integração do módulo de confinamento (peso, ganho e GMD). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@/db";
import { createAnimal } from "@/server/services/animals";
import { createWeighings } from "@/server/services/health";
import { closeConfinement, listConfinements, openConfinement } from "@/server/services/confinement";
import { freshDb, hasDb, makeUsers } from "./helpers/db";

const d = hasDb ? describe : describe.skip;

d("confinamento (integração)", () => {
  let db: DB;
  let close: () => Promise<void>;
  let U: Awaited<ReturnType<typeof makeUsers>>;

  beforeAll(async () => {
    ({ db, close } = await freshDb());
    U = await makeUsers(db);
    await createAnimal(db, U.A, { tag: "B100", sex: "M", species: "bovino", category: "garrote", entryDate: "2026-01-01" });
    await createAnimal(db, U.A, { tag: "B200", sex: "M", species: "bovino", category: "garrote", entryDate: "2026-01-01" });
  });
  afterAll(async () => close?.());

  it("abre confinamento com peso de entrada e calcula GMD a partir das pesagens", async () => {
    await openConfinement(db, U.A, { tag: "B100", startDate: "2026-02-01", weightKg: 200, targetKg: 260 });
    // sem segunda pesagem ainda: GMD indefinido
    let [row] = await listConfinements(db, "aberto");
    expect(row.startWeightG).toBe(200000);
    expect(row.currentWeightG).toBe(200000);
    expect(row.gmdGPerDay).toBeNull();

    // pesagem 30 dias depois com +30 kg => GMD 1000 g/dia
    await createWeighings(db, U.A, { date: "2026-03-03", items: [{ tag: "B100", weightKg: 230 }] });
    [row] = await listConfinements(db, "aberto");
    expect(row.currentWeightG).toBe(230000);
    expect(row.gainG).toBe(30000);
    expect(row.gmdGPerDay).toBe(1000); // 30 kg / 30 dias
    // meta 260 kg: faltam 30 kg a 1 kg/dia => previsão ~30 dias após 03/03
    expect(row.projectedDate).toBe("2026-04-02");
  });

  it("não deixa abrir dois confinamentos abertos para o mesmo animal", async () => {
    await expect(openConfinement(db, U.A, { tag: "B100", startDate: "2026-02-10", weightKg: 210 })).rejects.toThrow(/já está em confinamento/);
  });

  it("encerra o confinamento com peso final e some da lista de abertos", async () => {
    const r = await openConfinement(db, U.A, { tag: "B200", startDate: "2026-02-01", weightKg: 180 });
    await closeConfinement(db, U.A, r.id, { endDate: "2026-03-01", weightKg: 205 });
    const abertos = await listConfinements(db, "aberto");
    expect(abertos.some((x) => x.tag === "B200")).toBe(false);
    const [enc] = (await listConfinements(db, "encerrado")).filter((x) => x.tag === "B200");
    expect(enc.endDate).toBe("2026-03-01");
    expect(enc.currentWeightG).toBe(205000);
    expect(enc.gainG).toBe(25000);
    // reabrir após encerrado é permitido
    await openConfinement(db, U.A, { tag: "B200", startDate: "2026-03-02", weightKg: 205 });
    expect((await listConfinements(db, "aberto")).some((x) => x.tag === "B200")).toBe(true);
  });
});
