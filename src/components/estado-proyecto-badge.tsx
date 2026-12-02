import { ESTADO_PROYECTO_LABEL, type EstadoProyecto } from "@/lib/estados";

const tone: Record<EstadoProyecto, string> = {
  planificado: "bg-stone-bg text-stone",
  en_armado: "bg-copper-bg text-copper",
  terminado: "bg-ok-bg text-ok",
};

export function EstadoProyectoBadge({ estado }: { estado: EstadoProyecto }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${tone[estado]}`}>
      {ESTADO_PROYECTO_LABEL[estado]}
    </span>
  );
}
