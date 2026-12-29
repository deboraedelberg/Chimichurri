"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Corazón para guardar/quitar una receta de favoritas. Puede vivir dentro del
 * <Link> de una card, así que corta la propagación del click.
 */
export function FavoriteButton({
  recipeId,
  name,
  initial,
  className,
}: {
  recipeId: string;
  name: string;
  initial: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [isFavorite, setIsFavorite] = useState(initial);
  const [busy, setBusy] = useState(false);

  // Si se cambió desde otra vista (refresh del servidor), seguir el valor nuevo.
  useEffect(() => setIsFavorite(initial), [initial]);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const next = !isFavorite;
    setIsFavorite(next);
    setBusy(true);
    const res = await fetch(`/api/recipes/${recipeId}/favorite`, {
      method: next ? "PUT" : "DELETE",
    });
    setBusy(false);
    if (!res.ok) {
      setIsFavorite(!next);
      return;
    }
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      aria-pressed={isFavorite}
      aria-label={isFavorite ? `Quitar ${name} de favoritas` : `Guardar ${name} en favoritas`}
      title={isFavorite ? "Quitar de favoritas" : "Guardar en favoritas"}
      onClick={toggle}
      className={cn("h-8 w-8 bg-background/80 backdrop-blur-sm hover:bg-background", className)}
    >
      <Heart
        className={cn(
          "h-4 w-4 transition-colors",
          isFavorite && "text-red-500 [&_path]:fill-current"
        )}
      />
    </Button>
  );
}
