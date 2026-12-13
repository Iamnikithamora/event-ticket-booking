import { Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "../lib/prisma";
import { AuthRequest } from "../middleware/authMiddleware";
const bookingSchema = z.object({
  tickets: z.number().int().positive()
});
const parseId = (value: string | string[] | undefined) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
// BOOK TICKETS
export const bookTickets = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const eventId = parseId(req.params.id);
  const validation = bookingSchema.safeParse(req.body);
  const userId = req.user?.userId;
  if (!eventId || !validation.success) {
    res.status(400).json({
      error: "Invalid event ID or ticket count"
    });
    return;
  }
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { tickets } = validation.data;
  try {
    const booking = await prisma.$transaction
    async (tx: Prisma.TransactionClient) => {
      const event = await tx.event.findUnique({
        where: { id: eventId }
      });
      if (!event) {
        throw new Error("EVENT_NOT_FOUND");
      }
      if (event.dateTime <= new Date()) {
        throw new Error("EVENT_STARTED");
      }
      // Conditional update prevents overselling tickets.
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          dateTime: { gt: new Date() },
          availableSeats: { gte: tickets }
        },
        data: {
          availableSeats: { decrement: tickets }
        }
      });
      if (updated.count !== 1) {
        throw new Error("NOT_ENOUGH_SEATS");
      }
      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: event.ticketPrice * tickets,
          status: "CONFIRMED"
        }
      });
    };
    res.status(201).json({
      message: "Booking successful",
      booking
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EVENT_NOT_FOUND") {
        res.status(404).json({ error: "Event not found" });
        return;
      }
      if (error.message === "EVENT_STARTED") {
        res.status(400).json({
          error: "Cannot book a past or started event"
        });
        return;
      }
      if (error.message === "NOT_ENOUGH_SEATS") {
        res.status(400).json({
          error: "Not enough seats available or event has started"
        });
        return;
      }
    }
    console.error("Booking error:", error);
    res.status(500).json({ error: "Booking failed" });
  }
};
// MY BOOKINGS
export const getMyBookings = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.userId },
      include: { event: true },
      orderBy: { bookedAt: "desc" }
    });
    res.json(bookings);
  } catch {
    res.status(500).json({
      error: "Unable to fetch bookings"
    });
  }
};
// CANCEL BOOKING
export const cancelBooking = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const bookingId = parseId(req.params.id);
  const userId = req.user?.userId;
  if (!bookingId) {
    res.status(400).json({ error: "Invalid booking ID" });
    return;
  }
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const result = await prisma.$transaction
    (async (tx: Prisma.TransactionClient) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true }
      });
      if (!booking || booking.userId !== userId) {
        throw new Error("BOOKING_NOT_FOUND");
      }
      if (booking.status === "CANCELLED") {
        throw new Error("ALREADY_CANCELLED");
      }
      if (booking.event.dateTime <= new Date()) {
        throw new Error("EVENT_STARTED");
      }
      // Only one request can change a confirmed booking.
      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: "CONFIRMED"
        },
        data: { status: "CANCELLED" }
      });
      if (updated.count !== 1) {
        throw new Error("ALREADY_CANCELLED");
      }
      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          availableSeats: {
            increment: booking.tickets
          }
        }
      });
      return tx.booking.findUnique({
        where: { id: bookingId }
      });
    });
    res.json({
      message: "Booking cancelled successfully",
      booking: result
    });
  } catch (error) {
    if (error instanceof Error) {
      const errors: Record<string, [number, string]> = {
        BOOKING_NOT_FOUND: [404, "Booking not found"],
        ALREADY_CANCELLED: [400, "Booking already cancelled"],
        EVENT_STARTED: [400, "Cannot cancel after event starts"]
      };
      const known = errors[error.message];
      if (known) {
        res.status(known[0]).json({ error: known[1] });
        return;
      }
    }
    console.error("Cancellation error:", error);
    res.status(500).json({ error: "Cancellation failed" });
  }
};
