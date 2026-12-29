import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const ACTIVE_COOKBOOK_COOKIE = "recetario";
export const INVITE_TTL_DAYS = 7;

export type CookbookRole = "admin" | "member";

export interface CookbookSummary {
  id: string;
  name: string;
  role: CookbookRole;
}

export function isCookbookRole(value: unknown): value is CookbookRole {
  return value === "admin" || value === "member";
}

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

/**
 * Recetario en el que está parado el usuario: el de la cookie si sigue
 * siendo miembro, si no el primero al que se unió. Si no tiene ninguno
 * (no debería pasar) se le crea uno personal.
 */
export async function getActiveCookbook(userId: string): Promise<CookbookSummary> {
  const cookbooks = await getUserCookbooks(userId);
  const wanted = cookies().get(ACTIVE_COOKBOOK_COOKIE)?.value;
  const active = cookbooks.find((c) => c.id === wanted) ?? cookbooks[0];
  if (active) return active;

  const created = await createCookbook(userId, "Mi recetario");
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
