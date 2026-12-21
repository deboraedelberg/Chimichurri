"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHat, Clock, Loader2, Pencil, Trash2, UtensilsCrossed } from "@/components/icons";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { CommentSection } from "@/components/CommentSection";
import { IngredientList } from "@/components/IngredientList";
import { ScalingControl } from "@/components/ScalingControl";
import { StepPhotos } from "@/components/StepPhotos";
import { categoryLabel } from "@/lib/categories";
import { formatMinutes } from "@/lib/utils";
import { stepPhotos, type CommentDTO, type RecipeDTO } from "@/lib/types";

export function RecipeDetail({
  recipe,
  initialComments,
}: {
  recipe: RecipeDTO;
  initialComments: CommentDTO[];
}) {
  const router = useRouter();
  const [servings, setServings] = useState(recipe.servings);
  const [deleting, setDeleting] = useState(false);

  const multiplier = servings / recipe.servings;

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/recipes/${recipe.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Avatar className="aspect-video h-auto w-full rounded-lg border">
        {recipe.photo_url && <AvatarImage src={recipe.photo_url} alt={recipe.name} />}
        <AvatarFallback className="rounded-none">
          <UtensilsCrossed className="h-12 w-12 opacity-40" />
        </AvatarFallback>
      </Avatar>

      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{recipe.name}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/recipes/${recipe.id}/edit`}>
                <Pencil />
                Editar
              </Link>
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="text-destructive">
                  <Trash2 />
                  Eliminar
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>¿Eliminar “{recipe.name}”?</DialogTitle>
                  <DialogDescription>
                    Esto elimina la receta permanentemente para toda la familia. No se
                    puede deshacer.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                    {deleting && <Loader2 className="animate-spin" />}
                    Eliminar receta
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {recipe.description && (
          <p className="text-muted-foreground">{recipe.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          {categoryLabel(recipe.category) && (
            <Badge variant="secondary">{categoryLabel(recipe.category)}</Badge>
          )}
          {recipe.credit ? (
            <span>
              Receta de {recipe.credit}
              {recipe.owner?.name && ` · cargada por ${recipe.owner.name.split(" ")[0]}`}
            </span>
          ) : (
            recipe.owner && <span>De {recipe.owner.name ?? recipe.owner.email}</span>
          )}
          {recipe.prepTime != null && recipe.prepTime > 0 && (
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Preparación {formatMinutes(recipe.prepTime)}
            </span>
          )}
          {recipe.cookTime != null && recipe.cookTime > 0 && (
            <span className="flex items-center gap-1">
              <ChefHat className="h-4 w-4" />
              Cocción {formatMinutes(recipe.cookTime)}
            </span>
          )}
        </div>

        {recipe.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {recipe.tags.map((tag) => (
              <Link key={tag} href={`/?etiqueta=${encodeURIComponent(tag)}`}>
                <Badge
                  variant="outline"
                  className="cursor-pointer transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  {tag}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Button size="lg" className="w-full sm:w-auto sm:px-12" asChild>
        <Link href={`/cook/${recipe.id}`}>
          <ChefHat />
          Empezar a cocinar
        </Link>
      </Button>

      <div className="grid gap-6 md:grid-cols-5">
        <Card className="md:col-span-2">
          <CardHeader className="space-y-3">
            <CardTitle className="text-lg">Ingredientes</CardTitle>
            <ScalingControl
              baseServings={recipe.servings}
              servings={servings}
              onChange={setServings}
              unitLabel={recipe.servings_unit}
            />
          </CardHeader>
          <CardContent>
            <IngredientList ingredients={recipe.ingredients} multiplier={multiplier} />
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Pasos</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {(() => {
                let n = 0;
                return recipe.steps.map((step) => {
                  if (step.heading) {
                    return (
                      <li
                        key={step.id}
                        className="pt-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground first:pt-0"
                      >
                        {step.content}
                      </li>
                    );
                  }
                  n += 1;
                  return (
                    <li key={step.id} className="flex gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                        {n}
                      </span>
                      <div className="min-w-0 flex-1 space-y-2 pt-1">
                        <p className="leading-relaxed">{step.content}</p>
                        {step.time != null && (
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {formatMinutes(Math.round(step.time / 60))}
                          </p>
                        )}
                        <StepPhotos
                          photos={stepPhotos(step)}
                          alt={`Foto del paso ${n}`}
                          heightClass="h-40 sm:h-52"
                        />
                      </div>
                    </li>
                  );
                });
              })()}
            </ol>
          </CardContent>
        </Card>
      </div>

      <Separator />
      <p className="text-xs text-muted-foreground">
        Creada el {new Date(recipe.createdAt).toLocaleDateString("es")} · Actualizada el{" "}
        {new Date(recipe.updatedAt).toLocaleDateString("es")}
      </p>

      <Separator />
      <CommentSection recipeId={recipe.id} initialComments={initialComments} />
    </div>
  );
}
