
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get(api.canvas.get.path, async (req, res) => {
    const pixels = await storage.getAllPixels();
    res.json(pixels);
  });

  app.post(api.canvas.paint.path, async (req, res) => {
    try {
      const input = api.canvas.paint.input.parse(req.body);
      const ip = req.ip || req.socket.remoteAddress || "unknown";

      // Rate limit check
      const lastUpdate = await storage.getLastUpdate(ip);
      const now = new Date();
      
      if (lastUpdate) {
        const oneDay = 24 * 60 * 60 * 1000;
        const timeDiff = now.getTime() - lastUpdate.getTime();
        
        if (timeDiff < oneDay) {
          const timeLeft = oneDay - timeDiff;
          const hours = Math.floor(timeLeft / (1000 * 60 * 60));
          const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
          
          return res.status(429).json({ 
            message: "Rate limit exceeded",
            nextAvailable: `Try again in ${hours}h ${minutes}m`
          });
        }
      }

      await storage.updatePixel(input);
      await storage.setLastUpdate(ip);

      res.json({ success: true });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid input" });
      }
      console.error(err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  return httpServer;
}
