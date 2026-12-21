import { z } from "zod";

export const commentSchema = z.object({
  content: z.string().trim().min(1, "Escribe un comentario").max(2000),
  parentId: z.string().trim().min(1).nullish(),
});

export type CommentSchemaInput = z.infer<typeof commentSchema>;

export const COMMENT_INCLUDE = {
  user: { select: { id: true, name: true, image: true } },
} as const;
