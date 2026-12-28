"use client";

import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Grid, Search, ShoppingBasket, Tag, UtensilsCrossed, X } from "@/components/icons";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchResults {
  categories: { value: string; label: string }[];
  tags: string[];
  recipes: { id: string; name: string; photoUrl: string | null }[];
  ingredients: string[];
}

const EMPTY_RESULTS: SearchResults = { categories: [], tags: [], recipes: [], ingredients: [] };

function countResults(r: SearchResults) {
  return r.categories.length + r.tags.length + r.recipes.length + r.ingredients.length;
}

function ResultRow({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      {children}
    </span>
  );
}

/**
 * Buscador global del navbar. Mientras se escribe, muestra un dropdown con
 * resultados directos (categorías, etiquetas, recetas, ingredientes); al
 * enviar el formulario (Enter) navega a la home con ?q= para la búsqueda
 * de texto libre.
 */
export function SearchBar({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const [value, setValue] = useState(q);
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [loading, setLoading] = useState(false);

  // Re-sincroniza el input al navegar atrás/adelante
  useEffect(() => setValue(q), [q]);

  // Autocompletado: busca (con debounce) a medida que se escribe
  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setResults(EMPTY_RESULTS);
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        setResults((await res.json()) as SearchResults);
      } catch {
        // abort u otro error de red: no mostramos nada, el usuario puede reintentar
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [value]);

  const open = focused && value.trim().length > 0 && (loading || countResults(results) > 0);

  function navigate(nextQ: string) {
    const params = new URLSearchParams();
    if (nextQ) params.set("q", nextQ);
    const categoria = pathname === "/" ? searchParams.get("categoria") : null;
    if (categoria) params.set("categoria", categoria);
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFocused(false);
    navigate(value.trim());
  }

  function handleClear() {
    setValue("");
    setResults(EMPTY_RESULTS);
    // Si había una búsqueda activa, limpiarla también en la URL
    if (pathname === "/" && q) navigate("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setFocused(false);
      e.currentTarget.blur();
    }
  }

  function select(href: string) {
    setFocused(false);
    router.push(href);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={cn("relative", className)}
    >
      <button
        type="submit"
        aria-label="Buscar"
        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
      >
        <Search className="h-4 w-4" />
      </button>
      <Input
        type="text"
        enterKeyHint="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={handleKeyDown}
        placeholder="Buscar recetas, ingredientes..."
        className="h-10 pl-9 pr-9"
        autoComplete="off"
      />
      {value && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Limpiar búsqueda"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      {open && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {results.categories.map((c) => (
            <ResultRow
              key={`cat-${c.value}`}
              icon={
                <RowIcon>
                  <Grid className="h-4 w-4" />
                </RowIcon>
              }
              label={c.label}
              onClick={() => select(`/categoria/${c.value}`)}
            />
          ))}
          {results.tags.map((t) => (
            <ResultRow
              key={`tag-${t}`}
              icon={
                <RowIcon>
                  <Tag className="h-4 w-4" />
                </RowIcon>
              }
              label={t}
              onClick={() => select(`/?etiqueta=${encodeURIComponent(t)}`)}
            />
          ))}
          {results.recipes.map((r) => (
            <ResultRow
              key={`recipe-${r.id}`}
              icon={
                <Avatar className="h-8 w-8 shrink-0 rounded-md">
                  {r.photoUrl && <AvatarImage src={r.photoUrl} alt="" className="rounded-md" />}
                  <AvatarFallback className="rounded-md">
                    <UtensilsCrossed className="h-4 w-4 opacity-40" />
                  </AvatarFallback>
                </Avatar>
              }
              label={r.name}
              onClick={() => select(`/recipes/${r.id}`)}
            />
          ))}
          {results.ingredients.map((i) => (
            <ResultRow
              key={`ing-${i}`}
              icon={
                <RowIcon>
                  <ShoppingBasket className="h-4 w-4" />
                </RowIcon>
              }
              label={i}
              onClick={() => select(`/?q=${encodeURIComponent(i)}`)}
            />
          ))}
          {countResults(results) === 0 && (
            <p className="px-2 py-2 text-sm text-muted-foreground">
              {loading ? "Buscando…" : "Sin resultados"}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
