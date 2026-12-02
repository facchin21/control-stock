"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { leerAviso } from "@/lib/aviso";

const mostrados = new Set<string>();

export function AvisoToast() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const raw = params.get("aviso") ?? "";
  const paramsString = params.toString();

  useEffect(() => {
    if (!raw) return;
    const aviso = leerAviso(raw);
    if (aviso && !mostrados.has(aviso.id)) {
      mostrados.add(aviso.id);
      toast.success(aviso.message, { id: aviso.id });
    }
    const next = new URLSearchParams(paramsString);
    next.delete("aviso");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [raw, pathname, paramsString, router]);

  return null;
}
