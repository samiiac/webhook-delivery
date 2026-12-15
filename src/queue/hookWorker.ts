import { Worker, Job, UnrecoverableError } from "bullmq";
import { redisConnection, WebHookJobData } from "./hookQueue.js";
import { createHmacSignature } from "../utils/createHmac.js";
import { addEventLog } from "../repositories/eventLogRepo.js";
import { redisClient } from "./hookQueue.js";
import { endpointRepo } from "../repositories/endpointRepo.js";
import { response } from "express";
export const worker = new Worker<WebHookJobData>(
  "hook-queue",
  async (job) => {
    const { eventId, endpointId, destinationURL, payload, secret } = job.data;
    const endpoint = await endpointRepo.get(endpointId);
    if(!endpoint || !endpoint.isActive){
      return
    }
    const start = Date.now();
    const startInSecs = Math.floor(start / 1000);
    const signature = createHmacSignature(payload, secret, startInSecs);
    const jobAttempt = job.attemptsMade + 1;
    const failKey = `failure:${endpointId}`;
    let response;
    try {
      response = await fetch(destinationURL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-WebHook-Timestamp": `${startInSecs}`,
          "X-WebHook-Header": signature,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });
      const responseTime = Date.now() - start;
      if (!response.ok) {
        throw new Error(`Error! Status: ${response.status}`);
      }
      await redisClient.del(failKey);
      console.log(`Adding into event log ${eventId}`);
      await addEventLog({
        eventId,
        endpointId,
        statusCode: response.status,
        responseTime,
        status: "SUCCESS",
        attempt: jobAttempt,
      });
    } catch (error: any) {
      const responseTime = Date.now() - start;

      let errorMessage = "Unknown Error.";

      if (error instanceof Error) {
        errorMessage = error.message || "Unknown Error.";
      }
      console.warn(`Job failed for endpoint :${endpointId}.${errorMessage}`);
      await addEventLog({
        eventId,
        endpointId,
        statusCode: response?.status || 500,
        responseTime,
        status: "FAILED",
        attempt: jobAttempt,
        error: errorMessage,
      });
      const failureCount = await redisClient.incr(failKey);
      await redisClient.expire(failKey, 86400);
      if (failureCount >= 10) {
        console.log(
          `Failed more than threshold value. Disabling endpoint : ${endpointId}`,
        );
        await endpointRepo.disableEndpoint(endpointId);
        await redisClient.del(failKey);
        throw new UnrecoverableError("Too many failures. Enpoint disabled.");
      }

      throw error;
    }
  },
  { connection: redisConnection },
);

worker.on("failed", (job: Job<WebHookJobData> | undefined, err: Error) => {
  console.log(
    `Job ${job?.id} failed. ${job?.attemptsMade} attempts made`,
    err.message,
  );
});
