import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { DB, Exec } from "@/db";
import { animals, confinements, lots, weighings } from "@/db/schema";
import { addDays, diffDays, todayIso } from "@/domain/dates";
import { assert, canWriteHerd, type Actor } from "@/domain/policy";
import { confinementCloseSchema, confinementOpenSchema } from "@/lib/schemas";
import { AppError, ConflictError, NotFoundError } from "../errors";
import { audit } from "./audit";
import { requireAnimalByTag } from "./common";

/** Coloca um animal em confinamento (um ciclo aberto por vez). */
export async function openConfinement(db: DB, actor: Actor, raw: unknown) {
  assert(canWriteHerd(actor));
  const input = confinementOpenSchema.parse(raw);
  return db.transaction(async (tx) => {
    if (input.clientRef) {
      const [dup] = await tx.select({ id: confinements.id }).from(confinements).where(eq(confinements.clientRef, input.clientRef));
      if (dup) return { id: dup.id, duplicate: true };
    }
    const a = await requireAnimalByTag(tx, input.tag, { active: true });
    if (input.startDate > todayIso()) throw new AppError("Data de entrada no futuro");
    const [open] = await tx
      .select({ id: confinements.id })
      .from(confinements)
      .where(and(eq(confinements.animalId, a.id), isNull(confinements.endDate)));
    if (open) throw new ConflictError(`${a.tag} já está em confinamento`);
    const [row] = await tx
      .insert(confinements)
      .values({
        clientRef: input.clientRef ?? null,
        animalId: a.id,
        startDate: input.startDate,
        startWeightG: input.weightKg ? Math.round(input.weightKg * 1000) : null,
        targetWeightG: input.targetKg ? Math.round(input.targetKg * 1000) : null,
        notes: input.notes ?? null,
        createdBy: actor.id,
      })
      .returning();
    if (input.weightKg) {
      await tx.insert(weighings).values({
        animalId: a.id,
        date: input.startDate,
        weightG: Math.round(input.weightKg * 1000),
        notes: "Entrada no confinamento",
        createdBy: actor.id,
      });
    }
    await audit(tx, actor.id, "confinement", row.id, "create", null, row);
    return { id: row.id, duplicate: false };
  });
}

/** Encerra o confinamento (saída), registrando o peso final como pesagem. */
export async function closeConfinement(db: DB, actor: Actor, id: number, raw: unknown) {
  assert(canWriteHerd(actor));
  const input = confinementCloseSchema.parse(raw);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(confinements).where(eq(confinements.id, id)).for("update");
    if (!c) throw new NotFoundError("Confinamento não encontrado");
    if (c.endDate) throw new AppError("Este confinamento já foi encerrado");
    if (input.endDate < c.startDate) throw new AppError("A saída não pode ser antes da entrada");
    if (input.endDate > todayIso()) throw new AppError("Data de saída no futuro");
    if (input.weightKg) {
      await tx.insert(weighings).values({
        animalId: c.animalId,
        date: input.endDate,
        weightG: Math.round(input.weightKg * 1000),
        notes: "Saída do confinamento",
        createdBy: actor.id,
      });
    }
    const [after] = await tx
      .update(confinements)
      .set({
        endDate: input.endDate,
        endWeightG: input.weightKg ? Math.round(input.weightKg * 1000) : null,
        notes: input.notes ?? c.notes,
      })
      .where(eq(confinements.id, id))
      .returning();
    await audit(tx, actor.id, "confinement", id, "update", c, after);
    return after;
  });
}

/** Remove um confinamento lançado por engano (as pesagens continuam no histórico). */
export async function deleteConfinement(db: DB, actor: Actor, id: number) {
  assert(canWriteHerd(actor));
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(confinements).where(eq(confinements.id, id));
    if (!c) throw new NotFoundError("Confinamento não encontrado");
    await tx.delete(confinements).where(eq(confinements.id, id));
    await audit(tx, actor.id, "confinement", id, "delete", c, null);
  });
}

