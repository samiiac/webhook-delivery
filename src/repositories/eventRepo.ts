import { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { CreateEventDTO } from "../schemas/eventSchema.js";

export const eventRepo = {
  findEvent: (id: string) => {
    return prisma.event.findUnique({ where: { id } });
  },
  add: (data: CreateEventDTO) => {
    return prisma.event.create({ data:{
      id:data.id,
      eventType:data.eventType,
      payload:data.payload as Prisma.InputJsonObject
    } });
  },
  findSubscribers: (eventType: string) => {
    return prisma.endpoint.findMany({
      where: {
        isActive: true,
        OR: [
          {
            subscribedTo: {
              has: eventType,
            },
          },
          {
            subscribedTo: {
              has: "*",
            },
          },
        ],
      },
    });
  },
  

};
