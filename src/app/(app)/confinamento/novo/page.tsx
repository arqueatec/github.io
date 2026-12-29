import { pageUser } from "@/server/page";
import { PageHeader } from "@/components/ui";
import { ConfinementForm } from "./ConfinementForm";

export const metadata = { title: "Colocar em confinamento" };

export default async function NovoConfinamentoPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  await pageUser();
  const { tag } = await searchParams;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Colocar em confinamento" back="/confinamento" subtitle="Informe o peso de entrada para acompanhar o ganho (GMD)." />
      <ConfinementForm initialTag={tag ?? ""} />
    </div>
  );
}
