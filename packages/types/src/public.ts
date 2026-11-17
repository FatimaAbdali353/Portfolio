import { z } from 'zod';

/** What `GET /api/content/:type` returns. The website validates it before use. */
export const publicContentResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      sortOrder: z.number(),
      data: z.record(z.string(), z.unknown()),
      media: z.array(
        z.object({
          id: z.string(),
          previewUrl: z.string(),
          thumbUrl: z.string(),
          width: z.number().nullable(),
          height: z.number().nullable(),
        }),
      ),
    }),
  ),
});
export type PublicContentResponse = z.infer<typeof publicContentResponseSchema>;
