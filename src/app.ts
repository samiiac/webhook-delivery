import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import type { Request,Response } from "express";
import { endpointRoutes } from "./routes/endpointRoutes.js";
import { eventRoutes } from "./routes/eventRoutes.js";
export const app = express();

app.use(helmet());

app.use(express.json());
app.use(morgan("dev"));

app.get("/health", (req:Request, res:Response) => {
  res.status(200).json("Server is running");
});

app.use("/api/endpoints",endpointRoutes);
app.use("/api/events",eventRoutes);