export interface ConfinementRow {
  id: number;
  animalId: number;
  tag: string;
  species: "ovino" | "bovino";
  category: string;
  sex: "M" | "F";
  lotName: string | null;
  startDate: string;
  endDate: string | null;
  startWeightG: number | null;
  currentWeightG: number | null;
  currentDate: string | null;
  targetWeightG: number | null;
  days: number;
  gainG: number | null;
  /** Ganho médio diário em gramas/dia (null quando ainda não há como calcular). */
  gmdGPerDay: number | null;
  /** Previsão de atingir a meta (null se sem meta, sem GMD positivo ou já atingida). */
  projectedDate: string | null;
}

/** Lista confinamentos com peso atual, dias, ganho e GMD calculados a partir das pesagens. */
export async function listConfinements(db: Exec, status: "aberto" | "encerrado" | "todos" = "aberto"): Promise<ConfinementRow[]> {
  const curWeight = sql<
    number | null
  >`(select w.weight_g from weighings w where w.animal_id = ${confinements.animalId} and w.date >= ${confinements.startDate} and (${confinements.endDate} is null or w.date <= ${confinements.endDate}) and w.weight_g is not null order by w.date desc, w.id desc limit 1)`;
  const curDate = sql<
    string | null
  >`(select w.date::text from weighings w where w.animal_id = ${confinements.animalId} and w.date >= ${confinements.startDate} and (${confinements.endDate} is null or w.date <= ${confinements.endDate}) and w.weight_g is not null order by w.date desc, w.id desc limit 1)`;
  const conds = status === "aberto" ? isNull(confinements.endDate) : status === "encerrado" ? sql`${confinements.endDate} is not null` : undefined;
  const rows = await db
    .select({
      id: confinements.id,
      animalId: confinements.animalId,
      tag: animals.tag,
      species: animals.species,
      category: animals.category,
      sex: animals.sex,
      lotName: lots.name,
      startDate: confinements.startDate,
      endDate: confinements.endDate,
      startWeightG: confinements.startWeightG,
      targetWeightG: confinements.targetWeightG,
      endWeightG: confinements.endWeightG,
      currentWeightG: curWeight,
      currentDate: curDate,
    })
    .from(confinements)
    .innerJoin(animals, eq(animals.id, confinements.animalId))
    .leftJoin(lots, eq(lots.id, animals.lotId))
    .where(conds)
    .orderBy(asc(confinements.endDate), asc(confinements.startDate), asc(animals.tag));

  const today = todayIso();
  return rows.map((r) => {
    const startW = r.startWeightG;
    const curW = r.currentWeightG ?? r.endWeightG ?? startW;
    const curDate = r.currentDate ?? r.endDate ?? r.startDate;
    const days = Math.max(0, diffDays(r.startDate, r.endDate ?? today));
    const spanDays = diffDays(r.startDate, curDate);
    const gainG = startW != null && curW != null ? curW - startW : null;
    const gmdGPerDay = gainG != null && spanDays > 0 ? Math.round(gainG / spanDays) : null;
    let projectedDate: string | null = null;
    if (!r.endDate && r.targetWeightG != null && curW != null && gmdGPerDay != null && gmdGPerDay > 0 && curW < r.targetWeightG) {
      const daysLeft = Math.ceil((r.targetWeightG - curW) / gmdGPerDay);
      projectedDate = addDays(curDate, daysLeft);
    }
    return {
      id: r.id,
      animalId: r.animalId,
      tag: r.tag,
      species: r.species,
      category: r.category,
      sex: r.sex,
      lotName: r.lotName,
      startDate: r.startDate,
      endDate: r.endDate,
      startWeightG: startW,
      currentWeightG: curW,
      currentDate: curDate,
      targetWeightG: r.targetWeightG,
      days,
      gainG,
      gmdGPerDay,
      projectedDate,
    };
  });
}

/** Resumo para o painel: quantos em confinamento e GMD médio. */
export async function confinementSummary(db: Exec) {
  const open = await listConfinements(db, "aberto");
  const withGmd = open.filter((r) => r.gmdGPerDay != null);
  const avgGmd = withGmd.length ? Math.round(withGmd.reduce((s, r) => s + (r.gmdGPerDay ?? 0), 0) / withGmd.length) : null;
  return { count: open.length, avgGmdGPerDay: avgGmd };
}
