/**
 * @jest-environment node
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

type Encoder = {
  encodeAnimatedGif: (
    frames: { data: Uint8ClampedArray }[],
    width: number,
    height: number,
    delayMs: number
  ) => Uint8Array
}

const loadEncoder = (): Encoder => {
  const source = fs.readFileSync(
    path.resolve(__dirname, 'mh-gif-encoder.js'),
    'utf8'
  )
  const sandbox: { XtoGIFEncoder?: Encoder } = {}
  vm.runInNewContext(source, sandbox)
  if (!sandbox.XtoGIFEncoder) throw new Error('Encoder not exported')
  return sandbox.XtoGIFEncoder
}

const makeFrame = (width: number, height: number, seed: number) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = (seed + i) % 256
    data[i + 1] = (seed * 2 + i) % 256
    data[i + 2] = (seed * 3 + i) % 256
    data[i + 3] = 255
  }
  return { data }
}

describe('XtoGIF encoder', () => {
  it('encodes a valid animated gif', () => {
    const encoder = loadEncoder()
    const width = 4
    const height = 3
    const bytes = encoder.encodeAnimatedGif(
      [makeFrame(width, height, 10), makeFrame(width, height, 20)],
      width,
      height,
      100
    )

    expect(String.fromCharCode(...bytes.slice(0, 6))).toBe('GIF89a')
    expect(bytes[6] | (bytes[7] << 8)).toBe(width)
    expect(bytes[8] | (bytes[9] << 8)).toBe(height)
    expect(bytes.at(-1)).toBe(0x3b)
    expect(bytes.length).toBeGreaterThan(100)
  })
})
