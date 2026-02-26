import { Router } from "express";
// Avoid importing PrismaClient type to prevent unused declaration warnings
import jwt from "jsonwebtoken";
import { signupSchema } from "../utils/validators";

export default function authRoutes(prisma: any) {
  const router = Router();

  router.post("/signup", async (req, res) => {
    try {
      const parsed = signupSchema.parse(req.body);
      const { email, phone } = parsed;

      // Create user or update freeAccessUntil on existing
      const freeUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({ data: { email, phone, freeAccessUntil: freeUntil } });
      } else {
        user = await prisma.user.update({ where: { id: user.id }, data: { phone, freeAccessUntil: freeUntil } });
      }

      const secret = process.env.JWT_SECRET;
      if (!secret) return res.status(500).json({ success: false, message: "Server misconfiguration: JWT_SECRET missing" });
      const token = jwt.sign({ userId: user.id }, secret, { expiresIn: "7d" });

      return res.json({ success: true, message: "signup successful", token, data: { user } });
    } catch (err: any) {
      return res.status(400).json({ success: false, message: err?.message || "Invalid input", code: "INVALID_INPUT" });
    }
  });

  return router;
}
