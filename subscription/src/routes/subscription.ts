import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { startPaymentSchema } from "../utils/validators";
import paypackService from "../services/paypackService";

export default function subscriptionRoutes(prisma: any) {
  const router = Router();

  router.get("/status", authMiddleware, async (req, res) => {
    try {
      const userId = req.userId!;
      const user = await prisma.user.findUnique({ where: { id: userId }, include: { subscription: true } });
      if (!user) return res.status(404).json({ success: false, message: "User not found" });

      const now = new Date();
      const isInFreeTrial = !!user.freeAccessUntil && now < user.freeAccessUntil;

      let subscription = user.subscription;
      let hasAccess = isInFreeTrial;
      let accessUntil: Date | null = isInFreeTrial ? user.freeAccessUntil : null;

      if (subscription && subscription.status === "ACTIVE" && subscription.currentPeriodEnd && now < subscription.currentPeriodEnd) {
        hasAccess = true;
        accessUntil = subscription.currentPeriodEnd;
      }

      return res.json({ success: true, data: { hasAccess, status: subscription?.status ?? "FREE_TRIAL", accessUntil, nextPaymentDue: subscription?.nextChargeAttemptAt ?? null, isInFreeTrial } });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: "Server error", code: "SERVER_ERROR" });
    }
  });

  router.post("/start-payment", authMiddleware, async (req, res) => {
    try {
      const parsed = startPaymentSchema.parse(req.body);
      const phone = parsed.phone;
      const userId = req.userId!;

      // Upsert subscription to PENDING_PAYMENT
      const reference = `rwanda-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      let subscription = await prisma.subscription.findUnique({ where: { userId } });
      if (!subscription) {
        subscription = await prisma.subscription.create({ data: { userId, status: "PENDING_PAYMENT", phoneNumber: phone, amountRwf: 2000, lastTransactionRef: reference } });
      } else {
        subscription = await prisma.subscription.update({ where: { id: subscription.id }, data: { status: "PENDING_PAYMENT", phoneNumber: phone, lastTransactionRef: reference } });
      }

      try {
        // initiate cashin
        const resp = await paypackService.cashin(2000, phone, reference);
        // We set nextChargeAttemptAt to now to indicate an in-flight attempt; the webhook will set ACTIVE on success
        await prisma.subscription.update({ where: { id: subscription.id }, data: { nextChargeAttemptAt: new Date(), lastTransactionRef: resp.reference } });
        return res.json({ success: true, message: "Payment initiated", data: { reference: resp.reference } });
      } catch (err: any) {
        console.error("start-payment error", err?.message || err);
        // keep subscription PENDING_PAYMENT but schedule retry
        const retryAt = new Date(Date.now() + 30 * 60 * 1000);
        await prisma.subscription.update({ where: { id: subscription.id }, data: { nextChargeAttemptAt: retryAt } });
        return res.status(502).json({ success: false, message: "Failed to initiate payment", code: "PAYMENT_INIT_FAIL" });
      }
    } catch (err: any) {
      return res.status(400).json({ success: false, message: err?.message || "Invalid input", code: "INVALID_INPUT" });
    }
  });

  router.post("/cancel", authMiddleware, async (req, res) => {
    try {
      const userId = req.userId!;
      const subscription = await prisma.subscription.findUnique({ where: { userId } });
      if (!subscription) return res.status(404).json({ success: false, message: "No subscription found" });
      await prisma.subscription.update({ where: { id: subscription.id }, data: { cancelAtPeriodEnd: true } });
      return res.json({ success: true, message: "Subscription will be canceled at period end" });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: "Server error" });
    }
  });

  return router;
}
