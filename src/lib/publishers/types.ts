/** Credenciales por plataforma que pueden venir de env vars o DB */
export interface PlatformCredentials {
  // YouTube
  youtubeAccessToken?: string
  youtubeRefreshToken?: string
  youtubeClientId?: string
  youtubeClientSecret?: string
  youtubeApiKey?: string
  youtubeChannelId?: string

  // Instagram
  instagramAccessToken?: string
  instagramUserId?: string

  // TikTok
  tiktokAccessToken?: string
  tiktokOpenId?: string

  // LinkedIn
  linkedinAccessToken?: string
  linkedinUserId?: string
  linkedinOrganizationId?: string
}

export interface PublishParams {
  /** Ruta relativa a public/ (ej: "uploads/video.mp4" o "remixed/output.mp4") */
  videoPath: string
  /** Texto/caption para la publicación */
  copy: string
  /** Título opcional (usado en YouTube) */
  title?: string
  /** Credenciales de la plataforma */
  credentials: PlatformCredentials
  /** URL base pública para videos alojados (ej: https://example.com) */
  baseUrl: string
}

export interface PublishResult {
  platform: string
  status: "published" | "error" | "pending"
  postUrl?: string
  postId?: string
  error?: string
}
