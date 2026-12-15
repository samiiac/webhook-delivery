import { prisma } from "../db/prisma.js";
import { PaginationData } from "../schemas/eventLogSchema.js";

export async function addEventLog(params: {
  eventId: string;
  endpointId: string;
  statusCode: number;
  responseTime: number;
  status: "SUCCESS" | "FAILED";
  attempt: number;
  error?: string;
}) {
  return prisma.eventLog.create({ data: params });
}

export async function list(id: string, input: { take: number; skip: number },filter:("SUCCESS"|"FAILED"|undefined)) {
  const where = {
    endpointId:id,
    ...(filter?{status:filter}:{})
  }
  
  const [total, logs] = await prisma.$transaction([
    prisma.eventLog.count({ where } ),
    prisma.eventLog.findMany({ where ,...input,orderBy:{createdAt:'desc'}}),
  ]);
  return { total, logs };
}
