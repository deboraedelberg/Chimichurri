"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Check, ChevronDown, Loader2, Plus, Settings } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { CookbookSummary } from "@/lib/cookbooks";

interface CookbooksResponse {
  activeId: string | null;
  cookbooks: CookbookSummary[];
}

export function CookbookSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<CookbooksResponse | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/cookbooks");
    if (res.ok) setData(await res.json());
  }, []);

  // Se recarga al navegar: aceptar una invitación o renombrar cambia la lista.
  useEffect(() => {
    load();
  }, [load, pathname]);

  // Sin recetarios todavía (ej. recién registrado, en la página de invitación).
  if (!data || data.cookbooks.length === 0) return null;
  const active = data.cookbooks.find((c) => c.id === data.activeId);

  async function select(id: string) {
    if (id === data?.activeId) return;
    const res = await fetch("/api/cookbooks/active", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) return;
    setData((d) => (d ? { ...d, activeId: id } : d));
    router.push("/");
    router.refresh();
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/cookbooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "No se pudo crear el recetario");
      return;
    }
    setCreating(false);
    setNewName("");
    await load();
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="max-w-[10rem] gap-1 px-2 text-muted-foreground sm:max-w-[14rem]">
            <span className="truncate">{active?.name ?? "Recetario"}</span>
            <ChevronDown className="h-4 w-4 shrink-0" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Tus recetarios
          </DropdownMenuLabel>
          {data.cookbooks.map((cookbook) => (
            <DropdownMenuItem key={cookbook.id} onSelect={() => select(cookbook.id)}>
              <Check className={cookbook.id === data.activeId ? "opacity-100" : "opacity-0"} />
              <span className="truncate">{cookbook.name}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus />
            Crear recetario
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/settings")}>
            <Settings />
            Miembros e invitaciones
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <form onSubmit={create} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Nuevo recetario</DialogTitle>
            </DialogHeader>
            <Input
              autoFocus
              placeholder="Ej. Familia Pérez"
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={busy || !newName.trim()}>
                {busy && <Loader2 className="animate-spin" />}
                Crear
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
