import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveCookbook } from "@/lib/cookbooks";
import { CATEGORY_GROUPS } from "@/lib/categories";

const LIMIT = 5;

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ categories: [], tags: [], recipes: [], ingredients: [] });
  }
  const qLower = q.toLowerCase();

  const categories = CATEGORY_GROUPS.flatMap((g) => g.items)
    .filter((item) => item.label.toLowerCase().includes(qLower))
    .slice(0, LIMIT)
    .map((item) => ({ value: item.value, label: item.label }));

  const cookbook = await getActiveCookbook(session.user.id);

  const [recipes, tagRows, ingredientRows] = await Promise.all([
    prisma.recipe.findMany({
      where: { cookbook_id: cookbook.id, name: { contains: q, mode: "insensitive" } },
      select: { id: true, name: true, photo_url: true },
      orderBy: { updatedAt: "desc" },
      take: LIMIT,
    }),
    prisma.recipe.findMany({ where: { cookbook_id: cookbook.id }, select: { tags: true } }),
    prisma.ingredient.findMany({
      where: {
        recipe: { cookbook_id: cookbook.id },
        item: { contains: q, mode: "insensitive" },
        heading: false,
      },
      select: { item: true },
      take: LIMIT * 5,
    }),
  ]);

  const seenTags = new Set<string>();
  const tags: string[] = [];
  outer: for (const { tags: recipeTags } of tagRows) {
    for (const tag of recipeTags) {
      const key = tag.toLowerCase();
      if (!key.includes(qLower) || seenTags.has(key)) continue;
      seenTags.add(key);
      tags.push(tag);
      if (tags.length >= LIMIT) break outer;
    }
  }

  const seenIngredients = new Set<string>();
  const ingredients: string[] = [];
  for (const { item } of ingredientRows) {
    const key = item.toLowerCase();
    if (seenIngredients.has(key)) continue;
    seenIngredients.add(key);
    ingredients.push(item);
    if (ingredients.length >= LIMIT) break;
  }

  return NextResponse.json({
    categories,
    tags,
    recipes: recipes.map((r) => ({ id: r.id, name: r.name, photoUrl: r.photo_url })),
    ingredients,
  });
}
