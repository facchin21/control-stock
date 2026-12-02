import Link from "next/link";
import { primaryButtonClass } from "@/lib/styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos esa página</h1>
      <p className="text-sm leading-6 text-muted">El componente, el proyecto o la ruta no está en el taller.</p>
      <Link href="/componentes" className={primaryButtonClass}>
        Volver a componentes
      </Link>
    </div>
  );
}
