"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { destinoDeLectura } from "@/lib/etiquetas";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/lib/styles";

type Fase = "idle" | "pidiendo" | "leyendo" | "denegada" | "sin-camara";

type Detector = {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
};

type DetectorCtor = new (options?: { formats?: string[] }) => Detector;

export function Escaner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const parado = useRef(true);
  const abriendo = useRef(false);
  const ultimo = useRef("");
  const [fase, setFase] = useState<Fase>("idle");
  const [manual, setManual] = useState("");

  useEffect(() => {
    return () => {
      parado.current = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function ir(texto: string): boolean {
    const destino = destinoDeLectura(texto);
    if (!destino) {
      toast.error("Ese código no es de este taller.");
      return false;
    }
    parado.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    toast.success("Código leído.");
    router.push(destino);
    return true;
  }

  async function abrir() {
    if (abriendo.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setFase("sin-camara");
      return;
    }
    abriendo.current = true;
    parado.current = false;
    ultimo.current = "";
    setFase("pidiendo");
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        });
      } catch (error) {
        const name = error instanceof DOMException ? error.name : "";
        setFase(name === "NotAllowedError" || name === "SecurityError" ? "denegada" : "sin-camara");
        return;
      }
      if (parado.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        setFase("sin-camara");
        return;
      }
      setFase("leyendo");

      const nativo = crearDetector();
      let usarNativo = Boolean(nativo);
      let jsQR: typeof import("jsqr").default | null = null;
      if (!usarNativo) {
        jsQR = (await import("jsqr")).default;
      }

    const tick = async () => {
      if (parado.current) return;
      let valor: string | null = null;
      if (usarNativo && nativo) {
        try {
          const codes = await nativo.detect(video);
          valor = codes.find((code) => code.rawValue)?.rawValue ?? null;
        } catch {
          usarNativo = false;
          jsQR = (await import("jsqr")).default;
        }
      }
      if (!valor && !usarNativo && jsQR && canvasRef.current) {
        valor = leerConJsQr(video, canvasRef.current, jsQR);
      }
      if (valor && valor !== ultimo.current) {
        ultimo.current = valor;
        if (ir(valor)) return;
      }
      if (!parado.current) window.setTimeout(tick, 280);
    };
    window.setTimeout(tick, 280);
    } finally {
      abriendo.current = false;
    }
  }

  function cerrar() {
    parado.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setFase("idle");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-black">
          <video
            ref={videoRef}
            className={
              fase === "leyendo" || fase === "pidiendo"
                ? "aspect-[3/4] w-full object-cover sm:aspect-video"
                : "hidden"
            }
            playsInline
            muted
            autoPlay
          />
          <canvas ref={canvasRef} className="hidden" />
          {fase === "leyendo" ? (
            <div
              className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-accent/80"
              aria-hidden="true"
            />
          ) : null}
          {fase !== "leyendo" && fase !== "pidiendo" ? (
            <p className="px-4 py-10 text-center text-sm text-muted">La cámara está apagada.</p>
          ) : null}
        </div>
        <p role="status" className="text-sm text-muted">
          {mensajeFase(fase)}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {fase === "leyendo" || fase === "pidiendo" ? (
            <button type="button" className={secondaryButtonClass} onClick={cerrar}>
              Cerrar cámara
            </button>
          ) : (
            <button type="button" className={primaryButtonClass} onClick={() => void abrir()}>
              Usar la cámara
            </button>
          )}
        </div>
      </div>

      <form
        className="space-y-3 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          ir(manual);
        }}
      >
        <div className="space-y-1.5">
          <label htmlFor="codigo-manual" className="block text-sm font-medium">
            O pegá el enlace del QR
          </label>
          <input
            id="codigo-manual"
            value={manual}
            onChange={(event) => setManual(event.target.value)}
            placeholder="https://… o T-03 / 5"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className={fieldClass}
          />
        </div>
        <button type="submit" className={secondaryButtonClass}>
          Abrir
        </button>
      </form>
    </div>
  );
}

function mensajeFase(fase: Fase): string {
  if (fase === "pidiendo") return "Pidiendo la cámara…";
  if (fase === "leyendo") return "Apuntá al QR. El teléfono no sube la imagen.";
  if (fase === "denegada") return "El navegador bloqueó la cámara. Podés pegar el enlace abajo.";
  if (fase === "sin-camara") return "Esta pantalla no tiene cámara. Pegá el enlace o el código.";
  return "La lectura queda en el teléfono. Sirve para componentes, tuppers y compartimentos.";
}

function crearDetector(): Detector | null {
  const ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (typeof ctor !== "function") return null;
  try {
    return new ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

function leerConJsQr(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  jsQR: typeof import("jsqr").default,
): string | null {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return null;
  const scale = Math.min(1, 640 / width);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  return jsQR(image.data, w, h, { inversionAttempts: "attemptBoth" })?.data ?? null;
}
