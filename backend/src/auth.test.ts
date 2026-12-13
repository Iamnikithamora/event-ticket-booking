import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "./app";
import prisma from "./lib/prisma";
import bcrypt from "bcryptjs";
describe("User Registration API", () => {
  it("should register a new user successfully", async () => {
    const email = `test-${crypto.randomUUID()}@example.com`;
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: email,
        password: "Password123!"
      });
    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty("user");
    expect(response.body.user.email).toBe(email);
    expect(response.body.user).not.toHaveProperty("password");
    // Verify password was hashed
    const savedUser = await prisma.user.findUnique({
      where: { email }
    });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.password).not.toBe("Password123!");
    expect(
      await bcrypt.compare("Password123!", savedUser!.password)
    ).toBe(true);
    // Remove test user
    await prisma.user.delete({
      where: { email }
    });
  });
  it("should reject registration with missing fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: "missing@example.com"
      });
    expect(response.status).toBe(400);
  });
  it("should reject duplicate email registration", async () => {
    const email = `duplicate-${crypto.randomUUID()}@example.com`;
    try {
      // First registration
      const firstResponse = await request(app)
        .post("/api/auth/register")
        .send({
          name: "First User",
          email,
          password: "Password123!"
        });
      expect(firstResponse.status).toBe(201);
      // Second registration using the same email
      const secondResponse = await request(app)
        .post("/api/auth/register")
        .send({
          name: "Second User",
          email,
          password: "Password123!"
        });
      expect(secondResponse.status).toBe(409);
      expect(secondResponse.body.error)
        .toBe("Email is already registered");
    } finally {
      await prisma.user.deleteMany({
        where: { email }
      });
    }
  });
});
describe("Login API", () => {
  it("rejects missing credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com" });
    expect(response.status).toBe(400);
  });
});