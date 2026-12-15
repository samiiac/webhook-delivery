import "dotenv/config";
import { app } from "./app.js";
import { prisma } from "./db/prisma.js";
import { worker } from "./queue/hookWorker.js";

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`Listening on localhost:${PORT}`);
});

let isShuttingDown = false;

async function shutDown(signal: string) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[Server] ${signal} received. Closing Server`);

  server.close(async () => {
    try {
      console.log("[Worker] Closing background worker...");
      await worker.close();
      console.log("[Worker] Background worker closed.");

      console.log("[DB] Disconnecting Prisma...");
      await prisma.$disconnect();
      console.log("[DB] Database connection closed.");
      console.log("[Server] Graceful shutdown complete. Exiting.");
      process.exit(0);
    } catch (error) {
      console.log("Error shutting down," + error);
      process.exit(1);
    }
  });
  setTimeout(() => {
    console.error("[Server] Forced shutdown timeout reached. Terminating.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => shutDown("SIGINT"));
process.on("SIGTERM", () => shutDown("SIGTERM"));
