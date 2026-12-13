import BrowserDownloadDispatched from '#domain/events/BrowserDownloadDispatched'
import BrowserDownloadIsFailed from '#domain/events/BrowserDownloadFailed'
import { DownloadTarget } from '#domain/valueObjects/downloadTarget'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import { BrowserDownloadMediaFile } from './browserDownloadMediaFile'
import { faker } from '@faker-js/faker/locale/en'
import { downloads } from 'webextension-polyfill'

jest.mock('#infra/gifProgressNotification', () => ({
  makeGifProgressNotificationId: (id: string) => `gif-${id}`,
  startGifProgressNotification: jest.fn().mockResolvedValue(undefined),
  updateGifProgressNotification: jest.fn(),
  clearGifProgressNotification: jest.fn().mockResolvedValue(undefined),
  isGifProgressMessage: jest.fn().mockReturnValue(false),
}))

const generateDownloadTarget = () =>
  new DownloadTarget({
    filename: faker.system.fileName(),
    url: faker.internet.url(),
  })

afterEach(() => jest.resetAllMocks())

it('can download target file and emit browser download event', async () => {
  const mockDownload = jest.spyOn(downloads, 'download').mockResolvedValue(1)
  const tweetInfo = new TweetInfo({
    screenName: 'someone',
    tweetId: '1145141919810',
  })
  const useCase = new BrowserDownloadMediaFile(tweetInfo, false)

  const targets = faker.helpers.multiple(generateDownloadTarget, {
    count: faker.number.int({ min: 1, max: 20 }),
  })

  await Promise.all(targets.map(target => useCase.process({ target })))

  expect(mockDownload).toHaveBeenCalledTimes(targets.length)
  expect(useCase.events.length).toBe(targets.length)
  expect(
    useCase.events.every(event => event instanceof BrowserDownloadDispatched)
  ).toBeTruthy()
})

it('can emit internal error event when the browser download api has error', async () => {
  const mockDownload = jest
    .spyOn(downloads, 'download')
    .mockResolvedValue(undefined as unknown as number)
  const tweetInfo = new TweetInfo({
    screenName: 'someone',
    tweetId: '1145141919810',
  })
  const useCase = new BrowserDownloadMediaFile(tweetInfo, false)

  const targets = faker.helpers.multiple(generateDownloadTarget, {
    count: faker.number.int({ min: 1, max: 20 }),
  })

  await Promise.all(targets.map(target => useCase.process({ target })))

  expect(mockDownload).toHaveBeenCalledTimes(targets.length)
  expect(useCase.events.length).toBe(targets.length)
  expect(
    useCase.events.every(event => event instanceof BrowserDownloadIsFailed)
  ).toBeTruthy()
})

it('downloads animated gifs directly from the offscreen document', async () => {
  const sendMessage = jest
    .fn()
    .mockResolvedValue({ ok: true, blobUrl: 'blob:xtogif-test' })
  Object.assign(global.chrome, {
    offscreen: {
      hasDocument: jest.fn().mockResolvedValue(true),
      createDocument: jest.fn(),
    },
    runtime: { ...global.chrome.runtime, sendMessage },
  })
  const mockDownload = jest.spyOn(downloads, 'download').mockResolvedValue(42)

  const tweetInfo = new TweetInfo({
    screenName: 'someone',
    tweetId: '1145141919810',
  })
  const useCase = new BrowserDownloadMediaFile(tweetInfo, false)
  const target = new DownloadTarget({
    filename: 'animation.gif',
    url: 'https://video.twimg.com/tweet_video/example.mp4',
  })

  await useCase.process({
    target,
    gifOptions: { maxWidth: 720, fps: 24 },
  })

  expect(sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'CONVERT_VIDEO_TO_GIF_BLOB',
      videoUrl: 'https://video.twimg.com/tweet_video/example.mp4',
      gifOptions: { maxWidth: 720, fps: 24 },
    })
  )
  expect(mockDownload).toHaveBeenCalledWith(
    expect.objectContaining({
      url: 'blob:xtogif-test',
      filename: 'animation.gif',
    })
  )
  expect(useCase.events).toHaveLength(1)
  expect(useCase.events[0]).toBeInstanceOf(BrowserDownloadDispatched)
  expect((useCase.events[0] as BrowserDownloadDispatched).downloadId).toBe(42)
  expect(useCase.isOk).toBe(true)
})

it('emits a failed download when gif conversion fails', async () => {
  const sendMessage = jest
    .fn()
    .mockResolvedValue({ ok: false, error: 'Conversion failed' })
  Object.assign(global.chrome, {
    offscreen: {
      hasDocument: jest.fn().mockResolvedValue(true),
      createDocument: jest.fn(),
    },
    runtime: { ...global.chrome.runtime, sendMessage },
  })

  const tweetInfo = new TweetInfo({
    screenName: 'someone',
    tweetId: '1145141919810',
  })
  const useCase = new BrowserDownloadMediaFile(tweetInfo, false)
  const target = new DownloadTarget({
    filename: 'animation.gif',
    url: 'https://video.twimg.com/tweet_video/example.mp4',
  })

  await useCase.process({ target })

  expect(useCase.events).toHaveLength(1)
  expect(useCase.events[0]).toBeInstanceOf(BrowserDownloadIsFailed)
  expect((useCase.events[0] as BrowserDownloadIsFailed).reason).toEqual(
    new Error('Conversion failed')
  )
  expect(useCase.isOk).toBe(false)
})
