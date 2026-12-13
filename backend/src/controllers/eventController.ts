import { Response } from "express";
import { z } from "zod";
import prisma from "../lib/prisma";
import { AuthRequest } from "../middleware/authMiddleware";
const eventSchema = z.object({
  eventCode: z.string().trim().min(1),
  name: z.string().trim().min(1),
  venue: z.string().trim().min(1),
  category: z.string().trim().min(1),
  dateTime: z.string().datetime({ offset: true }),
  ticketPrice: z.number().int().nonnegative(),
  availableSeats: z.number().int().nonnegative()
});
const updateSchema = eventSchema.partial();
const getId = (req: AuthRequest) => {
  const id = Number(req.params.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
// CREATE EVENT
export const createEvent = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid event details" });
    return;
  }
  try {
    const event = await prisma.event.create({
      data: {
        ...parsed.data,
        dateTime: new Date(parsed.data.dateTime)
      }
    });
    res.status(201).json(event);
  } catch (error: any) {
    if (error.code === "P2002") {
      res.status(409).json({ error: "Event code already exists" });
      return;
    }
    res.status(500).json({ error: "Unable to create event" });
  }
};
// LIST UPCOMING EVENTS
export const getEvents = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const events = await prisma.event.findMany({
      where: {
        dateTime: { gt: new Date() }
      },
      orderBy: { dateTime: "asc" }
    });
    res.json(events);
  } catch {
    res.status(500).json({ error: "Unable to fetch events" });
  }
};
// SEARCH EVENTS
export const searchEvents = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const query = z.object({
    name: z.string().optional(),
    venue: z.string().optional(),
    category: z.string().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional()
  }).safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "Invalid search filters" });
    return;
  }
  const q = query.data;
  try {
    const events = await prisma.event.findMany({
      where: {
        name: q.name ? { contains: q.name } : undefined,
        venue: q.venue ? { contains: q.venue } : undefined,
        category: q.category ? { contains: q.category } : undefined,
        dateTime: {
          gte: q.startDate && q.startDate > new Date()
            ? q.startDate : new Date(),
          lte: q.endDate
        },
        ticketPrice: {
          gte: q.minPrice,
          lte: q.maxPrice
        }
      },
      orderBy: { dateTime: "asc" }
    });
    res.json(events);
  } catch {
    res.status(500).json({ error: "Unable to search events" });
  }
};
// UPDATE EVENT
export const updateEvent = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const id = getId(req);
  const parsed = updateSchema.safeParse(req.body);
  if (!id || !parsed.success || Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "Invalid event update" });
    return;
  }
  try {
    const { dateTime, ...rest } = parsed.data;
    const event = await prisma.event.update({
      where: { id },
      data: {
        ...rest,
        ...(dateTime ? { dateTime: new Date(dateTime) } : {})
      }
    });
    res.json(event);
  } catch (error: any) {
    if (error.code === "P2002") {
      res.status(409).json({ error: "Event code already exists" });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.status(500).json({ error: "Unable to update event" });
  }
};
// DELETE EVENT
export const deleteEvent = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const id = getId(req);
  if (!id) {
    res.status(400).json({ error: "Invalid event ID" });
    return;
  }
  try {
    await prisma.event.delete({ where: { id } });
    res.json({ message: "Event deleted successfully" });
  } catch (error: any) {
    if (error.code === "P2025") {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    if (error.code === "P2003") {
      res.status(409).json({
        error: "Cannot delete an event with existing bookings"
      });
      return;
    }
    res.status(500).json({ error: "Unable to delete event" });
  }
};
// ADD SEATS
export const addSeats = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  const id = getId(req);
  const parsed = z.object({
    seats: z.number().int().positive()
  }).safeParse(req.body);
  if (!id || !parsed.success) {
    res.status(400).json({ error: "Invalid seat count or event ID" });
    return;
  }
  try {
    const event = await prisma.event.update({
      where: { id },
      data: {
        availableSeats: {
          increment: parsed.data.seats
        }
      }
    });
    res.json(event);
  } catch (error: any) {
    if (error.code === "P2025") {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.status(500).json({ error: "Unable to add seats" });
  }
};
