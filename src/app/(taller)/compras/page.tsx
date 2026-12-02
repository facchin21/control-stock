import { Suspense } from "react";
import Link from "next/link";
import { ListFallback } from "@/components/fallbacks";
import { PageHeader } from "@/components/page-header";
import { formatArs, formatFechaHora } from "@/lib/format";
import { primaryButtonClass } from "@/lib/styles";
import { listarCompras } from "@/server/compras";

export const metadata = { title: "Compras" };

export default function ComprasPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taller"
        title="Compras"
        description="Lo que entró desde Mercado Libre o a mano. Cada confirmación deja el ingreso en el historial."
        action={
          <Link href="/compras/importar" className={primaryButtonClass}>
            Importar compra
          </Link>
        }
      />
      <Suspense fallback={<ListFallback />}>
        <Listado />
      </Suspense>
    </div>
  );
}

async function Listado() {
  const compras = await listarCompras();
  if (compras.length === 0) {
    return <p className="text-sm text-muted">Todavía no hay compras importadas.</p>;
  }
  return (
    <ul className="space-y-2">
      {compras.map((compra) => (
        <li key={compra.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
          <p className="font-medium">{compra.origen === "mercadolibre" ? "Mercado Libre" : "Manual"}</p>
          <p className="text-sm text-muted">
            {formatFechaHora(new Date(compra.compradaEn))} · {compra.lineas} {compra.lineas === 1 ? "línea" : "líneas"} · {formatArs(compra.totalArs)}
          </p>
          {compra.notas ? <p className="mt-1 text-sm break-words">{compra.notas}</p> : null}
        </li>
      ))}
    </ul>
  );
}
