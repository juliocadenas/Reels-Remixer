import type { PlatformCredentials } from "../publishers/types"

interface PlatformStats {
  followers: number
  following: number
  totalPosts: number
  totalViews: number
  totalLikes: number
  totalComments: number
  totalShares: number
  engagementRate: number
  topPosts: { title: string; views: number; likes: number; comments: number }[]
  lastSync: string
}

/** Devuelve stats vacíos honestos cuando no hay creds o falla el fetch. */
export function emptyStats(): PlatformStats {
  return {
    followers: 0,
    following: 0,
    totalPosts: 0,
    totalViews: 0,
    totalLikes: 0,
    totalComments: 0,
    totalShares: 0,
    engagementRate: 0,
    topPosts: [],
    lastSync: new Date().toISOString(),
  }
}

export async function syncInstagramAnalytics(accessToken: string): Promise<PlatformStats> {
  try {
    const res = await fetch(
      `https://graph.instagram.com/v22.0/me?fields=user_id,username,account_type,media_count&access_token=${accessToken}`
    )
    if (!res.ok) throw new Error(`Instagram API ${res.status}`)
    const data = await res.json()

    const mediaRes = await fetch(
      `https://graph.instagram.com/v22.0/me/media?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count&access_token=${accessToken}&limit=25`
    )
    const mediaData = await mediaRes.json()
    const posts = mediaData.data || []

    const totalLikes = posts.reduce((sum: number, p: { like_count?: number }) => sum + (p.like_count || 0), 0)
    const totalComments = posts.reduce((sum: number, p: { comments_count?: number }) => sum + (p.comments_count || 0), 0)

    return {
      followers: 0,
      following: 0,
      totalPosts: data.media_count || 0,
      totalViews: 0,
      totalLikes,
      totalComments,
      totalShares: 0,
      engagementRate: 0,
      topPosts: posts.slice(0, 5).map((p: { id: string; caption?: string; like_count?: number; comments_count?: number }) => ({
        title: p.caption?.slice(0, 50) || "Post sin caption",
        views: 0,
        likes: p.like_count || 0,
        comments: p.comments_count || 0,
      })),
      lastSync: new Date().toISOString(),
    }
  } catch {
    return emptyStats()
  }
}

