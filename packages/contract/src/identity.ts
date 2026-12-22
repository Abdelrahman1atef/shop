import { z } from "zod";

/** The three roles the marketplace serves, and the app each one signs in to. */
export const roles = ["customer", "supplier", "admin"] as const;
export type Role = (typeof roles)[number];

export const appScopes = ["customer", "admin", "supplier"] as const;
export type AppScope = (typeof appScopes)[number];

export const adminRoles = ["OWNER", "OPS", "SUPPORT", "FINANCE"] as const;
export type AdminRole = (typeof adminRoles)[number];

export const personName = z.string().trim().min(2).max(80);
export const emailAddress = z.email().max(160);
/** Egyptian mobile numbers in either digit set, with or without a country code. */
export const phoneNumber = z
  .string()
  .trim()
  .regex(/^\+?[0-9٠-٩]{7,15}$/, "Enter a phone number");
/**
 * A password is anything the person can remember: no length, digit or symbol rule. The one thing
 * it cannot be is empty, because an empty password is an account anyone can open. The body cap
 * and the attempt limit are the server's defences, not the password's shape.
 */
export const password = z.string().min(1).max(200);

export const registerSchema = z.object({
  name: personName,
  email: emailAddress,
  phone: phoneNumber,
  password,
  language: z.enum(["ar", "en"]).default("ar"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailAddress,
  password: z.string().min(1).max(200),
  app: z.enum(appScopes),
  /**
   * The opt-in long session. Off by default, so a shared machine keeps the short session unless
   * somebody deliberately ticks the box on their own device. What it means per app is the
   * server's decision (`auth/session.ts`), never a lifetime the client picks.
   */
  rememberMe: z.boolean().default(false),
});
export type LoginInput = z.infer<typeof loginSchema>;


/** What the apps read after sign-in: who they are acting as, and nothing secret. */
export const sessionViewSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(roles),
  app: z.enum(appScopes),
  name: z.string().min(1),
  nameAr: z.string().optional(),
  email: emailAddress,
  phone: phoneNumber.optional(),
  supplierId: z.string().min(1).optional(),
  adminRole: z.enum(adminRoles).optional(),
  permissions: z.array(z.string()).default([]),
  signedInAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type SessionView = z.infer<typeof sessionViewSchema>;

export const customerStatuses = ["ACTIVE", "BLOCKED"] as const;
export type CustomerStatus = (typeof customerStatuses)[number];

/** The shop's own fields on a customer. Everything else about them is their orders. */
export const customerProfileSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  nameAr: z.string().optional(),
  phone: phoneNumber,
  email: emailAddress,
  status: z.enum(customerStatuses),
  note: z.string().max(300).optional(),
  orders: z.int().nonnegative().default(0),
  value: z.int().nonnegative().default(0),
  createdAt: z.iso.datetime(),
});
export type CustomerProfile = z.infer<typeof customerProfileSchema>;

/** A saved address. The same shape the checkout screen already collects. */
export const addressSchema = z.object({
  id: z.string().min(1).optional(),
  label: z.string().trim().max(40).optional(),
  recipient: z.string().trim().min(2).max(80),
  phone: phoneNumber,
  country: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  address: z.string().trim().min(4).max(200),
  notes: z.string().trim().max(200).default(""),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().default(false),
});
export type Address = z.infer<typeof addressSchema>;

export const inviteSchema = z.object({
  email: emailAddress,
  supplierId: z.string().min(1),
  memberRole: z.enum(["OWNER", "STAFF"]).default("STAFF"),
});
/** What the admin sees after sending an invitation: the token is shown once, to be passed on. */
export const inviteViewSchema = z.object({
  id: z.string().min(1),
  email: emailAddress,
  supplierId: z.string().min(1),
  memberRole: z.enum(["OWNER", "STAFF"]),
  expiresAt: z.iso.datetime(),
  token: z.string().min(16),
});
export type InviteView = z.infer<typeof inviteViewSchema>;

export const acceptInviteSchema = z.object({
  token: z.string().min(16),
  name: personName,
  password,
});
