
import { z } from "zod";
import { insertPixelSchema } from "./schema";

export const api = {
  canvas: {
    get: {
      method: "GET",
      path: "/api/canvas",
      responses: {
        200: z.array(insertPixelSchema),
      },
    },
    paint: {
      method: "POST",
      path: "/api/canvas/pixel",
      input: insertPixelSchema,
      responses: {
        200: z.object({ success: z.boolean() }),
        429: z.object({ message: z.string(), nextAvailable: z.string() }),
      },
    },
  },
};
