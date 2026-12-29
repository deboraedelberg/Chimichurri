import type { Comment, Ingredient, Recipe, Step } from "@prisma/client";
import type { CommentDTO, RecipeDTO } from "@/lib/types";

export type RecipeWithRelations = Recipe & {
  ingredients: Ingredient[];
  steps: Step[];
  user?: { name: string | null; email: string | null } | null;
};

/** Convert a Prisma recipe (with relations) into a plain, client-safe DTO. */
export function toRecipeDTO(
  recipe: RecipeWithRelations,
  permission?: "owner" | "edit" | "view",
  isFavorite = false
): RecipeDTO {
  return {
    id: recipe.id,
    user_id: recipe.user_id,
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
    ingredients: recipe.ingredients.map((i) => ({
      id: i.id,
      item: i.item,
      amount: i.amount,
      unit: i.unit,
      heading: i.heading,
    })),
    steps: recipe.steps
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((s) => ({
        id: s.id,
        order: s.order,
        content: s.content,
        time: s.time,
        heading: s.heading,
        photo_url: s.photo_url,
        photo_urls: s.photo_urls,
      })),
    createdAt: recipe.createdAt.toISOString(),
    updatedAt: recipe.updatedAt.toISOString(),
    owner: recipe.user
      ? { name: recipe.user.name, email: recipe.user.email }
      : undefined,
    permission,
    isFavorite,
  };
}

type CommentWithAuthor = Comment & {
  user: { id: string; name: string | null; image: string | null };
};

export function toCommentDTO(comment: CommentWithAuthor): CommentDTO {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    parentId: comment.parent_id,
    author: {
      id: comment.user.id,
      name: comment.user.name,
      image: comment.user.image,
    },
    replies: [],
  };
}

/** Arma el árbol de respuestas a partir de la lista plana (ordenada por fecha). */
export function buildCommentTree(comments: CommentWithAuthor[]): CommentDTO[] {
  const byId = new Map<string, CommentDTO>();
  for (const c of comments) byId.set(c.id, toCommentDTO(c));

  const roots: CommentDTO[] = [];
  for (const c of comments) {
    const node = byId.get(c.id)!;
    const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
    if (parent) parent.replies.push(node);
    else roots.push(node);
  }
  return roots;
}
