import { Router } from "express";
import authMiddleware from "../middleware/auth";

function getKigaliDateString() {
  // Return YYYY-MM-DD for Africa/Kigali local date
  return new Date().toLocaleDateString("sv", { timeZone: "Africa/Kigali" });
}

export default function quizzesRoutes(prisma: any) {
  const router = Router();

  router.get("/daily/attempt", authMiddleware, async (req, res) => {
    try {
      const userId = req.userId!;
      const user = await prisma.user.findUnique({ where: { id: userId }, include: { subscription: true } });
      if (!user) return res.status(404).json({ success: false, message: "User not found" });

      const now = new Date();
      const isInFreeTrial = !!user.freeAccessUntil && now < user.freeAccessUntil;
      const subscription = user.subscription;
      const hasActiveSub = subscription && subscription.status === "ACTIVE" && subscription.currentPeriodEnd && now < subscription.currentPeriodEnd;
      const hasAccess = isInFreeTrial || !!hasActiveSub;
      if (!hasAccess) return res.status(403).json({ success: false, message: "Access revoked", code: "NO_ACCESS" });

      const date = getKigaliDateString();
      let record = await prisma.dailyQuizAccess.findUnique({ where: { userId_date: { userId, date } } }).catch(() => null);
      if (!record) {
        record = await prisma.dailyQuizAccess.create({ data: { userId, date, quizCount: 0 } });
      }

      if (record.quizCount >= 2) return res.status(429).json({ success: false, message: "Daily quiz limit reached", code: "QUIZ_LIMIT" });

      await prisma.dailyQuizAccess.update({ where: { id: record.id }, data: { quizCount: record.quizCount + 1 } });
      return res.json({ success: true, message: "Quiz attempt recorded", data: { remaining: 2 - (record.quizCount + 1) } });
    } catch (err: any) {
      console.error(err);
      return res.status(500).json({ success: false, message: "Server error" });
    }
  });

  return router;
}
