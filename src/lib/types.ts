import type { Platform, VideoMeta } from "./platforms"

export interface DownloadResult {
  filePath: string
  meta: VideoMeta
}

export interface RemixResult {
  outputFile: string
  duration: number
}
