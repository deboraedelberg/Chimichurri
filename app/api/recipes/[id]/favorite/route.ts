import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRecipePermission } from "@/lib/recipes";

type Params = { params: { id: string } };

async function authorize(recipeId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  }
  const permission = await getRecipePermission(recipeId, session.user.id);
  if (!permission) {
    return { error: NextResponse.json({ error: "No encontrada" }, { status: 404 }) };
  }
  return { userId: session.user.id };
}

/** PUT: guardar como favorita. */
export async function PUT(_req: Request, { params }: Params) {
  const result = await authorize(params.id);
  if ("error" in result) return result.error;

  await prisma.favorite.upsert({
    where: { user_id_recipe_id: { user_id: result.userId, recipe_id: params.id } },
    create: { user_id: result.userId, recipe_id: params.id },
    update: {},
  });
  return NextResponse.json({ isFavorite: true });
}

/** DELETE: quitar de favoritas. */
export async function DELETE(_req: Request, { params }: Params) {
  const result = await authorize(params.id);
  if ("error" in result) return result.error;

  await prisma.favorite.deleteMany({
    where: { user_id: result.userId, recipe_id: params.id },
  });
  return NextResponse.json({ isFavorite: false });
}
