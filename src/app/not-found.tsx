import Link from "next/link";

export default function NotFound() {
  return (
    <main id="contenido" className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos esa página</h1>
      <p className="text-sm leading-6 text-muted">Revisá la dirección o volvé al ingreso.</p>
      <Link href="/login" className="text-sm font-medium text-accent underline-offset-2 hover:underline">
        Ir al ingreso
      </Link>
    </main>
  );
}
