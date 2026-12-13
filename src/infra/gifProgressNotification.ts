/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { notifications, runtime } from 'webextension-polyfill'

const PROGRESS_TARGET = 'mh-offscreen-gif-progress' as const

export type GifProgressMessage = {
  target: typeof PROGRESS_TARGET
  notificationId: string
  progress: number
}

export const isGifProgressMessage = (
  message: unknown
): message is GifProgressMessage =>
  typeof message === 'object' &&
  message !== null &&
  'target' in message &&
  (message as { target?: unknown }).target === PROGRESS_TARGET &&
  'notificationId' in message &&
  typeof (message as { notificationId?: unknown }).notificationId ===
    'string' &&
  'progress' in message &&
  typeof (message as { progress?: unknown }).progress === 'number'

export const makeGifProgressNotificationId = (tweetId: string) =>
  `xtogif-gif-progress-${tweetId}`

export const startGifProgressNotification = async (
  id: string,
  filename: string
): Promise<void> => {
  try {
    await notifications.create(id, {
      type: 'progress',
      iconUrl: runtime.getURL('assets/icons/icon@128.png'),
      title: 'XtoGIF',
      message: filename,
      progress: 0,
    })
  } catch {
    // Progress notifications are best-effort (not available on every browser).
  }
}

export const updateGifProgressNotification = async (
  id: string,
  progress: number
): Promise<void> => {
  try {
    if (typeof chrome === 'undefined' || !chrome.notifications?.update) return
    await chrome.notifications.update(id, {
      progress: Math.max(0, Math.min(100, Math.round(progress))),
    })
  } catch {
    // The notification may have been dismissed by the user.
  }
}

export const clearGifProgressNotification = async (
  id: string
): Promise<void> => {
  try {
    await notifications.clear(id)
  } catch {
    // Nothing to clear.
  }
}
