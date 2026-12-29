import { z } from "zod";
import type { Ingredient, Recipe, Step } from "@prisma/client";

export const EXPORT_FORMAT = "chimichurri";
export const EXPORT_VERSION = 1;
export const MAX_IMPORT_RECIPES = 1000;

type ExportableRecipe = Recipe & { ingredients: Ingredient[]; steps: Step[] };

/** Receta en el mismo formato que acepta recipeSchema, para poder reimportarla. */
export function toExportRecipe(recipe: ExportableRecipe) {
  return {
    name: recipe.name,
    description: recipe.description,
    photo_url: recipe.photo_url,
    category: recipe.category,
    credit: recipe.credit,
    servings: recipe.servings,
    servings_unit: recipe.servings_unit,
    prepTime: recipe.prepTime,
    cookTime: recipe.cookTime,
    tags: recipe.tags,
    ingredients: recipe.ingredients.map(({ item, amount, unit, heading }) => ({
      item,
      amount,
      unit,
      heading,
    })),
    steps: [...recipe.steps]
      .sort((a, b) => a.order - b.order)
      .map((step) => ({
        content: step.content,
        time: step.time,
        heading: step.heading,
        // Los pasos viejos guardaban una sola foto en photo_url.
        photo_urls: step.photo_urls.length ? step.photo_urls : step.photo_url ? [step.photo_url] : [],
      })),
  };
}

export const importFileSchema = z.object({
  format: z.literal(EXPORT_FORMAT, {
    errorMap: () => ({ message: "El archivo no es una exportación de Chimichurri" }),
  }),
  version: z.number().int().max(EXPORT_VERSION, "El archivo es de una versión más nueva de Chimichurri"),
  recipes: z
    .array(z.unknown())
    .min(1, "El archivo no tiene recetas")
    .max(MAX_IMPORT_RECIPES, `Máximo ${MAX_IMPORT_RECIPES} recetas por archivo`),
});