/** YouTube Data API v3 — usa channelId + apiKey. */
export async function syncYouTubeAnalytics(creds: PlatformCredentials): Promise<PlatformStats> {
  const apiKey = creds.youtubeApiKey || process.env.YOUTUBE_API_KEY
  const channelId = creds.youtubeChannelId

  if (!apiKey || !channelId) return emptyStats()

  try {
    const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet,contentDetails&id=${channelId}&key=${apiKey}`
    const res = await fetch(channelUrl)
    if (!res.ok) throw new Error(`YouTube API ${res.status}`)
    const data = await res.json()
    const item = data.items?.[0]
    if (!item) return emptyStats()

    const stats = item.statistics || {}
    const followerCount = parseInt(stats.subscriberCount || "0", 10)
    const videoCount = parseInt(stats.videoCount || "0", 10)
    const viewCount = parseInt(stats.viewCount || "0", 10)

    // Top videos vía search.list (requiere API key con quota de search)
    let topPosts: PlatformStats["topPosts"] = []
    try {
      const uploadsPlaylist = item.contentDetails?.relatedPlaylists?.uploads
      if (uploadsPlaylist) {
        const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=5&playlistId=${uploadsPlaylist}&key=${apiKey}`
        const plRes = await fetch(playlistUrl)
        if (plRes.ok) {
          const plData = await plRes.json()
          const videoIds = (plData.items || [])
            .map((it: { snippet: { resourceId: { videoId: string } } }) => it.snippet?.resourceId?.videoId)
            .filter(Boolean)
          if (videoIds.length > 0) {
            const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${videoIds.join(",")}&key=${apiKey}`
            const vRes = await fetch(videosUrl)
            if (vRes.ok) {
              const vData = await vRes.json()
              topPosts = (vData.items || []).map((v: {
                snippet?: { title?: string }
                statistics?: { viewCount?: string; likeCount?: string; commentCount?: string }
              }) => ({
                title: v.snippet?.title?.slice(0, 50) || "Video sin título",
                views: parseInt(v.statistics?.viewCount || "0", 10),
                likes: parseInt(v.statistics?.likeCount || "0", 10),
                comments: parseInt(v.statistics?.commentCount || "0", 10),
              }))
            }
          }
        }
      }
    } catch {
      // Top posts es opcional, no falla todo el sync
    }

    const totalLikes = topPosts.reduce((sum, p) => sum + p.likes, 0)
    const totalComments = topPosts.reduce((sum, p) => sum + p.comments, 0)
    const engagementRate = followerCount > 0
      ? parseFloat(((totalLikes / Math.max(1, followerCount)) * 100).toFixed(2))
      : 0

    return {
      followers: followerCount,
      following: 0,
      totalPosts: videoCount,
      totalViews: viewCount,
      totalLikes,
      totalComments,
      totalShares: 0,
      engagementRate,
      topPosts,
      lastSync: new Date().toISOString(),
    }
  } catch {
    return emptyStats()
  }
}

/** TikTok Display API — v2/user/info/. */
export async function syncTikTokAnalytics(creds: PlatformCredentials): Promise<PlatformStats> {
  const token = creds.tiktokAccessToken
  if (!token) return emptyStats()

  try {
    const res = await fetch(
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,follower_count,following_count,likes_count,video_count",
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    )
    if (!res.ok) throw new Error(`TikTok API ${res.status}`)
    const data = await res.json()
    const u = data?.data?.user
    if (!u) return emptyStats()

    const followers = u.follower_count || 0
    const likes = u.likes_count || 0
    const engagementRate = followers > 0
      ? parseFloat(((likes / followers) * 100).toFixed(2))
      : 0

    return {
      followers,
      following: u.following_count || 0,
      totalPosts: u.video_count || 0,
      totalViews: 0,
      totalLikes: likes,
      totalComments: 0,
      totalShares: 0,
      engagementRate,
      topPosts: [],
      lastSync: new Date().toISOString(),
    }
  } catch {
    return emptyStats()
  }
}

/**
 * LinkedIn Marketing API.
 * Métricas de contenido personal requieren ser Marketing Partner.
 * Para organizaciones, exponemos followers vía networkSizes.
 */
export async function syncLinkedInAnalytics(creds: PlatformCredentials): Promise<PlatformStats> {
  const token = creds.linkedinAccessToken
  const orgId = creds.linkedinOrganizationId
  if (!token) return emptyStats()

  try {
    if (orgId) {
      // Followers de organización
      const followersRes = await fetch(
        `https://api.linkedin.com/rest/organizations/${orgId}?projection=(id,name,vanityName)`,
        { headers: { Authorization: `Bearer ${token}`, "LinkedIn-Version": "202401", "X-Restli-Protocol-Version": "2.0.0" } },
      )
      if (!followersRes.ok) throw new Error(`LinkedIn API ${followersRes.status}`)

      let followerCount = 0
      try {
        const sizesRes = await fetch(
          `https://api.linkedin.com/v2/networkSizes/urn:li:organization:${orgId}?edgeType=CompanyFollowedByMember`,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        if (sizesRes.ok) {
          const sizes = await sizesRes.json()
          followerCount = sizes.firstDegreeSize || 0
        }
      } catch {
        // networkSizes opcional
      }

      return {
        followers: followerCount,
        following: 0,
        totalPosts: 0,
        totalViews: 0,
        totalLikes: 0,
        totalComments: 0,
        totalShares: 0,
        engagementRate: 0,
        topPosts: [],
        lastSync: new Date().toISOString(),
      }
    }

    // Personal profile — solo validamos que el token funcione
    const meRes = await fetch("https://api.linkedin.com/v2/me?projection=(id,firstName,lastName)", {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!meRes.ok) throw new Error(`LinkedIn API ${meRes.status}`)
    // Personal no expone follower count sin scopes especiales
    return emptyStats()
  } catch {
    return emptyStats()
  }
}

/**
 * Dispatcher que enruta a la función de sync según plataforma.
 * Caé al fallback `emptyStats()` si no hay creds válidos o la plataforma no tiene implementación.
 */
export async function syncAccountStats(
  platform: string,
  creds: PlatformCredentials,
): Promise<PlatformStats> {
  switch (platform) {
    case "instagram":
      return creds.instagramAccessToken
        ? syncInstagramAnalytics(creds.instagramAccessToken)
        : emptyStats()
    case "youtube":
      return syncYouTubeAnalytics(creds)
    case "tiktok":
      return syncTikTokAnalytics(creds)
    case "linkedin":
      return syncLinkedInAnalytics(creds)
    default:
      return emptyStats()
  }
}

/** @deprecated Usa `emptyStats()` para datos honestos. Mantenida por compat. */
export function generateMockStats(): PlatformStats {
  return emptyStats()
}
