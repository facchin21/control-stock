import Link from "next/link";
import { Escaner } from "@/components/escaner";
import { PageHeader } from "@/components/page-header";
import { secondaryButtonClass } from "@/lib/styles";

export const metadata = {
  title: "Escanear",
};

export default function EscanearPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        eyebrow="Taller"
        title="Escanear"
        description="La cámara lee el QR de un componente, un tupper o un compartimento y abre la ficha."
        action={
          <Link href="/etiquetas" className={secondaryButtonClass}>
            Etiquetas
          </Link>
        }
      />
      <Escaner />
    </div>
  );
}
