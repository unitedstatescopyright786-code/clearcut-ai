'use client'

import { useState, useCallback } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ProcessingState, ProcessedImage } from '../types'
import { compressImage, MAX_FILE_SIZE, ACCEPTED_TYPES } from '../lib/utils'

export function useBackgroundRemoval() {
  const [state, setState] = useState<ProcessingState>('idle')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ProcessedImage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const removeBackground = useCallback(async (file: File) => {
    // Validate file type
    const validTypes = Object.keys(ACCEPTED_TYPES)
    if (!validTypes.includes(file.type)) {
      toast.error('Please upload a JPG, PNG, or WEBP image.')
      return
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      toast.error('File is too large. Maximum size is 10MB.')
      return
    }

    setError(null)
    setResult(null)
    setState('uploading')
    setProgress(0)

    // Create original preview URL
    const originalUrl = URL.createObjectURL(file)

    try {
      // Compress if needed
      setState('uploading')
      setProgress(10)
      const compressedFile = await compressImage(file)
      setProgress(25)

      // Build form data
      const formData = new FormData()
      formData.append('image', compressedFile)

      setState('processing')
      setProgress(40)

      // Call our secure backend API
      const response = await axios.post('/api/remove-background', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 30) / (progressEvent.total || 1))
          setProgress(40 + percent)
        },
      })

      setProgress(85)

      if (!response.data.success) {
        throw new Error(response.data.error || 'Processing failed')
      }

      // Convert base64 back to blob URL
      const base64 = response.data.imageData
      const byteChars = atob(base64)
      const byteNums = new Array(byteChars.length)
      for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i)
      }
      const byteArray = new Uint8Array(byteNums)
      const blob = new Blob([byteArray], { type: 'image/png' })
      const processedUrl = URL.createObjectURL(blob)

      setProgress(100)

      setResult({
        originalUrl,
        processedUrl,
        originalFile: file,
        fileName: file.name,
        fileSize: file.size,
      })

      setState('done')
      toast.success('Background removed successfully!', {
        icon: '✨',
      })

    } catch (err) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.error || err.message
        : err instanceof Error
        ? err.message
        : 'Something went wrong.'

      setError(message)
      setState('error')
      toast.error(message)
    }
  }, [])

  const reset = useCallback(() => {
    if (result) {
      URL.revokeObjectURL(result.originalUrl)
      URL.revokeObjectURL(result.processedUrl)
    }
    setState('idle')
    setProgress(0)
    setResult(null)
    setError(null)
  }, [result])

  return { state, progress, result, error, removeBackground, reset }
}
