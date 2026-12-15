
import { z } from "zod";

export const eventSchema = z.object({
  id: z.string().min(1, "Event ID is required"), 
  eventType: z.string().min(1, "Event type is required"),
  payload: z.record(z.string(), z.unknown()),
});


export const eventIdParamsSchema = z.object({
  id:z.string().min(5,"Event id is required")
})
export type CreateEventDTO = z.infer<typeof eventSchema>;