import axios from "axios";
// Avoid importing model types from @prisma/client to remain compatible across client versions
import { v4 as uuidv4 } from "uuid";

const PAYPACK_AUTH_URL = "https://payments.paypack.rw/api/auth/agents/authorize";
const PAYPACK_CASHIN_URL = "https://payments.paypack.rw/api/transactions/cashin";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAuthToken() {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 5000) return cachedToken.token;

  const id = process.env.PAYPACK_CLIENT_ID;
  const secret = process.env.PAYPACK_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Missing Paypack credentials");

  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  const resp = await axios.post(
    PAYPACK_AUTH_URL,
    {},
    { headers: { Authorization: `Basic ${basic}` } }
  );

  const token = resp.data?.token;
  const expiresIn = resp.data?.expires_in || 3600;
  cachedToken = { token, expiresAt: now + expiresIn * 1000 };
  return token;
}

export async function cashin(amount: number, phone: string, reference?: string) {
  const token = await getAuthToken();
  const ref = reference || `rwanda-${uuidv4()}`;
  const body = { amount, phone, reference: ref };
  const resp = await axios.post(PAYPACK_CASHIN_URL, body, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return { reference: ref, data: resp.data };
}

/**
 * Trigger a scheduled charge for a subscription.
 * - For renewals (sub with currentPeriodEnd), keep status ACTIVE until currentPeriodEnd.
 * - For initial payments where there is no currentPeriodStart, set status=PENDING_PAYMENT so access depends on free trial.
 * The function updates subscription.lastTransactionRef and increments retryCount.
 */
export async function triggerScheduledCharge(prisma: any, sub: any) {
  const reference = `rwanda-${uuidv4()}`;
  try {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { lastTransactionRef: reference, retryCount: { increment: 1 } }
    });

    // Attempt cashin (push to paypack to send payment request to user's mobile money)
    await cashin(sub.amountRwf, sub.phoneNumber, reference);

    // If immediate response is successful, Paypack will also call our webhook. We schedule nextChargeAttemptAt conservatively to currentPeriodEnd.
    // If cashin returns synchronously with success it will be handled in webhook which updates periods.
  } catch (err) {
    console.error("triggerScheduledCharge error", err);
    // On failure to initiate cashin, schedule a short retry but do not revoke access here (no grace until period end).
    const retryAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await prisma.subscription.update({ where: { id: sub.id }, data: { nextChargeAttemptAt: retryAt } });
  }
}

/**
 * Handle incoming Paypack webhook payload.
 * Expect payload with event field like 'cashin.success' and data containing { reference, amount, phone }
 */
export async function handlePaypackWebhook(prisma: any, payload: any) {
  const event = payload.event || payload.type || payload?.data?.event;
  const data = payload.data || payload;
  const reference = data?.reference;
  const phone = data?.phone;
  const amount = data?.amount;

  if (!reference) {
    console.warn("webhook missing reference", payload);
    return;
  }

  const sub = await prisma.subscription.findFirst({ where: { lastTransactionRef: reference } });
  if (!sub) {
    console.warn("webhook: subscription not found for reference", reference);
    return;
  }

  const now = new Date();

  if (event === "cashin.success" || event === "cashin.succeeded") {
    // Activate or renew subscription
    const newStart = now;
    const newEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: "ACTIVE",
        currentPeriodStart: newStart,
        currentPeriodEnd: newEnd,
        nextChargeAttemptAt: newEnd,
        retryCount: 0
      }
    });
    console.log(`Subscription ${sub.id} marked ACTIVE until ${newEnd.toISOString()}`);
    return;
  }

  if (event === "cashin.failed" || event === "cashin.failure") {
    // increment retry, schedule a retry if within limits; if this was first payment and free trial expired => expire
    const updated = await prisma.subscription.update({
      where: { id: sub.id },
      data: { retryCount: { increment: 1 } }
    });

    const user = await prisma.user.findUnique({ where: { id: sub.userId } });
    const nowDate = new Date();

    // If this subscription never had a period (first payment) and free trial ended -> expire
    if (!updated.currentPeriodStart && user && user.freeAccessUntil && nowDate > user.freeAccessUntil) {
      await prisma.subscription.update({ where: { id: sub.id }, data: { status: "EXPIRED" } });
      console.log(`Subscription ${sub.id} failed initial payment and expired (no free trial left)`);
      return;
    }

    // Otherwise schedule a short retry; access remains until currentPeriodEnd (no grace beyond that)
    const retryAt = new Date(Date.now() + 30 * 60 * 1000);
    await prisma.subscription.update({ where: { id: sub.id }, data: { nextChargeAttemptAt: retryAt } });
    console.log(`Subscription ${sub.id} payment failed; scheduled retry at ${retryAt.toISOString()}`);
    return;
  }

  // Other events: log
  console.log("Unhandled paypack webhook event", event);
}

export default { getAuthToken, cashin, triggerScheduledCharge, handlePaypackWebhook };
