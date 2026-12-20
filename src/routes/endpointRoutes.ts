import { Router } from "express";
import { endpointController } from "../controllers/endpointController.js";

export const endpointRoutes = Router();

endpointRoutes.post("/", endpointController.addEndpoint);
endpointRoutes.get("/:id/logs", endpointController.listLogs);
endpointRoutes.patch("/:id/recover", endpointController.recover);
endpointRoutes.post("/:id/replays", endpointController.replay);