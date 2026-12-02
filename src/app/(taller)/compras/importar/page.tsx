import { ImportarCompra } from "@/components/importar-compra";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Importar compra" };

export default function ImportarCompraPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Compras"
        title="Importar compra"
        description="Pegá una o más publicaciones, un CSV o el JSON del inventario. No hace falta conectar la cuenta de Mercado Libre."
      />
      <ImportarCompra />
    </div>
  );
}
