import test from 'ava'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'

import { ParakeetTDT, ParakeetCTC, TimestampMode } from '../index'

const thisDir = path.dirname(fileURLToPath(import.meta.url))
const TDT_MODEL_PATH = path.resolve(thisDir, '../models/parakeet-tdt-0.6b-v3-onnx')

// huggingface ctc model layout: tokenizer in root, models in onnx/ subdir.
// parakeet-rs expects them in the same directory, so we point to root
// and symlink model.onnx into it if needed.
const CTC_ROOT = path.resolve(thisDir, '../models/parakeet-ctc-0.6b-ONNX')
const CTC_MODEL_LINK = path.join(CTC_ROOT, 'model.onnx')
const CTC_MODEL_DATA_LINK = path.join(CTC_ROOT, 'model.onnx_data')
const CTC_ONNX_DIR = path.join(CTC_ROOT, 'onnx')

const ctcModelAvailable = (() => {
  try {
    if (!fs.existsSync(path.join(CTC_ROOT, 'tokenizer.json'))) return false

    if (!fs.existsSync(CTC_MODEL_LINK) && fs.existsSync(path.join(CTC_ONNX_DIR, 'model.onnx'))) {
      fs.symlinkSync(path.join(CTC_ONNX_DIR, 'model.onnx'), CTC_MODEL_LINK)
    }

    if (!fs.existsSync(CTC_MODEL_DATA_LINK) && fs.existsSync(path.join(CTC_ONNX_DIR, 'model.onnx_data'))) {
      fs.symlinkSync(path.join(CTC_ONNX_DIR, 'model.onnx_data'), CTC_MODEL_DATA_LINK)
    }

    return fs.existsSync(CTC_MODEL_LINK)
  } catch {
    return false
  }
})()

function generateSilence(durationSeconds: number, sampleRate: number): number[] {
  return new Array(durationSeconds * sampleRate).fill(0)
}

function generateTone(durationSeconds: number, sampleRate: number, frequency: number): number[] {
  const samples = new Array(durationSeconds * sampleRate)

  for (let i = 0; i < samples.length; i++) {
    samples[i] = 0.5 * Math.sin((2 * Math.PI * frequency * i) / sampleRate)
  }

  return samples
}

test('ParakeetTDT: construct and transcribe silence', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)

  const audio = generateSilence(1, 16000)
  const result = model.transcribe(audio, 16000, 1)

  t.is(typeof result.text, 'string')
  t.true(Array.isArray(result.tokens))
})

test('ParakeetTDT: transcribe with word timestamps', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)

  const audio = fs.readFileSync(path.resolve(thisDir, './__fixtures__/00001-00003.wav'))
  // const audio = generateSilence(1, 16000)
  const result = model.transcribe(audio, 16000, 1, TimestampMode.Words)

  t.is(typeof result.text, 'string')
  t.true(Array.isArray(result.tokens))

  for (const token of result.tokens) {
    t.is(typeof token.text, 'string')
    t.is(typeof token.start, 'number')
    t.is(typeof token.end, 'number')
  }
})

test('ParakeetTDT: result shape with sentence timestamps', (t) => {
  const model = new ParakeetTDT(TDT_MODEL_PATH)

  const audio = new Uint32Array(fs.readFileSync(path.resolve(thisDir, './__fixtures__/00001-00003.wav'))).map(
    (value) => value as number,
  )

  const result = model.transcribe(audio, 16000, 1, TimestampMode.Sentences)

  // const result = model.transcribe(audio, 16000, 1, TimestampMode.Sentences)

  t.is(typeof result.text, 'string')
  t.true(Array.isArray(result.tokens))
})

const ctcTest = ctcModelAvailable ? test : test.skip

ctcTest('ParakeetCTC: construct and transcribe silence', (t) => {
  const model = new ParakeetCTC(CTC_ROOT)

  const audio = generateSilence(1, 16000)
  const result = model.transcribe(audio, 16000, 1)

  t.is(typeof result.text, 'string')
  t.true(Array.isArray(result.tokens))
})

ctcTest('ParakeetCTC: transcribe with word timestamps', (t) => {
  const model = new ParakeetCTC(CTC_ROOT)

  const audio = generateSilence(1, 16000)
  const result = model.transcribe(audio, 16000, 1, TimestampMode.Words)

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
