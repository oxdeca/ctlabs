# -----------------------------------------------------------------------------
# File        : ctlabs/services/tts_service.rb
# Description : Server-side Text-to-Speech synthesis (edge-tts neural voices
#               with offline espeak-ng fallback) for Whiteboard animations.
# License     : MIT License
# -----------------------------------------------------------------------------

require 'open3'
require 'tmpdir'
require 'fileutils'
require 'digest'

class TtsService
  MAX_TEXT_CHARS  = 4000
  TIMEOUT_SECONDS = 25
  CACHE_DIR       = '/tmp/ctlabs-tts-cache'
  MAX_CACHE_FILES = 200

  EDGE_TTS_BIN = File.executable?('/usr/local/bin/edge-tts') ? '/usr/local/bin/edge-tts' : 'edge-tts'
  ESPEAK_BIN   = File.executable?('/usr/bin/espeak-ng') ? '/usr/bin/espeak-ng' : 'espeak-ng'

  VOICES = [
    { id: 'en-US-AndrewNeural', label: 'Andrew (US Male · Neural)',       lang: 'en-US', engine: 'edge-tts' },
    { id: 'en-US-BrianNeural',  label: 'Brian (US Male · Documentary)',   lang: 'en-US', engine: 'edge-tts' },
    { id: 'en-US-GuyNeural',    label: 'Guy (US Male · Broadcast)',       lang: 'en-US', engine: 'edge-tts' },
    { id: 'en-US-AriaNeural',   label: 'Aria (US Female · Neural)',       lang: 'en-US', engine: 'edge-tts' },
    { id: 'en-US-JennyNeural',  label: 'Jenny (US Female · Friendly)',    lang: 'en-US', engine: 'edge-tts' },
    { id: 'en-GB-RyanNeural',   label: 'Ryan (UK Male · Neural)',         lang: 'en-GB', engine: 'edge-tts' },
    { id: 'en-GB-SoniaNeural',  label: 'Sonia (UK Female · Neural)',      lang: 'en-GB', engine: 'edge-tts' },
    { id: 'de-DE-ConradNeural', label: 'Conrad (DE Male · Neural)',       lang: 'de-DE', engine: 'edge-tts' },
    { id: 'de-DE-KatjaNeural',  label: 'Katja (DE Female · Neural)',      lang: 'de-DE', engine: 'edge-tts' },
    { id: 'espeak',             label: 'Offline (Local espeak-ng)',       lang: 'en',    engine: 'espeak-ng' }
  ].freeze

  VOICE_ID_RE = /\A[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]{2,40}\z/

  def self.edge_tts_available?
    system("command -v #{EDGE_TTS_BIN} >/dev/null 2>&1")
  end

  def self.espeak_available?
    system("command -v #{ESPEAK_BIN} >/dev/null 2>&1")
  end

  def self.voices
    {
      edge_tts: edge_tts_available?,
      espeak:   espeak_available?,
      voices:   VOICES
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

  def self.synthesize(text, voice: 'en-US-AndrewNeural', rate: '+0%')
    clean_text = text.to_s.strip
    return { ok: false, error: 'Narration text is empty' } if clean_text.empty?
    return { ok: false, error: "Narration text exceeds #{MAX_TEXT_CHARS} characters" } if clean_text.length > MAX_TEXT_CHARS

    req_voice = voice.to_s.strip
    req_voice = 'en-US-AndrewNeural' if req_voice.empty?
    use_espeak_only = (req_voice == 'espeak')
    req_voice = 'en-US-AndrewNeural' if !use_espeak_only && !req_voice.match?(VOICE_ID_RE)

    norm_rate = normalize_rate(rate)
    FileUtils.mkdir_p(CACHE_DIR)

    unless use_espeak_only
      if edge_tts_available?
        res = synthesize_edge(clean_text, req_voice, norm_rate)
        return res if res[:ok]
      end
    end

    if espeak_available?
      res = synthesize_espeak(clean_text, norm_rate)
      return res if res[:ok]
    end

    { ok: false, error: 'No TTS engine succeeded (install edge-tts or espeak-ng)' }
  rescue StandardError => e
    { ok: false, error: "TTS synthesis error: #{e.message}" }
  end

  def self.synthesize_edge(text, voice, rate)
    key = Digest::SHA256.hexdigest("edge|#{voice}|#{rate}|#{text}")[0, 32]
    cache_path = File.join(CACHE_DIR, "tts_#{key}.mp3")
    if File.file?(cache_path) && File.size(cache_path) > 0
      return { ok: true, data: File.binread(cache_path), content_type: 'audio/mpeg', engine: 'edge-tts', cached: true }
    end

    Dir.mktmpdir('ctlabs-tts') do |dir|
      text_file = File.join(dir, 'script.txt')
      out_file  = File.join(dir, 'speech.mp3')
      File.write(text_file, text, encoding: 'UTF-8')

      # Use --rate=... syntax so negative rates like -15% aren't parsed as CLI flags
      cmd = [EDGE_TTS_BIN, "--voice=#{voice}", "--rate=#{rate}", "--file=#{text_file}", "--write-media=#{out_file}"]
      _stdout, stderr, status = run_with_timeout(cmd)

      if status && status.success? && File.file?(out_file) && File.size(out_file) > 0
        bytes = File.binread(out_file)
        File.binwrite(cache_path, bytes) rescue nil
        prune_cache!
        return { ok: true, data: bytes, content_type: 'audio/mpeg', engine: 'edge-tts', cached: false }
      end

      return { ok: false, error: stderr.to_s.strip[0, 400] }
    end
  end
  private_class_method :synthesize_edge

  def self.synthesize_espeak(text, rate)
    pct = rate.to_i.clamp(-40, 60)
    wpm = (165 * (1.0 + pct / 100.0)).round.clamp(90, 280)
    key = Digest::SHA256.hexdigest("espeak|#{wpm}|#{text}")[0, 32]
    cache_path = File.join(CACHE_DIR, "tts_#{key}.wav")
    if File.file?(cache_path) && File.size(cache_path) > 0
      return { ok: true, data: File.binread(cache_path), content_type: 'audio/wav', engine: 'espeak-ng', cached: true }
    end

    Dir.mktmpdir('ctlabs-tts') do |dir|
      out_file = File.join(dir, 'speech.wav')
      cmd = [ESPEAK_BIN, '-s', wpm.to_s, '-w', out_file, '--stdin']
      _stdout, stderr, status = run_with_timeout(cmd, stdin_data: text)

      if status && status.success? && File.file?(out_file) && File.size(out_file) > 0
        bytes = File.binread(out_file)
        File.binwrite(cache_path, bytes) rescue nil
        prune_cache!
        return { ok: true, data: bytes, content_type: 'audio/wav', engine: 'espeak-ng', cached: false }
      end

      return { ok: false, error: stderr.to_s.strip[0, 400] }
    end
  end
  private_class_method :synthesize_espeak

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
    files = Dir.glob(File.join(CACHE_DIR, 'tts_*.*'))
    return if files.size <= MAX_CACHE_FILES

    files.sort_by { |f| File.mtime(f) rescue Time.at(0) }
         .first(files.size - MAX_CACHE_FILES)
         .each { |f| File.delete(f) rescue nil }
  end
  private_class_method :prune_cache!
end
