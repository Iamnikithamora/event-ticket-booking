import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
export interface AuthRequest extends Request {
  user?: {
    userId: number;
    role: string;
  };
}
export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Authentication token required"
    });
    return;
  }
  const token = header.substring(7);
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({
      error: "Authentication configuration error"
    });
    return;
  }
  try {
    const decoded = jwt.verify(token, secret);
    if (
      typeof decoded === "string" ||
      typeof decoded.userId !== "number" ||
      !Number.isInteger(decoded.userId) ||
      typeof decoded.role !== "string"
    ) {
      res.status(401).json({
        error: "Invalid authentication token"
      });
      return;
    }
    req.user = {
      userId: decoded.userId,
      role: decoded.role
    };
    next();
  } catch {
    res.status(401).json({
      error: "Invalid or expired token"
    });
  }
};
export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== "ADMIN") {
    res.status(403).json({
      error: "Admin access required"
    });
    return;
  }
  next();
};
