import type { ProviderConfig } from "../../types"

const COMFY_BASE = "http://localhost:8188"

export interface ImageGenerationRequest {
  prompt: string
  width?: number
  height?: number
  steps?: number
  workflow?: string
}

export interface ImageGenerationResult {
  images: string[]
  workflow: string
}

export class ComfyUIClient {
  name = "comfyui"
  protected config: ProviderConfig

  constructor(config: ProviderConfig = {}) {
    this.config = { ...config, baseUrl: config.baseUrl || COMFY_BASE }
  }

  async generate(req: ImageGenerationRequest): Promise<ImageGenerationResult> {
    const workflowJson = req.workflow || this.buildWorkflow(req)

    const res = await fetch(`${this.config.baseUrl}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: JSON.parse(workflowJson) }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`ComfyUI ${res.status}: ${err}`)
    }

    const data = await res.json()
    const promptId = data.prompt_id
    const images = await this.waitForCompletion(promptId)

    return {
      images,
      workflow: workflowJson,
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${this.config.baseUrl}/object_info`, {
        signal: AbortSignal.timeout(3000),
      })
      return res.ok
    } catch {
      return false
    }
  }

  private buildWorkflow(req: ImageGenerationRequest): string {
    const w = req.width ?? 1080
    const h = req.height ?? 1920
    return JSON.stringify({
      "3": {
        class_type: "KSampler",
        inputs: {
          seed: Math.floor(Math.random() * 2 ** 32),
          steps: req.steps ?? 20,
          cfg: 7,
          sampler_name: "euler",
          scheduler: "normal",
          denoise: 1,
        },
      },
      "4": {
        class_type: "CheckpointLoaderSimple",
        inputs: { ckpt_name: "sd_xl_base_1.0.safetensors" },
      },
      "5": {
        class_type: "CLIPTextEncode",
        inputs: { text: req.prompt, clip: ["4", 1] },
      },
      "6": {
        class_type: "CLIPTextEncode",
        inputs: { text: "", clip: ["4", 1] },
      },
      "7": {
        class_type: "EmptyLatentImage",
        inputs: { width: w, height: h, batch_size: 1 },
      },
      "8": {
        class_type: "VAEDecode",
        inputs: { samples: ["3", 0], vae: ["4", 2] },
      },
      "9": {
        class_type: "SaveImage",
        inputs: { images: ["8", 0], filename_prefix: "agenzy-" },
      },
    })
  }

  private async waitForCompletion(promptId: string, timeoutMs = 60000): Promise<string[]> {
    const start = Date.now()
    const base = `${this.config.baseUrl}/history`

    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 1000))
      const res = await fetch(`${base}/${promptId}`)
      if (!res.ok) continue

      const data = await res.json()
      const history = data[promptId]
      if (!history || history.status?.completed !== true) continue

      const outputs = history.outputs || {}
      const images: string[] = []
      for (const nodeId of Object.keys(outputs)) {
        const node = outputs[nodeId]
        if (node.images) {
          for (const img of node.images) {
            images.push(`${this.config.baseUrl}/view?filename=${img.filename}&subfolder=${img.subfolder || ""}`)
          }
        }
      }
      return images
    }

    throw new Error(`ComfyUI: timeout esperando la imagen (${timeoutMs}ms)`)
  }
}
