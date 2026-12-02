import { ProyectoForm } from "@/components/proyecto-form";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Nuevo proyecto",
};

export default function NuevoProyectoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proyectos"
        title="Nuevo proyecto"
        description="Nombre, estado y notas. Los componentes se agregan después, sin descontar stock."
      />
      <ProyectoForm submitLabel="Crear proyecto" cancelHref="/proyectos" />
    </div>
  );
}
