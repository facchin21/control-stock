const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

export const primaryButtonClass = `inline-flex h-11 items-center justify-center rounded-full bg-accent px-4 text-sm font-medium text-on-accent transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60 ${focus}`;

export const secondaryButtonClass = `inline-flex h-11 items-center justify-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-line/50 ${focus}`;

export const dangerButtonClass = `inline-flex h-11 items-center justify-center rounded-full bg-danger px-4 text-sm font-medium text-on-danger transition-colors hover:bg-danger-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-60`;

export const quietDangerClass = `inline-flex h-10 items-center justify-center rounded-full px-3 text-sm font-medium text-danger-text transition-colors hover:bg-danger-bg ${focus}`;

export const quietButtonClass = `inline-flex h-10 items-center justify-center rounded-full px-3 text-sm font-medium text-ink transition-colors hover:bg-line/60 ${focus}`;

export const iconButtonClass = `inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-base leading-none font-medium text-ink transition-colors hover:bg-line/60 disabled:cursor-not-allowed disabled:opacity-40 ${focus}`;

const controlClass =
  "w-full rounded-xl border border-line bg-bg px-3 text-base text-ink outline-none transition-shadow placeholder:text-muted/80 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60";

export const fieldClass = `${controlClass} h-11`;
export const textareaClass = `${controlClass} min-h-28 py-2`;
export const panelClass = "rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-6";
