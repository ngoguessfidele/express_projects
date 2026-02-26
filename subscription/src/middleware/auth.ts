import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return res.status(401).json({ success: false, message: "Unauthorized", code: "UNAUTHORIZED" });
  const token = auth.split(" ")[1];
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("Missing JWT_SECRET");
    const payload = jwt.verify(token, secret) as any;
    req.userId = payload.userId;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid token", code: "INVALID_TOKEN" });
  }
}

export default authMiddleware;
