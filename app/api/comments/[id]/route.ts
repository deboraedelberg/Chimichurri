import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: { id: string } };

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const comment = await prisma.comment.findUnique({
    where: { id: params.id },
    select: { user_id: true },
  });
  if (!comment) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
  if (comment.user_id !== session.user.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  // Las respuestas anidadas se borran en cascada (Comment.parent onDelete: Cascade)
  await prisma.comment.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
