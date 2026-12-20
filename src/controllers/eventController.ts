import { hookQueue } from "./../queue/hookQueue.js";
import type { Request, Response } from "express";
import { eventRepo } from "../repositories/eventRepo.js";
import { eventIdParamsSchema, eventSchema } from "../schemas/eventSchema.js";
import { idParamsSchema } from "../schemas/eventLogSchema.js";
import { endpointRepo } from "../repositories/endpointRepo.js";

export const eventController = {
  addEvent: async (req: Request, res: Response) => {
    const validatedData = eventSchema.parse(req.body);
    const eventExists = await eventRepo.findEvent(validatedData.id);
    if (eventExists) {
      return res.status(200).json({
        message: "Event already processed",
        eventId: validatedData.id,
      });
    }
    const newEvent = await eventRepo.add({
      id: validatedData.id,
      eventType: validatedData.eventType,
      payload: validatedData.payload,
    });

    const subscribers = await eventRepo.findSubscribers(
      validatedData.eventType,
    );

    if (subscribers.length == 0) {
      return res.status(202).json({
        message: "Event accepted, but no matching subscribers found.",
        eventId: newEvent.id,
        queuedDeliveries: 0,
      });
    }

    const jobs = subscribers.map((endpoint) => {
      return {
        name: "delivery-webhook",
        data: {
          eventId: newEvent.id,
          endpointId: endpoint.id,
          destinationURL: endpoint.destUrl,
          payload: newEvent.payload as Record<string, unknown>,
          secret: endpoint.secret,
        },
      };
    });

    await hookQueue.addBulk(jobs);

    return res.status(202).json({
      message: "Event accepted and deliveries queued.",
      eventId: newEvent.id,
      queuedDeliveries: jobs.length,
    });
  },

  retryEvent: async (req: Request, res: Response) => {
    const endpoint = idParamsSchema.parse(req.body);
    const exists = await endpointRepo.exists(endpoint.id);
    if (!exists) {
       return res.status(404).json({message:"Endpoint not found"})
    }
   
    if(!exists.isActive){
      return res.status(400).json({message:"Endpoint is currently disabled."})
    }
    const { id } = eventIdParamsSchema.parse(req.params);
    const event = await eventRepo.findEvent(id);

    if (!event) {
      return res.status(404).json({message:"Event not found"})
    }
    await hookQueue.add("delivery-webhook", {
      eventId: event.id,
      endpointId: exists.id,
      destinationURL: exists.destUrl,
      payload: event.payload as Record<string, unknown>,
      secret: exists.secret,
    });
    return res.status(202).json({message:"Event retried"})
  },
};
