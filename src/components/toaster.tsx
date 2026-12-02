"use client";

import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

/*
 * Sonner inyecta su CSS en el head al cargar el módulo, después de globals.css,
 * así que las variables del aviso tienen que ir en el style del toaster.
 */
const tema = {
  fontFamily: "inherit",
  "--border-radius": "1rem",
  "--normal-bg": "var(--surface)",
  "--normal-bg-hover": "color-mix(in srgb, var(--ink) 8%, var(--surface))",
  "--normal-border": "var(--line)",
  "--normal-border-hover": "var(--ink)",
  "--normal-text": "var(--ink)",
  "--success-bg": "var(--ok-bg)",
  "--success-border": "var(--ok)",
  "--success-text": "var(--ok)",
  "--error-bg": "var(--danger-bg)",
  "--error-border": "var(--danger-text)",
  "--error-text": "var(--danger-text)",
  "--warning-bg": "var(--copper-bg)",
  "--warning-border": "var(--copper)",
  "--warning-text": "var(--copper)",
  "--info-bg": "var(--surface)",
  "--info-border": "var(--accent)",
  "--info-text": "var(--ink)",
} as CSSProperties;

export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      richColors
      offset={16}
      mobileOffset={16}
      duration={5000}
      closeButton
      containerAriaLabel="Avisos"
      style={tema}
      toastOptions={{
        closeButtonAriaLabel: "Cerrar aviso",
      }}
    />
  );
}
