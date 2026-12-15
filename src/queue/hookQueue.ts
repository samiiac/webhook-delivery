import { Queue } from "bullmq";
import "dotenv";
import { Redis } from "ioredis";

export const redisConnection = {
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT) || 6379,
};

export const redisClient = new Redis(redisConnection);

export interface WebHookJobData {
  eventId: string;
  endpointId: string;
  destinationURL: string;
  payload: Record<string, unknown>;
  secret: string;
}
export const hookQueue = new Queue<WebHookJobData>("hook-queue", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: true,
  },
});
