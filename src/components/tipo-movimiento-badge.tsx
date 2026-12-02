import { TIPO_MOVIMIENTO_LABEL, type TipoMovimiento } from "@/lib/estados";

const tone: Record<TipoMovimiento, string> = {
  entrada: "bg-ok-bg text-ok",
  salida: "bg-copper-bg text-copper",
  ajuste: "bg-stone-bg text-stone",
};

export function TipoMovimientoBadge({ tipo }: { tipo: TipoMovimiento }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${tone[tipo]}`}>
      {TIPO_MOVIMIENTO_LABEL[tipo]}
    </span>
  );
}
