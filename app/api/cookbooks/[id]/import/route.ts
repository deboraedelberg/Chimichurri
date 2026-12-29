import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCookbookRole } from "@/lib/cookbooks";
import { recipeSchema } from "@/lib/recipes";
import { importFileSchema } from "@/lib/recipe-export";

type Params = { params: { id: string } };

/**
 * POST: importa un archivo exportado por Chimichurri al recetario. Las
 * recetas inválidas se saltean y se informan; quien importa queda como autor.
 */
export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const userId = session.user.id;

  const role = await getCookbookRole(params.id, userId);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "El archivo no es un JSON válido" }, { status: 400 });
  }
  const file = importFileSchema.safeParse(body);
  if (!file.success) {
    return NextResponse.json(
      { error: file.error.errors[0]?.message ?? "Archivo inválido" },
      { status: 400 }
    );
  }

  const valid = [];
  const skipped: string[] = [];
  for (const raw of file.data.recipes) {
    const parsed = recipeSchema.safeParse(raw);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      const name = (raw as { name?: unknown } | null)?.name;
      skipped.push(typeof name === "string" && name.trim() ? name.trim() : "(sin nombre)");
    }
  }

  await prisma.$transaction(
    valid.map(({ ingredients, steps, ...data }) =>
      prisma.recipe.create({
        data: {
          ...data,
          user_id: userId,
          cookbook_id: params.id,
          ingredients: { create: ingredients },
          steps: {
            create: steps.map((s, i) => ({
              order: i + 1,
              content: s.content,
              time: s.time ?? null,
              heading: s.heading,
              photo_url: s.photo_url ?? null,
              photo_urls: s.photo_urls,
            })),
          },
        },
        select: { id: true },
      })
    )
  );

  return NextResponse.json({ imported: valid.length, skipped });
}
