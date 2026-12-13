import { Router } from "express";
import {
  createEvent,
  getEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
  addSeats
} from "../controllers/eventController";
import {
  authenticate,
  requireAdmin
} from "../middleware/authMiddleware";
const router = Router();
router.use(authenticate);
// Search must be registered before routes containing :id
router.get("/search", searchEvents);
router.get("/", getEvents);
router.post("/", requireAdmin, createEvent);
router.put("/:id", requireAdmin, updateEvent);
router.delete("/:id", requireAdmin, deleteEvent);
router.post("/:id/add-seats", requireAdmin, addSeats);
export default router;