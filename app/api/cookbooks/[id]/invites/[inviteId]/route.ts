import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCookbookRole } from "@/lib/cookbooks";

type Params = { params: { id: string; inviteId: string } };

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const role = await getCookbookRole(params.id, session.user.id);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (role !== "admin") {
    return NextResponse.json({ error: "Solo un admin puede revocar invitaciones" }, { status: 403 });
  }

  const { count } = await prisma.cookbookInvite.updateMany({
    where: { id: params.inviteId, cookbook_id: params.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
