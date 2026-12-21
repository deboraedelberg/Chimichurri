import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { COMMENT_INCLUDE, commentSchema } from "@/lib/comments";
import { getRecipePermission } from "@/lib/recipes";
import { buildCommentTree, toCommentDTO } from "@/lib/serialize";

type Params = { params: { id: string } };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const permission = await getRecipePermission(params.id, session.user.id);
  if (!permission) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const comments = await prisma.comment.findMany({
    where: { recipe_id: params.id },
    include: COMMENT_INCLUDE,
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(buildCommentTree(comments));
}

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const permission = await getRecipePermission(params.id, session.user.id);
  if (!permission) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  if (parsed.data.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parsed.data.parentId },
      select: { recipe_id: true },
    });
    if (!parent || parent.recipe_id !== params.id) {
      return NextResponse.json({ error: "Comentario padre inválido" }, { status: 400 });
    }
  }

  const comment = await prisma.comment.create({
    data: {
      content: parsed.data.content,
      recipe_id: params.id,
      user_id: session.user.id,
      parent_id: parsed.data.parentId ?? null,
    },
    include: COMMENT_INCLUDE,
  });

  return NextResponse.json(toCommentDTO(comment), { status: 201 });
}
