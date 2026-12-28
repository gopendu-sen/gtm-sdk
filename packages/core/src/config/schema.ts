import { z } from "zod";

export const DEFAULT_BANNED_BUZZWORDS = [
  "revolutionary",
  "game-changing",
  "next-gen",
  "seamless",
] as const;

export const DEFAULT_IGNORE_PATTERNS = [
  ".env*",
  "secrets/**",
  "node_modules/**",
  "dist/**",
] as const;

export const MANDATORY_SECURITY_IGNORE_PATTERNS = [
  ".env",
  ".env.*",
  ".env*",
  "*.pem",
  "*.key",
  "*.p12",
  "*.pfx",
  "id_rsa",
  "id_ed25519",
  "secrets/**",
  "node_modules/**",
  ".git/**",
  ".gtm/out/**",
] as const;

export const VoiceSchema = z
  .object({
    tone: z.string().trim().min(1).default("clear, direct, technical"),
    banned_buzzwords: z.array(z.string().trim().min(1)).default([...DEFAULT_BANNED_BUZZWORDS]),
  })
  .default({});

export const AudienceSchema = z
  .object({
    primary_role: z.string().default(""),
    secondary_role: z.string().default(""),
  })
  .default({});

export const CtaSchema = z
  .object({
    primary_label: z.string().trim().min(1).default("Book a Demo"),
    primary_url: z.string().default(""),
  })
  .default({});

export const BrandConfigSchema = z.object({
  version: z.literal(1).default(1),
  product_name: z.string().default(""),
  voice: VoiceSchema,
  audience: AudienceSchema,
  cta: CtaSchema,
  ignore: z.array(z.string().trim().min(1)).default([...DEFAULT_IGNORE_PATTERNS]),
});

export type BrandConfig = z.infer<typeof BrandConfigSchema>;

export function createDefaultBrandConfig(productName = ""): BrandConfig {
  return BrandConfigSchema.parse({ product_name: productName });
}
