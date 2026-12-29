"use client";
import { useState } from "react";
import { Field, FormError, todayLocal, useSubmit } from "@/components/forms";

function Popover({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="absolute left-0 z-20 mt-1 w-72 max-w-[85vw] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left shadow-xl">
      {children}
      <button type="button" className="mt-2 w-full text-xs text-[var(--muted)]" onClick={onClose}>
        cancelar
      </button>
    </div>
  );
}

/** Registra uma pesagem do animal (reaproveita a API de pesagens). */
export function WeighButton({ tag }: { tag: string }) {
  const [open, setOpen] = useState(false);
  const [weightKg, setWeightKg] = useState("");
  const [date, setDate] = useState(todayLocal());
  const { submit, busy, error } = useSubmit();
  return (
    <div className="relative inline-block">
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen((o) => !o)}>
        ⚖️ Pesar
      </button>
      {open && (
        <Popover onClose={() => setOpen(false)}>
          <p className="mb-2 text-sm font-semibold">Pesar {tag}</p>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!weightKg) return;
              void submit(
                "POST",
                "/api/weighings",
                { date, items: [{ tag, weightKg: weightKg.replace(",", "."), bodyScore: null }] },
                { success: "Pesagem registrada", onSuccess: () => setOpen(false) },
              );
            }}
          >
            <Field label="Peso (kg)">
              <input className="input" inputMode="decimal" autoFocus placeholder="Ex.: 38,5" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} required />
            </Field>
            <Field label="Data">
              <input type="date" className="input" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <FormError error={error} />
            <button className="btn btn-primary btn-sm w-full" disabled={busy || !weightKg}>
              Salvar pesagem
            </button>
          </form>
        </Popover>
      )}
    </div>
  );
}

/** Encerra o confinamento (saída), com peso final opcional. */
export function CloseButton({ id, tag, today, currentKg }: { id: number; tag: string; today: string; currentKg: string }) {
  const [open, setOpen] = useState(false);
  const [endDate, setEndDate] = useState(today);
  const [weightKg, setWeightKg] = useState(currentKg);
  const { submit, busy, error } = useSubmit();
  return (
    <div className="relative inline-block">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen((o) => !o)}>
        🏁 Encerrar
      </button>
      {open && (
        <Popover onClose={() => setOpen(false)}>
          <p className="mb-2 text-sm font-semibold">Encerrar confinamento de {tag}</p>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit(
                "POST",
                `/api/confinements/${id}/close`,
                { endDate, weightKg: weightKg.replace(",", ".") || null },
                { success: "Confinamento encerrado", onSuccess: () => setOpen(false) },
              );
            }}
          >
            <Field label="Data de saída">
              <input type="date" className="input" value={endDate} max={today} onChange={(e) => setEndDate(e.target.value)} required />
            </Field>
            <Field label="Peso final (kg) — opcional">
              <input className="input" inputMode="decimal" placeholder="Ex.: 42,0" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
            </Field>
            <FormError error={error} />
            <button className="btn btn-primary btn-sm w-full" disabled={busy}>
              Encerrar
            </button>
          </form>
        </Popover>
      )}
    </div>
  );
}

/** Remove um confinamento lançado por engano. */
export function RemoveButton({ id }: { id: number }) {
  const { submit, busy } = useSubmit();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm text-[var(--bad)] disabled:opacity-50"
      disabled={busy}
      onClick={() => {
        if (confirm("Remover este confinamento? As pesagens continuam no histórico do animal.")) {
          void submit("DELETE", `/api/confinements/${id}`, undefined, { success: "Confinamento removido" });
        }
      }}
    >
      remover
    </button>
  );
}
