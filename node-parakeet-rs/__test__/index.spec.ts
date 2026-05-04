import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'ava'

import { ParakeetCTC, ParakeetTDT, TimestampMode } from '../index.js'

const thisDir = path.dirname(fileURLToPath(import.meta.url))
const TDT_MODEL_PATH = path.resolve(thisDir, './__fixtures__/models/TDT')
const CTC_ROOT = path.resolve(thisDir, './__fixtures__/models/CTC')

const ctcModelAvailable = (() => {
  try {
    return fs.existsSync(path.join(CTC_ROOT, 'tokenizer.json')) && fs.existsSync(path.join(CTC_ROOT, 'model.onnx'))
  } catch {
    return false
  }
})()

const PARAKEET_SAMPLE_RATE = 16000

interface WavData {
  samples: Float32Array
  sampleRate: number
  channels: number
}

function resampleLinear(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return samples

  const ratio = fromRate / toRate
  const newLength = Math.floor(samples.length / ratio)
  const result = new Float32Array(newLength)

  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio
    const lo = Math.floor(srcIndex)
    const hi = Math.min(lo + 1, samples.length - 1)
    const frac = srcIndex - lo

    result[i] = samples[lo]! * (1 - frac) + samples[hi]! * frac
  }

  return result
}

function downmixToMono(samples: Float32Array, channels: number): Float32Array {
  if (channels === 1) return samples

  const monoLength = Math.floor(samples.length / channels)
  const mono = new Float32Array(monoLength)

  for (let i = 0; i < monoLength; i++) {
    let sum = 0
    for (let ch = 0; ch < channels; ch++) {
      sum += samples[i * channels + ch]!
    }
    mono[i] = sum / channels
  }

  return mono
}

function readWav(filePath: string): WavData {
  const buf = fs.readFileSync(filePath)
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)

  let offset = 12
  let sampleRate = 0
  let channels = 0
  let bitsPerSample = 0
  let dataOffset = 0
  let dataSize = 0

  while (offset < buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4)
    const chunkSize = view.getUint32(offset + 4, true)

    if (chunkId === 'fmt ') {
      channels = view.getUint16(offset + 10, true)
      sampleRate = view.getUint32(offset + 12, true)
      bitsPerSample = view.getUint16(offset + 22, true)
    } else if (chunkId === 'data') {
      dataOffset = offset + 8
      dataSize = chunkSize
      break
    }

    // chunks are padded to even byte boundaries
    offset += 8 + chunkSize + (chunkSize % 2)
  }

  if (bitsPerSample !== 16) {
    throw new Error(`unsupported bits per sample: ${bitsPerSample}`)
  }

  const totalSamples = dataSize / 2
  const raw = new Float32Array(totalSamples)

  for (let i = 0; i < totalSamples; i++) {
    raw[i] = view.getInt16(dataOffset + i * 2, true) / 32768
  }

  const mono = downmixToMono(raw, channels)
  const resampled = resampleLinear(mono, sampleRate, PARAKEET_SAMPLE_RATE)

  return { samples: resampled, sampleRate: PARAKEET_SAMPLE_RATE, channels: 1 }
}

const DOMECIUM_WAV = path.resolve(thisDir, './__fixtures__/domecium.wav')

const ctcTest = ctcModelAvailable ? test : test.skip

ctcTest('ParakeetCTC: transcribe real audio', (t) => {
  const model = new ParakeetCTC(CTC_ROOT)
  const { samples, sampleRate, channels } = readWav(DOMECIUM_WAV)

  console.time('transcribe ctc')
  const result = model.transcribe(samples, sampleRate, channels)
  console.timeEnd('transcribe ctc')

  console.log('result', result)
  t.is(typeof result.text, 'string')
  t.true(result.text.length > 0)
  t.true(Array.isArray(result.tokens))
})

ctcTest('ParakeetCTC: transcribe with word timestamps', (t) => {
  const model = new ParakeetCTC(CTC_ROOT)
  const { samples, sampleRate, channels } = readWav(DOMECIUM_WAV)

  console.time('transcribe ctc with word timestamps')
  const result = model.transcribe(samples, sampleRate, channels, TimestampMode.Words)
  console.timeEnd('transcribe ctc with word timestamps')
  console.log('result', result)

  t.is(typeof result.text, 'string')
  t.true(result.text.length > 0)
  t.true(Array.isArray(result.tokens))
})

test('ParakeetTDT: transcribe real audio', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)
  const { samples, sampleRate, channels } = readWav(DOMECIUM_WAV)

  console.time('transcribe tdt')
  const result = model.transcribe(samples, sampleRate, channels)
  console.timeEnd('transcribe tdt')

  console.log('result', result)
  t.is(typeof result.text, 'string')
  t.true(result.text.length > 0)
  t.true(Array.isArray(result.tokens))
})

test('ParakeetTDT: transcribe with word timestamps', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)
  const { samples, sampleRate, channels } = readWav(DOMECIUM_WAV)

  const result = model.transcribe(samples, sampleRate, channels, TimestampMode.Words)

  t.is(typeof result.text, 'string')
  t.true(result.text.length > 0)
  t.true(Array.isArray(result.tokens))

  for (const token of result.tokens) {
    t.is(typeof token.text, 'string')
    t.is(typeof token.start, 'number')
    t.is(typeof token.end, 'number')
    t.true(token.end >= token.start)
  }
})

test('ParakeetTDT: transcribe with sentence timestamps', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)
  const { samples, sampleRate, channels } = readWav(DOMECIUM_WAV)

  const result = model.transcribe(samples, sampleRate, channels, TimestampMode.Sentences)

  t.is(typeof result.text, 'string')
  t.true(Array.isArray(result.tokens))
})

test('ParakeetTDT: invalid model path throws', (t) => {
  t.throws(() => new ParakeetTDT('/nonexistent/path'))
})

test('ParakeetCTC: invalid model path throws', (t) => {
  t.throws(() => new ParakeetCTC('/nonexistent/path'))
})

test('ParakeetTDT: unsupported execution provider throws', (t) => {
  t.throws(() => new ParakeetTDT(TDT_MODEL_PATH, 'nonexistent'))
})
