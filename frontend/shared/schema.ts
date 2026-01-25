
import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const pixels = pgTable("pixels", {
  x: integer("x").notNull(),
  y: integer("y").notNull(),
  color: text("color").notNull(),
});

// We'll use a composite primary key logic in the application or just rely on unique queries
// For simplicity in this stack, we'll just query by x/y. 
// A unique constraint on x/y is good practice.

export const pixelRateLimits = pgTable("pixel_rate_limits", {
  ip: text("ip").primaryKey(),
  lastUpdated: timestamp("last_updated").notNull(),
});

export const insertPixelSchema = createInsertSchema(pixels);
export type InsertPixel = z.infer<typeof insertPixelSchema>;
export type Pixel = typeof pixels.$inferSelect;

export const insertRateLimitSchema = createInsertSchema(pixelRateLimits);
export type RateLimit = typeof pixelRateLimits.$inferSelect;
