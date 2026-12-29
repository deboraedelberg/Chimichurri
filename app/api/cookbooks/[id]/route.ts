import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cookbookNameSchema, getCookbookRole } from "@/lib/cookbooks";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const role = await getCookbookRole(params.id, session.user.id);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (role !== "admin") {
    return NextResponse.json({ error: "Solo un admin puede renombrar el recetario" }, { status: 403 });
  }

  const parsed = cookbookNameSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  const cookbook = await prisma.cookbook.update({
    where: { id: params.id },
    data: { name: parsed.data.name },
    select: { id: true, name: true },
  });
  return NextResponse.json(cookbook);
}
