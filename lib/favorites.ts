import { prisma } from "@/lib/prisma";
import { RECIPE_INCLUDE } from "@/lib/recipes";
import { toRecipeDTO, type RecipeWithRelations } from "@/lib/serialize";
import type { RecipeDTO } from "@/lib/types";

/** De estas recetas, cuáles guardó el usuario como favoritas. */
export async function getFavoriteIds(userId: string, recipeIds: string[]): Promise<Set<string>> {
  if (recipeIds.length === 0) return new Set();
  const rows = await prisma.favorite.findMany({
    where: { user_id: userId, recipe_id: { in: recipeIds } },
    select: { recipe_id: true },
  });
  return new Set(rows.map((r) => r.recipe_id));
}

/** Serializa recetas para las cards, marcando cuáles son favoritas del usuario. */
export async function toRecipeCardDTOs(
  userId: string,
  recipes: RecipeWithRelations[]
): Promise<RecipeDTO[]> {
  const favoriteIds = await getFavoriteIds(userId, recipes.map((r) => r.id));
  return recipes.map((r) => toRecipeDTO(r, undefined, favoriteIds.has(r.id)));
}

/** Favoritas del usuario dentro del recetario activo, de la más reciente a la más vieja. */
export async function getFavoriteRecipes(userId: string, cookbookId: string, take?: number) {
  const where = { user_id: userId, recipe: { cookbook_id: cookbookId } };
  const [rows, total] = await Promise.all([
    prisma.favorite.findMany({
      where,
      include: { recipe: { include: RECIPE_INCLUDE } },
      orderBy: { createdAt: "desc" },
      take,
    }),
    prisma.favorite.count({ where }),
  ]);
  return { recipes: rows.map((f) => toRecipeDTO(f.recipe, undefined, true)), total };
}
