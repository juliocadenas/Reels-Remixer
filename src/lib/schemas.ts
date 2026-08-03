import { z } from "zod"

export const downloadSchema = z.object({
  url: z.string().url().max(2048),
  async: z.boolean().optional(),
})

export const remixSchema = z.object({
  remixId: z.string().optional(),
  inputFile: z.string().min(1),
  watermarkFile: z.string().nullable().optional(),
  reactionFile: z.string().nullable().optional(),
  watermarkPosition: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]).optional(),
  pipPosition: z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]).optional(),
  pipSize: z.number().min(5).max(50).optional(),
  musicFile: z.string().nullable().optional(),
  musicVolume: z.number().min(0).max(100).optional(),
  captions: z.string().nullable().optional(),
  captionStyle: z.enum(["white", "yellow", "neon"]).optional(),
  aspectRatio: z.enum(["original", "9:16", "16:9", "1:1", "4:5"]).optional(),
  trimStart: z.number().min(0).optional(),
  trimEnd: z.number().min(0).optional(),
})

export const publishSchema = z.object({
  remixId: z.string().optional(),
  videoPath: z.string().min(1),
  copy: z.string().min(1),
  platforms: z.array(z.string()).min(1),
})

export const copySchema = z.object({
  templateId: z.string().optional(),
  platform: z.string().optional(),
  title: z.string().optional(),
  author: z.string().optional(),
  duration: z.number().optional(),
  model: z.string().optional(),
  niche: z.string().optional(),
  tone: z.string().optional(),
  keyPoints: z.array(z.string()).optional(),
})

export const clientCreateSchema = z.object({
  name: z.string().min(1).max(100),
  niche: z.string().max(100).optional(),
  brandKit: z.record(z.string(), z.unknown()).optional(),
})

export const clientUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  niche: z.string().max(100).nullable().optional(),
  brandKit: z.record(z.string(), z.unknown()).nullable().optional(),
  status: z.enum(["active", "archived"]).optional(),
})

export const strategyCloneSchema = z.object({
  clientId: z.string().min(1),
  sourceUrls: z.array(z.string().url()).min(1),
})

export const plannerGenerateSchema = z.object({
  clientId: z.string().min(1),
  weekStart: z.string().optional(),
  platforms: z.array(z.string()).optional(),
})

export const abTestGenerateSchema = z.object({
  slotId: z.string().min(1),
  topic: z.string().min(1).max(500),
  platform: z.enum(["instagram", "tiktok", "youtube", "linkedin"]).default("instagram"),
  niche: z.string().max(200).optional(),
  model: z.string().optional(),
})

export const abTestWinnerSchema = z.object({
  variantId: z.string().min(1),
})

export type DownloadInput = z.infer<typeof downloadSchema>
export type RemixInput = z.infer<typeof remixSchema>
export type PublishInput = z.infer<typeof publishSchema>
export type CopyInput = z.infer<typeof copySchema>
export type ClientCreateInput = z.infer<typeof clientCreateSchema>
export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>
export type ABTestGenerateInput = z.infer<typeof abTestGenerateSchema>
