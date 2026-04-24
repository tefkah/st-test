use napi::bindgen_prelude::Buffer;
use napi_derive::napi;
use parakeet_rs::{
  ExecutionConfig, ExecutionProvider as ParakeetEP, Parakeet as ParakeetCTCInner,
  ParakeetTDT as ParakeetTDTInner, TimestampMode as ParakeetTimestampMode, Transcriber,
};

#[napi(object)]
pub struct TimedToken {
  pub text: String,
  pub start: f64,
  pub end: f64,
}

#[napi(object)]
pub struct TranscriptionResult {
  pub text: String,
  pub tokens: Vec<TimedToken>,
}

#[napi(string_enum)]
pub enum TimestampMode {
  Tokens,
  Words,
  Sentences,
}

impl From<TimestampMode> for ParakeetTimestampMode {
  fn from(mode: TimestampMode) -> Self {
    match mode {
      TimestampMode::Tokens => ParakeetTimestampMode::Tokens,
      TimestampMode::Words => ParakeetTimestampMode::Words,
      TimestampMode::Sentences => ParakeetTimestampMode::Sentences,
    }
  }
}

fn parse_execution_provider(provider: &str) -> napi::Result<ParakeetEP> {
  match provider {
    "cpu" => Ok(ParakeetEP::Cpu),

    #[cfg(feature = "cuda")]
    "cuda" => Ok(ParakeetEP::Cuda),

    #[cfg(feature = "webgpu")]
    "webgpu" => Ok(ParakeetEP::WebGPU),

    other => Err(napi::Error::from_reason(format!(
      "unsupported execution provider: '{other}'. available: cpu{}{}",
      if cfg!(feature = "cuda") { ", cuda" } else { "" },
      if cfg!(feature = "webgpu") {
        ", webgpu"
      } else {
        ""
      },
    ))),
  }
}

fn build_execution_config(
  execution_provider: Option<String>,
) -> napi::Result<Option<ExecutionConfig>> {
  let provider = match execution_provider {
    Some(p) => p,
    None => return Ok(None),
  };

  let ep = parse_execution_provider(&provider)?;
  Ok(Some(ExecutionConfig::new().with_execution_provider(ep)))
}

fn convert_result(result: parakeet_rs::TranscriptionResult) -> TranscriptionResult {
  TranscriptionResult {
    text: result.text,
    tokens: result
      .tokens
      .into_iter()
      .map(|t| TimedToken {
        text: t.text,
        start: t.start as f64,
        end: t.end as f64,
      })
      .collect(),
  }
}

// multilingual tdt model (supports 25 languages with auto-detection)
#[napi(js_name = "ParakeetTDT")]
pub struct JsParakeetTDT {
  inner: ParakeetTDTInner,
}

#[napi]
impl JsParakeetTDT {
  #[napi(constructor)]
  pub fn new(model_path: String, execution_provider: Option<String>) -> napi::Result<Self> {
    let config = build_execution_config(execution_provider)?;

    let inner = ParakeetTDTInner::from_pretrained(&model_path, config)
      .map_err(|e| napi::Error::from_reason(e.to_string()))?;

    Ok(Self { inner })
  }

  #[napi]
  pub fn transcribe(
    &mut self,
    audio: Buffer,
    sample_rate: u32,
    channels: u16,
    timestamp_mode: Option<TimestampMode>,
  ) -> napi::Result<TranscriptionResult> {
    let audio_f32: Vec<f32> = audio.iter().map(|&x| x as f32).collect();
    let mode = timestamp_mode.map(|m| m.into());

    let result = self
      .inner
      .transcribe_samples(audio_f32, sample_rate, channels, mode)
      .map_err(|e| napi::Error::from_reason(e.to_string()))?;

    Ok(convert_result(result))
  }
}

// english-only ctc model (with punctuation and capitalization)
#[napi(js_name = "ParakeetCTC")]
pub struct JsParakeetCTC {
  inner: ParakeetCTCInner,
}

#[napi]
impl JsParakeetCTC {
  #[napi(constructor)]
  pub fn new(model_path: String, execution_provider: Option<String>) -> napi::Result<Self> {
    let config = build_execution_config(execution_provider)?;

    let inner = ParakeetCTCInner::from_pretrained(&model_path, config)
      .map_err(|e| napi::Error::from_reason(e.to_string()))?;

    Ok(Self { inner })
  }

  #[napi]
  pub fn transcribe(
    &mut self,
    audio: Buffer,
    sample_rate: u32,
    channels: u16,
    timestamp_mode: Option<TimestampMode>,
  ) -> napi::Result<TranscriptionResult> {
    let audio_f32: Vec<f32> = audio.iter().map(|&x| x as f32).collect();
    let mode = timestamp_mode.map(|m| m.into());

    let result = self
      .inner
      .transcribe_samples(audio_f32, sample_rate, channels, mode)
      .map_err(|e| napi::Error::from_reason(e.to_string()))?;

    Ok(convert_result(result))
  }
}
