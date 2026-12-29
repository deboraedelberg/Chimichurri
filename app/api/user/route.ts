import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(100),
});

/** PATCH /api/user — actualizar el perfil (nombre) */
export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: { name: parsed.data.name },
    select: { id: true, name: true, email: true },
  });

  return NextResponse.json(user);
}

/** DELETE /api/user — eliminar la cuenta y todo su contenido (cascade) */
export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const userId = session.user.id;
  const memberships = await prisma.cookbookMember.findMany({
    where: { user_id: userId },
    select: {
      role: true,
      cookbook: {
        select: {
          id: true,
          members: {
            where: { user_id: { not: userId } },
            select: { id: true, role: true },
            orderBy: { joinedAt: "asc" },
          },
        },
      },
    },
  });

  await prisma.$transaction([
    // Recetarios donde era la única persona: se eliminan.
    prisma.cookbook.deleteMany({
      where: { id: { in: memberships.filter((m) => m.cookbook.members.length === 0).map((m) => m.cookbook.id) } },
    }),
    // Recetarios compartidos donde era el único admin: el miembro más antiguo pasa a admin.
    ...memberships
      .filter(
        (m) =>
          m.role === "admin" &&
          m.cookbook.members.length > 0 &&
          !m.cookbook.members.some((other) => other.role === "admin")
      )
      .map((m) =>
        prisma.cookbookMember.update({
          where: { id: m.cookbook.members[0].id },
          data: { role: "admin" },
        })
      ),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  return NextResponse.json({ ok: true });
}
