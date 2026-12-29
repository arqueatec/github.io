"use client";
import { useState } from "react";
import { Field, FormError, SubmitBar, TagInput, todayLocal, useSubmit } from "@/components/forms";

export function ConfinementForm({ initialTag }: { initialTag: string }) {
  const [tag, setTag] = useState(initialTag);
  const [startDate, setStartDate] = useState(todayLocal());
  const [weightKg, setWeightKg] = useState("");
  const [targetKg, setTargetKg] = useState("");
  const [notes, setNotes] = useState("");
  const { submit, busy, error } = useSubmit();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(
          "POST",
          "/api/confinements",
          {
            tag: tag.trim(),
            startDate,
            weightKg: weightKg.replace(",", ".") || null,
            targetKg: targetKg.replace(",", ".") || null,
            notes,
          },
          { offline: `Confinamento de ${tag}`, success: `${tag} colocado em confinamento`, redirect: "/confinamento" },
        );
      }}
    >
      <div className="card space-y-4">
        <Field label="Animal">
          <TagInput value={tag} onChange={setTag} filter={(t) => t.status === "ativo"} required autoFocus={!initialTag} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data de entrada">
            <input type="date" className="input" value={startDate} max={todayLocal()} onChange={(e) => setStartDate(e.target.value)} required />
          </Field>
          <Field label="Peso de entrada (kg)" hint="Base para o ganho (GMD).">
            <input className="input" inputMode="decimal" placeholder="Ex.: 28,0" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
          </Field>
        </div>
        <Field label="Meta de peso (kg) — opcional" hint="Peso de abate/saída. Usado para prever a data de término.">
          <input className="input" inputMode="decimal" placeholder="Ex.: 45,0" value={targetKg} onChange={(e) => setTargetKg(e.target.value)} />
        </Field>
        <Field label="Observações">
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ração, lote de confinamento, etc." />
        </Field>
      </div>
      <FormError error={error} />
      <SubmitBar busy={busy} label="Colocar em confinamento" />
    </form>
  );
}
