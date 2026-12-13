/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import BrowserDownloadDispatched from '#domain/events/BrowserDownloadDispatched'
import BrowserDownloadIsFailed from '#domain/events/BrowserDownloadFailed'
import type {
  DownloadMediaFileCommand,
  DownloadMediaFileUseCase,
  GifOptions,
} from '#domain/useCases/downloadMediaFile'
import { DownloadConfig } from '#domain/valueObjects/downloadConfig'
import { DownloadTarget } from '#domain/valueObjects/downloadTarget'
import type { TweetInfo } from '#domain/valueObjects/tweetInfo'
import ConflictAction from '#enums/ConflictAction'
import {
  clearGifProgressNotification,
  makeGifProgressNotificationId,
  startGifProgressNotification,
} from '#infra/gifProgressNotification'
import { downloadConfigToBrowserDownloadOptions } from '#mappers/downloadConfig'
import { downloads, runtime } from 'webextension-polyfill'

const OFFSCREEN_TARGET = 'mh-offscreen-gif'
const OFFSCREEN_PATH = 'static/offscreen-gif.html'
const DEFAULT_GIF_OPTIONS: GifOptions = { maxWidth: 600, fps: 15 }

export class BrowserDownloadMediaFile implements DownloadMediaFileUseCase {
  #ok: boolean
  #events: IDomainEvent[]

  readonly askWhereToSave: boolean
  readonly targetTweet: TweetInfo

  constructor(targetTweet: TweetInfo, askWhereToSave: boolean) {
    this.targetTweet = targetTweet
    this.askWhereToSave = askWhereToSave
    this.#events = []
    this.#ok = true
  }

  get isOk() {
    return this.#ok
  }

  get events() {
    return this.#events
  }

  private downloadTargetToConfig(target: DownloadTarget): DownloadConfig {
    return new DownloadConfig({
      conflictAction: ConflictAction.Overwrite,
      saveAs: this.askWhereToSave,
      ...target.mapBy(props => props),
    })
  }

  /**
   * @fires BrowserDownloadDispatched - When the download operation is dispatched successfully.
   * @fires BrowserDownloadFailed - When the download operation is failed.
   */
  async process(command: DownloadMediaFileCommand): Promise<void> {
    const config =
      command.target instanceof DownloadTarget
        ? this.downloadTargetToConfig(command.target)
        : command.target

    if (!this.shouldConvertToGif(config)) {
      await this.downloadWithBrowser(config)
      return
    }

    await this.downloadGif(command, config)
  }

  private async downloadWithBrowser(
    config: DownloadConfig,
    eventConfig: DownloadConfig = config
  ): Promise<void> {
    const downloadId = await downloads.download(
      downloadConfigToBrowserDownloadOptions(config)
    )

    if (isDownloadFailed(downloadId)) {
      this.failDownload(
        eventConfig,
        (runtime.lastError as Error) ?? 'Failed to download'
      )
      return
    }

    this.dispatchDownload(downloadId, eventConfig)
  }

  private async downloadGif(
    command: DownloadMediaFileCommand,
    config: DownloadConfig
  ): Promise<void> {
    const { url, filename, saveAs, conflictAction } = config.mapBy(
      props => props
    )
    const notificationId = makeGifProgressNotificationId(
      this.targetTweet.tweetId
    )

    await startGifProgressNotification(notificationId, filename)
    try {
      const blobUrl = await convertMp4ToGifBlobUrl({
        videoUrl: url,
        gifOptions: command.gifOptions ?? DEFAULT_GIF_OPTIONS,
        notificationId,
      })
      const gifConfig = new DownloadConfig({
        url: blobUrl,
        filename,
        saveAs,
        conflictAction,
      })

      // Keep the original mp4 config in the event so a failed download can be
      // retried later, when the temporary blob URL no longer exists.
      await this.downloadWithBrowser(gifConfig, config)
    } catch (error) {
      this.failDownload(
        config,
        error instanceof Error ? error : new Error(String(error))
      )
    } finally {
      await clearGifProgressNotification(notificationId)
    }
  }

  private shouldConvertToGif(config: DownloadConfig): boolean {
    if (!__CHROMIUM__) return false
    const { url, filename } = config.mapBy(props => props)
    return filename.toLowerCase().endsWith('.gif') && /\.mp4($|\?)/i.test(url)
  }

  private failDownload(config: DownloadConfig, reason: Error | string): void {
    this.#events.push(
      new BrowserDownloadIsFailed({
        reason: typeof reason === 'string' ? new Error(reason) : reason,
        config,
        tweetInfo: this.targetTweet,
      })
    )
    this.#ok = false
  }

  private dispatchDownload(downloadId: number, config: DownloadConfig): void {
    this.#events.push(
      new BrowserDownloadDispatched({
        id: downloadId,
        config,
        tweetInfo: this.targetTweet,
      })
    )
  }
}

type ConvertGifMessage = {
  videoUrl: string
  gifOptions: GifOptions
  notificationId: string
}

async function convertMp4ToGifBlobUrl(
  message: ConvertGifMessage
): Promise<string> {
  await ensureOffscreenDocument()

  const result = await chrome.runtime.sendMessage({
    target: OFFSCREEN_TARGET,
    type: 'CONVERT_VIDEO_TO_GIF_BLOB',
    ...message,
  })

  if (!result?.ok || typeof result.blobUrl !== 'string') {
    throw new Error(result?.error ?? 'Failed to convert video to gif')
  }

  return result.blobUrl
}

async function ensureOffscreenDocument(): Promise<void> {
  const offscreenApi = chrome.offscreen as typeof chrome.offscreen | undefined
  if (!offscreenApi) {
    throw new Error('Offscreen API is not available in this browser')
  }

  const hasDocument = await offscreenApi.hasDocument()
  if (hasDocument) return

  await offscreenApi.createDocument({
    url: runtime.getURL(OFFSCREEN_PATH),
    reasons: ['BLOBS'],
    justification: 'Convert animated gif videos to real GIF files',
  })
}

/**
 * If the download api was failed downloadId would be `undefined` and lastError would be set.
 */
const isDownloadFailed = (
  downloadId: number | undefined
): downloadId is undefined => downloadId === undefined
