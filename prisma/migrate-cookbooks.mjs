// Migración única: crea el recetario "Familia", suma a todos los usuarios
// existentes (ADMIN_EMAIL como admin) y le asigna las recetas sin recetario.
// Uso: node prisma/migrate-cookbooks.mjs
import { PrismaClient } from "@prisma/client";

const ADMIN_EMAIL = "debuchita@gmail.com";
const prisma = new PrismaClient();

const users = await prisma.user.findMany({ select: { id: true, email: true } });
const admin = users.find((u) => u.email === ADMIN_EMAIL);
if (!admin) throw new Error(`No existe el usuario ${ADMIN_EMAIL}`);

const already = await prisma.cookbookMember.findFirst({
  where: { user_id: admin.id, role: "admin", cookbook: { name: "Familia" } },
  select: { cookbook_id: true },
});

const cookbookId =
  already?.cookbook_id ??
  (await prisma.cookbook.create({ data: { name: "Familia" } })).id;

for (const user of users) {
  await prisma.cookbookMember.upsert({
    where: { cookbook_id_user_id: { cookbook_id: cookbookId, user_id: user.id } },
    create: {
      cookbook_id: cookbookId,
      user_id: user.id,
      role: user.id === admin.id ? "admin" : "member",
    },
    update: {},
  });
}

const { count } = await prisma.recipe.updateMany({
  where: { cookbook_id: null },
  data: { cookbook_id: cookbookId },
});

console.log({ cookbookId, members: users.length, recipesAssigned: count });
await prisma.$disconnect();
