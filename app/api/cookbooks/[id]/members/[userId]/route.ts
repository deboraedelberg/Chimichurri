import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { countAdmins, getCookbookRole } from "@/lib/cookbooks";

type Params = { params: { id: string; userId: string } };

const LAST_ADMIN_ERROR =
  "El recetario necesita al menos un admin. Hacé admin a otra persona primero.";

const schema = z.object({ role: z.enum(["admin", "member"]) });

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const myRole = await getCookbookRole(params.id, session.user.id);
  if (!myRole) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (myRole !== "admin") {
    return NextResponse.json({ error: "Solo un admin puede cambiar roles" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Rol inválido" }, { status: 400 });
  }

  const targetRole = await getCookbookRole(params.id, params.userId);
  if (!targetRole) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  if (targetRole === "admin" && parsed.data.role !== "admin" && (await countAdmins(params.id)) <= 1) {
    return NextResponse.json({ error: LAST_ADMIN_ERROR }, { status: 400 });
  }

  await prisma.cookbookMember.update({
    where: { cookbook_id_user_id: { cookbook_id: params.id, user_id: params.userId } },
    data: { role: parsed.data.role },
  });
  return NextResponse.json({ ok: true });
}

/** Sacar a alguien (solo admin) o salir uno mismo. */
export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const myRole = await getCookbookRole(params.id, session.user.id);
  if (!myRole) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const isSelf = params.userId === session.user.id;
  if (!isSelf && myRole !== "admin") {
    return NextResponse.json({ error: "Solo un admin puede sacar miembros" }, { status: 403 });
  }

  const targetRole = isSelf ? myRole : await getCookbookRole(params.id, params.userId);
  if (!targetRole) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  // Si sale la única persona, el recetario (con sus recetas) se elimina.
  // La UI lo avisa antes con un diálogo de confirmación.
  if (isSelf && (await prisma.cookbookMember.count({ where: { cookbook_id: params.id } })) === 1) {
    await prisma.cookbook.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true, cookbookDeleted: true });
  }

  if (targetRole === "admin" && (await countAdmins(params.id)) <= 1) {
    return NextResponse.json({ error: LAST_ADMIN_ERROR }, { status: 400 });
  }

  await prisma.cookbookMember.delete({
    where: { cookbook_id_user_id: { cookbook_id: params.id, user_id: params.userId } },
  });
  return NextResponse.json({ ok: true });
}
