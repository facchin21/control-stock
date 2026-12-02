"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-AR" style={{ colorScheme: "dark" }}>
      <body
        style={{
          fontFamily: "Inter, Segoe UI, sans-serif",
          padding: "2rem",
          background: "#0a0a0a",
          color: "#fafafa",
        }}
      >
        <h1>No se pudo cargar Taller de Fermín</h1>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            marginTop: "1rem",
            background: "#facc15",
            color: "#0a0a0a",
            border: 0,
            borderRadius: "999px",
            padding: "0.5rem 1rem",
            font: "inherit",
          }}
        >
          Reintentar
        </button>
      </body>
    </html>
  );
}
