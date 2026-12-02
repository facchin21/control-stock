export const DIFICULTADES = ["facil", "media", "dificil"] as const;

export type Dificultad = (typeof DIFICULTADES)[number];

export const DIFICULTAD_LABEL: Record<Dificultad, string> = {
  facil: "Fácil",
  media: "Media",
  dificil: "Difícil",
};
