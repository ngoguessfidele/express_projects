import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email(),
  phone: z
    .string()
    .regex(/^07\d{8}$/, "Phone must be Rwandan format starting with 07 and 10 digits")
});

export const startPaymentSchema = z.object({
  phone: z.string().regex(/^07\d{8}$/, "Phone must be Rwandan format starting with 07 and 10 digits")
});

export const cancelSchema = z.object({});

export default { signupSchema, startPaymentSchema };
