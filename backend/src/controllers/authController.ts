import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import prisma from "../lib/prisma";
// Registration validation schema
const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
});
// User Registration Controller
export const registerUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  // Step 1: Validate user input
  const validation = registerSchema.safeParse(req.body);
  if (!validation.success) {
    res.status(400).json({
      error: "Invalid registration details",
      details: validation.error.flatten()
    });
    return;
  }
  const { name, password } = validation.data;
  const email = validation.data.email.toLowerCase();
  try {
    // Step 2: Check whether email already exists
    const existingUser = await prisma.user.findUnique({
      where: {
        email: email
      }
    });
    if (existingUser) {
      res.status(409).json({
        error: "Email is already registered"
      });
      return;
    }
    // Step 3: Hash password securely
    const hashedPassword = await bcrypt.hash(password, 10);
    // Step 4: Save user in database
    const user = await prisma.user.create({
      data: {
        name: name,
        email: email,
        password: hashedPassword
      },
      // Never return the password
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });
    // Step 5: Return success response
    res.status(201).json({
      message: "User registered successfully",
      user: user
    });
  } catch (error: unknown) {
    // Handle duplicate email database errors
    if (
      error instanceof PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error: "Email is already registered"
      });
      return;
    }
    // Handle unexpected errors
    console.error("Registration error:", error);
    res.status(500).json({
      error: "Unable to register user"
    });
  }
};  
