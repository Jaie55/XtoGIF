/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ISettingsRepository } from '#domain/repositories/settings'
import { getText as i18n } from '#libs/i18n'
import useFeatureSettings from '#pages/hooks/useFeatureSettings'
import type { FeatureSettings } from '#schema'
import DownloadKey from '../../contentScript/KeyboardMonitor/DownloadKey'
import { RichFeatureSwitch } from './controls/featureControls'
import {
  FormControl,
  HStack,
  Kbd,
  Select,
  Stack,
  Text,
  VStack,
} from '@chakra-ui/react'
import React from 'react'

const getKey = (downloadKey: DownloadKey): string => downloadKey.slice(-1)

type FeatureSelectProps = {
  name: string
  value: number
  options: { label: string; value: number }[]
  handleChange: (value: number) => void
  testId: string
}

const FeatureSelect = ({
  name,
  value,
  options,
  handleChange,
  testId,
}: FeatureSelectProps) => (
  <FormControl>
    <HStack
      spacing={8}
      p={'1.5rem'}
      _hover={{ bg: 'rgba(255,255,255,0.05)' }}
      style={{ transition: 'background 300ms' }}
    >
      <Text flex={1} fontSize={'1.5em'} lineHeight={'none'}>
        {name}
      </Text>
      <Select
        value={value}
        onChange={event => handleChange(Number(event.target.value))}
        width={'10rem'}
        data-testid={testId}
      >
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </HStack>
  </FormControl>
)

const KeyboardShortcutDesc = () => {
  return (
    <Text as={'span'}>
      {i18n('Use keyboard shortcut to trigger download.', 'options:features')}
      <br />
      <Text as={'span'}>
        Twitter: <Kbd>{getKey(DownloadKey.Twitter)}</Kbd>
      </Text>
      <br />
      <Text as={'span'}>
        TweetDeck: <Kbd>{getKey(DownloadKey.BetaTweetDeck)}</Kbd>
      </Text>
    </Text>
  )
}

type FeatureOptionsProps = {
  featureSettingsRepo: ISettingsRepository<FeatureSettings>
}

const FeatureOptions = ({ featureSettingsRepo }: FeatureOptionsProps) => {
  const [featureSettings, toggler] = useFeatureSettings(featureSettingsRepo)

  return (
    <VStack>
      <RichFeatureSwitch
        name={i18n('Auto-reveal sensitive content', 'options:features')}
        desc={i18n(
          'When the tweet was flagged as sensitive content, this feature can show the blurred content automatically.',
          'options:features'
        )}
        isOn={featureSettings.autoRevealNsfw}
        handleClick={toggler.nsfw}
        testId="revealNsfw-feature-switch"
      />
      <RichFeatureSwitch
        name={i18n('Keyboard shortcut', 'options:features')}
        desc={<KeyboardShortcutDesc />}
        isOn={featureSettings.keyboardShortcut}
        handleClick={toggler.keyboardShortcut}
        testId="keyboardShortcut-feature-switch"
      />
      <RichFeatureSwitch
        name={i18n('Download video thumbnail', 'options:features')}
        desc={i18n(
          'Download the thumbnail when the media is video.',
          'options:features'
        )}
        isOn={featureSettings.includeVideoThumbnail}
        handleClick={toggler.thumbnail}
        testId="videoThumbnail-feature-switch"
      />
      <Stack alignSelf={'stretch'} px={'1.5rem'} pt={'1.5rem'}>
        <Text fontSize={'1.5em'}>
          {i18n('GIF conversion', 'options:features')}
        </Text>
        <Text color={'gray.400'}>
          {i18n(
            'Applied when an X GIF is downloaded. The download button still downloads with one click.',
            'options:features'
          )}
        </Text>
      </Stack>
      <FeatureSelect
        name={i18n('Maximum resolution', 'options:features')}
        value={featureSettings.gifMaxWidth}
        options={[
          { label: i18n('Original', 'options:features'), value: 0 },
          { label: '480 px', value: 480 },
          { label: '600 px', value: 600 },
          { label: '720 px', value: 720 },
          { label: '1080 px', value: 1080 },
        ]}
        handleChange={toggler.gifMaxWidth}
        testId="gif-max-width-select"
      />
      <FeatureSelect
        name={'FPS'}
        value={featureSettings.gifFps}
        options={[10, 12, 15, 20, 24].map(value => ({
          label: String(value),
          value,
        }))}
        handleChange={toggler.gifFps}
        testId="gif-fps-select"
      />
    </VStack>
  )
}

export default FeatureOptions
