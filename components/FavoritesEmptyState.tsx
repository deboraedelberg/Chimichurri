import { Heart } from "@/components/icons";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function FavoritesEmptyState({ compact = false }: { compact?: boolean }) {
  return (
    <Card className={cn(compact && "border-dashed shadow-none")}>
      <CardContent
        className={cn(
          "flex items-center text-center",
          compact ? "flex-row gap-3 px-4 py-4 text-left" : "flex-col gap-4 py-12"
        )}
      >
        <Heart
          className={cn(
            "shrink-0 text-muted-foreground/40",
            compact ? "h-6 w-6" : "h-12 w-12"
          )}
        />
        <div>
          <p className={cn("font-medium", compact && "text-sm")}>
            Agregá tus recetas favoritas para verlas acá
          </p>
          <p className="text-sm text-muted-foreground">
            Tocá el corazón de cualquier receta para guardarla.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
