import type { Request, Response } from "express";
import { endpointSchema, replaySchema } from "../schemas/endpointSchema.js";
import { endpointRepo } from "../repositories/endpointRepo.js";
import { createWebHookSecret } from "../utils/createHmac.js";
import {
  getPaginationData,
  getPaginationMeta,
  idParamsSchema,
  paginationSchema,
} from "../schemas/eventLogSchema.js";
import { list } from "../repositories/eventLogRepo.js";
import { hookQueue, redisClient } from "../queue/hookQueue.js";

export const endpointController = {
  addEndpoint: async (req: Request, res: Response) => {
    const validatedData = endpointSchema.parse(req.body);
    const secret = createWebHookSecret();
    const newEndpoint = await endpointRepo.add({
      destUrl: validatedData.destUrl,
      subscribedTo: validatedData.subscribedTo,
      secret,
      isActive: true,
    });

    return res.status(201).json({
      message: "Endpoint registered successfully.",
      endpoint: {
        id: newEndpoint.id,
        destUrl: newEndpoint.destUrl,
        subscribedTo: newEndpoint.subscribedTo,
        secret: newEndpoint.secret,
        createdAt: newEndpoint.createdAt,
      },
    });
  },

  listLogs: async (req: Request, res: Response) => {
    const { id } = idParamsSchema.parse(req.params);
    const endpointExists = await endpointRepo.exists(id);

    if (endpointExists == null) {
      return res.status(404).json({ message: "Endpoint not found" });
    }
    const queryInput = paginationSchema.parse(req.query);
    const input = getPaginationData(queryInput);
    const { total, logs } = await list(id, input, queryInput.status);
    return res
      .status(200)
      .json({ result: logs, metadata: getPaginationMeta(queryInput, total) });
  },

  recover: async (req: Request, res: Response) => {
    const { id } = idParamsSchema.parse(req.params);
    const exists = await endpointRepo.exists(id);
    if (!exists) {
      return res.status(404).json({ message: "Endpoint not found" });
    }
    await redisClient.del(`failure:${id}`);
    await endpointRepo.enableEndpoint(id);
    return res.status(200).json({ message: "Endpoint is now active" });
  },

  replay: async (req: Request, res: Response) => {
    const { id } = idParamsSchema.parse(req.params);
     const validatedBody = replaySchema.parse(req.body);
    const exists = await endpointRepo.exists(id);
    if (!exists) {
      return res.status(404).json({ message: "Endpoint not found" });
    }
    if (!exists.isActive) {
      return res
        .status(400)
        .json({ message: "Endpoint is currently disabled." });
    }
   
    const failedEvents = await endpointRepo.replay({
      endpointId: id,
      ...validatedBody,
    });
    if(failedEvents.length == 0){
      return res.status(200).json({message:"No failed events found."})
    }
    const toBeQueued = failedEvents.map((e) => {
      return {
        name: "delivery-webhook",
        data: {
          eventId: e.id,
          endpointId: exists.id,
          destinationURL: exists.destUrl,
          payload: e.payload as Record<string, unknown>,
          secret: exists.secret,
        },
      };
    });
    await hookQueue.addBulk(toBeQueued);
    return res
      .status(202)
      .json({
        message: "Deliveries requeued.",
        queuedDeliveries: toBeQueued.length,
      });
  },
};
