import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCookbookRole } from "@/lib/cookbooks";
import { EXPORT_FORMAT, EXPORT_VERSION, toExportRecipe } from "@/lib/recipe-export";

type Params = { params: { id: string } };

function fileSlug(name: string) {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "recetario"
  );
}

/** GET: descarga todas las recetas del recetario como JSON reimportable. */
export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const role = await getCookbookRole(params.id, session.user.id);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const cookbook = await prisma.cookbook.findUniqueOrThrow({
    where: { id: params.id },
    select: {
      name: true,
      recipes: {
        include: { ingredients: true, steps: true },
        orderBy: { name: "asc" },
      },
    },
  });

  const exportedAt = new Date();
  const body = JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: exportedAt.toISOString(),
      cookbook: { name: cookbook.name },
      recipes: cookbook.recipes.map(toExportRecipe),
    },
    null,
    2
  );

  const filename = `chimichurri-${fileSlug(cookbook.name)}-${exportedAt.toISOString().slice(0, 10)}.json`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
