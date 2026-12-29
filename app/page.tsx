import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Search, UtensilsCrossed, X } from "@/components/icons";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveCookbook } from "@/lib/cookbooks";
import {
  RECIPE_INCLUDE,
  buildRecipeWhere,
  getHomeCategories,
  parseCategoria,
  parseEtiqueta,
} from "@/lib/recipes";
import { getFavoriteRecipes, toRecipeCardDTOs } from "@/lib/favorites";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RecipeCard } from "@/components/RecipeCard";
import { FrequentCategories } from "@/components/FrequentCategories";
import { FavoritesEmptyState } from "@/components/FavoritesEmptyState";

const HOME_FAVORITES = 4;

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: {
    q?: string | string[];
    categoria?: string | string[];
    etiqueta?: string | string[];
  };
}

const NUEVA_RECETA_BUTTON = (
  <Button asChild size="lg">
    <Link href="/recipes/new">
      <Plus />
      Nueva receta
    </Link>
  </Button>
);

export default async function HomePage({ searchParams }: HomePageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin");

  const q = (Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q)?.trim();
  const categoria = parseCategoria(searchParams.categoria);
  const etiqueta = parseEtiqueta(searchParams.etiqueta);
  const hasFilters = Boolean(q || categoria || etiqueta);

  const firstName = session.user.name?.split(" ")[0] ?? "chef";
  const cookbook = await getActiveCookbook(session.user.id);

  // Sin filtros: dashboard con categorías frecuentes + últimas recetas
  if (!hasFilters) {
    const [frequentCategories, latestRows, favorites] = await Promise.all([
      getHomeCategories(session.user.id, cookbook.id),
      prisma.recipe.findMany({
        where: { cookbook_id: cookbook.id },
        include: RECIPE_INCLUDE,
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      getFavoriteRecipes(session.user.id, cookbook.id, HOME_FAVORITES),
    ]);
    const latestRecipes = await toRecipeCardDTOs(session.user.id, latestRows);

    return (
      <main className="container space-y-10 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Hola, {firstName} 👋
            </h1>
            <p className="text-muted-foreground">¿Qué cocinamos hoy?</p>
          </div>
          {NUEVA_RECETA_BUTTON}
        </div>

        <FrequentCategories categories={frequentCategories} />

        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-semibold text-foreground">Tus recetas favoritas</h3>
            {favorites.total > HOME_FAVORITES && (
              <Link
                href="/favoritas"
                className="text-sm text-primary underline-offset-4 hover:underline"
              >
                Ver todas ({favorites.total})
              </Link>
            )}
          </div>
          {favorites.recipes.length === 0 ? (
            <FavoritesEmptyState compact />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {favorites.recipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          )}
        </section>

        {latestRecipes.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
              <UtensilsCrossed className="h-12 w-12 text-muted-foreground/40" />
              <div>
                <p className="font-medium">Todavía no hay recetas</p>
                <p className="text-sm text-muted-foreground">
                  Agrega la primera receta de la familia — escríbela, escanea una foto o
                  impórtala desde una URL.
                </p>
              </div>
              <Button asChild>
                <Link href="/recipes/new">
                  <Plus />
                  Crear la primera receta
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-foreground">
              Últimas recetas subidas
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {latestRecipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  // Con filtros (búsqueda / etiqueta): lista de resultados
  const recipes = await toRecipeCardDTOs(
    session.user.id,
    await prisma.recipe.findMany({
      where: buildRecipeWhere(cookbook.id, q, categoria, etiqueta),
      include: RECIPE_INCLUDE,
      orderBy: { updatedAt: "desc" },
    })
  );

  return (
    <main className="container space-y-8 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Hola, {firstName} 👋
          </h1>
          <p className="text-muted-foreground">¿Qué cocinamos hoy?</p>
        </div>
        {NUEVA_RECETA_BUTTON}
      </div>

      {etiqueta && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Recetas con la etiqueta</span>
          <Badge variant="secondary" className="gap-1 pr-1.5 text-sm font-normal">
            {etiqueta}
            <Link href="/" aria-label="Quitar filtro de etiqueta" className="rounded-full p-0.5 hover:bg-background/60">
              <X className="h-3.5 w-3.5" />
            </Link>
          </Badge>
        </div>
      )}

      {recipes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <Search className="h-12 w-12 text-muted-foreground/40" />
            <div>
              <p className="font-medium">No encontramos recetas que coincidan</p>
              <p className="text-sm text-muted-foreground">
                Probá con otra búsqueda o quitá los filtros.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/">Limpiar filtros</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      )}
    </main>
  );
}
