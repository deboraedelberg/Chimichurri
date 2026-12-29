import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const ACTIVE_COOKBOOK_COOKIE = "recetario";
export const INVITE_TTL_DAYS = 7;

export type CookbookRole = "admin" | "member";

export interface CookbookSummary {
  id: string;
  name: string;
  role: CookbookRole;
}

export const cookbookNameSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(60),
});

export async function getUserCookbooks(userId: string): Promise<CookbookSummary[]> {
  const memberships = await prisma.cookbookMember.findMany({
    where: { user_id: userId },
    include: { cookbook: { select: { id: true, name: true } } },
    orderBy: { joinedAt: "asc" },
  });
  return memberships.map((m) => ({
    id: m.cookbook.id,
    name: m.cookbook.name,
    role: m.role as CookbookRole,
  }));
}

export async function createCookbook(userId: string, name: string) {
  return prisma.cookbook.create({
    data: { name, members: { create: { user_id: userId, role: "admin" } } },
  });
}

/** El recetario de la cookie si sigue siendo miembro; si no, el primero al que se unió. */
export function pickActiveCookbook(cookbooks: CookbookSummary[]): CookbookSummary | null {
  const wanted = cookies().get(ACTIVE_COOKBOOK_COOKIE)?.value;
  return cookbooks.find((c) => c.id === wanted) ?? cookbooks[0] ?? null;
}

/**
 * Recetario en el que está parado el usuario. El recetario personal no se
 * crea al registrarse sino acá, la primera vez que entra sin pertenecer a
 * ninguno: así quien se registra desde una invitación queda solo en ese.
 */
export async function getActiveCookbook(userId: string): Promise<CookbookSummary> {
  const active = pickActiveCookbook(await getUserCookbooks(userId));
  if (active) return active;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  const created = await createCookbook(userId, personalCookbookName(user?.name));
  return { id: created.id, name: created.name, role: "admin" };
}

export async function getCookbookRole(
  cookbookId: string,
  userId: string
): Promise<CookbookRole | null> {
  const member = await prisma.cookbookMember.findUnique({
    where: { cookbook_id_user_id: { cookbook_id: cookbookId, user_id: userId } },
    select: { role: true },
  });
  return member ? (member.role as CookbookRole) : null;
}

export function personalCookbookName(name: string | null | undefined) {
  const first = name?.trim().split(" ")[0];
  return first ? `Recetario de ${first}` : "Mi recetario";
}

export function setActiveCookbookCookie(cookbookId: string) {
  cookies().set(ACTIVE_COOKBOOK_COOKIE, cookbookId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** Invitación vigente (no vencida ni revocada) con su recetario, o null. */
export async function getValidInvite(token: string) {
  const invite = await prisma.cookbookInvite.findUnique({
    where: { token },
    include: {
      cookbook: { select: { id: true, name: true } },
      created_by: { select: { name: true } },
    },
  });
  if (!invite || invite.revokedAt || invite.expiresAt < new Date()) return null;
  return invite;
}

export async function countAdmins(cookbookId: string) {
  return prisma.cookbookMember.count({ where: { cookbook_id: cookbookId, role: "admin" } });
}
