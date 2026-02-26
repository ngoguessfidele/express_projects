import express from "express";
import dotenv from "dotenv";
import cron from "node-cron";
// Use string literals for subscription status to avoid depending on generated enum exports
import { authRoutes, subscriptionRoutes, quizzesRoutes } from "./routes";
import { triggerScheduledCharge } from "./services/paypackService";

dotenv.config();
const app = express();
app.use(express.json());

import prisma from "./prismaClient";

app.use("/api/auth", authRoutes(prisma));
app.use("/api/subscription", subscriptionRoutes(prisma));
app.use("/api/quizzes", quizzesRoutes(prisma));

// Public webhook for Paypack events
app.post("/api/webhook/paypack", express.json(), async (req, res) => {
  // Delegate to service which will process events and update DB via Prisma
  try {
    const { handlePaypackWebhook } = await import("./services/paypackService");
    await handlePaypackWebhook(prisma, req.body);
    res.json({ success: true, message: "received" });
  } catch (err: any) {
    console.error("webhook error", err);
    res.status(500).json({ success: false, message: "webhook processing error" });
  }
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// Cron: every 30 minutes
cron.schedule("*/30 * * * *", async () => {
  console.log("[cron] Running scheduled charge sweep...");
  try {
    const now = new Date();
    // Find subscriptions due for automatic charge: those with nextChargeAttemptAt <= now and not canceled
    const due = await prisma.subscription.findMany({
      where: {
        nextChargeAttemptAt: { lte: now },
        cancelAtPeriodEnd: false,
        OR: [
          { status: "ACTIVE" },
          { status: "PENDING_PAYMENT" }
        ]
      },
      include: { user: true }
    });

    for (const sub of due) {
      // For renewals where subscription is ACTIVE and currentPeriodEnd > now, we must NOT revoke access now.
      // We will trigger cashin attempts but keep status ACTIVE until currentPeriodEnd passes (strict no-grace rule).
      console.log(`[cron] Attempting scheduled charge for subscription ${sub.id} user ${sub.userId}`);
      try {
        await triggerScheduledCharge(prisma, sub);
      } catch (e) {
        console.error("[cron] error triggering charge", e);
      }
    }
  } catch (e) {
    console.error("[cron] sweep error", e);
  }
});

// Export app for tests if needed
export default app;
