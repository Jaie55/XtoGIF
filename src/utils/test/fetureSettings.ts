import type { FeatureSettings } from '#schema'
import { faker } from '@faker-js/faker/locale/en'

export const generateFeatureSettings = (): FeatureSettings => ({
  autoRevealNsfw: faker.datatype.boolean(),
  includeVideoThumbnail: faker.datatype.boolean(),
  keyboardShortcut: faker.datatype.boolean(),
  gifMaxWidth: faker.number.int({ min: 0, max: 1080 }),
  gifFps: faker.number.int({ min: 10, max: 24 }),
})
