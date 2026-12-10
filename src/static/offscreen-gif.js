'use strict'

const MAX_DIM = 600 // Reducir resolución (mejora los colores drásticamente)
const TARGET_FPS = 15 // 15 FPS es el estándar web para GIFs ligeros
const MAX_DURATION = 0 // 0 = sin recorte de duración
const MAX_FRAMES = 900 // salvaguarda para evitar consumo de memoria extremo

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== 'mh-offscreen-gif') return false

  if (message.type === 'CONVERT_VIDEO_TO_GIF') {
    convertVideoToDataUrl(message.videoUrl, message.filename)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ ok: false, error: err.message }))
    return true // respuesta asíncrona
  }

  if (message.type === 'CONVERT_VIDEO_TO_GIF_AND_DOWNLOAD') {
    convertVideoAndDownload(message)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ ok: false, error: err.message }))
    return true // respuesta asíncrona
  }

  return false
})

async function convertVideoToDataUrl(videoUrl, filename) {
  const gifBlob = await convertVideoToGifBlob(videoUrl)
  const gifDataUrl = await blobToDataUrl(gifBlob)
  return { ok: true, gifDataUrl, filename }
}

async function convertVideoAndDownload(message) {
  const gifBlob = await convertVideoToGifBlob(message.videoUrl)
  const blobUrl = URL.createObjectURL(gifBlob)

  try {
    const downloadId = await new Promise((resolve, reject) => {
      if (!chrome.downloads?.download) {
        reject(
          new Error('La API chrome.downloads no está disponible en offscreen.')
        )
        return
      }

      chrome.downloads.download(
        {
          url: blobUrl,
          filename: message.filename,
          saveAs: Boolean(message.saveAs),
          conflictAction: message.conflictAction,
        },
        id => {
          const lastError = chrome.runtime.lastError
          if (lastError) {
            reject(
              new Error(lastError.message || 'Fallo al iniciar la descarga.')
            )
            return
          }
          if (typeof id !== 'number') {
            reject(
              new Error(
                'No se obtuvo downloadId desde chrome.downloads.download.'
              )
            )
            return
          }
          resolve(id)
        }
      )
    })

    return { ok: true, downloadId, filename: message.filename }
  } finally {
    // El navegador ya tomó la descarga; diferimos revoke para evitar cortar descargas lentas.
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000)
  }
}

async function convertVideoToGifBlob(videoUrl) {
  const video = document.getElementById('vid')
  const canvas = document.getElementById('cnv')
  const ctx = canvas.getContext('2d', {
    willReadFrequently: true,
    alpha: false,
  })
  if (!ctx) {
    throw new Error('No se pudo inicializar el canvas para convertir el GIF.')
  }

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

    const targetFps = TARGET_FPS
    const computedFrames = Math.ceil(duration * targetFps)
    const totalFrames = Math.max(
      1,
      MAX_FRAMES > 0 ? Math.min(computedFrames, MAX_FRAMES) : computedFrames
    )
    const frameInterval = duration / totalFrames

    // Escalar al tamaño máximo preservando proporciones (si MAX_DIM > 0)
    let gW = video.videoWidth
    let gH = video.videoHeight
    if (MAX_DIM > 0 && gW > MAX_DIM) {
      gH = Math.round((gH * MAX_DIM) / gW)
      gW = MAX_DIM
    }
    if (MAX_DIM > 0 && gH > MAX_DIM) {
      gW = Math.round((gW * MAX_DIM) / gH)
      gH = MAX_DIM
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
      frameInterval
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
  frameInterval
) {
  const frames = []
  for (let i = 0; i < totalFrames; i++) {
    video.currentTime = i * frameInterval
    await new Promise(resolve => {
      video.onseeked = resolve
    })
    ctx.drawImage(video, 0, 0, width, height)
    frames.push(ctx.getImageData(0, 0, width, height))
  }
  return frames
}
