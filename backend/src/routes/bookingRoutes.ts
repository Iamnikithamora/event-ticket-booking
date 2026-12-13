import { Router } from "express";
import {
  bookTickets,
  getMyBookings,
  cancelBooking
} from "../controllers/bookingController";
import { authenticate } from "../middleware/authMiddleware";
const router = Router();
router.use(authenticate);
router.get("/me", getMyBookings);
router.post("/:id/cancel", cancelBooking);
export default router;