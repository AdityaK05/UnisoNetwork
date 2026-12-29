import type { Express } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import type { Server } from "http";
import viteConfig from "../vite.config";

export async function setupVite(app: Express, server: Server) {
  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, hmr: { server }, cors: false },
    appType: "custom",
  });

  app.use(vite.middlewares);
  const clientTemplate = path.resolve(import.meta.dirname, "..", "client", "index.html");
  app.get("*", async (req, res, next) => {
    try {
      const template = await fs.promises.readFile(clientTemplate, "utf-8");
      const page = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (error) {
      next(error);
    }
  });
  return vite;
}
