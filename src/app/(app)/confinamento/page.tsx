import Link from "next/link";
import { getDb } from "@/db";
import { pageUser, sp } from "@/server/page";
import { listConfinements, confinementSummary } from "@/server/services/confinement";
import { formatDateBR, todayIso } from "@/domain/dates";
import { categoryLabel } from "@/lib/labels";
import { Badge, Card, Empty, LinkButton, PageHeader, Stat } from "@/components/ui";
import { WeighButton, CloseButton, RemoveButton } from "./ConfinementActions";

export const metadata = { title: "Confinamento" };

const kg = (g: number | null | undefined) => (g == null ? "—" : `${(g / 1000).toFixed(1).replace(".", ",")} kg`);
const gmdLabel = (g: number | null) => (g == null ? "—" : `${g.toLocaleString("pt-BR")} g/dia`);

export default async function ConfinamentoPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await pageUser();
  const p = await searchParams;
  const status = (sp(p, "status") as "aberto" | "encerrado" | null) ?? "aberto";
  const db = getDb();
  const [rows, resumo] = await Promise.all([listConfinements(db, status), confinementSummary(db)]);
  const today = todayIso();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Confinamento"
        subtitle="Controle de peso e ganho (GMD) dos animais em engorda."
        actions={<LinkButton href="/confinamento/novo">+ Colocar em confinamento</LinkButton>}
      />
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Em confinamento" value={resumo.count} />
        <Stat label="GMD médio" value={gmdLabel(resumo.avgGmdGPerDay)} hint="Ganho médio diário dos que têm 2+ pesagens" />
      </div>

      <div className="flex gap-2 text-sm">
        <Link href="/confinamento" className={`rounded-lg px-3 py-1 ${status === "aberto" ? "bg-[var(--primary)] text-white" : "bg-[var(--surface-2)]"}`}>
          Em confinamento
        </Link>
        <Link href="/confinamento?status=encerrado" className={`rounded-lg px-3 py-1 ${status === "encerrado" ? "bg-[var(--primary)] text-white" : "bg-[var(--surface-2)]"}`}>
          Encerrados
        </Link>
      </div>

      {rows.length === 0 ? (
        <Empty>{status === "aberto" ? "Nenhum animal em confinamento. Toque em “Colocar em confinamento”." : "Nenhum confinamento encerrado."}</Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const meta = r.targetWeightG;
            const atTarget = meta != null && r.currentWeightG != null && r.currentWeightG >= meta;
            return (
              <Card key={r.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/animais/${r.animalId}`} className="link text-lg font-semibold">
                      {r.tag}
                    </Link>
                    <div className="text-xs text-[var(--muted)]">
                      {categoryLabel(r.category, r.sex)}
                      {r.lotName ? ` · ${r.lotName}` : ""} · entrou em {formatDateBR(r.startDate)}
                      {r.endDate ? ` · saiu em ${formatDateBR(r.endDate)}` : ""}
                    </div>
                  </div>
                  {atTarget && <Badge tone="good">meta atingida</Badge>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label="Dias" value={r.days} />
                  <Stat label="Peso atual" value={kg(r.currentWeightG)} hint={r.startWeightG != null ? `entrada ${kg(r.startWeightG)}` : "sem peso de entrada"} />
                  <Stat label="Ganho total" value={r.gainG != null ? kg(r.gainG) : "—"} tone={r.gainG != null && r.gainG >= 0 ? "good" : undefined} />
                  <Stat label="GMD" value={gmdLabel(r.gmdGPerDay)} tone={r.gmdGPerDay != null && r.gmdGPerDay > 0 ? "good" : undefined} />
                </div>
                {meta != null && (
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Meta: <b>{kg(meta)}</b>
                    {r.projectedDate ? ` · previsão de atingir: ${formatDateBR(r.projectedDate)}` : atTarget ? " · já atingida 🎉" : " · sem GMD suficiente para prever"}
                  </p>
                )}
                {!r.endDate && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <WeighButton tag={r.tag} />
                    <CloseButton id={r.id} tag={r.tag} today={today} currentKg={r.currentWeightG != null ? (r.currentWeightG / 1000).toFixed(1).replace(".", ",") : ""} />
                    <RemoveButton id={r.id} />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <p className="text-xs text-[var(--muted)]">O GMD é calculado a partir das pesagens (peso de entrada + pesagens no período). Registre pesagens com “Pesar” para acompanhar o ganho.</p>
    </div>
  );
}
