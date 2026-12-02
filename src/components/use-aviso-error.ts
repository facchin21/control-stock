"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const mostrados = new Set<string>();

export function useAvisoError(pending: boolean, message?: string, tick?: string) {
  useEffect(() => {
    if (pending || !message || !tick || mostrados.has(tick)) return;
    mostrados.add(tick);
    toast.error(message, { id: tick, duration: 8000 });
  }, [pending, message, tick]);
}
