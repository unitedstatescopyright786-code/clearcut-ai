export type ProcessingState = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

export interface ProcessedImage {
  originalUrl: string
  processedUrl: string
  originalFile: File
  fileName: string
  fileSize: number
}

export interface ApiResponse {
  success: boolean
  imageData?: string // base64
  error?: string
}
