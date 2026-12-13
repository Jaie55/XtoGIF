'use strict'

const DEFAULT_MAX_WIDTH = 600 // 0 = conservar la resolución original
const DEFAULT_FPS = 15
const MAX_DURATION = 0 // 0 = sin recorte de duración
const MAX_FRAMES = 900 // salvaguarda para evitar consumo de memoria extremo

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'mh-offscreen-gif') return false

  if (message.type === 'CONVERT_VIDEO_TO_GIF') {
    convertVideoToDataUrl(
      message.videoUrl,
      message.filename,
      message.gifOptions
    )
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ ok: false, error: err.message }))
    return true // respuesta asíncrona
  }

  if (message.type === 'CONVERT_VIDEO_TO_GIF_BLOB') {
    convertVideoToGifBlobUrl(message)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ ok: false, error: err.message }))
    return true // respuesta asíncrona
  }

  return false
})

async function convertVideoToDataUrl(videoUrl, filename, gifOptions) {
  const gifBlob = await convertVideoToGifBlob(videoUrl, gifOptions)
  const gifDataUrl = await blobToDataUrl(gifBlob)
  return { ok: true, gifDataUrl, filename }
}

async function convertVideoToGifBlobUrl(message) {
  const gifBlob = await convertVideoToGifBlob(
    message.videoUrl,
    message.gifOptions,
    makeProgressReporter(message.notificationId)
  )
  const blobUrl = URL.createObjectURL(gifBlob)

  // The service worker downloads this URL; keep the blob alive long enough
  // for the browser to start reading it.
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000)
  return { ok: true, blobUrl, filename: message.filename }
}

function makeProgressReporter(notificationId) {
  let lastReported = -1
  return progress => {
    if (!notificationId) return
    const rounded = Math.max(0, Math.min(100, Math.round(progress)))
    if (rounded === lastReported) return
    if (rounded !== 0 && rounded !== 100 && rounded % 5 !== 0) return
    lastReported = rounded
    chrome.runtime
      .sendMessage({
        target: 'mh-offscreen-gif-progress',
        notificationId,
        progress: rounded,
      })
      .catch(() => {})
  }
}

async function convertVideoToGifBlob(videoUrl, gifOptions, onProgress) {
  const video = document.getElementById('vid')
  const canvas = document.getElementById('cnv')
  const ctx = canvas.getContext('2d', {
    willReadFrequently: true,
    alpha: false,
  })
  if (!ctx) {
    throw new Error('No se pudo inicializar el canvas para convertir el GIF.')
  }

  const maxWidth =
    gifOptions?.maxWidth === undefined
      ? DEFAULT_MAX_WIDTH
      : Number(gifOptions.maxWidth) || 0
  const requestedFps = Number(gifOptions?.fps) || DEFAULT_FPS
  const targetFps = Math.max(1, Math.min(30, requestedFps))
  onProgress?.(0)

  // Fetch y creación de blob URL en el documento offscreen (tiene DOM completo)
  const fetchResp = await fetch(videoUrl)
  if (!fetchResp.ok) {
    throw new Error(`No se pudo descargar el video (${fetchResp.status}).`)
  }
  const videoBlob = await fetchResp.blob()
  const blobUrl = URL.createObjectURL(videoBlob)

  try {
    // Cargar video desde blob URL (sin problemas CORS)
    await new Promise((resolve, reject) => {
      video.src = blobUrl
      video.onloadedmetadata = resolve
      video.onerror = e =>
        reject(
          new Error(
            'No se pudo cargar el video: ' + (e.message || 'error desconocido')
          )
        )
      video.load()
    })

    const duration =
      MAX_DURATION > 0 ? Math.min(video.duration, MAX_DURATION) : video.duration
    if (!duration || !isFinite(duration) || duration <= 0) {
      throw new Error('Duración de video no válida.')
    }

    const computedFrames = Math.ceil(duration * targetFps)
    const totalFrames = Math.max(
      1,
      MAX_FRAMES > 0 ? Math.min(computedFrames, MAX_FRAMES) : computedFrames
    )
    const frameInterval = duration / totalFrames

    // Escalar al tamaño máximo preservando proporciones (si maxWidth > 0)
    let gW = video.videoWidth
    let gH = video.videoHeight
    if (maxWidth > 0 && gW > maxWidth) {
      gH = Math.round((gH * maxWidth) / gW)
      gW = maxWidth
    }
    if (maxWidth > 0 && gH > maxWidth) {
      gW = Math.round((gW * maxWidth) / gH)
      gH = maxWidth
    }
    canvas.width = gW
    canvas.height = gH

    // Capturar frames buscando cada instante (determinista y sin depender del playback).
    const frames = await captureFramesBySeeking(
      video,
      ctx,
      gW,
      gH,
      totalFrames,
      frameInterval,
      onProgress
    )
    if (!frames.length) {
      throw new Error('No se pudieron capturar frames del video.')
    }

    const effectiveFps = Math.max(
      1,
      Math.min(targetFps, Math.round(frames.length / duration))
    )
    const delayMs = Math.max(20, Math.round(1000 / effectiveFps))

    // Codificar GIF con el encoder puro JS
    const gifBytes = XtoGIFEncoder.encodeAnimatedGif(frames, gW, gH, delayMs)
    onProgress?.(100)
    return new Blob([gifBytes], { type: 'image/gif' })
  } finally {
    URL.revokeObjectURL(blobUrl)
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () =>
      reject(new Error('Error al convertir blob a data URL'))
    reader.readAsDataURL(blob)
  })
}

async function captureFramesBySeeking(
  video,
  ctx,
  width,
  height,
  totalFrames,
  frameInterval,
  onProgress
) {
  const frames = []
  for (let i = 0; i < totalFrames; i++) {
    video.currentTime = i * frameInterval
    await new Promise(resolve => {
      video.onseeked = resolve
    })
    ctx.drawImage(video, 0, 0, width, height)
    frames.push(ctx.getImageData(0, 0, width, height))
    onProgress?.(((i + 1) / totalFrames) * 100)
  }
  return frames
}
