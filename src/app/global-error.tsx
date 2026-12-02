"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-AR">
      <body style={{ fontFamily: "sans-serif", padding: "2rem", background: "#f3efe6", color: "#1c1916" }}>
        <h1>No se pudo cargar Taller</h1>
        <button type="button" onClick={() => reset()} style={{ marginTop: "1rem" }}>
          Reintentar
        </button>
      </body>
    </html>
  );
}
