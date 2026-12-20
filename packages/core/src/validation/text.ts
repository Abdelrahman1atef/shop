import { z } from "zod";

export const shortText = (max: number) => z.string().trim().min(1).max(max);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9٠-٩]{7,15}$/);
