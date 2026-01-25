
import { pixels, pixelRateLimits, type Pixel, type InsertPixel } from "@shared/schema";
import { db } from "./db";
import { eq, and } from "drizzle-orm";

export interface IStorage {
  getAllPixels(): Promise<Pixel[]>;
  updatePixel(pixel: InsertPixel): Promise<void>;
  getLastUpdate(ip: string): Promise<Date | undefined>;
  setLastUpdate(ip: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getAllPixels(): Promise<Pixel[]> {
    return await db.select().from(pixels);
  }

  async updatePixel(pixel: InsertPixel): Promise<void> {
    // Check if pixel exists
    const existing = await db.select().from(pixels).where(and(eq(pixels.x, pixel.x), eq(pixels.y, pixel.y)));
    
    if (existing.length > 0) {
      await db.update(pixels)
        .set({ color: pixel.color })
        .where(and(eq(pixels.x, pixel.x), eq(pixels.y, pixel.y)));
    } else {
      await db.insert(pixels).values(pixel);
    }
  }

  async getLastUpdate(ip: string): Promise<Date | undefined> {
    const result = await db.select().from(pixelRateLimits).where(eq(pixelRateLimits.ip, ip));
    return result[0]?.lastUpdated;
  }

  async setLastUpdate(ip: string): Promise<void> {
    // Check if exists
    const existing = await db.select().from(pixelRateLimits).where(eq(pixelRateLimits.ip, ip));
    
    if (existing.length > 0) {
      await db.update(pixelRateLimits)
        .set({ lastUpdated: new Date() })
        .where(eq(pixelRateLimits.ip, ip));
    } else {
      await db.insert(pixelRateLimits).values({
        ip,
        lastUpdated: new Date(),
      });
    }
  }
}

export const storage = new DatabaseStorage();
