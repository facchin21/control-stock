import { ESTADO_LABEL, type EstadoComponente } from "@/lib/estados";

const tone: Record<EstadoComponente, string> = {
  en_stock: "bg-ok-bg text-ok",
  pendiente: "bg-copper-bg text-copper",
  descartado: "bg-stone-bg text-stone",
};

export function EstadoBadge({ estado }: { estado: EstadoComponente }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${tone[estado]}`}>
      {ESTADO_LABEL[estado]}
    </span>
  );
}
