import { eventController } from "../controllers/eventController.js";
import { Router } from "express";

export const eventRoutes = Router();

eventRoutes.post("/", eventController.addEvent);
eventRoutes.post("/:id/retry",eventController.retryEvent)