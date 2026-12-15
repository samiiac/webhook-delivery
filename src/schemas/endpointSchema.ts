import z from "zod";

export const endpointSchema = z.object({
  destUrl: z.url("Must send a valid url"),
  subscribedTo: z
    .array(z.string())
    .min(1, "You must be subscribed to at least one event"),
});

export type CreateEndpointDTO = {
  destUrl: string;
  subscribedTo: Array<string>;
  secret: string;
  isActive: boolean;
};


export const replaySchema = z
  .object({
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: "startDate must be before or equal to endDate",
    path: ["endDate"],
  });
