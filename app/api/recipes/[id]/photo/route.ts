import { z } from "zod";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recipeSchema, getRecipePermission } from "@/lib/recipes";

type Params = { params: { id: string } };

const photoSchema = z.object({ photo_url: recipeSchema.shape.photo_url });

/** Actualiza solo la foto de portada, sin tocar el resto de la receta. */
export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const permission = await getRecipePermission(params.id, session.user.id);
  if (!permission) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = photoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  await prisma.recipe.update({
    where: { id: params.id },
    data: { photo_url: parsed.data.photo_url },
  });

  return NextResponse.json({ ok: true });
}
