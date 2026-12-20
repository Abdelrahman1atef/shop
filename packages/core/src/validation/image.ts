import { z } from "zod";

export const imageUploadSchema = z
  .string()
  .max(240_000)
  .regex(/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/]+={0,2}$/);
