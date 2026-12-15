import { prisma } from "../db/prisma.js";
import { CreateEndpointDTO } from "../schemas/endpointSchema.js";

export const endpointRepo = {
  exists: (id: string) => {
    return prisma.endpoint.findUnique({ where: { id } });
  },
  add: (data: CreateEndpointDTO) => {
    return prisma.endpoint.create({ data });
  },
  disableEndpoint: (id: string) => {
    return prisma.endpoint.update({
      where: { id, isActive: true },
      data: { isActive: false },
    });
  },
  get: (id: string) => {
    return prisma.endpoint.findUnique({ where: { id } });
  },
  enableEndpoint: (id: string) => {
    return prisma.endpoint.update({
      where: { id },
      data: { isActive: true },
    });
  },
  replay: (params: { endpointId: string; startDate: Date; endDate: Date }) => {
    return prisma.event.findMany({
      where: {
        eventLogs: {
          some: {
            endpointId: params.endpointId,
            status: "FAILED",
            createdAt: { lte: params.endDate, gte: params.startDate },
          },
          none: { endpointId: params.endpointId, status: "SUCCESS" },
        },
      },
      orderBy: { createdAt: "asc" },
      take: 250,
    });
  },
};
