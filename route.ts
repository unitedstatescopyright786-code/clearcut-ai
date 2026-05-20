import { NextRequest, NextResponse } from 'next/server'

const REMOVE_BG_API = 'https://api.remove.bg/v1.0/removebg'
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export async function POST(request: NextRequest) {
  try {
    // Validate API key is configured
    const apiKey = process.env.REMOVE_BG_API_KEY
    if (!apiKey || apiKey === 'PASTE_API_KEY_HERE') {
      return NextResponse.json(
        { success: false, error: 'Remove.bg API key is not configured. Add REMOVE_BG_API_KEY to your .env.local file.' },
        { status: 500 }
      )
    }

    // Parse incoming form data
    const formData = await request.formData()
    const file = formData.get('image') as File | null

    // Validate file exists
    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No image file provided.' },
        { status: 400 }
      )
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: `Unsupported file type: ${file.type}. Please use JPG, PNG, or WEBP.` },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is 10MB.` },
        { status: 400 }
      )
    }

    // Build request to Remove.bg API
    const removeBgFormData = new FormData()
    removeBgFormData.append('image_file', file)
    removeBgFormData.append('size', 'auto') // HD quality
    removeBgFormData.append('format', 'png')  // Always PNG for transparency

    // Call Remove.bg API (server-side — API key never exposed to client)
    const removeBgResponse = await fetch(REMOVE_BG_API, {
      method: 'POST',
      headers: {
        'X-Api-Key': apiKey,
      },
      body: removeBgFormData,
    })

    // Handle Remove.bg errors
    if (!removeBgResponse.ok) {
      let errorMessage = 'Background removal failed.'

      if (removeBgResponse.status === 402) {
        errorMessage = 'Remove.bg API credits exhausted. Please check your account.'
      } else if (removeBgResponse.status === 403) {
        errorMessage = 'Invalid Remove.bg API key. Please check your configuration.'
      } else if (removeBgResponse.status === 429) {
        errorMessage = 'Too many requests. Please wait a moment and try again.'
      } else {
        try {
          const errData = await removeBgResponse.json()
          errorMessage = errData?.errors?.[0]?.title || errorMessage
        } catch {
          // Use default message
        }
      }

      return NextResponse.json(
        { success: false, error: errorMessage },
        { status: removeBgResponse.status }
      )
    }

    // Get processed image as buffer
    const imageBuffer = await removeBgResponse.arrayBuffer()
    const base64Image = Buffer.from(imageBuffer).toString('base64')

    return NextResponse.json({
      success: true,
      imageData: base64Image,
      mimeType: 'image/png',
    })

  } catch (error) {
    console.error('Background removal error:', error)
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    )
  }
}
