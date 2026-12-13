import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import prisma from "../lib/prisma";
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});
export const loginUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  const validation = loginSchema.safeParse(req.body);
  if (!validation.success) {
    res.status(400).json({
      error: "Invalid login details"
    });
    return;
  }
  const email = validation.data.email.toLowerCase();
  const { password } = validation.data;
  try {
    const user = await prisma.user.findUnique({
      where: { email }
    });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      res.status(401).json({
        error: "Invalid email or password"
      });
      return;
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      res.status(500).json({
        error: "JWT secret not configured"
      });
      return;
    }
    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role
      },
      secret,
      { expiresIn: "24h" }
    );
    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Login failed"
    });
  }
};
