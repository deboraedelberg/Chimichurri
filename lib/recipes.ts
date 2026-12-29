import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CATEGORY_VALUES } from "@/lib/categories";

export const ingredientSchema = z.object({
  item: z.string().trim().min(1, "El nombre del ingrediente es obligatorio").max(200),
  amount: z.coerce.number().nonnegative(),
  unit: z.string().trim().min(1).max(30),
  heading: z.boolean().optional().default(false),
});

export const stepSchema = z.object({
  content: z.string().trim().min(1, "El texto del paso es obligatorio").max(4000),
  time: z.coerce.number().int().positive().nullish(),
  heading: z.boolean().optional().default(false),
  photo_url: z.string().trim().url().nullish().or(z.literal("").transform(() => null)),
  photo_urls: z.array(z.string().trim().url()).max(3, "Máximo 3 fotos por paso").optional().default([]),
});

export const recipeSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(200),
  description: z.string().trim().max(2000).nullish(),
  photo_url: z.string().trim().url().nullish().or(z.literal("").transform(() => null)),
  category: z.enum(CATEGORY_VALUES, {
    required_error: "La categoría es obligatoria",
    invalid_type_error: "La categoría es obligatoria",
  }),
  credit: z.string().trim().max(100).nullish().or(z.literal("").transform(() => null)),
  servings: z.coerce.number().int().min(1).max(100).default(4),
  servings_unit: z.enum(["porciones", "unidades"]).default("porciones"),
  prepTime: z.coerce.number().int().min(0).max(6000).nullish(),
  cookTime: z.coerce.number().int().min(0).max(6000).nullish(),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  ingredients: z.array(ingredientSchema).min(1, "Agrega al menos un ingrediente").max(100),
  steps: z.array(stepSchema).min(1, "Agrega al menos un paso").max(100),
});

export type RecipeSchemaInput = z.infer<typeof recipeSchema>;

export const RECIPE_INCLUDE = {
  ingredients: true,
  steps: { orderBy: { order: "asc" as const } },
  user: { select: { name: true, email: true } },
} as const;

/** Valida el slug de categoría venido de la URL; inválido -> null (sin filtro) */
export function parseCategoria(
  raw: string | string[] | null | undefined
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  return (CATEGORY_VALUES as readonly string[]).includes(value) ? value : null;
}

/**
 * Filtro compartido entre la home y GET /api/recipes.
 * Limitaciones conocidas: el tag matchea exacto (no "contains") y
 * "insensitive" no pliega acentos ("ñoquis" ≠ "noquis").
 */
export function buildRecipeWhere(
  cookbookId: string,
  qRaw?: string | null,
  categoria?: string | null,
  etiquetaRaw?: string | null
): Prisma.RecipeWhereInput {
  const q = qRaw?.trim();
  const etiqueta = etiquetaRaw?.trim().toLowerCase();
  return {
    cookbook_id: cookbookId,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { tags: { has: q.toLowerCase() } },
            { ingredients: { some: { item: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
    ...(categoria ? { category: categoria } : {}),
    ...(etiqueta ? { tags: { has: etiqueta } } : {}),
  };
}

/** Normaliza el valor de ?etiqueta= de la URL */
export function parseEtiqueta(
  raw: string | string[] | null | undefined
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const etiqueta = value?.trim().toLowerCase();
  return etiqueta ? etiqueta.slice(0, 50) : null;
}

export interface FrequentCategory {
  category: string;
  count: number;
  recipeId: string;
  recipeName: string;
}

/**
 * Categorías cuyas recetas este usuario más abrió (RecipeView), de más a
 * menos aperturas. Cada categoría se representa con la receta que más
 * abrió dentro de ella (para la foto del bloque).
 */
export async function getFrequentCategories(
  userId: string,
  cookbookId: string,
  limit = 6
): Promise<FrequentCategory[]> {
  const views = await prisma.recipeView.findMany({
    where: { user_id: userId, recipe: { cookbook_id: cookbookId } },
    select: {
      recipe: { select: { id: true, name: true, category: true } },
    },
  });

  const byCategory = new Map<string, Map<string, { count: number; name: string }>>();
  for (const { recipe } of views) {
    if (!recipe.category) continue;
    if (!byCategory.has(recipe.category)) byCategory.set(recipe.category, new Map());
    const recipes = byCategory.get(recipe.category)!;
    const existing = recipes.get(recipe.id);
    if (existing) existing.count += 1;
    else recipes.set(recipe.id, { count: 1, name: recipe.name });
  }

  return [...byCategory.entries()]
    .map(([category, recipes]) => {
      const total = [...recipes.values()].reduce((sum, r) => sum + r.count, 0);
      const [topRecipeId, top] = [...recipes.entries()].sort(
        (a, b) => b[1].count - a[1].count
      )[0];
      return {
        category,
        count: total,
        recipeId: topRecipeId,
        recipeName: top.name,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Categorías con más recetas cargadas en total (sin importar quién las
 * abrió). Se usa como respaldo cuando el usuario todavía no tiene
 * aperturas registradas. Cada categoría se representa con su receta
 * más reciente.
 */
export async function getTopCategoriesByRecipeCount(
  cookbookId: string,
  limit = 5
): Promise<FrequentCategory[]> {
  const recipes = await prisma.recipe.findMany({
    where: { cookbook_id: cookbookId, category: { not: null } },
    select: { id: true, name: true, category: true },
    orderBy: { createdAt: "desc" },
  });

  const byCategory = new Map<string, { count: number; recipeId: string; recipeName: string }>();
  for (const recipe of recipes) {
    const category = recipe.category!;
    const existing = byCategory.get(category);
    if (existing) {
      existing.count += 1;
    } else {
      // Las recetas vienen ordenadas por fecha desc: la primera que
      // aparece para esta categoría es la más reciente.
      byCategory.set(category, {
        count: 1,
        recipeId: recipe.id,
        recipeName: recipe.name,
      });
    }
  }

  return [...byCategory.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Categorías a mostrar en el inicio: primero las más frecuentes del
 * usuario y, si no llegan a `target`, se completan con las categorías
 * con más recetas en general (sin repetir).
 */
export async function getHomeCategories(
  userId: string,
  cookbookId: string,
  target = 6
): Promise<FrequentCategory[]> {
  const [frequent, topByCount] = await Promise.all([
    getFrequentCategories(userId, cookbookId, target),
    getTopCategoriesByRecipeCount(cookbookId, CATEGORY_VALUES.length),
  ]);

  const result = [...frequent];
  const seen = new Set(result.map((c) => c.category));

  for (const candidate of topByCount) {
    if (result.length >= target) break;
    if (seen.has(candidate.category)) continue;
    result.push(candidate);
    seen.add(candidate.category);
  }

  return result.slice(0, target);
}

export type Permission = "owner" | "edit" | "view" | null;

/**
 * Cualquier miembro del recetario de la receta puede verla y editarla.
 * "owner" distingue al autor; null si no es miembro (se trata como 404).
 */
export async function getRecipePermission(
  recipeId: string,
  userId: string
): Promise<Permission> {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: {
      user_id: true,
      cookbook: { select: { members: { where: { user_id: userId }, select: { id: true } } } },
    },
  });
  if (!recipe || recipe.cookbook.members.length === 0) return null;
  return recipe.user_id === userId ? "owner" : "edit";
}
