import eventRoutes from "./routes/eventRoutes";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes";
import bookingRoutes from "./routes/bookingRoutes";
import { bookTickets } from "./controllers/bookingController";
import { authenticate } from "./middleware/authMiddleware";
const app = express();
app.use(cors());
app.use(express.json());
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Event Booking API is running"
  });
});
// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.post("/api/events/:id/book", authenticate, bookTickets);
app.use("/api/bookings", bookingRoutes)
export default app;
