# -----------------------------------------------------------------------------
# File        : ctlabs/services/tts_service.rb
# Description : Server-side Text-to-Speech synthesis using local open-source
#               Kokoro-82M (24 kHz StyleTTS2 ONNX) and Edge MultilingualNeural
#               voices (with retry).
# License     : MIT License
# -----------------------------------------------------------------------------

require 'open3'
require 'tmpdir'
require 'fileutils'
require 'digest'
require 'json'

class TtsService
  MAX_TEXT_CHARS  = 4000
  TIMEOUT_SECONDS = 35
  CACHE_DIR       = '/tmp/ctlabs-tts-cache'
  MAX_CACHE_FILES = 300
  EDGE_MAX_TRIES  = 3

  KOKORO_PYTHON = '/opt/kokoro-tts/venv/bin/python'
  KOKORO_MODEL  = '/opt/kokoro-tts/models/kokoro-v1.0.onnx'
  KOKORO_VOICES_BIN = '/opt/kokoro-tts/models/voices-v1.0.bin'
  KOKORO_SCRIPT = File.expand_path('../scripts/kokoro_tts.py', __dir__)

  EDGE_TTS_BIN = File.executable?('/usr/local/bin/edge-tts') ? '/usr/local/bin/edge-tts' : 'edge-tts'

  KOKORO_VOICES = [
    { id: 'kokoro:am_michael', voice: 'am_michael', lang: 'en-us', label: 'Michael (US Male · Local HD)',   engine: 'kokoro' },
    { id: 'kokoro:af_heart',   voice: 'af_heart',   lang: 'en-us', label: 'Heart (US Female · Local HD)',   engine: 'kokoro' },
    { id: 'kokoro:af_bella',   voice: 'af_bella',   lang: 'en-us', label: 'Bella (US Female · Local HD)',   engine: 'kokoro' },
    { id: 'kokoro:am_fenrir',  voice: 'am_fenrir',  lang: 'en-us', label: 'Fenrir (US Male · Local HD)',    engine: 'kokoro' },
    { id: 'kokoro:bm_george',  voice: 'bm_george',  lang: 'en-gb', label: 'George (UK Male · Local HD)',    engine: 'kokoro' },
    { id: 'kokoro:bm_daniel',  voice: 'bm_daniel',  lang: 'en-gb', label: 'Daniel (UK Male · Local HD)',    engine: 'kokoro' },
    { id: 'kokoro:bf_emma',    voice: 'bf_emma',    lang: 'en-gb', label: 'Emma (UK Female · Local HD)',    engine: 'kokoro' },
    { id: 'kokoro:bf_alice',   voice: 'bf_alice',   lang: 'en-gb', label: 'Alice (UK Female · Local HD)',   engine: 'kokoro' }
  ].freeze

  EDGE_VOICES = [
    { id: 'de-DE-FlorianMultilingualNeural',   label: 'Florian (DE Male · Multilingual HD)',     lang: 'de-DE', engine: 'edge-tts' },
    { id: 'de-DE-SeraphinaMultilingualNeural', label: 'Seraphina (DE Female · Multilingual HD)', lang: 'de-DE', engine: 'edge-tts' }
  ].freeze

  VOICES = (KOKORO_VOICES + EDGE_VOICES).freeze

  KOKORO_VOICE_RE = /\A[a-z]{2}_[a-z0-9_]{2,30}\z/
  EDGE_VOICE_ID_RE = /\A[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]{2,50}\z/

  def self.kokoro_available?
    File.executable?(KOKORO_PYTHON) &&
      File.file?(KOKORO_SCRIPT) &&
      File.file?(KOKORO_MODEL) &&
      File.file?(KOKORO_VOICES_BIN)
  end

  def self.edge_tts_available?
    system("command -v #{EDGE_TTS_BIN} >/dev/null 2>&1")
  end

  def self.voices
    has_kokoro = kokoro_available?
    has_edge   = edge_tts_available?

    list = []
    if has_kokoro
      KOKORO_VOICES.each do |v|
        list << { id: v[:id], label: v[:label], lang: v[:lang], engine: 'kokoro' }
      end
    end
    if has_edge
      EDGE_VOICES.each { |v| list << v }
    end

    default_voice = has_kokoro ? 'kokoro:am_michael' : 'de-DE-FlorianMultilingualNeural'

    {
      kokoro:        has_kokoro,
      edge_tts:      has_edge,
      default_voice: default_voice,
      voices:        list
    }
  end

  def self.normalize_rate(raw)
    s = raw.to_s.strip
    return '+0%' if s.empty?

    if s =~ /\A([+-]?\d{1,3})%\z/
      pct = $1.to_i.clamp(-40, 60)
      return pct >= 0 ? "+#{pct}%" : "#{pct}%"
    end

    f = s.to_f
    if f > 0.2 && f < 3.0
      pct = ((f - 1.0) * 100).round.clamp(-40, 60)
      return pct >= 0 ? "+#{pct}%" : "#{pct}%"
    end

    '+0%'
  end

  def self.prepare_speech_text(raw_text)
    text = raw_text.to_s.gsub("\r\n", "\n").gsub("\r", "\n").strip
    return '' if text.empty?

    # Convert inline code backticks & ASCII arrows to speakable prose
    text = text.gsub(/`([^`]+)`/, '\1')
    text = text.gsub(/\s*(?:->|=>|→)\s*/, ' to ')

    # Frame parenthetical / bracketed / braced asides with commas so TTS engines
    # pause naturally entering and leaving instead of rushing straight through them.
    2.times do
      text = text.gsub(/\s*[\(\[\{]\s*([^\(\)\[\]\{\}]+?)\s*[\)\]\}]/) do
        inner = $1.strip
        inner.empty? ? ' ' : ", #{inner}, "
      end
    end
    # Remove any leftover unmatched brackets/braces
    text = text.gsub(/[\[\]\{\}\(\)]/, ' ')

    # Normalize each line so line breaks act as natural sentence stops
    paragraphs = text.split(/\n{2,}/).map do |para|
      lines = para.split("\n").map(&:strip).reject(&:empty?).map do |line|
        cleaned = line
          .gsub(/\s+([,.;:!?])/, '\1')
          .gsub(/,\s*([.;:!?])/, '\1')
          .gsub(/([.;:!?])\s*,/, '\1')
          .gsub(/,\s*,+/, ',')
          .gsub(/\A[,\s]+/, '')
          .gsub(/[,\s]+\z/, '')
          .gsub(/\s{2,}/, ' ')
        next '' if cleaned.empty?

        cleaned =~ /[.!?:;…]\z/ ? cleaned : "#{cleaned}."
      end.reject(&:empty?)
      lines.join("\n")
    end.reject(&:empty?)

    paragraphs.join("\n\n")
  end

  def self.synthesize(text, voice: 'kokoro:am_michael', rate: '+0%')
    clean_text = text.to_s.strip
    return { ok: false, error: 'Narration text is empty' } if clean_text.empty?
    return { ok: false, error: "Narration text exceeds #{MAX_TEXT_CHARS} characters" } if clean_text.length > MAX_TEXT_CHARS

    speech_text = prepare_speech_text(clean_text)
    speech_text = clean_text if speech_text.empty?

    req_voice = voice.to_s.strip
    req_voice = kokoro_available? ? 'kokoro:am_michael' : 'en-US-AndrewMultilingualNeural' if req_voice.empty?
    norm_rate = normalize_rate(rate)
    FileUtils.mkdir_p(CACHE_DIR)

    # 1. Local Kokoro-82M voice (kokoro:<voice_id>)
    if req_voice.start_with?('kokoro:')
      kv = req_voice.sub(/\Akokoro:/, '')
      if kokoro_available?
        res = synthesize_kokoro(kv, speech_text, norm_rate)
        return res if res[:ok]
      end
      if edge_tts_available?
        fb = synthesize_edge(speech_text, 'en-US-AndrewMultilingualNeural', norm_rate)
        return fb if fb[:ok]
      end
      return { ok: false, error: 'Kokoro TTS failed and no fallback engine is available' }
    end

    # 2. Edge TTS voice (e.g. German Multilingual HD or legacy saved Edge voice IDs)
    if req_voice.match?(EDGE_VOICE_ID_RE) && edge_tts_available?
      res = synthesize_edge(speech_text, req_voice, norm_rate)
      return res if res[:ok]
    end

    # Fallback (including legacy saved voice IDs): local Kokoro-82M
    if kokoro_available?
      fb_voice = req_voice.downcase.start_with?('en-gb') ? 'bm_george' : 'am_michael'
      fb = synthesize_kokoro(fb_voice, speech_text, norm_rate)
      return fb if fb[:ok]
    end

    { ok: false, error: 'No TTS engine succeeded (install Kokoro-82M or edge-tts)' }
  rescue StandardError => e
    { ok: false, error: "TTS synthesis error: #{e.message}" }
  end

  def self.kokoro_lang_for(voice_id)
    preset = KOKORO_VOICES.find { |v| v[:voice] == voice_id }
    return preset[:lang] if preset

    case voice_id[0, 1]
    when 'b' then 'en-gb'
    when 'e' then 'es'
    when 'f' then 'fr-fr'
    when 'i' then 'it'
    when 'j' then 'ja'
    when 'p' then 'pt-br'
    when 'z' then 'cmn'
    else 'en-us'
    end
  end
  private_class_method :kokoro_lang_for

  def self.synthesize_kokoro(voice_id, text, rate)
    return { ok: false, error: 'Kokoro-82M is not installed' } unless kokoro_available?

    kv = voice_id.to_s.match?(KOKORO_VOICE_RE) ? voice_id.to_s : 'am_michael'
    lang = kokoro_lang_for(kv)
    pct = rate.to_i.clamp(-40, 60)
    speed = (1.0 + pct / 100.0).round(2).clamp(0.6, 1.6)

    key = Digest::SHA256.hexdigest("kokoro|v2|#{kv}|#{lang}|#{speed}|#{text}")[0, 32]
    cache_path = File.join(CACHE_DIR, "tts_#{key}.wav")
    timings_cache_path = File.join(CACHE_DIR, "tts_#{key}.json")
    if File.file?(cache_path) && File.size(cache_path) > 0
      meta = nil
      if File.file?(timings_cache_path)
        meta = (JSON.parse(File.read(timings_cache_path)) rescue nil)
      end
      return {
        ok: true,
        data: File.binread(cache_path),
        content_type: 'audio/wav',
        engine: 'kokoro',
        cached: true,
        duration: meta && meta['duration'],
        timings: meta && meta['timings']
      }
    end

    Dir.mktmpdir('ctlabs-kokoro') do |dir|
      out_file = File.join(dir, 'speech.wav')
      timings_file = File.join(dir, 'timings.json')
      cmd = [
        KOKORO_PYTHON, KOKORO_SCRIPT,
        '--voice', kv,
        '--speed', speed.to_s,
        '--lang', lang,
        '--output', out_file,
        '--timings', timings_file
      ]
      _stdout, stderr, status = run_with_timeout(cmd, stdin_data: text)

      if status && status.success? && File.file?(out_file) && File.size(out_file) > 0
        bytes = File.binread(out_file)
        meta = nil
        if File.file?(timings_file)
          raw_meta = File.read(timings_file)
          meta = (JSON.parse(raw_meta) rescue nil)
          File.write(timings_cache_path, raw_meta) rescue nil
        end
        File.binwrite(cache_path, bytes) rescue nil
        prune_cache!
        return {
          ok: true,
          data: bytes,
          content_type: 'audio/wav',
          engine: 'kokoro',
          cached: false,
          duration: meta && meta['duration'],
          timings: meta && meta['timings']
        }
      end

      return { ok: false, error: stderr.to_s.strip[0, 400] }
    end
  end
  private_class_method :synthesize_kokoro

  def self.synthesize_edge(text, voice, rate)
    key = Digest::SHA256.hexdigest("edge|v2|#{voice}|#{rate}|#{text}")[0, 32]
    cache_path = File.join(CACHE_DIR, "tts_#{key}.mp3")
    if File.file?(cache_path) && File.size(cache_path) > 0
      return { ok: true, data: File.binread(cache_path), content_type: 'audio/mpeg', engine: 'edge-tts', cached: true }
    end

    last_err = ''
    EDGE_MAX_TRIES.times do |attempt|
      Dir.mktmpdir('ctlabs-tts') do |dir|
        text_file = File.join(dir, 'script.txt')
        out_file  = File.join(dir, 'speech.mp3')
        File.write(text_file, text, encoding: 'UTF-8')

        cmd = [EDGE_TTS_BIN, "--voice=#{voice}", "--rate=#{rate}", "--file=#{text_file}", "--write-media=#{out_file}"]
        _stdout, stderr, status = run_with_timeout(cmd)

        if status && status.success? && File.file?(out_file) && File.size(out_file) > 0
          bytes = File.binread(out_file)
          File.binwrite(cache_path, bytes) rescue nil
          prune_cache!
          return { ok: true, data: bytes, content_type: 'audio/mpeg', engine: 'edge-tts', cached: false }
        end

        last_err = stderr.to_s.strip[0, 400]
      end
      sleep(0.35 * (attempt + 1)) if attempt + 1 < EDGE_MAX_TRIES
    end

    { ok: false, error: last_err.empty? ? 'edge-tts failed' : last_err }
  end
  private_class_method :synthesize_edge

  def self.run_with_timeout(cmd, stdin_data: nil)
    Open3.popen3(*cmd) do |stdin, stdout, stderr, wait_thr|
      stdin.write(stdin_data) if stdin_data
      stdin.close
      out_t = Thread.new { stdout.read }
      err_t = Thread.new { stderr.read }

      unless wait_thr.join(TIMEOUT_SECONDS)
        Process.kill('KILL', wait_thr.pid) rescue nil
        wait_thr.join(1)
        out_t.kill
        err_t.kill
        return ['', 'TTS timed out', nil]
      end

      [out_t.value, err_t.value, wait_thr.value]
    end
  end
  private_class_method :run_with_timeout

  def self.prune_cache!
    files = Dir.glob(File.join(CACHE_DIR, 'tts_*.{wav,mp3}'))
    return if files.size <= MAX_CACHE_FILES

    files.sort_by { |f| File.mtime(f) rescue Time.at(0) }
         .first(files.size - MAX_CACHE_FILES)
         .each do |f|
           File.delete(f) rescue nil
           sidecar = f.sub(/\.(?:wav|mp3)\z/, '.json')
           File.delete(sidecar) if File.file?(sidecar) rescue nil
         end
  end
  private_class_method :prune_cache!
end
