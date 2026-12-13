/**
 * @jest-environment jsdom
 */
import { MockFeatureSettingsRepository } from '#mocks/repositories/fetureSettings'
import FeatureOptions from './FeatureOptions'
import { queryAllByTestId, queryByTestId, render } from '@testing-library/react'
import 'core-js/stable/structured-clone'
import React from 'react'

describe('unit test for FeatureOptions component', () => {
  const featureSettingsRepo = new MockFeatureSettingsRepository()

  afterAll(() => {
    jest.resetAllMocks()
    jest.restoreAllMocks()
  })

  it('can render properly', async () => {
    const { container, unmount } = render(
      <FeatureOptions featureSettingsRepo={featureSettingsRepo} />
    )

    expect(
      queryAllByTestId(container, new RegExp(/.*-feature-switch$/))
    ).toHaveLength(3)
    expect(queryByTestId(container, 'gif-max-width-select')).toBeInTheDocument()
    expect(queryByTestId(container, 'gif-fps-select')).toBeInTheDocument()
    expect(container).toMatchSnapshot()

    unmount()
  })
})
