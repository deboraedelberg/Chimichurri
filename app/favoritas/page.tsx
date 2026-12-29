import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { getActiveCookbook } from "@/lib/cookbooks";
import { getFavoriteRecipes } from "@/lib/favorites";
import { RecipeCard } from "@/components/RecipeCard";
import { FavoritesEmptyState } from "@/components/FavoritesEmptyState";

export const dynamic = "force-dynamic";

export const metadata = { title: "Favoritas" };

export default async function FavoritasPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin");

  const cookbook = await getActiveCookbook(session.user.id);
  const { recipes } = await getFavoriteRecipes(session.user.id, cookbook.id);

  return (
    <main className="container space-y-8 py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Favoritas</h1>
        <p className="text-muted-foreground">Tus recetas guardadas de «{cookbook.name}».</p>
      </div>

      {recipes.length === 0 ? (
        <FavoritesEmptyState />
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
