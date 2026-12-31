# -----------------------------------------------------------------------------
# File        : ctlabs/services/recording_service.rb
# Description : Asciicast (v3 / legacy v1/v2) storage for terminal walkthrough recordings
# License     : MIT License
# -----------------------------------------------------------------------------
#
# New terminal recordings use asciicast v3: one JSON header line (`version: 3`,
# `term: { cols, rows, type }`) followed by newline-delimited events
# `[interval, "o", data]` (output) and `[interval, "r", "COLSxROWS"]` (resize)
# with relative interval timestamps. Legacy v1/v2 `.cast` files remain fully
# supported for playback, metadata, search, and PDF export.
#
# Recordings live OUTSIDE the public/ tree and are served by
# RecordingsController, so they are behind the same basic-auth as every other
# page and the file name can never escape the directory.

require 'json'
require 'time'
require 'securerandom'
require 'fileutils'
require 'base64'
require_relative 'recording_git_service'
require_relative 'cast_renderer'

class RecordingService
  BASE_DIR        = '/srv/ctlabs-server/recordings'
  DIR             = BASE_DIR
  IMAGES_DIR      = File.join(BASE_DIR, 'images')
  REPOS_BASE_DIR  = '/srv/ctlabs-server/walkthrough-repos'
  REPOS_MANIFEST  = File.join(REPOS_BASE_DIR, '_repos.json')
  REPO_SLUG_RE    = /\A[a-zA-Z0-9_-]{1,120}\z/
  EXT             = '.cast'
  MD_EXT          = '.md'
  FC_EXT          = '.fc.json'
  WB_EXT          = '.wb.json'
  VIDEO_EXTS      = ['.webm', '.mp4'].freeze
  VIDEO_EXT       = '.webm'
  DOC_TYPES        = %w[walkthrough runbook writeup notes product-documentation study].freeze
  DEFAULT_DOC_TYPE = 'walkthrough'
  DOC_TYPE_LABELS  = {
    'walkthrough'           => 'Walkthrough',
    'runbook'               => 'Runbook',
    'writeup'               => 'Writeup',
    'notes'                 => 'Notes',
    'product-documentation' => 'Product',
    'study'                 => 'Study'
  }.freeze

  DEFAULT_DOC_TYPE_PROFILE = {
    'singular'    => 'Entry',
    'plural'      => 'Entries',
    'numbered'    => false,
    'primary_add' => 'menu',
    'autoplay'    => false
  }.freeze

  DOC_TYPE_PROFILES = {
    'walkthrough' => {
      'singular'    => 'Step',
      'plural'      => 'Steps',
      'numbered'    => true,
      'primary_add' => 'menu',
      'autoplay'    => true
    },
    'runbook' => {
      'singular'    => 'Step',
      'plural'      => 'Steps',
      'numbered'    => true,
      'primary_add' => 'menu',
      'autoplay'    => true
    },
    'study' => {
      'singular'    => 'Topic',
      'plural'      => 'Topics',
      'numbered'    => false,
      'primary_add' => 'menu',
      'autoplay'    => false
    },
    'notes' => {
      'singular'    => 'Note',
      'plural'      => 'Notes',
      'numbered'    => false,
      'primary_add' => 'markdown',
      'autoplay'    => false
    },
    'writeup' => {
      'singular'    => 'Section',
      'plural'      => 'Sections',
      'numbered'    => false,
      'primary_add' => 'markdown',
      'autoplay'    => false
    },
    'product-documentation' => {
      'singular'    => 'Page',
      'plural'      => 'Pages',
      'numbered'    => false,
      'primary_add' => 'markdown',
      'autoplay'    => false
    }
  }.freeze

  MARKDOWN_TEMPLATES = {
    'blank' => {
      'label'       => 'Blank Document',
      'description' => 'Clean Markdown starter with title heading.',
      'icon'        => 'fa-file-alt',
      'color'       => '#94a3b8',
      'body'        => "# %{title}\n\nAdd your notes or content here.\n"
    },
    'system_design' => {
      'label'       => 'System Design Requirements',
      'description' => 'Functional/non-functional requirements, capacity estimation, architecture, and trade-offs.',
      'icon'        => 'fa-sitemap',
      'color'       => '#38bdf8',
      'body'        => <<~MD
        # %{title}

        > [!NOTE] Overview
        > Brief problem statement and system scope.

        ## 1. Requirements

        ### Functional Requirements
        - [ ] Core user/system capability 1
        - [ ] Core user/system capability 2
        - [ ] Out of scope: ...

        ### Non-Functional Requirements
        | Attribute | Target | Notes |
        | --- | --- | --- |
        | Availability | 99.99% | Multi-AZ / active-active |
        | Latency (p99) | < 100 ms | Read path |
        | Consistency | Eventual / Strong | Specify per workflow |
        | Durability | 99.999999999% | Replicated storage |

        ## 2. Capacity & Scale Estimation
        - **Traffic (QPS):** Read QPS / Write QPS (peak = 2-3x avg)
        - **Storage:** Daily growth × retention period
        - **Bandwidth:** Ingress / Egress per second

        ## 3. High-Level Architecture
        - **Clients / Edge:** DNS, CDN, API Gateway, Load Balancer
        - **Compute:** Stateless services / Workers
        - **Data:** Primary DB, Read Replicas, Cache, Queue

        ## 4. API & Data Model

        ```text
        POST /api/v1/resource
        GET  /api/v1/resource/:id
        ```

        ## 5. Bottlenecks & Trade-offs
        - **Single points of failure:** ...
        - **Scaling strategy:** Sharding / partitioning / caching
      MD
    },
    'report' => {
      'label'       => 'Technical Report',
      'description' => 'Executive summary, methodology, findings, metrics, and recommendations.',
      'icon'        => 'fa-chart-bar',
      'color'       => '#10b981',
      'body'        => <<~MD
        # %{title}

        **Date:** %{date} &nbsp;|&nbsp; **Author:** &nbsp;|&nbsp; **Status:** Draft

        ## Executive Summary
        Concise 2-3 sentence summary of what was evaluated and the headline conclusion.

        ## Scope & Methodology
        - **Objective:** ...
        - **Environment / Dataset:** ...
        - **Constraints:** ...

        ## Key Findings
        1. **Finding 1:** ...
        2. **Finding 2:** ...

        ## Metrics & Evidence
        | Metric | Baseline | Observed | Delta |
        | --- | --- | --- | --- |
        | Metric A | | | |
        | Metric B | | | |

        ## Recommendations & Next Steps
        - [ ] Short-term action
        - [ ] Long-term follow-up
      MD
    },
    'adr' => {
      'label'       => 'Architecture Decision (ADR)',
      'description' => 'Context, decision, alternatives considered, and consequences.',
      'icon'        => 'fa-balance-scale',
      'color'       => '#a855f7',
      'body'        => <<~MD
        # %{title}

        **Date:** %{date} &nbsp;|&nbsp; **Status:** Proposed

        ## Context
        What problem are we solving, and what constraints or forces are at play?

        ## Decision
        What choice are we making, stated clearly in active voice?

        ## Alternatives Considered
        | Option | Pros | Cons |
        | --- | --- | --- |
        | Option A (Chosen) | | |
        | Option B | | |

        ## Consequences
        - **Positive:** ...
        - **Risks / Mitigations:** ...
      MD
    },
    'runbook' => {
      'label'       => 'Runbook / SOP',
      'description' => 'Prerequisites, step-by-step commands, verification, and rollback.',
      'icon'        => 'fa-terminal',
      'color'       => '#f59e0b',
      'body'        => <<~MD
        # %{title}

        > [!IMPORTANT] Scope & Impact
        > Describe when to run this procedure and what services it affects.

        ## Prerequisites
        - [ ] Required access / credentials
        - [ ] Target host or namespace verified

        ## Procedure

        ### 1. Pre-flight Checks
        ```bash
        # Check current service state
        ```

        ### 2. Execute Change
        ```bash
        # Apply change
        ```

        ## Verification
        - [ ] Service health check passes
        - [ ] Logs/metrics show expected behavior

        ## Rollback
        > [!WARNING] Rollback Trigger
        > If verification fails, run:
        ```bash
        # Revert steps
        ```
      MD
    },
    'postmortem' => {
      'label'       => 'Incident / Postmortem',
      'description' => 'Impact summary, timeline, root cause, resolution, and action items.',
      'icon'        => 'fa-exclamation-triangle',
      'color'       => '#ef4444',
      'body'        => <<~MD
        # %{title}

        **Date:** %{date} &nbsp;|&nbsp; **Severity:** SEV-? &nbsp;|&nbsp; **Duration:**

        ## Summary & Impact
        What happened, which users/services were affected, and how was it detected?

        ## Timeline
        | Time | Event |
        | --- | --- |
        | HH:MM | Alert triggered / symptom observed |
        | HH:MM | Mitigation applied |
        | HH:MM | Service restored |

        ## Root Cause
        Underlying technical cause and contributing factors.

        ## Resolution
        How the issue was mitigated and verified.

        ## Action Items
        - [ ] Preventive fix (Owner)
        - [ ] Monitoring / alerting improvement (Owner)
      MD
    },
    'study_notes' => {
      'label'       => 'Study Notes',
      'description' => 'Key concepts, deep dive examples, and key takeaways.',
      'icon'        => 'fa-graduation-cap',
      'color'       => '#ec4899',
      'body'        => <<~MD
        # %{title}

        ## Key Concepts
        - **Concept 1:** Definition / intuition
        - **Concept 2:** Definition / intuition

        ## Deep Dive & Examples
        ```bash
        # Example commands or code
        ```

        > [!TIP] Key Takeaway
        > Main thing to remember for recall or exams.
      MD
    }
  }.freeze
  IMAGE_EXTS      = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.jxl'].freeze
  DIAGRAM_EXTS        = ['.svg', '.png'].freeze
  DOT_EXT             = '.dot'
  D2_EXT              = '.d2'
  MMD_EXT             = '.mmd'
  DIAGRAM_SOURCE_EXTS = [DOT_EXT, D2_EXT, MMD_EXT].freeze

  def self.diagram_kind_for_ext(ext)
    case ext.to_s.downcase
    when D2_EXT  then 'd2'
    when MMD_EXT then 'mermaid'
    else 'dot'
    end
  end
  IMAGE_REF_RE    = %r{(?<![\w.-])images/([a-zA-Z0-9_.-]+)}
  MANIFEST        = '_walkthrough.json'
  LEGACY_MANIFEST = '_walkthroughs.json'
  ID_RE           = /\A[a-zA-Z0-9_.-]{1,120}\z/
  NODE_MAX        = 40
  NAME_MAX        = 80
  TAIL_BYTES      = 8192

  @repo_mutex = Mutex.new

  # --- Repository Container Management (Multiple Sets per Repository) --------

  def self.valid_repo_slug?(slug)
    s = slug.to_s.strip
    !s.empty? && !s.include?('..') && !!(s =~ REPO_SLUG_RE)
  end

  def self.repo_slug_for(name)
    s = name.to_s.strip.downcase.gsub(/[^a-z0-9_-]+/, '_').gsub(/\A_+|_+\z/, '')[0, 80]
    s.empty? ? "repo_#{SecureRandom.hex(3)}" : s
  end

  def self.repo_dir(repo_slug = nil)
    target = repo_slug.to_s.strip
    target = active_repo if target.empty?
    return BASE_DIR if target == 'default' || !valid_repo_slug?(target)

    File.join(REPOS_BASE_DIR, target)
  end

  def self.dir
    repo_dir(active_repo)
  end

  def self.images_dir
    File.join(dir, 'images')
  end

  def self.load_repositories
    FileUtils.mkdir_p(BASE_DIR) unless Dir.exist?(BASE_DIR)
    FileUtils.mkdir_p(REPOS_BASE_DIR) unless Dir.exist?(REPOS_BASE_DIR)

    parsed = if File.file?(REPOS_MANIFEST)
               begin
                 JSON.parse(File.read(REPOS_MANIFEST))
               rescue StandardError
                 nil
               end
             end
    parsed = {} unless parsed.is_a?(Hash)

    repos = parsed['repos'].is_a?(Hash) ? parsed['repos'].dup : {}
    repos['default'] ||= {
      'name'       => 'Local Workspace',
      'created_at' => (File.mtime(BASE_DIR).to_f rescue Time.now.to_f)
    }

    # Auto-discover any repository directory under REPOS_BASE_DIR
    begin
      Dir.children(REPOS_BASE_DIR).sort.each do |entry|
        next if entry.start_with?('.', '_')
        next unless valid_repo_slug?(entry)
        p = File.join(REPOS_BASE_DIR, entry)
        next unless File.directory?(p)

        repos[entry] ||= {
          'name'       => entry.tr('_-', ' '),
          'created_at' => (File.mtime(p).to_f rescue Time.now.to_f)
        }
      end
    rescue StandardError
    end

    # Remove stale entries whose directories no longer exist
    repos.keys.each do |rslug|
      next if rslug == 'default'
      repos.delete(rslug) unless File.directory?(File.join(REPOS_BASE_DIR, rslug))
    end

    active = parsed['active'].to_s.strip
    active = 'default' if active.empty? || !repos.key?(active)

    state = { 'active' => active, 'repos' => repos }
    if parsed['active'] != active || parsed['repos'] != repos
      save_repositories(state)
    end
    state
  end

  def self.save_repositories(state)
    FileUtils.mkdir_p(REPOS_BASE_DIR) unless Dir.exist?(REPOS_BASE_DIR)
    File.write(REPOS_MANIFEST, JSON.pretty_generate(state))
    File.chmod(0600, REPOS_MANIFEST) rescue nil
  rescue StandardError
    nil
  end

  def self.active_repo
    load_repositories['active']
  rescue StandardError
    'default'
  end

  def self.active_repo_name
    state = load_repositories
    active = state['active']
    entry = state.dig('repos', active) || {}
    name = entry['name'].to_s.strip
    name.empty? ? active : name
  rescue StandardError
    'Local Workspace'
  end

  def self.repository_set_count(repo_slug)
    rdir = repo_dir(repo_slug)
    return 0 unless File.directory?(rdir)

    Dir.children(rdir).count do |entry|
      p = File.join(rdir, entry)
      File.directory?(p) && !entry.start_with?('.', '_') && entry != 'images'
    end
  rescue StandardError
    0
  end

  def self.repositories_summary
    state = load_repositories
    active = state['active']
    state['repos'].map do |rslug, info|
      rdir = repo_dir(rslug)
      remote_url = nil
      branch = nil
      if defined?(WalkthroughGitService) && File.directory?(File.join(rdir, '.git'))
        remote_url = WalkthroughGitService.redact_url(WalkthroughGitService.remote_url_for_dir(rdir)) rescue nil
        branch = WalkthroughGitService.current_branch_for_dir(rdir) rescue nil
      end
      {
        'slug'       => rslug,
        'name'       => (info['name'].to_s.strip.empty? ? rslug : info['name'].to_s.strip),
        'active'     => (rslug == active),
        'set_count'  => repository_set_count(rslug),
        'remote'     => remote_url,
        'branch'     => branch,
        'created_at' => info['created_at']
      }
    end
  end

  def self.switch_repository(repo_slug)
    clean = repo_slug.to_s.strip
    return false if clean.empty?

    state = load_repositories
    return false unless state['repos'].key?(clean)

    state['active'] = clean
    save_repositories(state)
    ensure_dir
    RecordingGitService.ensure_repo! if defined?(RecordingGitService)
    load_walkthroughs
    true
  end

  def self.register_repository(repo_slug, name: nil, switch: true)
    clean_slug = (repo_slug.to_s.strip == 'default') ? 'default' : repo_slug_for(repo_slug)
    rdir = repo_dir(clean_slug)
    FileUtils.mkdir_p(rdir)

    state = load_repositories
    display_name = name.to_s.strip[0, NAME_MAX]
    display_name = (clean_slug == 'default' ? 'Local Workspace' : clean_slug) if display_name.empty?

    existing = state['repos'][clean_slug] || {}
    state['repos'][clean_slug] = existing.merge(
      'name'       => display_name,
      'created_at' => (existing['created_at'] || Time.now.to_f)
    )
    state['active'] = clean_slug if switch
    save_repositories(state)
    clean_slug
  end

  def self.create_repository(name, slug: nil, switch: true)
    clean_name = name.to_s.strip[0, NAME_MAX]
    clean_name = 'New Repository' if clean_name.empty?
    base_slug  = slug.to_s.strip.empty? ? repo_slug_for(clean_name) : repo_slug_for(slug)
    base_slug  = "repo_#{base_slug}" if base_slug == 'default'

    state = load_repositories
    candidate = base_slug
    idx = 2
    while state['repos'].key?(candidate) || File.exist?(repo_dir(candidate))
      candidate = "#{base_slug}_#{idx}"
      idx += 1
    end

    register_repository(candidate, name: clean_name, switch: switch)
    if switch
      RecordingGitService.ensure_repo! if defined?(RecordingGitService)
      load_walkthroughs
      RecordingGitService.commit("Initialize repository '#{clean_name}' (#{candidate})") rescue nil
    end
    candidate
  end

  def self.rename_repository(repo_slug, new_name)
    clean_slug = repo_slug.to_s.strip
    clean_slug = active_repo if clean_slug.empty?
    state = load_repositories
    return nil unless state['repos'].key?(clean_slug)

    clean_name = new_name.to_s.strip[0, NAME_MAX]
    state['repos'][clean_slug]['name'] = clean_name unless clean_name.empty?
    save_repositories(state)
    [clean_slug, state['repos'][clean_slug]['name']]
  end

  def self.delete_repository(repo_slug)
    clean_slug = repo_slug.to_s.strip
    return false if clean_slug.empty? || clean_slug == 'default'

    state = load_repositories
    return false unless state['repos'].key?(clean_slug)

    rdir = repo_dir(clean_slug)
    FileUtils.rm_rf(rdir) if File.directory?(rdir) && rdir.start_with?(REPOS_BASE_DIR + '/')
    keys_dir = File.join(REPOS_BASE_DIR, '.keys')
    Dir.glob(File.join(keys_dir, "#{clean_slug}*")).each { |f| FileUtils.rm_f(f) } if Dir.exist?(keys_dir)

    state['repos'].delete(clean_slug)
    state['active'] = 'default' if state['active'] == clean_slug
    save_repositories(state)
    true
  end

  def self.ensure_dir
    d = dir
    FileUtils.mkdir_p(d) unless Dir.exist?(d)
    d
  rescue SystemCallError
    dir
  end

  def self.walkthrough_dir(slug)
    d = ensure_dir
    clean = slug_for(slug.to_s)
    File.join(d, clean)
  end

  def self.ensure_images_dir(slug = nil)
    ensure_dir
    target = slug ? File.join(walkthrough_dir(slug), 'images') : images_dir
    FileUtils.mkdir_p(target) unless Dir.exist?(target)
    target
  rescue SystemCallError
    target
  end

  def self.images_dir_for(walkthrough)
    if walkthrough && !walkthrough.to_s.empty?
      ensure_images_dir(walkthrough)
    else
      wks = load_walkthroughs rescue {}
      first_slug = wks.keys.first
      first_slug ? ensure_images_dir(first_slug) : ensure_images_dir
    end
  end

  def self.save_image(tempfile_or_path, original_filename, walkthrough: nil)
    ext = File.extname(original_filename.to_s).downcase
    ext = '.png' unless IMAGE_EXTS.include?(ext)

    clean_base = File.basename(original_filename.to_s, ext).gsub(/[^a-zA-Z0-9_-]+/, '_')[0, 30]
    clean_base = 'img' if clean_base.empty?
    timestamp  = Time.now.strftime('%Y%m%d-%H%M%S')
    token      = SecureRandom.hex(3)
    filename   = "#{clean_base}_#{timestamp}_#{token}#{ext}"

    target_dir = images_dir_for(walkthrough)

    FileUtils.mkdir_p(target_dir)
    target = File.join(target_dir, filename)

    if ext == '.svg'
      raw_bytes = if tempfile_or_path.respond_to?(:path)
                    File.binread(tempfile_or_path.path)
                  elsif tempfile_or_path.respond_to?(:read)
                    tempfile_or_path.rewind if tempfile_or_path.respond_to?(:rewind)
                    tempfile_or_path.read
                  else
                    File.binread(tempfile_or_path.to_s)
                  end

      if raw_bytes.start_with?("\x89PNG".b)
        w, h = raw_bytes[16, 8].unpack('NN') rescue [800, 600]
        w = 800 if !w || w.zero?
        h = 600 if !h || h.zero?
        b64 = Base64.strict_encode64(raw_bytes)
        svg_content = <<~SVG
          <?xml version="1.0" encoding="UTF-8" standalone="no"?>
          <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="#{w}" height="#{h}" viewBox="0 0 #{w} #{h}">
            <image width="#{w}" height="#{h}" xlink:href="data:image/png;base64,#{b64}"/>
          </svg>
        SVG
        File.binwrite(target, svg_content)
      else
        if tempfile_or_path.respond_to?(:path)
          FileUtils.cp(tempfile_or_path.path, target)
        else
          FileUtils.cp(tempfile_or_path.to_s, target)
        end
      end
    else
      if tempfile_or_path.respond_to?(:path)
        FileUtils.cp(tempfile_or_path.path, target)
      else
        FileUtils.cp(tempfile_or_path.to_s, target)
      end
    end
    File.chmod(0644, target) rescue nil

    # Keep a copy in global images_dir only when not scoped to a walkthrough
    if walkthrough.to_s.strip.empty?
      begin
        ensure_images_dir
        legacy_target = File.join(images_dir, filename)
        FileUtils.cp(target, legacy_target) unless target == legacy_target
      rescue StandardError
      end
    end

    RecordingGitService.commit("Save image '#{filename}'#{walkthrough ? " in '#{walkthrough}'" : ''}", files: [target], slug: walkthrough) rescue nil

    filename
  end

  def self.save_annotated_image(tempfile_or_path, original_filename, walkthrough: nil, mode: 'overwrite')
    clean = File.basename(original_filename.to_s)
    return nil if clean.empty? || clean.include?('..')

    ext = File.extname(clean).downcase
    ext = '.png' unless IMAGE_EXTS.include?(ext)

    target_dir = images_dir_for(walkthrough)
    FileUtils.mkdir_p(target_dir)

    if mode == 'overwrite'
      target = image_path(clean, walkthrough: walkthrough) || File.join(target_dir, clean)
      out_filename = File.basename(target)
    else
      clean_base = File.basename(clean, ext).gsub(/[^a-zA-Z0-9_-]+/, '_')[0, 30]
      clean_base = 'img' if clean_base.empty?
      clean_base = clean_base.sub(/_annotated(_\d+)?\z/, '')
      timestamp  = Time.now.strftime('%Y%m%d-%H%M%S')
      out_filename = "#{clean_base}_annotated_#{timestamp}#{ext}"
      target = File.join(target_dir, out_filename)
    end

    if ext == '.svg'
      raw_bytes = if tempfile_or_path.respond_to?(:path)
                    File.binread(tempfile_or_path.path)
                  elsif tempfile_or_path.respond_to?(:read)
                    tempfile_or_path.rewind if tempfile_or_path.respond_to?(:rewind)
                    tempfile_or_path.read
                  else
                    File.binread(tempfile_or_path.to_s)
                  end

      if raw_bytes.start_with?("\x89PNG".b)
        w, h = raw_bytes[16, 8].unpack('NN') rescue [800, 600]
        w = 800 if !w || w.zero?
        h = 600 if !h || h.zero?
        b64 = Base64.strict_encode64(raw_bytes)
        svg_content = <<~SVG
          <?xml version="1.0" encoding="UTF-8" standalone="no"?>
          <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="#{w}" height="#{h}" viewBox="0 0 #{w} #{h}">
            <image width="#{w}" height="#{h}" xlink:href="data:image/png;base64,#{b64}"/>
          </svg>
        SVG
        File.binwrite(target, svg_content)
      else
        if tempfile_or_path.respond_to?(:path)
          FileUtils.cp(tempfile_or_path.path, target)
        else
          FileUtils.cp(tempfile_or_path.to_s, target)
        end
      end
    else
      if tempfile_or_path.respond_to?(:path)
        FileUtils.cp(tempfile_or_path.path, target)
      else
        FileUtils.cp(tempfile_or_path.to_s, target)
      end
    end
    File.chmod(0644, target) rescue nil

    if walkthrough.to_s.strip.empty?
      begin
        ensure_images_dir
        legacy_target = File.join(images_dir, out_filename)
        FileUtils.cp(target, legacy_target) unless target == legacy_target
      rescue StandardError
      end
    end

    RecordingGitService.commit("Save annotated image '#{out_filename}'#{walkthrough ? " in '#{walkthrough}'" : ''}", files: [target], slug: walkthrough) rescue nil

    { filename: out_filename, mode: mode }
  end

  def self.diagram_base_valid?(base)
    clean = base.to_s.strip
    return false if clean.empty? || clean.include?('..') || clean.include?('/') || clean.include?('\\')
    return false if clean.start_with?('.') || clean.end_with?('.')
    return false unless clean.match?(/\A[a-zA-Z0-9_.-]{1,80}\z/)

    !%w[. ..].include?(clean)
  end

  def self.save_diagram(rendered, original_name, walkthrough: nil, source: nil, format: 'svg', base: nil, source_ext: DOT_EXT)
    ext = ".#{format.to_s.downcase}"
    ext = '.svg' unless DIAGRAM_EXTS.include?(ext)
    src_ext = DIAGRAM_SOURCE_EXTS.include?(source_ext.to_s.downcase) ? source_ext.to_s.downcase : DOT_EXT

    clean_base = base.to_s.strip.sub(/\.(svg|png|dot|d2|mmd|jpe?g|webp)\z/i, '')
    clean_base = '' unless diagram_base_valid?(clean_base)

    if clean_base.empty?
      clean_base = File.basename(original_name.to_s).sub(/\.(svg|png|dot|d2|mmd|jpe?g|webp)\z/i, '').gsub(/[^a-zA-Z0-9_.-]+/, '_').strip[0, 60]
      clean_base = 'diagram' if clean_base.empty? || !diagram_base_valid?(clean_base)
    end

    filename   = "#{clean_base}#{ext}"
    target_dir = images_dir_for(walkthrough)
    FileUtils.mkdir_p(target_dir)
    target = File.join(target_dir, filename)

    data = rendered.respond_to?(:read) ? rendered.read : rendered.to_s
    File.binwrite(target, data)
    File.chmod(0644, target) rescue nil
    removed_sidecars = []
    unless source.nil?
      File.write(File.join(target_dir, "#{clean_base}#{src_ext}"), source.to_s, mode: 'wb')
      (DIAGRAM_SOURCE_EXTS - [src_ext]).each do |other_ext|
        stale = File.join(target_dir, "#{clean_base}#{other_ext}")
        if File.file?(stale)
          File.delete(stale) rescue nil
          removed_sidecars << stale
        end
      end
    end

    if walkthrough.to_s.strip.empty?
      begin
        ensure_images_dir
        [filename, "#{clean_base}#{src_ext}"].each do |name|
          src = File.join(target_dir, name)
          dst = File.join(images_dir, name)
          FileUtils.cp(src, dst) if File.file?(src) && src != dst
        end
      rescue StandardError
      end
    end

    src_target = File.join(target_dir, "#{clean_base}#{src_ext}")
    commit_files = [target]
    commit_files << src_target if File.file?(src_target)
    commit_files.concat(removed_sidecars)
    RecordingGitService.commit("Save diagram '#{clean_base}'#{walkthrough ? " in '#{walkthrough}'" : ''}", files: commit_files, slug: walkthrough) rescue nil

    { 'filename' => filename, 'base' => clean_base, 'kind' => diagram_kind_for_ext(src_ext) }
  end

  def self.diagram_sources(slug)
    key, = walkthrough_entry(slug)
    dir = ensure_images_dir(key)

    entries = []
    DIAGRAM_SOURCE_EXTS.each do |src_ext|
      Dir.glob(File.join(dir, "*#{src_ext}")).each do |path|
        next unless File.file?(path)

        base = File.basename(path, src_ext)
        next unless diagram_base_valid?(base)

        svg = File.join(dir, "#{base}.svg")
        png = File.join(dir, "#{base}.png")
        image = if File.file?(svg)
                  "#{base}.svg"
                elsif File.file?(png)
                  "#{base}.png"
                end

        entries << {
          'base'       => base,
          'kind'       => diagram_kind_for_ext(src_ext),
          'filename'   => image,
          'url'        => image ? "/recordings/images/#{image}" : nil,
          'updated_at' => File.mtime(path).to_i
        }
      end
    end
    entries.sort_by { |entry| -entry['updated_at'] }
  end

  def self.diagram_source_info(slug, base)
    return nil unless diagram_base_valid?(base)

    key, = walkthrough_entry(slug)
    dir = ensure_images_dir(key)
    DIAGRAM_SOURCE_EXTS.each do |src_ext|
      path = File.join(dir, "#{base}#{src_ext}")
      if File.file?(path)
        return {
          source: File.read(path, encoding: 'UTF-8'),
          kind:   diagram_kind_for_ext(src_ext)
        }
      end
    end
    nil
  end

  def self.diagram_source(slug, base)
    info = diagram_source_info(slug, base)
    info ? info[:source] : nil
  end

  def self.rename_diagram(slug, old_base, new_base)
    key, = walkthrough_entry(slug)
    old_clean = old_base.to_s.strip
    new_clean = new_base.to_s.strip
    return { ok: false, error: 'Invalid current diagram name' } unless diagram_base_valid?(old_clean)
    return { ok: false, error: 'Invalid new diagram name' } unless diagram_base_valid?(new_clean)
    return { ok: true, old_base: old_clean, new_base: new_clean } if old_clean == new_clean

    scoped_dir = ensure_images_dir(key)
    src_ext = DIAGRAM_SOURCE_EXTS.find { |ext| File.exist?(File.join(scoped_dir, "#{old_clean}#{ext}")) }
    return { ok: false, error: "Source diagram '#{old_clean}' not found" } unless src_ext

    old_dot = File.join(scoped_dir, "#{old_clean}#{src_ext}")
    new_dot = File.join(scoped_dir, "#{new_clean}#{src_ext}")

    return { ok: false, error: "Diagram '#{new_clean}' already exists" } if File.exist?(new_dot)

    # Rename source and images in scoped dir
    FileUtils.mv(old_dot, new_dot) if File.exist?(old_dot)
    old_svg = File.join(scoped_dir, "#{old_clean}.svg")
    new_svg = File.join(scoped_dir, "#{new_clean}.svg")
    FileUtils.mv(old_svg, new_svg) if File.exist?(old_svg)
    old_png = File.join(scoped_dir, "#{old_clean}.png")
    new_png = File.join(scoped_dir, "#{new_clean}.png")
    FileUtils.mv(old_png, new_png) if File.exist?(old_png)

    # Also rename in global images dir if present
    global_dir = ensure_images_dir
    g_new_dot = nil
    if scoped_dir != global_dir
      g_old_dot = File.join(global_dir, "#{old_clean}#{src_ext}")
      g_new_dot = File.join(global_dir, "#{new_clean}#{src_ext}")
      FileUtils.mv(g_old_dot, g_new_dot) if File.exist?(g_old_dot) && !File.exist?(g_new_dot)
      g_old_svg = File.join(global_dir, "#{old_clean}.svg")
      g_new_svg = File.join(global_dir, "#{new_clean}.svg")
      FileUtils.mv(g_old_svg, g_new_svg) if File.exist?(g_old_svg) && !File.exist?(g_new_svg)
      g_old_png = File.join(global_dir, "#{old_clean}.png")
      g_new_png = File.join(global_dir, "#{new_clean}.png")
      FileUtils.mv(g_old_png, g_new_png) if File.exist?(g_old_png) && !File.exist?(g_new_png)
    end

    # If the renamed .dot file starts with header "# File: <old_clean>", update it
    [new_dot, g_new_dot].compact.uniq.each do |dot_file|
      next unless File.file?(dot_file)
      content = begin
        File.read(dot_file, encoding: 'UTF-8')
      rescue StandardError
        nil
      end
      next unless content

      header_regex = /\A(#[ \t]*-{40,}[ \t]*\r?\n#[ \t]*File:[ \t]*)#{Regexp.escape(old_clean)}([ \t]*\r?\n#[ \t]*-{40,}[ \t]*\r?\n?)/
      if content.match?(header_regex)
        updated = content.sub(header_regex, "\\1#{new_clean}\\2")
        File.write(dot_file, updated, encoding: 'UTF-8')
      end
    end

    # Update references in all markdown notes of this walkthrough
    Dir.glob(File.join(walkthrough_dir(key), "*#{MD_EXT}")).each do |note_path|
      next unless File.file?(note_path)
      content = begin
        File.read(note_path, encoding: 'UTF-8')
      rescue StandardError
        nil
      end
      next unless content

      updated = content.gsub("#{old_clean}.svg", "#{new_clean}.svg")
                       .gsub("#{old_clean}.png", "#{new_clean}.png")
                       .gsub("#{old_clean}#{DOT_EXT}", "#{new_clean}#{DOT_EXT}")
                       .gsub("#{old_clean}#{D2_EXT}", "#{new_clean}#{D2_EXT}")
                       .gsub("#{old_clean}#{MMD_EXT}", "#{new_clean}#{MMD_EXT}")
      File.write(note_path, updated, encoding: 'UTF-8') if updated != content
    end

    RecordingGitService.commit("Rename diagram '#{old_clean}' to '#{new_clean}' in '#{key}'", slug: key) rescue nil

    { ok: true, old_base: old_clean, new_base: new_clean, filename: "#{new_clean}.svg" }
  end

  def self.image_path(filename, walkthrough: nil)
    clean = File.basename(filename.to_s)
    return nil if clean.empty? || clean.include?('..')

    # 1. Check scoped walkthrough's images/
    if walkthrough && !walkthrough.to_s.empty?
      target = File.join(walkthrough_dir(walkthrough), 'images', clean)
      return target if File.file?(target)
    end

    # 2. Check all walkthrough images directories, picking the newest if multiple sets have it
    candidates = Dir.glob(File.join(dir, '*', 'images', clean)).select { |p| File.file?(p) }
    if candidates.any?
      return candidates.max_by { |p| File.mtime(p).to_f rescue 0 }
    end

    # 3. Check legacy/global images directory
    legacy = File.join(ensure_images_dir, clean)
    return legacy if File.file?(legacy)

    # 4. Check root DIR directly
    direct = File.join(ensure_dir, clean)
    return direct if File.file?(direct)

    nil
  end

  # Maps image filename => [recording ids that reference it] for one set.
  # Only markdown steps/notes can reference pictures, so scan every .md file in
  # the set directory (including files not yet adopted into the manifest).
  def self.image_references(slug)
    refs = Hash.new { |h, k| h[k] = [] }
    [MD_EXT, FC_EXT].each do |ext|
      Dir.glob(File.join(walkthrough_dir(slug), "*#{ext}")).each do |path|
        next unless File.file?(path)

        id = step_id_from_path(path)
        content = begin
          File.read(path, encoding: 'UTF-8')
        rescue StandardError
          ''
        end
        content.scan(IMAGE_REF_RE).flatten.uniq.each { |name| refs[name] << id }
      end
    end
    refs
  end

  # Inventory of the pictures belonging to one walkthrough set. Each entry
  # reports whether it is used by any note, which steps use it, and whether a
  # referenced file is missing.
  def self.image_inventory(slug)
    key, entry, = walkthrough_entry(slug)
    scoped_dir = ensure_images_dir(key)
    global_dir = ensure_images_dir
    refs = image_references(key)

    titles = {}
    [MD_EXT, FC_EXT].each do |ext|
      Dir.glob(File.join(walkthrough_dir(key), "*#{ext}")).each do |path|
        m = meta(path)
        titles[m[:id]] = m[:title] if m
      end
    end

    step_positions = {}
    Array(entry['recording_ids']).each_with_index { |id, i| step_positions[id.to_s] = i + 1 }

    names = Dir.children(scoped_dir).select do |name|
      path = File.join(scoped_dir, name)
      File.file?(path) && IMAGE_EXTS.include?(File.extname(name).downcase)
    end
    refs.each_key { |name| names << name unless names.include?(name) }

    names.uniq.sort.map do |name|
      scoped_path = File.join(scoped_dir, name)
      global_path = File.join(global_dir, name)
      in_scoped = File.file?(scoped_path)
      in_global = File.file?(global_path)
      used_by = Array(refs[name]).uniq.map do |id|
        {
          'id'    => id,
          'title' => (titles[id] || id).to_s,
          'step'  => step_positions[id]
        }
      end

      sidecar_base = File.basename(name, File.extname(name))
      has_diagram_src = DIAGRAM_SOURCE_EXTS.any? do |src_ext|
        File.file?(File.join(scoped_dir, "#{sidecar_base}#{src_ext}")) ||
          File.file?(File.join(global_dir, "#{sidecar_base}#{src_ext}"))
      end

      {
        'filename'     => name,
        'size'         => in_scoped ? File.size(scoped_path) : (in_global ? File.size(global_path) : 0),
        'scoped'       => in_scoped,
        'global_only'  => !in_scoped && in_global,
        'missing'      => !in_scoped && !in_global,
        'used'         => used_by.any?,
        'used_by'      => used_by,
        'diagram'      => has_diagram_src,
        'diagram_base' => (has_diagram_src ? sidecar_base : nil)
      }
    end
  end

  # Removes an unused picture from a set's images/ directory. Refuses to delete
  # a picture that is still referenced by a note in this set, or one that
  # another set needs and cannot resolve through the global fallback.
  def self.delete_image(slug, filename)
    clean = filename.to_s
    return false if clean.empty? || clean != File.basename(clean) || clean.include?('..')
    return false unless IMAGE_EXTS.include?(File.extname(clean).downcase)

    key, = walkthrough_entry(slug)
    return false if image_references(key).key?(clean)

    path = File.join(ensure_images_dir(key), clean)
    return false unless File.file?(path)

    if other_sets_reference_image?(clean, except_slug: key) && !File.file?(File.join(ensure_images_dir, clean))
      return false
    end

    File.delete(path)

    sidecar_base = File.basename(clean, File.extname(clean))
    deleted_sidecars = []
    DIAGRAM_SOURCE_EXTS.each do |src_ext|
      scoped_sidecar = File.join(ensure_images_dir(key), "#{sidecar_base}#{src_ext}")
      if File.file?(scoped_sidecar)
        File.delete(scoped_sidecar)
        deleted_sidecars << scoped_sidecar
      end

      unless other_sets_reference_image?(clean, except_slug: key)
        global_sidecar = File.join(images_dir, "#{sidecar_base}#{src_ext}")
        File.delete(global_sidecar) if File.file?(global_sidecar)
      end
    end

    RecordingGitService.commit("Delete image '#{clean}' from '#{key}'", files: [path] + deleted_sidecars, slug: key) rescue nil

    true
  rescue SystemCallError
    false
  end

  def self.other_sets_reference_image?(filename, except_slug:)
    load_walkthroughs.keys.any? do |slug|
      next false if slug == except_slug

      image_references(slug).key?(filename)
    end
  end

  def self.delete_unused_images(slug)
    image_inventory(slug).count do |img|
      next false if img['used'] || img['missing'] || !img['scoped']

      delete_image(slug, img['filename'])
    end
  end

  # The public id is the basename without extension. It travels in URLs, so
  # never allow separators or a traversal sequence.
  def self.valid_id?(id)
    s = id.to_s
    !s.empty? && !s.include?('..') && !!(s =~ ID_RE)
  end

  def self.record_rename(old_id, new_id)
    @renamed_ids ||= {}
    @renamed_ids[old_id.to_s] = new_id.to_s
  end

  def self.resolve_renamed_id(id)
    @renamed_ids ||= {}
    curr = id.to_s
    visited = []
    while @renamed_ids[curr] && !visited.include?(curr)
      visited << curr
      curr = @renamed_ids[curr]
    end
    if !visited.empty?
      return curr if path_for(curr, check_renamed: false)
      return curr
    end

    # Git commit log check fallback
    begin
      cur_dir = dir
      if File.directory?(File.join(cur_dir, '.git'))
        log = `git -C "#{cur_dir}" log --grep="Rename recording '#{id}' to " -n 1 --pretty=format:"%s" 2>/dev/null`
        if log =~ /Rename recording '#{Regexp.escape(id)}' to '([^']+)'/
          found = Regexp.last_match(1)
          if path_for(found, check_renamed: false)
            @renamed_ids[id.to_s] = found
            return found
          end
        end
      end
    rescue StandardError
      nil
    end

    nil
  end

  def self.path_for(id, walkthrough: nil, check_renamed: true)
    return nil unless valid_id?(id)
    base = id.to_s

    candidate_dirs = []
    if walkthrough && !walkthrough.to_s.empty?
      candidate_dirs << walkthrough_dir(walkthrough)
    end

    cur_dir = dir
    all_set_dirs = begin
      Dir.children(cur_dir).filter_map do |d|
        p = File.join(cur_dir, d)
        p if File.directory?(p) && !d.start_with?('.', '_') && d != 'images'
      end
    rescue StandardError
      []
    end

    candidate_dirs.concat(all_set_dirs)
    candidate_dirs << cur_dir
    candidate_dirs.uniq!

    # Direct match if extension already provided
    if base.end_with?(EXT) || base.end_with?(MD_EXT) || base.end_with?(FC_EXT) || base.end_with?(WB_EXT) || VIDEO_EXTS.any? { |e| base.end_with?(e) } || IMAGE_EXTS.any? { |e| base.end_with?(e) }
      candidate_dirs.each do |cdir|
        p = File.join(cdir, base)
        return p if File.file?(p)
        p_img = File.join(cdir, 'images', base)
        return p_img if File.file?(p_img)
      end
      p_root_img = File.join(ensure_images_dir, base)
      return p_root_img if File.file?(p_root_img)
      return nil
    end

    # Check candidate dirs for .cast, .md, .fc.json, .wb.json, and video extensions
    candidate_dirs.each do |cdir|
      cast_p = File.join(cdir, "#{base}#{EXT}")
      return cast_p if File.file?(cast_p)

      md_p = File.join(cdir, "#{base}#{MD_EXT}")
      return md_p if File.file?(md_p)

      fc_p = File.join(cdir, "#{base}#{FC_EXT}")
      return fc_p if File.file?(fc_p)

      wb_p = File.join(cdir, "#{base}#{WB_EXT}")
      return wb_p if File.file?(wb_p)

      VIDEO_EXTS.each do |vext|
        v_p = File.join(cdir, "#{base}#{vext}")
        return v_p if File.file?(v_p)
      end
    end

    if check_renamed && @renamed_ids.is_a?(Hash) && @renamed_ids[base] && @renamed_ids[base] != base
      resolved = resolve_renamed_id(base)
      return path_for(resolved, walkthrough: walkthrough, check_renamed: false) if resolved
    end

    nil
  end

  def self.walkthrough_for(id_or_path)
    clean_id = File.basename(id_or_path.to_s, '.*')
    path = id_or_path.to_s.include?('/') ? id_or_path.to_s : path_for(id_or_path)
    if path && File.exist?(path)
      parent = File.dirname(path)
      cur_dir = dir
      if parent != cur_dir && parent.start_with?(cur_dir)
        slug = File.basename(parent)
        return slug unless slug == 'images'
      end
    end

    # Fallback: scan walkthrough manifests for recording or unintegrated id
    wks = load_walkthroughs rescue {}
    wks.each do |slug, entry|
      r_ids = Array(entry['recording_ids']).map(&:to_s)
      u_ids = Array(entry['unintegrated_ids']).map(&:to_s)
      return slug if r_ids.include?(clean_id) || u_ids.include?(clean_id)
    end

    nil
  end

  def self.node_slug(node)
    node.to_s.gsub(/[^a-zA-Z0-9_.-]+/, '_').gsub(/\A_+|_+\z/, '')[0, NODE_MAX].to_s
  end

  def self.title_slug(title, fallback = 'step')
    slug = title.to_s
                .strip
                .downcase
                .gsub(/[^a-z0-9_.-]+/, '_')
                .gsub(/_+/, '_')
                .sub(/\A_+/, '')
                .sub(/_+\z/, '')
    slug = fallback if slug.empty?
    slug[0, 60].sub(/_+\z/, '')
  end

  def self.step_id_exists?(candidate, walkthrough: nil)
    return true if path_for(candidate)
    if walkthrough && !walkthrough.to_s.empty?
      dir = walkthrough_dir(walkthrough)
      return true if Dir.glob(File.join(dir, "#{candidate}.*")).any?
    end
    false
  end

  def self.unique_step_id(base_id, walkthrough: nil)
    clean = base_id.to_s.strip
    clean = 'step' if clean.empty?
    return clean unless step_id_exists?(clean, walkthrough: walkthrough)

    idx = 1
    loop do
      candidate = "#{clean}_#{idx}"
      return candidate unless step_id_exists?(candidate, walkthrough: walkthrough)
      idx += 1
    end
  end

  def self.new_id(node = 'terminal', title = nil, walkthrough: nil)
    n_slug = node_slug(node)
    n_slug = 'terminal' if n_slug.empty?

    base = if title && !title.to_s.strip.empty?
             t_slug = title_slug(title)
             if t_slug.start_with?('cast_')
               t_slug
             elsif t_slug.include?(n_slug)
               "cast_#{t_slug}"
             else
               "cast_#{n_slug}_#{t_slug}"
             end
           else
             "cast_#{n_slug}"
           end
    unique_step_id(base, walkthrough: walkthrough)
  end

  def self.new_markdown_id(label_or_title = 'note', walkthrough: nil)
    slug = title_slug(label_or_title, 'note')
    base = slug.start_with?('md_') ? slug : "md_#{slug}"
    unique_step_id(base, walkthrough: walkthrough)
  end

  def self.new_video_id(label_or_title = 'screen', walkthrough: nil)
    slug = title_slug(label_or_title, 'screen')
    base = slug.start_with?('vid_') ? slug : "vid_#{slug}"
    unique_step_id(base, walkthrough: walkthrough)
  end

  def self.new_flashcard_id(label_or_title = 'flashcards', walkthrough: nil)
    slug = title_slug(label_or_title, 'flashcards')
    base = slug.start_with?('fc_') ? slug : "fc_#{slug}"
    unique_step_id(base, walkthrough: walkthrough)
  end

  def self.new_whiteboard_id(label_or_title = 'whiteboard', walkthrough: nil)
    slug = title_slug(label_or_title, 'whiteboard')
    base = slug.start_with?('wb_') ? slug : "wb_#{slug}"
    unique_step_id(base, walkthrough: walkthrough)
  end

  def self.step_id_from_path(path)
    p = path.to_s
    return File.basename(p, FC_EXT) if p.end_with?(FC_EXT)
    return File.basename(p, WB_EXT) if p.end_with?(WB_EXT)
    File.basename(p, File.extname(p))
  end

  def self.normalize_doc_type(val)
    s = val.to_s.strip.downcase.gsub(/[^a-z0-9]+/, '-').gsub(/\A-+|-+\z/, '')
    return DEFAULT_DOC_TYPE if s.empty?
    s[0, 48]
  end

  def self.doc_type_label(val)
    norm = normalize_doc_type(val)
    DOC_TYPE_LABELS[norm] || norm.split('-').map(&:capitalize).join(' ')
  end

  def self.doc_type_profile(val)
    norm = normalize_doc_type(val)
    (DOC_TYPE_PROFILES[norm] || DEFAULT_DOC_TYPE_PROFILE).dup
  end

  def self.new_folder_id(label_or_title = 'folder', walkthrough: nil)
    slug = title_slug(label_or_title, 'folder')
    base = slug.start_with?('fld_') ? slug : "fld_#{slug}"
    existing = {}
    if walkthrough && !walkthrough.to_s.empty?
      _, entry = walkthrough_entry(walkthrough)
      existing = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
    end
    candidate = base
    idx = 1
    while existing.key?(candidate) || step_id_exists?(candidate, walkthrough: walkthrough)
      candidate = "#{base}_#{idx}"
      idx += 1
    end
    candidate
  end

  def self.all_disk_files(slug = nil)
    cur_dir = ensure_dir
    patterns = if slug
                 sdir = walkthrough_dir(slug)
                 [File.join(sdir, "*#{EXT}"), File.join(sdir, "*#{MD_EXT}"), File.join(sdir, "*#{FC_EXT}"), File.join(sdir, "*#{WB_EXT}")] +
                   VIDEO_EXTS.map { |ext| File.join(sdir, "*#{ext}") }
               else
                 [File.join(cur_dir, '*', "*#{EXT}"), File.join(cur_dir, '*', "*#{MD_EXT}"), File.join(cur_dir, '*', "*#{FC_EXT}"), File.join(cur_dir, '*', "*#{WB_EXT}"),
                  File.join(cur_dir, "*#{EXT}"), File.join(cur_dir, "*#{MD_EXT}"), File.join(cur_dir, "*#{FC_EXT}"), File.join(cur_dir, "*#{WB_EXT}")] +
                   VIDEO_EXTS.flat_map { |ext| [File.join(cur_dir, '*', "*#{ext}"), File.join(cur_dir, "*#{ext}")] }
               end
    patterns.flat_map { |pat| Dir.glob(pat) }
            .reject { |p| File.basename(p).start_with?('_') }
            .uniq
  end

  # Opens a recording, writes the asciicast v3 header and returns [id, io].
  # The caller owns the io and must close it when recording stops.
  def self.open(node:, cols: nil, rows: nil, title: nil, walkthrough: nil)
    ensure_dir
    id         = new_id(node)
    target_dir = if walkthrough && !walkthrough.to_s.empty?
                   walkthrough_dir(walkthrough)
                 else
                   wks = load_walkthroughs rescue {}
                   walkthrough_dir(wks.keys.first || 'walkthrough_1')
                 end
    FileUtils.mkdir_p(target_dir)
    path = File.join(target_dir, "#{id}#{EXT}")
    io   = File.open(path, 'wb')

    header = {
      'version'   => 3,
      'term'      => {
        'cols' => positive_int(cols, 120),
        'rows' => positive_int(rows, 40),
        'type' => 'xterm-256color'
      },
      'timestamp' => Time.now.to_i,
      'title'     => title.to_s.empty? ? node.to_s : title.to_s,
      'command'   => 'ctlabs web terminal',
      'env'       => { 'TERM' => 'xterm-256color', 'SHELL' => '/bin/bash' },
      # Non-standard, ignored by the player: lets the list page know the node
      # even if the file name is ever renamed by hand.
      'ctlabs'    => { 'node' => node.to_s, 'recorder' => 'ctlabs' }
    }
    io.write(JSON.generate(header) + "\n")
    io.flush
    [id, io]
  rescue StandardError
    io&.close rescue nil
    raise
  end

  def self.positive_int(value, fallback)
    n = value.to_i
    n.positive? ? n : fallback
  end

  # Newest first.
  def self.list
    ensure_dir
    all_disk_files
       .filter_map { |path| meta(path) }
       .sort_by { |m| [m[:created_at], m[:id]] }
       .reverse
  end

  def self.meta(path)
    return nil unless File.file?(path)

    if path.end_with?(MD_EXT)
      id   = File.basename(path, MD_EXT)
      size = File.size(path)
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)

      title = meta_data['title'].to_s.strip
      if title.empty?
        content = begin
          File.read(path, encoding: 'UTF-8')
        rescue StandardError
          ''
        end
        content.to_s.lines.each do |line|
          l = line.strip
          next if l.empty?
          title = l.sub(/^#+\s*/, '').strip
          break
        end
        title = 'Step Note' if title.empty?

        begin
          init_data = meta_data.merge(
            'title'      => title,
            'type'       => 'markdown',
            'created_at' => meta_data['created_at'] || File.mtime(path).to_i
          )
          target_meta = File.join(File.dirname(path), "#{id}.json")
          File.write(target_meta, JSON.pretty_generate(init_data))
        rescue StandardError
        end
      end

      created_at = meta_data['created_at'] ? Time.at(meta_data['created_at'].to_i) : File.mtime(path)
      status = meta_data['status'].to_s.strip
      status = nil if status.empty? || status == 'none'

      return {
        id:         id,
        path:       path,
        node:       'Markdown',
        title:      title,
        type:       :markdown,
        created_at: created_at,
        duration:   0.0,
        size:       size,
        status:     status,
        tags:       normalize_tags(meta_data['tags'])
      }
    end

    if path.end_with?(FC_EXT)
      id   = File.basename(path, FC_EXT)
      size = File.size(path)
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)

      fc_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
      fc_set  = fc_data.is_a?(Hash) ? (fc_data['set'].is_a?(Hash) ? fc_data['set'] : fc_data) : {}
      cards   = fc_set.is_a?(Hash) && fc_set['cards'].is_a?(Array) ? fc_set['cards'] : []
      fc_name = fc_set.is_a?(Hash) && fc_set['meta'].is_a?(Hash) ? fc_set['meta']['name'].to_s.strip : ''

      title = meta_data['title'].to_s.strip
      title = fc_name if title.empty? && !fc_name.empty?
      title = 'Flashcards' if title.empty?

      created_at = meta_data['created_at'] ? Time.at(meta_data['created_at'].to_i) : File.mtime(path)
      status = meta_data['status'].to_s.strip
      status = nil if status.empty? || status == 'none'

      cards_preview = cards.each_with_index.map do |c, idx|
        q = c.is_a?(Hash) ? c['question'].to_s.strip.gsub(/\s+/, ' ') : ''
        q = q[0, 80] + (q.length > 80 ? '...' : '') unless q.empty?
        {
          id:       (c.is_a?(Hash) && c['id']) ? c['id'].to_s : idx.to_s,
          question: q.empty? ? "(Card #{idx + 1})" : q
        }
      end

      return {
        id:            id,
        path:          path,
        node:          'Flashcards',
        title:         title,
        type:          :flashcards,
        created_at:    created_at,
        duration:      0.0,
        size:          size,
        status:        status,
        tags:          normalize_tags(meta_data['tags']),
        cards_count:   cards.size,
        cards_preview: cards_preview
      }
    end

    if path.end_with?(WB_EXT)
      id   = File.basename(path, WB_EXT)
      size = File.size(path)
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)

      wb_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
      wb_data = {} unless wb_data.is_a?(Hash)
      wb_title = wb_data['title'].to_s.strip
      wb_src   = wb_data['source'].to_s
      scenes_count = (defined?(D2Service) && D2Service.respond_to?(:count_scenes_in_source)) ? D2Service.count_scenes_in_source(wb_src) : 1

      title = meta_data['title'].to_s.strip
      title = wb_title if title.empty? && !wb_title.empty?
      title = 'Whiteboard Animation' if title.empty?

      created_at = meta_data['created_at'] ? Time.at(meta_data['created_at'].to_i) : File.mtime(path)
      status = meta_data['status'].to_s.strip
      status = nil if status.empty? || status == 'none'

      return {
        id:           id,
        path:         path,
        node:         'Whiteboard',
        title:        title,
        type:         :whiteboard,
        created_at:   created_at,
        duration:     0.0,
        size:         size,
        status:       status,
        tags:         normalize_tags(meta_data['tags']),
        annotations:  meta_data['annotations'].is_a?(Array) ? meta_data['annotations'] : [],
        scenes_count: [scenes_count.to_i, 1].max
      }
    end

    if VIDEO_EXTS.any? { |e| path.end_with?(e) }
      ext  = File.extname(path)
      id   = File.basename(path, ext)
      size = File.size(path)
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      title = meta_data['title'].to_s.strip
      title = 'Browser Recording' if title.empty?
      duration = meta_data['duration'].to_f

      # Auto-heal video duration if missing or if probed container duration is significantly longer
      # (e.g. user imported a video or recording finished without full duration written)
      probed = probe_video_duration(path)
      if probed && probed > 0.0 && (duration <= 0.0 || probed > duration + 1.0)
        duration = probed
        begin
          meta_data['duration'] = duration
          target_meta = File.join(File.dirname(path), "#{id}.json")
          File.write(target_meta, JSON.pretty_generate(meta_data))
          inject_webm_duration!(path, duration)
        rescue StandardError
        end
      elsif duration > 0.0 && (ext == '.webm' || ext == '.mkv')
        inject_webm_duration!(path, duration)
      end
      created_at = meta_data['created_at'] ? Time.at(meta_data['created_at'].to_i) : File.mtime(path)
      status = meta_data['status'].to_s.strip
      status = nil if status.empty? || status == 'none'

      return {
        id:          id,
        path:        path,
        node:        'Screen',
        title:       title,
        type:        :video,
        created_at:  created_at,
        duration:    duration,
        size:        size,
        status:      status,
        tags:        normalize_tags(meta_data['tags']),
        annotations: (meta_data['annotations'].is_a?(Array) ? meta_data['annotations'] : [])
      }
    end

    id   = File.basename(path, EXT)
    size = File.size(path)

    header = begin
      first = File.open(path, 'rb') { |f| f.gets }
      first ? JSON.parse(first) : {}
    rescue StandardError
      {}
    end
    header = {} unless header.is_a?(Hash)

    created_at = begin
      Time.at(Integer(header['timestamp']))
    rescue StandardError
      File.mtime(path)
    end

    status = header['status'].to_s.strip
    raw_tags = header['tags'] || header.dig('ctlabs', 'tags')
    if status.empty? || raw_tags.nil?
      meta_file = File.join(File.dirname(path), "#{id}.json")
      if File.file?(meta_file)
        begin
          m = JSON.parse(File.read(meta_file))
          if m.is_a?(Hash)
            status = m['status'].to_s.strip if status.empty?
            raw_tags = m['tags'] if raw_tags.nil?
          end
        rescue StandardError
        end
      end
    end
    status = nil if status.empty? || status == 'none'

    {
      id:         id,
      path:       path,
      node:       header.dig('ctlabs', 'node') || node_from_id(id),
      title:      header['title'].to_s,
      type:       :cast,
      cols:       header.dig('term', 'cols') || header['width'],
      rows:       header.dig('term', 'rows') || header['height'],
      created_at: created_at,
      duration:   cast_duration(path, size, header),
      size:       size,
      status:     status,
      tags:       normalize_tags(raw_tags)
    }
  end

  # Computes total duration in seconds for asciicast v1, v2, and v3 files.
  # - v3 stores relative interval deltas in event[0], so intervals are summed.
  # - v2 stores absolute timestamps in event[0], so only the tail is read.
  # - v1 stores stdout deltas or a top-level duration.
  def self.cast_duration(path, size, header = nil)
    return 0.0 if size.to_i <= 0

    hdr = header
    if hdr.nil?
      first = File.open(path, 'rb') { |f| f.gets } rescue nil
      hdr = (first ? JSON.parse(first) : {}) rescue {}
    end
    hdr = {} unless hdr.is_a?(Hash)

    ver = hdr['version'].to_i
    if ver == 3
      total = 0.0
      File.foreach(path, encoding: 'UTF-8', invalid: :replace, undef: :replace).with_index do |line, idx|
        next if idx == 0
        s = line.lstrip
        next unless s.start_with?('[')
        if (m = s.match(/\A\[\s*(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*,/))
          val = m[1].to_f
          total += val if val > 0
        end
      end
      return total.round(3) if total > 0
      return hdr['duration'].to_f if hdr['duration'].is_a?(Numeric)
      return 0.0
    elsif ver == 1
      return hdr['duration'].to_f if hdr['duration'].is_a?(Numeric) && hdr['duration'].to_f > 0
      if hdr['stdout'].is_a?(Array)
        return hdr['stdout'].sum { |ev| ev.is_a?(Array) && ev[0].is_a?(Numeric) ? ev[0].to_f : 0.0 }.round(3)
      end
      return 0.0
    end

    last_event_time(path, size)
  rescue StandardError
    0.0
  end

  # Duration for asciicast v2 is the timestamp of the last event. Only the tail
  # is read, so listing a library of multi-megabyte casts stays cheap; a
  # partially-read first line simply fails to parse and is skipped.
  def self.last_event_time(path, size)
    return 0.0 if size.to_i <= 0

    tail = File.open(path, 'rb') do |f|
      f.seek([size - TAIL_BYTES, 0].max)
      f.read
    end

    tail.to_s.lines.reverse_each do |line|
      line = line.strip
      next if line.empty?
      begin
        event = JSON.parse(line)
      rescue StandardError
        next
      end
      return event[0].to_f if event.is_a?(Array) && event[0].is_a?(Numeric)
    end
    0.0
  rescue StandardError
    0.0
  end

  # `<date>-<time>_<node>_<random>` -> node.
  def self.node_from_id(id)
    parts = id.to_s.split('_')
    parts.length >= 3 ? parts[1] : id.to_s
  end

  # Reads the ctlabs.node hint from a cast header (if the file has one). The
  # client-side recorder did not always write it, so callers must still fall
  # back to the file name.
  def self.node_from_cast(data)
    first = data.to_s.lines.first
    return nil unless first

    header = JSON.parse(first)
    return nil unless header.is_a?(Hash)

    node = header.dig('ctlabs', 'node').to_s.strip
    node.empty? ? nil : node
  rescue StandardError
    nil
  end

  # Ensures terminal data is valid asciicast format (v1, v2, v3, etc.).
  # If data is already an asciicast file (JSON header with version), returns it unchanged.
  # If data is a raw terminal transcript/typescript (e.g. from `script` command),
  # wraps it into asciicast v3 JSON lines so asciinema-player can play it.
  def self.ensure_asciicast_v3(data, title: nil)
    raw = data.to_s
    first_non_empty = raw.lines.map(&:strip).reject(&:empty?).first.to_s
    begin
      parsed = JSON.parse(first_non_empty)
      if parsed.is_a?(Hash) && (parsed.key?('version') || parsed.key?('term') || parsed.key?('width') || parsed.key?('events'))
        return raw
      end
    rescue JSON::ParserError, StandardError
      # Not JSON — raw terminal transcript / typescript
    end

    lines = raw.lines
    start_ts = Time.now.to_i
    if lines.first && lines.first =~ /\AScript started on (.+)\z/
      begin
        start_ts = Time.parse($1.strip).to_i
      rescue StandardError
      end
      lines.shift
    end
    if lines.last && lines.last =~ /\AScript done on /
      lines.pop
    end

    header = {
      version: 3,
      term: {
        cols: 120,
        rows: 36,
        type: 'xterm-256color'
      },
      timestamp: start_ts,
      title: title.to_s.strip.empty? ? 'Terminal Recording' : title.to_s.strip,
      env: { 'TERM' => 'xterm-256color' }
    }

    out = [JSON.generate(header)]
    lines.each_with_index do |line, idx|
      text = line.chomp("\r\n").chomp("\n") + "\r\n"
      interval = idx.zero? ? 0.0 : 0.05
      out << JSON.generate([interval, 'o', text])
    end
    out.join("\n") + "\n"
  end

  def self.ensure_asciicast_v2(data, title: nil)
    ensure_asciicast_v3(data, title: title)
  end

  def self.delete(id, walkthrough: nil)
    id_str = id.to_s
    # Check if id is a folder in the target walkthrough (or across walkthroughs); if so, ungroup its children to top-level
    wks = load_walkthroughs
    target_wk = walkthrough.to_s.strip
    folder_deleted = false
    wks.each do |slug, entry|
      next unless target_wk.empty? || target_wk == slug
      folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
      next unless folders.key?(id_str)
      fdata = folders.delete(id_str) || {}
      children = Array(fdata['recording_ids']).map(&:to_s)
      r_ids = Array(entry['recording_ids']).map(&:to_s)
      idx = r_ids.index(id_str)
      if idx
        r_ids[idx, 1] = children
      else
        r_ids -= [id_str]
      end
      entry['recording_ids'] = r_ids.uniq
      entry['folders'] = folders
      save_walkthrough(slug, entry)
      RecordingGitService.commit("Delete folder '#{id_str}' in '#{slug}'", files: [File.join(walkthrough_dir(slug), MANIFEST)], slug: slug) rescue nil
      folder_deleted = true
    end
    return true if folder_deleted

    path = path_for(id)
    return false unless path
    fdir = File.dirname(path)
    File.delete(path) rescue nil

    # Clean up sidecar metadata if present
    base_id = step_id_from_path(path)
    sidecar = File.join(fdir, "#{base_id}.json")
    File.delete(sidecar) if File.file?(sidecar)
    root_sidecar = File.join(dir, "#{base_id}.json")
    File.delete(root_sidecar) if File.file?(root_sidecar)

    # Clean up references across all walkthrough sets
    wks = load_walkthroughs
    changed = false
    wks.each_value do |entry|
      current = Array(entry['recording_ids']).map(&:to_s)
      if current.include?(id_str)
        entry['recording_ids'] = current - [id_str]
        changed = true
      end
      if entry['folders'].is_a?(Hash)
        entry['folders'].each_value do |fdata|
          next unless fdata.is_a?(Hash) && fdata['recording_ids'].is_a?(Array)
          f_recs = fdata['recording_ids'].map(&:to_s)
          if f_recs.include?(id_str)
            fdata['recording_ids'] = f_recs - [id_str]
            changed = true
          end
        end
      end
      unintegrated = (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s)
      if unintegrated.include?(id_str)
        entry['unintegrated_ids'] = unintegrated - [id_str]
        entry.delete('excluded_ids')
        changed = true
      end
    end
    save_walkthroughs(wks) if changed
    RecordingGitService.commit("Delete step '#{id}'") rescue nil
    true
  rescue SystemCallError
    false
  end

  # --- Video Duration Probing & Updates --------------------------------------

  # Probes video files (.webm, .mp4, .mkv, .mov) to extract true duration in seconds without external binaries
  def self.probe_video_duration(path)
    return 0.0 unless path && File.file?(path)
    ext = File.extname(path).downcase
    dur = if ext == '.webm' || ext == '.mkv'
            probe_webm_duration(path)
          elsif ext == '.mp4' || ext == '.mov' || ext == '.m4v'
            probe_mp4_duration(path)
          end
    dur.to_f
  rescue StandardError
    0.0
  end

  def self.probe_webm_duration(path)
    return nil unless File.file?(path)
    file_size = File.size(path)
    return nil if file_size < 16

    timecode_scale = 1_000_000 # default 1ms

    # 1. Inspect Segment Info element (ID 0x1549A966) in the head
    head_chunk = File.binread(path, [file_size, 65536].min)
    if head_chunk
      info_idx = head_chunk.index("\x15\x49\xA9\x66".b)
      if info_idx
        # Find TimecodeScale (0x2AD7B1) inside or near Info
        ts_idx = head_chunk.index("\x2A\xD7\xB1".b, info_idx)
        if ts_idx && ts_idx - info_idx < 1024
          len_byte = head_chunk.getbyte(ts_idx + 3)
          if len_byte
            len = len_byte & 0x7F
            ts_bytes = head_chunk[ts_idx + 4, len]
            if ts_bytes && ts_bytes.bytesize == len
              scale = ts_bytes.unpack('C*').reduce(0) { |acc, b| (acc << 8) | b }
              timecode_scale = scale if scale && scale > 0
            end
          end
        end

        # Find Duration (0x4489) strictly inside Info element
        d_idx = head_chunk.index("\x44\x89".b, info_idx)
        if d_idx && d_idx - info_idx < 1024
          len_byte = head_chunk.getbyte(d_idx + 2)
          if len_byte
            len = len_byte & 0x7F
            dur_bytes = head_chunk[d_idx + 3, len]
            if dur_bytes && dur_bytes.bytesize == len
              val = (len == 4) ? dur_bytes.unpack1('g') : dur_bytes.unpack1('G')
              if val && val > 0.05
                sec = (val * timecode_scale) / 1_000_000_000.0
                return sec if sec > 0.05
              end
            end
          end
        end
      end
    end

    # 2. Fallback for live/streamed WebM recordings without header duration:
    # Scan backwards from tail for the last Cluster (0x1F43B675)
    tail_size = [file_size, 524288].min
    tail_chunk = File.open(path, 'rb') do |f|
      f.seek(file_size - tail_size)
      f.read(tail_size)
    end
    return nil unless tail_chunk

    last_cluster_idx = tail_chunk.rindex("\x1F\x43\xB6\x75".b)
    if last_cluster_idx
      cluster_data = tail_chunk[last_cluster_idx..-1]
      # Cluster Timecode element ID is 0xE7
      tc_idx = cluster_data.index("\xE7".b)
      if tc_idx && tc_idx + 2 < cluster_data.bytesize
        len_byte = cluster_data.getbyte(tc_idx + 1)
        len = len_byte & 0x7F
        tc_bytes = cluster_data[tc_idx + 2, len]
        if tc_bytes && tc_bytes.bytesize == len
          base_tc = tc_bytes.unpack('C*').reduce(0) { |acc, b| (acc << 8) | b }
          max_rel = 0
          offset = tc_idx + 2 + len
          while (b_idx = cluster_data.index("\xA3".b, offset))
            if b_idx + 5 <= cluster_data.bytesize
              rel_tc = cluster_data[b_idx + 3, 2].unpack1('s>')
              if rel_tc && rel_tc >= 0 && rel_tc < 30000
                max_rel = rel_tc if rel_tc > max_rel
              end
            end
            offset = b_idx + 1
          end
          total_tc = base_tc + max_rel
          return (total_tc * timecode_scale) / 1_000_000_000.0 if total_tc > 0
        end
      end
    end

    nil
  end

  def self.probe_mp4_duration(path)
    return nil unless File.file?(path)
    # Read first 1MB where moov/mvhd box typically resides
    chunk = File.binread(path, 1048576)
    return nil unless chunk && chunk.bytesize >= 32

    idx = chunk.index('mvhd'.b)
    if idx && idx >= 4
      payload_idx = idx + 4
      version = chunk.getbyte(payload_idx)
      if version == 0 && chunk.bytesize >= payload_idx + 20
        timescale = chunk[payload_idx + 12, 4].unpack1('N')
        duration  = chunk[payload_idx + 16, 4].unpack1('N')
        return duration.to_f / timescale if timescale && timescale > 0
      elsif version == 1 && chunk.bytesize >= payload_idx + 32
        timescale = chunk[payload_idx + 20, 4].unpack1('N')
        duration  = chunk[payload_idx + 24, 8].unpack1('Q>')
        return duration.to_f / timescale if timescale && timescale > 0
      end
    end

    nil
  end

  def self.decode_ebml_vint(data, offset)
    first = data.getbyte(offset)
    return [nil, 0] unless first

    mask = 0x80
    vint_len = 1
    while vint_len <= 8
      break if (first & mask) != 0
      mask >>= 1
      vint_len += 1
    end
    return [nil, 0] if vint_len > 8 || offset + vint_len > data.bytesize

    val = first & (mask - 1)
    (1...vint_len).each do |i|
      val = (val << 8) | data.getbyte(offset + i)
    end
    [val, vint_len]
  end

  def self.encode_ebml_vint(val)
    if val < 0x7F
      (0x80 | val).chr
    elsif val < 0x3FFF
      [0x4000 | val].pack('n')
    elsif val < 0x1FFFFF
      c = (0x20 | (val >> 16)).chr
      c + [(val & 0xFFFF)].pack('n')
    else
      [0x10000000 | val].pack('N')
    end
  end

  # Injects EBML Duration element (0x4489) directly into WebM/MKV Segment Info
  # to fix Chrome's duration: Infinity and broken playbar scrubbing.
  def self.inject_webm_duration!(path, dur_seconds = nil)
    return false unless path && File.file?(path)
    ext = File.extname(path).downcase
    return false unless ext == '.webm' || ext == '.mkv'

    data = File.binread(path)
    return false if data.bytesize < 100

    idx_info = data.index("\x15\x49\xA9\x66".b)
    return false unless idx_info

    old_info_len, vint_len = decode_ebml_vint(data, idx_info + 4)
    return false unless old_info_len && vint_len > 0

    info_payload = data[idx_info + 4 + vint_len, old_info_len]
    return true if info_payload && info_payload.include?("\x44\x89".b)

    dur_val = dur_seconds ? dur_seconds.to_f : probe_video_duration(path)
    return false unless dur_val && dur_val > 0.05

    timecode_scale = 1_000_000 # default 1ms
    if info_payload
      idx_tc = info_payload.index("\x2A\xD7\xB1".b)
      if idx_tc
        tc_len, tc_vint_len = decode_ebml_vint(info_payload, idx_tc + 3)
        if tc_len && tc_len > 0 && tc_len <= 8
          tc_bytes = info_payload[idx_tc + 3 + tc_vint_len, tc_len]
          val = 0
          tc_bytes.each_byte { |b| val = (val << 8) | b }
          timecode_scale = val if val > 0
        end
      end
    end

    dur_scaled = (dur_val * 1e9) / timecode_scale.to_f
    dur_elem = "\x44\x89\x88".b + [dur_scaled].pack('G')

    new_info_len = old_info_len + dur_elem.bytesize
    enc_new_vint = encode_ebml_vint(new_info_len)

    insert_pos = idx_info + 4 + vint_len + old_info_len
    updated_data = data[0...(idx_info + 4)] +
                   enc_new_vint +
                   data[(idx_info + 4 + vint_len)...insert_pos] +
                   dur_elem +
                   data[insert_pos..-1]

      temp_path = "#{path}.tmp_dur_#{Process.pid}"
      File.binwrite(temp_path, updated_data)
      File.rename(temp_path, path)
      true
    rescue StandardError
      File.delete(temp_path) if temp_path && File.file?(temp_path)
      false
    end

  def self.step_info(id)
    path = path_for(id)
    return nil unless path && File.file?(path)

    if VIDEO_EXTS.any? { |e| path.end_with?(e) }
      info = video_info(id)
      return info.is_a?(Hash) ? info.merge(type: 'video') : info
    end

    size_bytes = File.size(path)
    meta_file = File.join(File.dirname(path), "#{id}.json")
    meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
    meta = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
    meta = {} unless meta.is_a?(Hash)

    if path.end_with?(FC_EXT)
      fc_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
      fc_set  = fc_data.is_a?(Hash) ? (fc_data['set'].is_a?(Hash) ? fc_data['set'] : fc_data) : {}
      cards   = fc_set.is_a?(Hash) && fc_set['cards'].is_a?(Array) ? fc_set['cards'] : []
      set_name = fc_set.is_a?(Hash) && fc_set['meta'].is_a?(Hash) ? fc_set['meta']['name'].to_s.strip : ''
      return {
        id: id,
        type: 'flashcards',
        title: meta['title'] || (!set_name.empty? ? set_name : id),
        set_name: !set_name.empty? ? set_name : (meta['title'] || id),
        filename: File.basename(path),
        size_bytes: size_bytes,
        size_label: format_bytes(size_bytes),
        cards_count: cards.size,
        modified_at: File.mtime(path).iso8601
      }
    end

    if path.end_with?(WB_EXT)
      wb_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
      wb_data = {} unless wb_data.is_a?(Hash)
      wb_cfg = wb_data['config'].is_a?(Hash) ? wb_data['config'] : {}
      wb_title = wb_data['title'].to_s.strip
      return {
        id: id,
        type: 'whiteboard',
        title: meta['title'] || (!wb_title.empty? ? wb_title : id),
        filename: File.basename(path),
        size_bytes: size_bytes,
        size_label: format_bytes(size_bytes),
        board_style: wb_cfg['boardStyle'] || 'slate',
        layout: wb_cfg['layout'] || 'tala',
        voice: wb_cfg['voice'] || 'en-US-AndrewNeural',
        modified_at: File.mtime(path).iso8601
      }
    end

    if path.end_with?('.md')
      content = File.read(path, encoding: 'UTF-8')
      lines = content.lines.size
      words = content.scan(/\S+/).size
      chars = content.length
      read_minutes = [(words / 200.0).ceil, 1].max
      images_count = content.scan(/!\[[^\]]*\]\([^)]+\)/).size
      headings_count = content.scan(/^\s*\#{1,6}\s+/).size

      return {
        id: id,
        type: 'markdown',
        title: meta['title'] || id,
        filename: File.basename(path),
        size_bytes: size_bytes,
        size_label: format_bytes(size_bytes),
        lines: lines,
        words: words,
        chars: chars,
        read_time_label: words.zero? ? '0 min' : "#{read_minutes} min read",
        headings_count: headings_count,
        images_count: images_count,
        modified_at: File.mtime(path).iso8601
      }
    end

    # Terminal cast (.cast / asciicast v1, v2, v3)
    header = {}
    events_count = 0
    last_time = 0.0
    summed_time = 0.0
    cast_ver = nil
    File.foreach(path, encoding: 'UTF-8', invalid: :replace, undef: :replace).with_index do |line, idx|
      stripped = line.strip
      next if stripped.empty? || stripped.start_with?('#')
      if idx == 0
        parsed_hdr = (JSON.parse(stripped) rescue {})
        header = parsed_hdr if parsed_hdr.is_a?(Hash)
        cast_ver = header['version'].to_i
      else
        arr = (JSON.parse(stripped) rescue nil)
        if arr.is_a?(Array) && arr[0].is_a?(Numeric)
          events_count += 1
          val = arr[0].to_f
          last_time = val
          summed_time += val if val > 0
        end
      end
    end

    computed_dur = if cast_ver == 3
                     summed_time
                   elsif cast_ver == 1 && header['stdout'].is_a?(Array)
                     events_count = header['stdout'].length
                     header['duration'].to_f > 0 ? header['duration'].to_f : header['stdout'].sum { |ev| ev.is_a?(Array) && ev[0].is_a?(Numeric) ? ev[0].to_f : 0.0 }
                   else
                     last_time
                   end

    dur = meta['duration'].to_f
    dur = computed_dur if dur <= 0 && computed_dur > 0
    env = header['env'].is_a?(Hash) ? header['env'] : {}

    {
      id: id,
      type: 'cast',
      title: meta['title'] || header['title'] || id,
      filename: File.basename(path),
      size_bytes: size_bytes,
      size_label: format_bytes(size_bytes),
      cast_version: header['version'],
      cols: header.dig('term', 'cols') || header['width'],
      rows: header.dig('term', 'rows') || header['height'],
      events_count: events_count,
      duration: dur > 0 ? dur.round(2) : nil,
      duration_label: dur > 0 ? duration_label(dur) : 'Unknown',
      shell: env['SHELL'],
      term: header.dig('term', 'type') || env['TERM'],
      recorded_at: header['timestamp'] ? Time.at(header['timestamp'].to_i).utc.iso8601 : nil,
      modified_at: File.mtime(path).iso8601
    }
  rescue StandardError => e
    { id: id, error: e.message }
  end

  def self.video_info(id)
    path = path_for(id)
    return nil unless path && File.file?(path)
    return nil unless VIDEO_EXTS.any? { |e| path.end_with?(e) }

    size_bytes = File.size(path)
    ext = File.extname(path).delete('.').downcase
    meta_file = File.join(File.dirname(path), "#{id}.json")
    meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
    meta = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
    meta = {} unless meta.is_a?(Hash)

    parsed = if ext == 'webm' || ext == 'mkv'
               parse_webm_info(path, size_bytes)
             elsif ext == 'mp4' || ext == 'm4v' || ext == 'mov'
               parse_mp4_info(path)
             else
               {}
             end

    dur = meta['duration'].to_f
    dur = parsed[:duration].to_f if dur <= 0 && parsed[:duration].to_f > 0
    bitrate_kbps = (dur > 0 && size_bytes > 0) ? ((size_bytes * 8.0) / dur / 1000.0).round : nil

    vcodec = parsed[:video_codec]
    hw_note = case vcodec
              when 'AV1'
                'AV1 requires 11th Gen+ Intel (Tiger Lake / Alder Lake) or newer GPU for hardware decode; older GPUs (e.g. Comet Lake) use CPU Dav1dVideoDecoder.'
              when 'VP9', 'VP8', 'H.264'
                "#{vcodec} supports VaapiVideoDecoder hardware decode on Intel Gen 9+ / Comet Lake+ GPUs."
              else
                nil
              end

    {
      id: id,
      title: meta['title'] || id,
      filename: File.basename(path),
      container: ext.upcase,
      size_bytes: size_bytes,
      size_label: format_bytes(size_bytes),
      duration: dur > 0 ? dur.round(2) : nil,
      duration_label: dur > 0 ? duration_label(dur) : 'Unknown',
      bitrate_kbps: bitrate_kbps,
      video_codec: vcodec,
      video_codec_id: parsed[:video_codec_id],
      width: parsed[:width],
      height: parsed[:height],
      fps: parsed[:fps],
      audio_codec: parsed[:audio_codec],
      audio_codec_id: parsed[:audio_codec_id],
      audio_channels: parsed[:audio_channels],
      audio_sample_rate: parsed[:audio_sample_rate],
      has_cues: parsed[:has_cues],
      muxing_app: parsed[:muxing_app],
      writing_app: parsed[:writing_app],
      modified_at: File.mtime(path).iso8601,
      hw_decode_note: hw_note
    }
  rescue StandardError => e
    { id: id, error: e.message }
  end

  def self.format_bytes(bytes)
    b = bytes.to_f
    return '0 B' if b <= 0
    units = %w[B KB MB GB TB]
    idx = 0
    while b >= 1024.0 && idx < units.length - 1
      b /= 1024.0
      idx += 1
    end
    idx == 0 ? "#{b.to_i} B" : format('%.2f %s', b, units[idx])
  end

  def self.ebml_uint(bytes)
    val = 0
    bytes.each_byte { |b| val = (val << 8) | b }
    val
  end

  def self.ebml_float(bytes)
    return bytes.unpack1('g') if bytes.bytesize == 4
    return bytes.unpack1('G') if bytes.bytesize == 8
    nil
  end

  def self.friendly_codec_name(codec_id)
    case codec_id.to_s
    when 'V_VP9', 'vp09' then 'VP9'
    when 'V_VP8', 'vp08' then 'VP8'
    when 'V_AV1', 'av01' then 'AV1'
    when 'V_MPEG4/ISO/AVC', 'avc1', 'avc3' then 'H.264'
    when 'V_MPEGH/ISO/HEVC', 'hev1', 'hvc1' then 'H.265 (HEVC)'
    when 'A_OPUS', 'Opus' then 'Opus'
    when 'A_VORBIS' then 'Vorbis'
    when 'A_AAC', 'A_AAC/MPEG4/LC', 'mp4a' then 'AAC'
    else codec_id.to_s
    end
  end

  # Reads EBML element ID (raw bytes 1..4) and data size at offset.
  def self.read_ebml_elem_header(buf, pos)
    return nil if pos >= buf.bytesize
    b0 = buf.getbyte(pos)
    return nil if b0.nil? || b0 == 0
    id_len = 1
    mask = 0x80
    while (b0 & mask) == 0 && id_len < 4
      mask >>= 1
      id_len += 1
    end
    return nil if pos + id_len > buf.bytesize
    elem_id = ebml_uint(buf.byteslice(pos, id_len))
    size, size_len = decode_ebml_vint(buf, pos + id_len)
    return nil unless size && size_len > 0
    [elem_id, pos + id_len + size_len, size]
  end

  def self.each_ebml_child(buf, start_pos, end_pos)
    pos = start_pos
    while pos < end_pos
      hdr = read_ebml_elem_header(buf, pos)
      break unless hdr
      elem_id, data_pos, size = hdr
      # Handle unknown-size master elements (0x01FFFFFFFFFFFFFF etc.) gracefully
      data_end = (size >= 0x0FFF_FFFF) ? end_pos : [data_pos + size, end_pos].min
      yield(elem_id, data_pos, data_end)
      break if data_end <= pos
      pos = data_end
    end
  end

  def self.parse_webm_info(path, size_bytes)
    head = File.binread(path, 262_144) || ''.b
    info = { has_cues: false }

    # Walk top-level EBML elements to find Segment (0x18538067)
    seg_start = nil
    seg_end = head.bytesize
    each_ebml_child(head, 0, head.bytesize) do |eid, dstart, dend|
      if eid == 0x18538067
        seg_start = dstart
        seg_end = dend
        break
      end
    end
    return info unless seg_start

    # Walk direct children of Segment (Info, Tracks, Cues, SeekHead, stopping at first Cluster)
    each_ebml_child(head, seg_start, seg_end) do |eid, dstart, dend|
      case eid
      when 0x114D9B74 # SeekHead — check if Cues (0x1C53BB6B) is indexed
        payload = head.byteslice(dstart, dend - dstart)
        info[:has_cues] = true if payload&.include?("\x1C\x53\xBB\x6B".b)
      when 0x1C53BB6B # Cues
        info[:has_cues] = true
      when 0x1549A966 # Segment Info
        timecode_scale = 1_000_000
        raw_duration = nil
        each_ebml_child(head, dstart, dend) do |ieid, idstart, idend|
          payload = head.byteslice(idstart, idend - idstart)
          case ieid
          when 0x2AD7B1 then v = ebml_uint(payload); timecode_scale = v if v > 0
          when 0x4489   then raw_duration = ebml_float(payload)
          when 0x4D80   then info[:muxing_app] = payload.encode('UTF-8', invalid: :replace, undef: :replace, replace: '').strip
          when 0x5741   then info[:writing_app] = payload.encode('UTF-8', invalid: :replace, undef: :replace, replace: '').strip
          end
        end
        if raw_duration && raw_duration > 0
          info[:duration] = (raw_duration * timecode_scale) / 1e9
        end
      when 0x1654AE6B # Tracks
        each_ebml_child(head, dstart, dend) do |teid_outer, tdstart_outer, tdend_outer|
          next unless teid_outer == 0xAE # TrackEntry
          track_type = nil
          codec_id = nil
          default_dur = nil
          vw = nil
          vh = nil
          ach = nil
          asr = nil
          each_ebml_child(head, tdstart_outer, tdend_outer) do |teid, tdstart, tdend|
            payload = head.byteslice(tdstart, tdend - tdstart)
            case teid
            when 0x83     then track_type = ebml_uint(payload)
            when 0x86     then codec_id = payload.encode('UTF-8', invalid: :replace, undef: :replace, replace: '').delete("\x00").strip
            when 0x23E383 then default_dur = ebml_uint(payload)
            when 0xE0
              each_ebml_child(head, tdstart, tdend) do |vid, vstart, vend|
                vp = head.byteslice(vstart, vend - vstart)
                vw = ebml_uint(vp) if vid == 0xB0
                vh = ebml_uint(vp) if vid == 0xBA
              end
            when 0xE1
              each_ebml_child(head, tdstart, tdend) do |aid, astart, aend|
                ap = head.byteslice(astart, aend - astart)
                asr = ebml_float(ap)&.round if aid == 0xB5
                ach = ebml_uint(ap) if aid == 0x9F
              end
            end
          end

          if track_type == 1 && !info[:video_codec]
            info[:video_codec_id] = codec_id
            info[:video_codec] = friendly_codec_name(codec_id)
            info[:width] = vw if vw && vw > 0
            info[:height] = vh if vh && vh > 0
            info[:fps] = (1_000_000_000.0 / default_dur).round(2) if default_dur && default_dur > 0
          elsif track_type == 2 && !info[:audio_codec]
            info[:audio_codec_id] = codec_id
            info[:audio_codec] = friendly_codec_name(codec_id)
            info[:audio_channels] = ach if ach && ach > 0
            info[:audio_sample_rate] = asr if asr && asr > 0
          end
        end
      when 0x1F43B675 # Cluster — header section is done
        break
      end
    end

    if !info[:has_cues] && size_bytes > 262_144
      File.open(path, 'rb') do |f|
        f.seek([size_bytes - 262_144, 0].max)
        tail = f.read(262_144) || ''.b
        info[:has_cues] = tail.include?("\x1C\x53\xBB\x6B".b)
      end
    end

    info
  end

  def self.parse_mp4_info(path)
    head = File.binread(path, 262_144) || ''.b
    info = {}
    %w[av01 vp09 avc1 hvc1 hev1].each do |fourcc|
      if head.include?(fourcc.b)
        info[:video_codec_id] = fourcc
        info[:video_codec] = friendly_codec_name(fourcc)
        break
      end
    end
    %w[mp4a Opus].each do |fourcc|
      if head.include?(fourcc.b)
        info[:audio_codec_id] = fourcc
        info[:audio_codec] = friendly_codec_name(fourcc)
        break
      end
    end
    info
  end

  def self.update_duration(id, duration)
    path = path_for(id)
    return false unless path && File.file?(path)
    dur = duration.to_f
    return false if dur <= 0

    if path.end_with?(MD_EXT)
      return false
    elsif VIDEO_EXTS.any? { |e| path.end_with?(e) }
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      meta = {}
      if File.file?(meta_file)
        meta = JSON.parse(File.read(meta_file)) rescue {}
      end
      meta = {} unless meta.is_a?(Hash)
      meta['duration'] = dur
      meta['title'] ||= 'Browser Recording'
      meta['type'] ||= 'video'
      meta['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta))
      inject_webm_duration!(path, dur)
      return true
    end
    false
  rescue StandardError
    false
  end

  # --- View formatting -------------------------------------------------------

  def self.duration_label(seconds)
    total = seconds.to_f
    return '0s' if total <= 0
    return format('%.1fs', total) if total < 60

    minutes, secs = total.divmod(60)
    return format('%dm %02ds', minutes, secs) if minutes < 60

    hours, minutes = minutes.divmod(60)
    format('%dh %02dm', hours, minutes)
  end

  def self.size_label(bytes)
    b = bytes.to_i
    return '0 B' if b <= 0
    return "#{b} B" if b < 1024

    units = %w[KB MB GB TB]
    value = b.to_f / 1024
    unit  = 0
    while value >= 1024 && unit < units.length - 1
      value /= 1024
      unit  += 1
    end
    format('%.1f %s', value, units[unit])
  end


  def self.set_title(id, title)
    update_meta(id, title: title)
  end

  # Updates the title in the JSON header of the .cast file or heading of .md file
  def self.update_meta(id, title:)
    path = path_for(id)
    return false unless path

    if path.end_with?(FC_EXT)
      id_clean = File.basename(path, FC_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      clean_title = title.to_s.strip
      clean_title = 'Flashcards' if clean_title.empty?
      meta_data['title'] = clean_title
      meta_data['type'] ||= 'flashcards'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      begin
        fc_data = JSON.parse(File.read(path, encoding: 'UTF-8'))
        if fc_data.is_a?(Hash)
          fc_set = fc_data['set'].is_a?(Hash) ? fc_data['set'] : fc_data
          if fc_set.is_a?(Hash) && fc_set['meta'].is_a?(Hash)
            fc_set['meta']['name'] = clean_title
            File.write(path, JSON.pretty_generate(fc_data))
          end
        end
      rescue StandardError
      end
      RecordingGitService.commit("Update flashcards '#{id}' title to '#{clean_title}'", files: [meta_file, path]) rescue nil
      return true
    end

    if path.end_with?(WB_EXT)
      id_clean = File.basename(path, WB_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
      meta_data = {} unless meta_data.is_a?(Hash)
      clean_title = title.to_s.strip
      clean_title = 'Whiteboard Animation' if clean_title.empty?
      meta_data['title'] = clean_title
      meta_data['type'] ||= 'whiteboard'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      begin
        wb_data = JSON.parse(File.read(path, encoding: 'UTF-8'))
        if wb_data.is_a?(Hash)
          wb_data['title'] = clean_title
          wb_data['updated_at'] = Time.now.to_i
          File.write(path, JSON.pretty_generate(wb_data), encoding: 'UTF-8')
        end
      rescue StandardError
      end
      RecordingGitService.commit("Update whiteboard '#{id}' title to '#{clean_title}'", files: [meta_file, path]) rescue nil
      return true
    end

    if path.end_with?(MD_EXT)
      id_clean = File.basename(path, MD_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      clean_title = title.to_s.strip
      clean_title = 'Step Note' if clean_title.empty?
      meta_data['title'] = clean_title
      meta_data['type'] ||= 'markdown'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update note '#{id}' title to '#{clean_title}'", files: [meta_file]) rescue nil
      return true
    end

    if VIDEO_EXTS.any? { |e| path.end_with?(e) }
      ext = File.extname(path)
      id_clean = File.basename(path, ext)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      clean_title = title.to_s.strip
      meta_data['title'] = clean_title.empty? ? 'Browser Recording' : clean_title
      meta_data['type'] ||= 'video'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      return true
    end

    lines = File.readlines(path)
    return false if lines.empty?

    header = begin
      JSON.parse(lines[0])
    rescue StandardError
      nil
    end
    return false unless header.is_a?(Hash)

    header['title'] = title.to_s
    lines[0] = JSON.generate(header) + "\n"

    File.write(path, lines.join)
    RecordingGitService.commit("Update recording '#{id}' title to '#{title}'", files: [path]) rescue nil
    true
  rescue StandardError
    false
  end

  def self.rename_recording(old_id, new_title, walkthrough: nil)
    return { ok: false, error: 'Invalid ID' } unless valid_id?(old_id)

    clean_title = new_title.to_s.strip
    return { ok: false, error: 'Title cannot be empty' } if clean_title.empty?

    # Check if old_id is a folder in any walkthrough set
    wks = load_walkthroughs rescue {}
    wks.each do |w_slug, entry|
      next unless walkthrough.to_s.strip.empty? || walkthrough.to_s == w_slug
      folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
      if folders.key?(old_id)
        folders[old_id]['title'] = clean_title
        save_walkthrough(w_slug, entry)
        RecordingGitService.commit("Rename folder '#{old_id}' to '#{clean_title}'", files: [File.join(walkthrough_dir(w_slug), MANIFEST)], slug: w_slug) rescue nil
        return { ok: true, old_id: old_id, id: old_id, title: clean_title }
      end
    end

    old_path = path_for(old_id)
    return { ok: false, error: 'Recording not found' } unless old_path && File.file?(old_path)

    # Resolve target walkthrough slug
    slug = walkthrough.to_s.strip
    if slug.empty?
      wks.each do |w_slug, entry|
        r_ids = Array(entry['recording_ids']).map(&:to_s)
        u_ids = Array(entry['unintegrated_ids']).map(&:to_s)
        f_ids = entry['folders'].is_a?(Hash) ? entry['folders'].values.flat_map { |f| Array(f['recording_ids']).map(&:to_s) } : []
        if r_ids.include?(old_id) || u_ids.include?(old_id) || f_ids.include?(old_id)
          slug = w_slug
          break
        end
      end
    end

    ext = if old_path.end_with?(FC_EXT)
            FC_EXT
          elsif old_path.end_with?(WB_EXT)
            WB_EXT
          else
            File.extname(old_path).downcase
          end
    t_slug = title_slug(clean_title)

    new_base_prefix = if ext == MD_EXT
                        t_slug.start_with?('md_') ? t_slug : "md_#{t_slug}"
                      elsif ext == FC_EXT
                        t_slug.start_with?('fc_') ? t_slug : "fc_#{t_slug}"
                      elsif ext == WB_EXT
                        t_slug.start_with?('wb_') ? t_slug : "wb_#{t_slug}"
                      elsif VIDEO_EXTS.include?(ext)
                        t_slug.start_with?('vid_') ? t_slug : "vid_#{t_slug}"
                      elsif ext == EXT
                        t_slug.start_with?('cast_') ? t_slug : "cast_#{t_slug}"
                      else
                        t_slug
                      end

    dir = File.dirname(old_path)
    new_id = if new_base_prefix == old_id
               old_id
             else
               unique_step_id(new_base_prefix, walkthrough: slug)
             end

    # 1. Update title in metadata sidecar or cast header
    update_meta(old_id, title: clean_title)

    new_path = nil
    if new_id != old_id
      new_path = File.join(dir, "#{new_id}#{ext}")
      old_meta = File.join(dir, "#{old_id}.json")
      new_meta = File.join(dir, "#{new_id}.json")

      # Rename media file
      File.rename(old_path, new_path) if File.exist?(old_path)

      # Rename sidecar JSON if present
      File.rename(old_meta, new_meta) if File.exist?(old_meta)

      # 2. Update walkthrough manifests (_walkthrough.json)
      modified_manifests = []
      wks = load_walkthroughs rescue {}
      wks.each do |w_slug, entry|
        changed = false
        if entry['recording_ids'].is_a?(Array) && entry['recording_ids'].include?(old_id)
          entry['recording_ids'] = entry['recording_ids'].map { |x| x == old_id ? new_id : x }
          changed = true
        end
        if entry['unintegrated_ids'].is_a?(Array) && entry['unintegrated_ids'].include?(old_id)
          entry['unintegrated_ids'] = entry['unintegrated_ids'].map { |x| x == old_id ? new_id : x }
          changed = true
        end
        if entry['folders'].is_a?(Hash)
          entry['folders'].each_value do |fdata|
            next unless fdata.is_a?(Hash) && fdata['recording_ids'].is_a?(Array) && fdata['recording_ids'].include?(old_id)
            fdata['recording_ids'] = fdata['recording_ids'].map { |x| x == old_id ? new_id : x }
            changed = true
          end
        end
        if changed
          save_walkthrough(w_slug, entry)
          modified_manifests << File.join(walkthrough_dir(w_slug), MANIFEST)
        end
      end

      # 3. Update references in Markdown files within the walkthrough directory: #step-old_id -> #step-new_id
      Dir.glob(File.join(dir, "*#{MD_EXT}")).each do |md_file|
        next unless File.file?(md_file)
        content = File.read(md_file, encoding: 'UTF-8') rescue nil
        next unless content && content.include?("#step-#{old_id}")
        updated = content.gsub("#step-#{old_id}", "#step-#{new_id}")
        File.write(md_file, updated, encoding: 'UTF-8')
      end

      # 4. Git commit
      files_to_commit = [old_path, new_path]
      files_to_commit << old_meta if File.exist?(old_meta)
      files_to_commit << new_meta if File.exist?(new_meta)
      files_to_commit += modified_manifests
      RecordingGitService.commit("Rename recording '#{old_id}' to '#{new_id}' (#{clean_title})", files: files_to_commit.uniq, slug: slug) rescue nil
      record_rename(old_id, new_id)
    end

    { ok: true, old_id: old_id, id: new_id, title: clean_title, path: (new_path || old_path) }
  rescue StandardError => e
    { ok: false, error: e.message }
  end

  def self.update_status(id, status, walkthrough: nil)
    clean_status = status.to_s.strip.downcase.tr(' ', '_')
    clean_status = 'none' unless %w[done open in_progress none].include?(clean_status)

    id_str = id.to_s
    target_wk = walkthrough.to_s.strip
    wks = load_walkthroughs
    wks.each do |slug, entry|
      next unless target_wk.empty? || target_wk == slug
      folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
      next unless folders.key?(id_str)
      fdata = folders[id_str]
      if clean_status == 'none'
        fdata.delete('status')
      else
        fdata['status'] = clean_status
      end
      save_walkthrough(slug, entry)
      RecordingGitService.commit("Update folder '#{id_str}' status to '#{clean_status}'", files: [File.join(walkthrough_dir(slug), MANIFEST)], slug: slug) rescue nil
      return true
    end

    path = path_for(id)
    return false unless path

    if path.end_with?(FC_EXT)
      id_clean = File.basename(path, FC_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      if clean_status == 'none'
        meta_data.delete('status')
      else
        meta_data['status'] = clean_status
      end
      meta_data['type'] ||= 'flashcards'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update flashcards '#{id}' status to '#{clean_status}'", files: [meta_file]) rescue nil
      return true
    end

    if path.end_with?(WB_EXT)
      id_clean = File.basename(path, WB_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
      meta_data = {} unless meta_data.is_a?(Hash)
      if clean_status == 'none'
        meta_data.delete('status')
      else
        meta_data['status'] = clean_status
      end
      meta_data['type'] ||= 'whiteboard'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update whiteboard '#{id}' status to '#{clean_status}'", files: [meta_file]) rescue nil
      return true
    end

    if path.end_with?(MD_EXT)
      id_clean = File.basename(path, MD_EXT)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      if clean_status == 'none'
        meta_data.delete('status')
      else
        meta_data['status'] = clean_status
      end
      meta_data['type'] ||= 'markdown'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update note '#{id}' status to '#{clean_status}'", files: [meta_file]) rescue nil
      return true
    end

    if VIDEO_EXTS.any? { |e| path.end_with?(e) }
      ext = File.extname(path)
      id_clean = File.basename(path, ext)
      dir = File.dirname(path)
      meta_file = File.join(dir, "#{id_clean}.json")
      meta_data = {}
      if File.file?(meta_file)
        begin
          meta_data = JSON.parse(File.read(meta_file))
        rescue StandardError
          meta_data = {}
        end
      end
      meta_data = {} unless meta_data.is_a?(Hash)
      if clean_status == 'none'
        meta_data.delete('status')
      else
        meta_data['status'] = clean_status
      end
      meta_data['type'] ||= 'video'
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update video '#{id}' status to '#{clean_status}'", files: [meta_file]) rescue nil
      return true
    end

    lines = File.readlines(path)
    return false if lines.empty?

    header = begin
      JSON.parse(lines[0])
    rescue StandardError
      nil
    end
    return false unless header.is_a?(Hash)

    if clean_status == 'none'
      header.delete('status')
      header['ctlabs'].delete('status') if header['ctlabs'].is_a?(Hash)
    else
      header['status'] = clean_status
      if header['ctlabs'].is_a?(Hash)
        header['ctlabs']['status'] = clean_status
      end
    end
    lines[0] = JSON.generate(header) + "\n"

    File.write(path, lines.join)
    RecordingGitService.commit("Update recording '#{id}' status to '#{clean_status}'", files: [path]) rescue nil
    true
  rescue StandardError
    false
  end

  def self.normalize_tags(raw_tags)
    arr = case raw_tags
          when Array then raw_tags
          when String then raw_tags.split(',')
          else Array(raw_tags)
          end
    arr.map { |t| t.to_s.strip.downcase.gsub(/\s+/, '-') }
       .reject(&:empty?)
       .uniq
  end

  def self.update_tags(id, raw_tags, walkthrough: nil)
    clean_tags = normalize_tags(raw_tags)
    id_str = id.to_s
    target_wk = walkthrough.to_s.strip

    wks = load_walkthroughs
    wks.each do |slug, entry|
      next unless target_wk.empty? || target_wk == slug
      folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
      next unless folders.key?(id_str)
      fdata = folders[id_str]
      if clean_tags.empty?
        fdata.delete('tags')
      else
        fdata['tags'] = clean_tags
      end
      save_walkthrough(slug, entry)
      RecordingGitService.commit("Update folder '#{id_str}' tags", files: [File.join(walkthrough_dir(slug), MANIFEST)], slug: slug) rescue nil
      return clean_tags
    end

    path = path_for(id)
    return nil unless path

    sidecar_type = if path.end_with?(FC_EXT)
                     'flashcards'
                   elsif path.end_with?(WB_EXT)
                     'whiteboard'
                   elsif path.end_with?(MD_EXT)
                     'markdown'
                   elsif VIDEO_EXTS.any? { |e| path.end_with?(e) }
                     'video'
                   end

    if sidecar_type
      id_clean = step_id_from_path(path)
      meta_file = File.join(File.dirname(path), "#{id_clean}.json")
      meta_data = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
      meta_data = {} unless meta_data.is_a?(Hash)
      if clean_tags.empty?
        meta_data.delete('tags')
      else
        meta_data['tags'] = clean_tags
      end
      meta_data['type'] ||= sidecar_type
      meta_data['created_at'] ||= File.mtime(path).to_i
      File.write(meta_file, JSON.pretty_generate(meta_data))
      RecordingGitService.commit("Update #{sidecar_type} '#{id}' tags", files: [meta_file]) rescue nil
      return clean_tags
    end

    lines = File.readlines(path)
    return nil if lines.empty?

    header = (JSON.parse(lines[0]) rescue nil)
    return nil unless header.is_a?(Hash)

    if clean_tags.empty?
      header.delete('tags')
      header['ctlabs'].delete('tags') if header['ctlabs'].is_a?(Hash)
    else
      header['tags'] = clean_tags
      header['ctlabs']['tags'] = clean_tags if header['ctlabs'].is_a?(Hash)
    end
    lines[0] = JSON.generate(header) + "\n"
    File.write(path, lines.join)
    RecordingGitService.commit("Update recording '#{id}' tags", files: [path]) rescue nil
    clean_tags
  rescue StandardError
    nil
  end

  def self.strip_ansi_for_search(text)
    text.to_s
        .encode('UTF-8', invalid: :replace, undef: :replace, replace: ' ')
        .gsub(/\e\][^\a\e]*(?:\a|\e\\)/, ' ')
        .gsub(/\e\[[0-9;?]*[ -\/]*[@-~]/, ' ')
        .gsub(/\e[@-Z\\-_]/, ' ')
        .gsub(/[\r\x00-\x08\x0b\x0c\x0e-\x1f]/, ' ')
        .gsub(/[ \t]+/, ' ')
  end

  def self.build_search_snippet(text, tokens, max_len: 160)
    clean = text.to_s.encode('UTF-8', invalid: :replace, undef: :replace, replace: ' ').gsub(/\s+/, ' ').strip
    return nil if clean.empty?

    lower = clean.downcase
    match_idx = nil
    Array(tokens).each do |tok|
      idx = lower.index(tok)
      if idx && (match_idx.nil? || idx < match_idx)
        match_idx = idx
      end
    end
    return nil unless match_idx

    start_idx = [match_idx - 50, 0].max
    snippet = clean[start_idx, max_len].to_s.strip
    snippet = "...#{snippet}" if start_idx > 0
    snippet = "#{snippet}..." if (start_idx + max_len) < clean.length
    snippet
  end

  def self.extract_step_search_sections(item)
    path = item[:path].to_s
    sections = []
    extra_meta = []

    if !path.empty? && File.file?(path)
      id = item[:id].to_s
      meta_file = File.join(File.dirname(path), "#{id}.json")
      meta_file = File.join(dir, "#{id}.json") unless File.file?(meta_file)
      if File.file?(meta_file)
        m = (JSON.parse(File.read(meta_file, encoding: 'UTF-8')) rescue nil)
        if m.is_a?(Hash)
          %w[description notes author command lab].each do |k|
            v = m[k].to_s.strip
            extra_meta << v unless v.empty?
          end
        end
      end
    end

    case item[:type]
    when :markdown
      if !path.empty? && File.file?(path)
        content = (File.read(path, 524_288, encoding: 'UTF-8') rescue '').to_s
        sections << ['Content', content] unless content.empty?
      end
    when :flashcards
      if !path.empty? && File.file?(path)
        fc_data = (JSON.parse(File.read(path, 524_288, encoding: 'UTF-8')) rescue {})
        fc_set  = fc_data.is_a?(Hash) ? (fc_data['set'].is_a?(Hash) ? fc_data['set'] : fc_data) : {}
        if fc_set.is_a?(Hash)
          fc_meta = fc_set['meta'].is_a?(Hash) ? fc_set['meta'] : {}
          extra_meta << fc_meta['name'].to_s unless fc_meta['name'].to_s.strip.empty?
          extra_meta << fc_meta['description'].to_s unless fc_meta['description'].to_s.strip.empty?
          cards_text = Array(fc_set['cards']).filter_map do |c|
            next unless c.is_a?(Hash)
            parts = [c['question'], c['answer'], c['info']].map { |v| v.to_s.strip }.reject(&:empty?)
            parts.join(' — ') unless parts.empty?
          end.join("\n")
          sections << ['Flashcards', cards_text] unless cards_text.empty?
        end
      end
    when :whiteboard
      if !path.empty? && File.file?(path)
        wb_data = (JSON.parse(File.read(path, 524_288, encoding: 'UTF-8')) rescue {})
        if wb_data.is_a?(Hash)
          wb_src = wb_data['source'].to_s
          sections << ['Whiteboard', wb_src] unless wb_src.strip.empty?
        end
      end
      wb_anns = Array(item[:annotations]).filter_map do |a|
        next unless a.is_a?(Hash)
        parts = %w[title body text label note stepTitle].map { |k| a[k].to_s.strip }.reject(&:empty?)
        parts.join(' — ') unless parts.empty?
      end.join("\n")
      sections << ['Annotations', wb_anns] unless wb_anns.empty?
    when :video
      anns = Array(item[:annotations]).filter_map do |a|
        next unless a.is_a?(Hash)
        parts = %w[title body text label note stepTitle].map { |k| a[k].to_s.strip }.reject(&:empty?)
        parts.join(' — ') unless parts.empty?
      end.join("\n")
      sections << ['Annotations', anns] unless anns.empty?
    when :cast
      if !path.empty? && File.file?(path)
        chunks = []
        bytes_read = 0
        max_bytes = 2 * 1024 * 1024
        File.foreach(path, encoding: 'UTF-8').with_index do |line, idx|
          bytes_read += line.bytesize
          break if bytes_read > max_bytes
          stripped = line.strip
          next if stripped.empty?
          parsed = (JSON.parse(stripped) rescue nil)
          if idx == 0 && parsed.is_a?(Hash)
            extra_meta << parsed['title'].to_s unless parsed['title'].to_s.strip.empty?
            if parsed['ctlabs'].is_a?(Hash)
              parsed['ctlabs'].each_value { |v| extra_meta << v.to_s unless v.nil? }
            end
            if parsed['env'].is_a?(Hash)
              parsed['env'].each_value { |v| extra_meta << v.to_s unless v.nil? }
            end
            if parsed['stdout'].is_a?(Array)
              parsed['stdout'].each do |ev|
                chunks << ev[1].to_s if ev.is_a?(Array) && ev.size >= 2
              end
            end
          elsif parsed.is_a?(Array) && parsed.size >= 3 && parsed[1].to_s == 'o'
            chunks << parsed[2].to_s
          end
        end
        term_text = strip_ansi_for_search(chunks.join)
        sections << ['Terminal', term_text] unless term_text.strip.empty?
      end
      cast_anns = Array(item[:annotations]).filter_map do |a|
        next unless a.is_a?(Hash)
        parts = %w[title body text label note stepTitle].map { |k| a[k].to_s.strip }.reject(&:empty?)
        parts.join(' — ') unless parts.empty?
      end.join("\n")
      sections << ['Annotations', cast_anns] unless cast_anns.empty?
    end

    sections << ['Metadata', extra_meta.join(' ')] unless extra_meta.empty?
    sections
  end

  def self.search_notebooks(query: '', tags: [])
    raw_q = query.to_s.strip.downcase
    filter_tags = normalize_tags(tags)
    tokens = []
    unless raw_q.empty?
      raw_q.split(/\s+/).each do |part|
        next if part.empty?
        if part.start_with?('#') && part.length > 1
          tg = normalize_tags([part[1..]]).first
          filter_tags << tg if tg && !filter_tags.include?(tg)
        else
          tokens << part
        end
      end
    end

    wks = load_walkthroughs
    results = []
    tag_counts = Hash.new(0)

    wks.each do |slug, entry|
      wk_name = entry['name'].to_s.strip
      wk_name = slug if wk_name.empty?
      doc_type = normalize_doc_type(entry['doc_type'])
      doc_label = doc_type_label(doc_type)
      items = resolve_entry_items(slug, entry, Array(entry['recording_ids']).map(&:to_s))
      other_items = resolve_entry_items(slug, entry, Array(entry['unintegrated_ids']).map(&:to_s))

      flat_items = []
      items.each_with_index do |item, idx|
        step_num = (idx + 1).to_s
        if item[:type] == :folder
          flat_items << [item, step_num, nil, false]
          Array(item[:children]).each_with_index do |child, cidx|
            flat_items << [child, "#{step_num}.#{cidx + 1}", item[:title], false]
          end
        else
          flat_items << [item, step_num, nil, false]
        end
      end
      other_items.each do |item|
        if item[:type] == :folder
          flat_items << [item, 'Note', nil, true]
          Array(item[:children]).each do |child|
            flat_items << [child, 'Note', item[:title], true]
          end
        else
          flat_items << [item, 'Note', nil, true]
        end
      end

      flat_items.each do |item, step_label, folder_title, is_unintegrated|
        item_tags = Array(item[:tags])
        item_tags.each { |t| tag_counts[t] += 1 }
        next unless filter_tags.empty? || filter_tags.all? { |ft| item_tags.include?(ft) }

        title_str = item[:title].to_s
        match_in = nil
        snippet = nil

        unless tokens.empty?
          meta_haystack = [
            title_str,
            item[:id].to_s,
            wk_name,
            slug,
            doc_type,
            doc_label,
            item[:type].to_s,
            item[:status].to_s,
            item[:node].to_s,
            folder_title.to_s,
            item_tags.join(' ')
          ].join(' ').downcase

          if tokens.all? { |tok| meta_haystack.include?(tok) }
            title_lower = title_str.downcase
            tags_lower = item_tags.join(' ').downcase
            match_in = if tokens.all? { |tok| title_lower.include?(tok) }
                         'Title'
                       elsif !tags_lower.empty? && tokens.all? { |tok| tags_lower.include?(tok) }
                         'Tags'
                       else
                         'Metadata'
                       end
          else
            sections = extract_step_search_sections(item)
            combined_parts = [meta_haystack] + sections.map { |(_, txt)| txt.downcase }
            combined_haystack = combined_parts.join("\n")
            next unless tokens.all? { |tok| combined_haystack.include?(tok) }

            # Pick the best matching section for the snippet
            matched_sec = sections.find { |(_, txt)| tl = txt.downcase; tokens.all? { |tok| tl.include?(tok) } } ||
                          sections.find { |(_, txt)| tl = txt.downcase; tokens.any? { |tok| tl.include?(tok) } }
            if matched_sec
              match_in = matched_sec[0]
              snippet = build_search_snippet(matched_sec[1], tokens)
            else
              match_in = 'Metadata'
            end
          end
        end

        results << {
          walkthrough:      slug,
          walkthrough_name: wk_name,
          doc_type:         doc_type,
          doc_type_label:   doc_label,
          id:               item[:id],
          title:            title_str.empty? ? item[:id] : title_str,
          type:             item[:type].to_s,
          node:             item[:node],
          step:             step_label,
          unintegrated:     is_unintegrated,
          folder_title:     folder_title,
          status:           item[:status],
          tags:             item_tags,
          match_in:         match_in,
          snippet:          snippet
        }
      end
    end

    all_tags = tag_counts.sort_by { |tag, count| [-count, tag] }.map { |tag, count| { tag: tag, count: count } }
    { results: results, all_tags: all_tags }
  end

  def self.get_annotations(id)
    path = path_for(id)
    return [] unless path

    id_clean = step_id_from_path(path)
    dir = File.dirname(path)
    meta_file = File.join(dir, "#{id_clean}.json")
    meta_file = File.join(self.dir, "#{id_clean}.json") unless File.file?(meta_file)
    return [] unless File.file?(meta_file)

    meta_data = begin
      JSON.parse(File.read(meta_file))
    rescue StandardError
      {}
    end
    meta_data.is_a?(Hash) && meta_data['annotations'].is_a?(Array) ? meta_data['annotations'] : []
  end

  def self.save_annotations(id, annotations)
    path = path_for(id)
    return false unless path

    id_clean = step_id_from_path(path)
    dir = File.dirname(path)
    meta_file = File.join(dir, "#{id_clean}.json")
    meta_data = {}
    if File.file?(meta_file)
      begin
        meta_data = JSON.parse(File.read(meta_file))
      rescue StandardError
        meta_data = {}
      end
    end
    meta_data = {} unless meta_data.is_a?(Hash)
    meta_data['annotations'] = annotations.is_a?(Array) ? annotations : []
    if path.end_with?(WB_EXT)
      meta_data['type'] ||= 'whiteboard'
    elsif VIDEO_EXTS.any? { |e| path.end_with?(e) }
      meta_data['type'] ||= 'video'
    end
    meta_data['created_at'] ||= File.mtime(path).to_i
    File.write(meta_file, JSON.pretty_generate(meta_data))
    RecordingGitService.commit("Update annotations for '#{id}'", files: [meta_file]) rescue nil
    true
  rescue StandardError
    false
  end

  def self.default_markdown_title(slug)
    _, entry = walkthrough_entry(slug)
    profile = doc_type_profile(entry['doc_type'])
    singular = profile['singular'].to_s.strip
    singular = 'Step' if singular.empty?
    singular.casecmp('note').zero? ? 'New Note' : "#{singular} Note"
  end

  def self.markdown_template_body(template_key, title)
    tpl = MARKDOWN_TEMPLATES[template_key.to_s.strip] || MARKDOWN_TEMPLATES['blank']
    clean = title.to_s.strip
    clean = 'New Note' if clean.empty?
    tpl['body']
      .gsub('%{title}', clean)
      .gsub('%{date}', Time.now.strftime('%Y-%m-%d'))
  end

  def self.create_markdown_step(slug, title: nil, content: nil, after_id: nil, template: nil)
    clean_title = title.to_s.strip
    clean_title = default_markdown_title(slug) if clean_title.empty?
    id = new_markdown_id(clean_title, walkthrough: slug)
    target_dir = walkthrough_dir(slug)
    FileUtils.mkdir_p(target_dir)
    path = File.join(target_dir, "#{id}#{MD_EXT}")
    initial_content = content || markdown_template_body(template, clean_title)
    File.write(path, initial_content, encoding: 'UTF-8')

    meta_file = File.join(target_dir, "#{id}.json")
    meta_data = {
      'title'      => clean_title,
      'type'       => 'markdown',
      'created_at' => File.mtime(path).to_i
    }
    File.write(meta_file, JSON.pretty_generate(meta_data))

    add_to_walkthrough(slug, [id], after_id: after_id)
    RecordingGitService.commit("Create note '#{clean_title}' (#{id}) in '#{slug}'", files: [path, meta_file, File.join(target_dir, MANIFEST)], slug: slug) rescue nil
    id
  end

  def self.create_flashcard_step(slug, title: 'Flashcards', content: nil, after_id: nil)
    clean_title = title.to_s.strip
    clean_title = 'Flashcards' if clean_title.empty?
    id = new_flashcard_id(clean_title, walkthrough: slug)
    target_dir = walkthrough_dir(slug)
    FileUtils.mkdir_p(target_dir)
    path = File.join(target_dir, "#{id}#{FC_EXT}")
    now_iso = Time.now.utc.iso8601
    initial_payload = if content.is_a?(String) && !content.strip.empty?
                        content
                      else
                        JSON.pretty_generate({
                          'set' => {
                            'meta' => {
                              'name'      => clean_title,
                              'filename'  => "#{id}.json",
                              'createdAt' => now_iso,
                              'loadedAt'  => now_iso
                            },
                            'cards' => [],
                            'index' => 0
                          },
                          'version' => '2.1.0'
                        })
                      end
    File.write(path, initial_payload, encoding: 'UTF-8')

    meta_file = File.join(target_dir, "#{id}.json")
    meta_data = {
      'title'      => clean_title,
      'type'       => 'flashcards',
      'created_at' => File.mtime(path).to_i
    }
    File.write(meta_file, JSON.pretty_generate(meta_data))

    add_to_walkthrough(slug, [id], after_id: after_id)
    RecordingGitService.commit("Create flashcards '#{clean_title}' (#{id}) in '#{slug}'", files: [path, meta_file, File.join(target_dir, MANIFEST)], slug: slug) rescue nil
    id
  end

  def self.create_whiteboard_step(slug, title: 'Whiteboard Animation', source: '', config: {}, after_id: nil)
    clean_title = title.to_s.strip
    clean_title = 'Whiteboard Animation' if clean_title.empty?
    id = new_whiteboard_id(clean_title, walkthrough: slug)
    target_dir = walkthrough_dir(slug)
    FileUtils.mkdir_p(target_dir)
    path = File.join(target_dir, "#{id}#{WB_EXT}")
    now_ts = Time.now.to_i
    wb_payload = {
      'title'      => clean_title,
      'source'     => source.to_s,
      'config'     => config.is_a?(Hash) ? config : {},
      'created_at' => now_ts,
      'updated_at' => now_ts
    }
    File.write(path, JSON.pretty_generate(wb_payload), encoding: 'UTF-8')

    meta_file = File.join(target_dir, "#{id}.json")
    meta_data = {
      'title'      => clean_title,
      'type'       => 'whiteboard',
      'created_at' => now_ts
    }
    File.write(meta_file, JSON.pretty_generate(meta_data))

    add_to_walkthrough(slug, [id], after_id: after_id)
    RecordingGitService.commit("Create whiteboard '#{clean_title}' (#{id}) in '#{slug}'", files: [path, meta_file, File.join(target_dir, MANIFEST)], slug: slug) rescue nil
    id
  end

  def self.update_whiteboard_step(id, title: nil, source: nil, config: nil, walkthrough: nil)
    path = path_for(id, walkthrough: walkthrough)
    return nil unless path && path.end_with?(WB_EXT)

    wb_data = (JSON.parse(File.read(path, encoding: 'UTF-8')) rescue {})
    wb_data = {} unless wb_data.is_a?(Hash)
    clean_title = title.to_s.strip
    wb_data['title'] = clean_title unless clean_title.empty?
    wb_data['title'] ||= 'Whiteboard Animation'
    wb_data['source'] = source.to_s unless source.nil?
    wb_data['config'] = config if config.is_a?(Hash)
    wb_data['updated_at'] = Time.now.to_i
    File.write(path, JSON.pretty_generate(wb_data), encoding: 'UTF-8')

    id_clean = File.basename(path, WB_EXT)
    meta_file = File.join(File.dirname(path), "#{id_clean}.json")
    meta_data = (File.file?(meta_file) ? JSON.parse(File.read(meta_file)) : {}) rescue {}
    meta_data = {} unless meta_data.is_a?(Hash)
    meta_data['title'] = wb_data['title']
    meta_data['type'] = 'whiteboard'
    meta_data['created_at'] ||= File.mtime(path).to_i
    File.write(meta_file, JSON.pretty_generate(meta_data))

    RecordingGitService.commit("Update whiteboard '#{id_clean}'", files: [path, meta_file]) rescue nil
    { id: id_clean, title: wb_data['title'], path: path }
  rescue StandardError
    nil
  end

  def self.create_folder_step(slug, title: 'New Folder', after_id: nil)
    clean_title = title.to_s.strip
    clean_title = 'New Folder' if clean_title.empty?
    key, entry = walkthrough_entry(slug)
    id = new_folder_id(clean_title, walkthrough: key)
    entry['folders'] = {} unless entry['folders'].is_a?(Hash)
    entry['folders'][id] = {
      'title'         => clean_title,
      'collapsed'     => false,
      'recording_ids' => []
    }
    insert_ids_after(entry, [id], after_id: after_id, allow_inside_folder: false)
    save_walkthrough(key, entry)
    RecordingGitService.commit("Create folder '#{clean_title}' (#{id}) in '#{key}'", files: [File.join(walkthrough_dir(key), MANIFEST)], slug: key) rescue nil
    id
  end

  def self.toggle_folder_collapsed(slug, folder_id, collapsed: nil)
    key, entry = walkthrough_entry(slug)
    folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
    fdata = folders[folder_id.to_s]
    return nil unless fdata.is_a?(Hash)
    next_state = collapsed.nil? ? !fdata['collapsed'] : !!collapsed
    fdata['collapsed'] = next_state
    save_walkthrough(key, entry)
    next_state
  end

  def self.normalize_folders(raw_folders)
    return {} unless raw_folders.is_a?(Hash)
    out = {}
    raw_folders.each do |fid, fdata|
      next unless fdata.is_a?(Hash)
      f_title = fdata['title'].to_s.strip
      f_title = 'Folder' if f_title.empty?
      f_status = fdata['status'].to_s.strip
      f_entry = {
        'title'         => f_title,
        'collapsed'     => !!fdata['collapsed'],
        'recording_ids' => Array(fdata['recording_ids']).map(&:to_s).uniq
      }
      f_entry['status'] = f_status if %w[done open in_progress].include?(f_status)
      f_tags = normalize_tags(fdata['tags'])
      f_entry['tags'] = f_tags unless f_tags.empty?
      out[fid.to_s] = f_entry
    end
    out
  end

  def self.folder_child_ids(entry)
    return [] unless entry.is_a?(Hash) && entry['folders'].is_a?(Hash)
    entry['folders'].values.flat_map { |f| f.is_a?(Hash) ? Array(f['recording_ids']).map(&:to_s) : [] }.uniq
  end

  def self.step_count_for_entry(entry)
    return 0 unless entry.is_a?(Hash)
    folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
    top_ids = Array(entry['recording_ids']).map(&:to_s)
    top_ids.sum do |id|
      if folders.key?(id)
        Array(folders[id]['recording_ids']).size
      else
        1
      end
    end
  end

  def self.read_content(id)
    path = path_for(id)
    return nil unless path && (path.end_with?(MD_EXT) || path.end_with?(FC_EXT) || path.end_with?(WB_EXT))
    File.read(path, encoding: 'UTF-8')
  rescue StandardError
    nil
  end

  def self.update_content(id, content, commit: false, commit_message: nil)
    path = path_for(id)
    return false unless path && (path.end_with?(MD_EXT) || path.end_with?(FC_EXT) || path.end_with?(WB_EXT))
    File.write(path, content.to_s, encoding: 'UTF-8')
    if commit
      msg = commit_message.to_s.strip
      if msg.empty?
        msg = if path.end_with?(FC_EXT)
                "Update flashcards '#{id}'"
              elsif path.end_with?(WB_EXT)
                "Update whiteboard '#{id}'"
              else
                "Update note '#{id}'"
              end
      end
      RecordingGitService.commit(msg, files: [path]) rescue nil
    end
    true
  rescue StandardError
    false
  end

  # Saves the drag-and-drop custom order array to an index file
  def self.reorder!(ordered_ids)
    cur_dir = ensure_dir
    order_file = File.join(cur_dir, '_order.json')
    File.write(order_file, JSON.generate(ordered_ids))
    true
  rescue StandardError
    false
  end

  # Lists recordings ordered by saved drag-and-drop sequence, falling back to newest first
  def self.list
    cur_dir = ensure_dir
    files = all_disk_files
    recs = files.filter_map { |path| meta(path) }

    order_file = File.join(cur_dir, '_order.json')
    if File.file?(order_file)
      begin
        ordered_ids = JSON.parse(File.read(order_file))
        if ordered_ids.is_a?(Array)
          recs.sort_by! do |r|
            idx = ordered_ids.index(r[:id])
            idx ? idx : 999999
          end
        end
      rescue StandardError
        recs.sort_by! { |m| [m[:created_at], m[:id]] }.reverse!
      end
    else
      recs.sort_by! { |m| [m[:created_at], m[:id]] }.reverse!
    end

    recs
  end


  # --- Walkthrough Collections Management ---
  #
  # Each walkthrough set lives in its own dedicated directory on disk:
  #   DIR/<walkthrough_slug>/
  #
  # Inside each directory:
  #   - `_walkthrough.json`: Manifest scoped to this set (name, step order, unintegrated ids).
  #   - Media files (.cast, .md, .webm, .mp4, and .json sidecars) belonging to this set.
  #   - `images/`: Directory for images attached to notes in this set.

  def self.walkthroughs_file
    File.join(ensure_dir, LEGACY_MANIFEST)
  end

  def self.migrate_to_folder_hierarchy!
    cur_dir = ensure_dir
    legacy_file = File.join(cur_dir, LEGACY_MANIFEST)
    return unless File.file?(legacy_file)

    data = begin
      JSON.parse(File.read(legacy_file))
    rescue StandardError
      nil
    end
    return unless data.is_a?(Hash) && !data.empty?

    data.each do |slug, entry|
      wk_dir = File.join(cur_dir, slug)
      wk_images_dir = File.join(wk_dir, 'images')
      FileUtils.mkdir_p(wk_images_dir)

      all_ids = (Array(entry['recording_ids']) + Array(entry['unintegrated_ids'])).map(&:to_s).uniq
      all_ids.each do |id|
        [EXT, MD_EXT, *VIDEO_EXTS].each do |ext|
          src = File.join(cur_dir, "#{id}#{ext}")
          if File.file?(src)
            dst = File.join(wk_dir, "#{id}#{ext}")
            FileUtils.mv(src, dst) unless src == dst

            # Move sidecar if exists
            sidecar_src = File.join(cur_dir, "#{id}.json")
            if File.file?(sidecar_src)
              FileUtils.mv(sidecar_src, File.join(wk_dir, "#{id}.json"))
            end

            # If markdown, scan for images and copy them into set's images/
            if ext == MD_EXT
              content = File.read(dst) rescue ''
              imgs = content.scan(%r{(?:(?:recordings?/+)+|/)?images/([a-zA-Z0-9_.-]+)}).flatten.uniq
              imgs.each do |img|
                img_src = File.join(cur_dir, 'images', img)
                if File.file?(img_src)
                  FileUtils.cp(img_src, File.join(wk_images_dir, img)) rescue nil
                end
              end
            end
            break
          end
        end
      end

      # Write per-set manifest
      manifest = {
        'name'             => entry['name'].to_s,
        'created_at'       => entry['created_at'] || Time.now.to_f,
        'recording_ids'    => Array(entry['recording_ids']).map(&:to_s),
        'unintegrated_ids' => Array(entry['unintegrated_ids']).map(&:to_s)
      }
      File.write(File.join(wk_dir, MANIFEST), JSON.pretty_generate(manifest))
    end

    # Move any remaining orphan files in root cur_dir into the first walkthrough set
    first_slug = data.keys.first
    if first_slug
      first_dir = File.join(cur_dir, first_slug)
      first_manifest = File.join(first_dir, MANIFEST)
      first_data = JSON.parse(File.read(first_manifest)) rescue nil

      if first_data
        orphan_files = (Dir.glob(File.join(cur_dir, "*#{EXT}")) +
                        Dir.glob(File.join(cur_dir, "*#{MD_EXT}")) +
                        VIDEO_EXTS.flat_map { |ext| Dir.glob(File.join(cur_dir, "*#{ext}")) })
                       .reject { |p| File.basename(p).start_with?('_') }

        orphan_ids = []
        orphan_files.each do |p|
          ext = File.extname(p)
          oid = File.basename(p, ext)
          dst = File.join(first_dir, "#{oid}#{ext}")
          FileUtils.mv(p, dst) rescue nil
          sidecar = File.join(cur_dir, "#{oid}.json")
          FileUtils.mv(sidecar, File.join(first_dir, "#{oid}.json")) if File.file?(sidecar)
          orphan_ids << oid
        end

        if orphan_ids.any?
          first_data['unintegrated_ids'] = (Array(first_data['unintegrated_ids']).map(&:to_s) + orphan_ids).uniq
          File.write(first_manifest, JSON.pretty_generate(first_data))
        end
      end
    end

    # Rename legacy index file to .migrated so migration only runs once
    FileUtils.mv(legacy_file, "#{legacy_file}.migrated") rescue nil
  end

  def self.load_walkthroughs
    cur_dir = ensure_dir
    migrate_to_folder_hierarchy! if File.file?(File.join(cur_dir, LEGACY_MANIFEST))

    data = {}
    # Scan subdirectories that contain _walkthrough.json
    slug_dirs = begin
      Dir.children(cur_dir).select do |entry|
        p = File.join(cur_dir, entry)
        File.directory?(p) && !entry.start_with?('.', '_') && entry != 'images'
      end.sort
    rescue StandardError
      []
    end

    slug_dirs.each do |slug|
      manifest_file = File.join(cur_dir, slug, MANIFEST)
      if File.file?(manifest_file)
        begin
          parsed = JSON.parse(File.read(manifest_file))
          if parsed.is_a?(Hash)
            data[slug] = {
              'name'             => parsed['name'].to_s,
              'doc_type'         => normalize_doc_type(parsed['doc_type']),
              'created_at'       => parsed['created_at'] || File.mtime(manifest_file).to_f,
              'recording_ids'    => Array(parsed['recording_ids']).map(&:to_s),
              'unintegrated_ids' => Array(parsed['unintegrated_ids']).map(&:to_s),
              'folders'          => normalize_folders(parsed['folders'])
            }
          end
        rescue StandardError
        end
      end

      # Directory without manifest: discover or initialize
      unless data.key?(slug)
        manifest_data = {
          'name'             => slug.tr('_-', ' ').capitalize,
          'doc_type'         => DEFAULT_DOC_TYPE,
          'created_at'       => File.mtime(File.join(cur_dir, slug)).to_f,
          'recording_ids'    => [],
          'unintegrated_ids' => []
        }
        data[slug] = manifest_data
        save_walkthrough(slug, manifest_data)
      end
    end

    # Auto-adopt any files sitting in DIR/<slug> that aren't listed in recording_ids, folders, or unintegrated_ids,
    # and re-attach any orphaned folders (present in folders{} but missing from both recording_ids and unintegrated_ids).
    data.each do |slug, entry|
      changed = false
      folder_ids = entry['folders'].is_a?(Hash) ? entry['folders'].keys.map(&:to_s) : []
      placed_ids = (Array(entry['recording_ids']) + Array(entry['unintegrated_ids'])).map(&:to_s)
      orphaned_folders = folder_ids - placed_ids
      if orphaned_folders.any?
        entry['recording_ids'] = (Array(entry['recording_ids']).map(&:to_s) + orphaned_folders).uniq
        changed = true
      end

      disk_ids = all_disk_files(slug).map { |f| step_id_from_path(f) }
      known = (Array(entry['recording_ids']) + folder_child_ids(entry) + Array(entry['unintegrated_ids'])).map(&:to_s)
      unclaimed = disk_ids - known
      if unclaimed.any?
        entry['unintegrated_ids'] = (Array(entry['unintegrated_ids']).map(&:to_s) + unclaimed).uniq
        changed = true
      end

      save_walkthrough(slug, entry) if changed
    end

    # Fallback if no sets exist
    if data.empty?
      default_slug = 'walkthrough_1'
      data[default_slug] = {
        'name'             => 'Walkthrough 1',
        'created_at'       => Time.now.to_f,
        'recording_ids'    => [],
        'unintegrated_ids' => []
      }
      save_walkthrough(default_slug, data[default_slug])
    end

    data
  end

  def self.save_walkthrough(slug, entry)
    dir = walkthrough_dir(slug)
    FileUtils.mkdir_p(dir)
    manifest_file = File.join(dir, MANIFEST)
    folders = normalize_folders(entry['folders'])
    active_ids = Array(entry['recording_ids']).map(&:to_s) + folders.values.flat_map { |f| Array(f['recording_ids']).map(&:to_s) }
    cleaned = {
      'name'             => entry['name'].to_s,
      'doc_type'         => normalize_doc_type(entry['doc_type']),
      'created_at'       => entry['created_at'] || Time.now.to_f,
      'recording_ids'    => Array(entry['recording_ids']).map(&:to_s),
      'unintegrated_ids' => (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s).uniq - active_ids
    }
    cleaned['folders'] = folders unless folders.empty?
    File.write(manifest_file, JSON.pretty_generate(cleaned))
  end

  def self.save_walkthroughs(walkthroughs)
    walkthroughs.each do |slug, entry|
      save_walkthrough(slug, entry)
    end
  end

  def self.slug_for(name)
    slug = name.to_s.strip.downcase.gsub(/[^a-z0-9_-]+/, '_')
    slug.empty? ? "walkthrough_#{SecureRandom.hex(3)}" : slug
  end

  def self.walkthrough_entry(slug, walkthroughs = nil)
    wks   = walkthroughs || load_walkthroughs
    key   = if wks.key?(slug.to_s)
              slug.to_s
            elsif wks.any?
              wks.keys.first.to_s
            else
              'walkthrough_1'
            end
    entry = wks[key] ||= { 'name' => 'Walkthrough 1', 'recording_ids' => [], 'unintegrated_ids' => [] }
    [key, entry, wks]
  end

  def self.walkthrough_name(slug = 'default')
    _key, entry = walkthrough_entry(slug)
    entry['name'].to_s
  end

  def self.walkthrough_sealed?(_slug = 'default')
    false
  end

  def self.rename_walkthrough(slug, name)
    key, entry, wks = walkthrough_entry(slug)
    clean = name.to_s.strip[0, NAME_MAX]
    return [key, entry['name'].to_s] if clean.empty?

    entry['name'] = clean
    new_key = slug_for(clean)

    if new_key != key
      if wks.key?(new_key) || Dir.exist?(walkthrough_dir(new_key))
        suffix = 1
        candidate = "#{new_key}_#{suffix}"
        while wks.key?(candidate) || Dir.exist?(walkthrough_dir(candidate))
          suffix += 1
          candidate = "#{new_key}_#{suffix}"
        end
        new_key = candidate
      end

      old_dir = walkthrough_dir(key)
      new_dir = walkthrough_dir(new_key)
      FileUtils.mv(old_dir, new_dir) if Dir.exist?(old_dir)
      save_walkthrough(new_key, entry)
      RecordingGitService.commit(
        "Rename notebook '#{key}' -> '#{new_key}' ('#{entry['name']}')",
        files: [old_dir, new_dir]
      ) rescue nil
      return [new_key, entry['name'].to_s]
    end

    save_walkthrough(key, entry)
    RecordingGitService.commit("Rename notebook '#{key}' to '#{entry['name']}'", files: [File.join(walkthrough_dir(key), MANIFEST)], slug: key) rescue nil
    [key, entry['name'].to_s]
  end

  def self.set_walkthrough_doc_type(slug, doc_type)
    key, entry = walkthrough_entry(slug)
    norm = normalize_doc_type(doc_type)
    entry['doc_type'] = norm
    save_walkthrough(key, entry)
    RecordingGitService.commit("Set notebook '#{key}' type to '#{norm}'", files: [File.join(walkthrough_dir(key), MANIFEST)], slug: key) rescue nil
    [key, norm]
  end

  def self.create_walkthrough(name, recording_ids: [], unintegrated_ids: [], folders: nil, unique: false, overwrite: false, slug: nil, doc_type: nil)
    wks   = load_walkthroughs
    clean = name.to_s.strip[0, NAME_MAX]
    clean = 'New Notebook' if clean.empty?
    base  = slug.to_s.strip.empty? ? slug_for(clean) : slug_for(slug)

    if wks.key?(base)
      if overwrite
        # Proceed with overwriting base walkthrough entry
      elsif unique
        base = "#{base}_#{SecureRandom.hex(3)}"
        base = "#{base}_#{SecureRandom.hex(3)}" while wks.key?(base)
      else
        return base
      end
    end

    recs       = Array(recording_ids).map(&:to_s).uniq
    norm_flds  = normalize_folders(folders)
    all_active = recs + norm_flds.values.flat_map { |f| Array(f['recording_ids']).map(&:to_s) }
    unints     = (Array(unintegrated_ids).map(&:to_s) - all_active).uniq

    wk_dir = walkthrough_dir(base)
    FileUtils.mkdir_p(wk_dir)
    FileUtils.mkdir_p(File.join(wk_dir, 'images'))

    entry = {
      'name'             => clean,
      'doc_type'         => normalize_doc_type(doc_type),
      'recording_ids'    => recs,
      'unintegrated_ids' => unints,
      'folders'          => norm_flds,
      'created_at'       => (overwrite && wks[base] && wks[base]['created_at']) || Time.now.to_f
    }
    save_walkthrough(base, entry)
    wks[base] = entry
    RecordingGitService.commit("#{overwrite ? 'Update' : 'Create'} walkthrough '#{clean}' (#{base})", files: [File.join(wk_dir, MANIFEST)], slug: base) rescue nil
    base
  end

  def self.insert_ids_after(entry, new_ids, after_id: nil, allow_inside_folder: true)
    current = Array(entry['recording_ids']).map(&:to_s)
    unint = (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s).uniq
    active_existing = (current + folder_child_ids(entry)).uniq
    to_add = Array(new_ids).map(&:to_s).uniq - active_existing
    return :noop if to_add.empty?

    target = after_id.to_s.strip
    if !target.empty?
      if allow_inside_folder && entry['folders'].is_a?(Hash) && entry['folders'].key?(target)
        fdata = entry['folders'][target]
        if fdata.is_a?(Hash)
          f_recs = Array(fdata['recording_ids']).map(&:to_s)
          fdata['recording_ids'] = f_recs + to_add
          fdata['collapsed'] = false
          entry['recording_ids'] = current
          return :folder
        end
      end

      top_idx = current.index(target)
      if top_idx
        current[top_idx + 1, 0] = to_add
        entry['recording_ids'] = current
        return :steps
      end

      if unint.include?(target)
        unint -= to_add
        unint_idx = unint.index(target)
        if unint_idx
          unint[unint_idx + 1, 0] = to_add
          entry['unintegrated_ids'] = unint
          entry.delete('excluded_ids')
          return :unintegrated
        end
      end

      if entry['folders'].is_a?(Hash)
        entry['folders'].each do |fid, fdata|
          next unless fdata.is_a?(Hash)
          f_recs = Array(fdata['recording_ids']).map(&:to_s)
          f_idx = f_recs.index(target)
          next unless f_idx

          if allow_inside_folder
            f_recs[f_idx + 1, 0] = to_add
            fdata['recording_ids'] = f_recs
            entry['recording_ids'] = current
            return :folder
          else
            parent_idx = current.index(fid.to_s)
            if parent_idx
              current[parent_idx + 1, 0] = to_add
              entry['recording_ids'] = current
              return :steps
            end
            parent_unint_idx = unint.index(fid.to_s)
            if parent_unint_idx
              unint[parent_unint_idx + 1, 0] = to_add
              entry['unintegrated_ids'] = unint
              entry.delete('excluded_ids')
              return :unintegrated
            end
          end
        end
      end
    end

    entry['recording_ids'] = current + to_add
    :steps
  end

  # Inserts ids into a set's steps (after after_id if given, otherwise at the end)
  # without duplicating membership. Moves files into target walkthrough directory if they live elsewhere.
  def self.add_to_walkthrough(slug, recording_ids, after_id: nil)
    key, entry, wks = walkthrough_entry(slug)
    wanted  = Array(recording_ids).map(&:to_s)
    target_dir = walkthrough_dir(key)
    FileUtils.mkdir_p(target_dir)

    wanted.each do |id|
      current_path = path_for(id)
      if current_path && File.file?(current_path)
        current_dir = File.dirname(current_path)
        if current_dir != target_dir
          ext = File.extname(current_path)
          FileUtils.mv(current_path, File.join(target_dir, "#{id}#{ext}")) rescue nil
          sidecar = File.join(current_dir, "#{id}.json")
          if File.file?(sidecar)
            FileUtils.mv(sidecar, File.join(target_dir, "#{id}.json")) rescue nil
          end
        end
      end
    end

    wks.each do |k, other_entry|
      next if k == key
      other_entry['recording_ids'] = Array(other_entry['recording_ids']).map(&:to_s) - wanted
      other_entry['unintegrated_ids'] = (Array(other_entry['unintegrated_ids']) + Array(other_entry['excluded_ids'])).map(&:to_s) - wanted
      other_entry.delete('excluded_ids')
      save_walkthrough(k, other_entry)
    end

    placed = insert_ids_after(entry, wanted, after_id: after_id, allow_inside_folder: true)
    unless placed == :unintegrated
      unint = (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s)
      entry['unintegrated_ids'] = unint - wanted
    end
    entry.delete('excluded_ids')
    save_walkthrough(key, entry)
    RecordingGitService.commit("Add steps to '#{key}'", slug: key) rescue nil
    key
  end

  def self.list_for_walkthrough(slug = 'default')
    wks = load_walkthroughs
    key, wk, = walkthrough_entry(slug, wks)
    allowed_ids = Array(wk['recording_ids']).map(&:to_s)
    resolve_entry_items(key, wk, allowed_ids)
  end

  # Returns recordings that belong to this walkthrough set but are not integrated as steps.
  def self.list_unintegrated_for_walkthrough(slug = 'default')
    wks = load_walkthroughs
    key, wk, = walkthrough_entry(slug, wks)
    step_ids = Array(wk['recording_ids']).map(&:to_s) + folder_child_ids(wk)
    unint_ids = (Array(wk['unintegrated_ids']) + Array(wk['excluded_ids'])).map(&:to_s).uniq - step_ids
    resolve_entry_items(key, wk, unint_ids)
  end

  def self.resolve_entry_items(key, wk, ids)
    folders = wk['folders'].is_a?(Hash) ? wk['folders'] : {}
    all_recs = all_disk_files(key)
                  .filter_map { |path| meta(path) }
                  .sort_by { |m| [m[:created_at], m[:id]] }
                  .reverse
    recs_map = all_recs.map { |r| [r[:id], r] }.to_h

    resolve_rec = lambda do |rid|
      recs_map[rid] || (p = path_for(rid); p ? meta(p) : nil)
    end

    Array(ids).filter_map do |id|
      if folders.key?(id)
        fdata = folders[id] || {}
        child_ids = Array(fdata['recording_ids']).map(&:to_s)
        f_status = fdata['status'].to_s.strip
        f_status = nil if f_status.empty? || f_status == 'none'
        {
          id:         id,
          type:       :folder,
          title:      fdata['title'].to_s.strip.empty? ? 'Folder' : fdata['title'].to_s.strip,
          collapsed:  !!fdata['collapsed'],
          status:     f_status,
          tags:       normalize_tags(fdata['tags']),
          children:   child_ids.filter_map(&resolve_rec),
          created_at: Time.now
        }
      else
        resolve_rec.call(id)
      end
    end
  end

  class << self
    alias list_other_recordings list_unintegrated_for_walkthrough
  end

  # Returns a hash mapping recording_id => true for all recordings that are
  # members of ANY walkthrough set (steps or unintegrated).
  def self.all_set_member_ids(walkthroughs = nil)
    wks = walkthroughs || load_walkthroughs
    member_ids = {}
    wks.each_value do |entry|
      (Array(entry['recording_ids']) + folder_child_ids(entry) + Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).each do |id|
        member_ids[id.to_s] = true
      end
    end
    member_ids
  end

  # Deletes a complete walkthrough set directory. If delete_recordings is true,
  # the directory and all contained files are permanently removed. If false,
  # the directory is archived as _archived_<slug>_<timestamp>.
  def self.delete_walkthrough(slug, delete_recordings: false)
    wks = load_walkthroughs
    slug_str = slug.to_s
    return false unless wks.key?(slug_str)

    wdir = walkthrough_dir(slug_str)
    if delete_recordings
      FileUtils.rm_rf(wdir) if File.directory?(wdir)
    else
      if File.directory?(wdir)
        archived_dir = File.join(dir, "_archived_#{slug_str}_#{Time.now.strftime('%Y%m%d_%H%M%S')}")
        FileUtils.mv(wdir, archived_dir) rescue nil
      end
    end

    if load_walkthroughs.empty?
      create_walkthrough('Walkthrough 1')
    end

    RecordingGitService.commit("Delete walkthrough '#{slug_str}'") rescue nil

    true
  end

  def self.update_walkthrough_order(slug, ordered_ids, folders_map: nil)
    key, entry, wks = walkthrough_entry(slug)
    ordered = Array(ordered_ids).map(&:to_s)

    existing_folders = entry['folders'].is_a?(Hash) ? entry['folders'] : {}
    if folders_map.is_a?(Hash)
      updated_folders = {}
      (existing_folders.keys + folders_map.keys.map(&:to_s)).uniq.each do |id|
        next unless existing_folders.key?(id) || folders_map.key?(id)
        prev = existing_folders[id].is_a?(Hash) ? existing_folders[id] : {}
        raw_val = folders_map[id]
        child_ids = if raw_val.is_a?(Hash)
                      Array(raw_val['recording_ids'] || raw_val[:recording_ids]).map(&:to_s)
                    elsif raw_val.is_a?(Array)
                      raw_val.map(&:to_s)
                    else
                      Array(prev['recording_ids']).map(&:to_s)
                    end
        f_title = (raw_val.is_a?(Hash) && raw_val['title']) ? raw_val['title'].to_s : (prev['title'] || 'Folder')
        f_collapsed = (raw_val.is_a?(Hash) && !raw_val['collapsed'].nil?) ? !!raw_val['collapsed'] : !!prev['collapsed']
        f_status = (raw_val.is_a?(Hash) && raw_val['status']) ? raw_val['status'].to_s : prev['status'].to_s
        f_entry = {
          'title'         => f_title,
          'collapsed'     => f_collapsed,
          'recording_ids' => child_ids.uniq
        }
        f_entry['status'] = f_status if %w[done open in_progress].include?(f_status)
        updated_folders[id] = f_entry
      end
      entry['folders'] = updated_folders
    end

    all_active = (ordered + folder_child_ids(entry)).uniq

    wks.each do |k, other_entry|
      next if k == key
      other_entry['recording_ids'] = Array(other_entry['recording_ids']).map(&:to_s) - all_active
      if other_entry['folders'].is_a?(Hash)
        other_entry['folders'].each_value do |fdata|
          fdata['recording_ids'] = Array(fdata['recording_ids']).map(&:to_s) - all_active if fdata.is_a?(Hash)
        end
      end
      other_entry['unintegrated_ids'] = (Array(other_entry['unintegrated_ids']) + Array(other_entry['excluded_ids'])).map(&:to_s) - all_active
      other_entry.delete('excluded_ids')
      save_walkthrough(k, other_entry)
    end

    previous_active = (Array(entry['recording_ids']).map(&:to_s) + existing_folders.values.flat_map { |f| Array(f['recording_ids']).map(&:to_s) }).uniq
    removed = previous_active - all_active

    entry['recording_ids'] = ordered
    unint = (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s)
    entry['unintegrated_ids'] = (unint + removed).uniq - all_active
    entry.delete('excluded_ids')

    save_walkthrough(key, entry)
    RecordingGitService.commit("Update step order in '#{key}'", files: [File.join(walkthrough_dir(key), MANIFEST)], slug: key) rescue nil
    key
  end

  def self.remove_from_walkthrough(slug, recording_id, order: nil)
    key, entry, wks = walkthrough_entry(slug)
    id = recording_id.to_s
    current = Array(entry['recording_ids']).map(&:to_s)
    remaining = order.nil? ? (current - [id]) : (Array(order).map(&:to_s) - [id])
    entry['recording_ids'] = remaining
    if entry['folders'].is_a?(Hash)
      entry['folders'].each_value do |fdata|
        fdata['recording_ids'] = Array(fdata['recording_ids']).map(&:to_s) - [id] if fdata.is_a?(Hash)
      end
    end

    all_active = (remaining + folder_child_ids(entry)).uniq
    unint = (Array(entry['unintegrated_ids']) + Array(entry['excluded_ids'])).map(&:to_s)
    entry['unintegrated_ids'] = (unint + [id]).uniq - all_active
    entry.delete('excluded_ids')

    save_walkthrough(key, entry)
    RecordingGitService.commit("Remove step '#{id}' from '#{key}'", files: [File.join(walkthrough_dir(key), MANIFEST)], slug: key) rescue nil
    key
  end

  def self.move_step_to_walkthrough(id, target_slug:, source_slug: nil)
    id_str = id.to_s.strip
    target_key = target_slug.to_s.strip
    return { ok: false, error: 'Invalid step id' } unless valid_id?(id_str)

    wks = load_walkthroughs
    return { ok: false, error: 'Target notebook not found' } unless wks.key?(target_key)

    src_path = path_for(id_str, walkthrough: source_slug)
    return { ok: false, error: 'Step not found' } unless src_path && File.file?(src_path)

    src_key = source_slug.to_s.strip
    src_key = walkthrough_for(src_path).to_s if src_key.empty? || !wks.key?(src_key)
    return { ok: false, error: 'Source notebook not found' } unless wks.key?(src_key)
    return { ok: false, error: 'Step is already in that notebook' } if src_key == target_key

    clean_ext = if src_path.end_with?(FC_EXT)
                  FC_EXT
                elsif src_path.end_with?(WB_EXT)
                  WB_EXT
                else
                  File.extname(src_path)
                end
    old_id = File.basename(src_path, clean_ext)
    new_id = unique_step_id(old_id, walkthrough: target_key)

    target_dir = walkthrough_dir(target_key)
    FileUtils.mkdir_p(target_dir)
    dest_path = File.join(target_dir, "#{new_id}#{clean_ext}")
    FileUtils.mv(src_path, dest_path)

    old_sidecar = File.join(File.dirname(src_path), "#{old_id}.json")
    if File.file?(old_sidecar)
      FileUtils.mv(old_sidecar, File.join(target_dir, "#{new_id}.json"))
    end

    if [MD_EXT, FC_EXT].include?(clean_ext)
      content = (File.read(dest_path, encoding: 'UTF-8') rescue '')
      refs_in_src = image_references(src_key)
      src_img_dir = images_dir_for(src_key)
      dest_img_dir = ensure_images_dir(target_key)

      content.scan(IMAGE_REF_RE).flatten.uniq.each do |img_name|
        src_img = File.join(src_img_dir, img_name)
        next unless File.file?(src_img)

        dest_img = File.join(dest_img_dir, img_name)
        move_img = refs_in_src[img_name].empty? && !File.exist?(dest_img)
        if move_img
          FileUtils.mv(src_img, dest_img)
        elsif !File.exist?(dest_img)
          FileUtils.cp(src_img, dest_img)
        end

        DIAGRAM_SOURCE_EXTS.each do |src_ext|
          src_name = "#{File.basename(img_name, '.*')}#{src_ext}"
          src_sidecar = File.join(src_img_dir, src_name)
          dest_sidecar = File.join(dest_img_dir, src_name)
          next unless File.file?(src_sidecar)

          if move_img && !File.exist?(dest_sidecar)
            FileUtils.mv(src_sidecar, dest_sidecar)
          elsif !File.exist?(dest_sidecar)
            FileUtils.cp(src_sidecar, dest_sidecar)
          end
        end
      end
    end

    src_entry = wks[src_key]
    src_entry['recording_ids'] = Array(src_entry['recording_ids']).map(&:to_s) - [old_id]
    src_entry['unintegrated_ids'] = Array(src_entry['unintegrated_ids']).map(&:to_s) - [old_id]
    if src_entry['folders'].is_a?(Hash)
      src_entry['folders'].each_value do |fdata|
        fdata['recording_ids'] = Array(fdata['recording_ids']).map(&:to_s) - [old_id] if fdata.is_a?(Hash)
      end
    end
    save_walkthrough(src_key, src_entry)

    target_entry = wks[target_key]
    target_ids = Array(target_entry['recording_ids']).map(&:to_s)
    target_ids << new_id unless target_ids.include?(new_id)
    target_entry['recording_ids'] = target_ids
    target_entry['unintegrated_ids'] = Array(target_entry['unintegrated_ids']).map(&:to_s) - [new_id]
    save_walkthrough(target_key, target_entry)

    RecordingGitService.commit("Move step '#{old_id}' from '#{src_key}' to '#{target_key}'") rescue nil
    { ok: true, id: new_id, old_id: old_id, source_walkthrough: src_key, target_walkthrough: target_key }
  rescue StandardError => e
    { ok: false, error: e.message }
  end

  def self.recording_in_sealed_walkthrough?(_id)
    false
  end

  DOCX_REFERENCE_PATH = File.expand_path('../config/reference.docx', __dir__)
  PDF_CSS_PATH = File.expand_path('../css/export_pdf.css', __dir__)

  def self.pdf_css_path
    File.file?(PDF_CSS_PATH) && File.size(PDF_CSS_PATH) > 0 ? PDF_CSS_PATH : nil
  end

  def self.docx_reference_path
    if File.file?(DOCX_REFERENCE_PATH) && File.size(DOCX_REFERENCE_PATH) > 1000
      DOCX_REFERENCE_PATH
    else
      ensure_docx_reference_template!(DOCX_REFERENCE_PATH)
    end
  end

  def self.ensure_docx_reference_template!(target_path = nil)
    target_path ||= DOCX_REFERENCE_PATH
    return target_path if File.file?(target_path) && File.size(target_path) > 1000

    pandoc_bin = `which pandoc 2>/dev/null`.strip
    return nil if pandoc_bin.empty? || !File.executable?(pandoc_bin)

    require 'zip'
    require 'open3'
    require 'fileutils'
    require 'stringio'

    FileUtils.mkdir_p(File.dirname(target_path))

    stdout, _, status = Open3.capture3(pandoc_bin, '--print-default-data-file', 'reference.docx')
    return nil unless status.success? && !stdout.empty?

    input_stream = Zip::InputStream.open(StringIO.new(stdout))
    entries = {}
    while (entry = input_stream.get_next_entry)
      entries[entry.name] = input_stream.read
    end

    styles_xml = entries['word/styles.xml']
    return nil unless styles_xml

    new_blocktext = <<-'XML'.strip
  <w:style w:type="paragraph" w:styleId="BlockText">
    <w:name w:val="Block Text" />
    <w:basedOn w:val="Normal" />
    <w:next w:val="Normal" />
    <w:uiPriority w:val="9" />
    <w:unhideWhenUsed />
    <w:qFormat />
    <w:pPr>
      <w:pBdr>
        <w:top w:val="single" w:sz="4" w:space="8" w:color="BAE6FD" />
        <w:left w:val="single" w:sz="24" w:space="14" w:color="0284C7" />
        <w:bottom w:val="single" w:sz="4" w:space="8" w:color="BAE6FD" />
        <w:right w:val="single" w:sz="4" w:space="12" w:color="BAE6FD" />
        <w:between w:val="none" />
      </w:pBdr>
      <w:shd w:val="clear" w:color="auto" w:fill="F0F9FF" />
      <w:spacing w:before="120" w:after="120" w:line="260" w:lineRule="auto" />
      <w:ind w:firstLine="0" w:left="280" w:right="200" />
    </w:pPr>
    <w:rPr>
      <w:color w:val="1E293B" />
      <w:sz w:val="21" />
      <w:szCs w:val="21" />
    </w:rPr>
  </w:style>
    XML

    styles_xml = styles_xml.sub(/<w:style[^>]+w:styleId="BlockText".*?<\/w:style>/m, new_blocktext)

    source_code_style = <<-'XML'.strip
  <w:style w:type="paragraph" w:customStyle="1" w:styleId="SourceCode">
    <w:name w:val="Source Code" />
    <w:basedOn w:val="Normal" />
    <w:link w:val="VerbatimChar" />
    <w:uiPriority w:val="9" />
    <w:pPr>
      <w:pBdr>
        <w:top w:val="single" w:sz="6" w:space="6" w:color="CBD5E1" />
        <w:left w:val="single" w:sz="6" w:space="10" w:color="CBD5E1" />
        <w:bottom w:val="single" w:sz="6" w:space="6" w:color="CBD5E1" />
        <w:right w:val="single" w:sz="6" w:space="10" w:color="CBD5E1" />
        <w:between w:val="none" />
      </w:pBdr>
      <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC" />
      <w:wordWrap w:val="off" />
      <w:spacing w:before="120" w:after="120" w:line="240" w:lineRule="auto" />
      <w:ind w:left="240" w:right="240" />
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas" />
      <w:color w:val="0F172A" />
      <w:sz w:val="19" />
      <w:szCs w:val="19" />
    </w:rPr>
  </w:style>
    XML

    styles_xml = styles_xml.sub('</w:styles>', "#{source_code_style}\n</w:styles>")

    new_verbatim = <<-'XML'.strip
  <w:style w:type="character" w:customStyle="1" w:styleId="VerbatimChar">
    <w:name w:val="Verbatim Char" />
    <w:basedOn w:val="BodyTextChar" />
    <w:rPr>
      <w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas" />
      <w:color w:val="0369A1" />
      <w:sz w:val="20" />
      <w:szCs w:val="20" />
      <w:shd w:val="clear" w:color="auto" w:fill="F1F5F9" />
    </w:rPr>
  </w:style>
    XML

    styles_xml = styles_xml.sub(/<w:style[^>]+w:styleId="VerbatimChar".*?<\/w:style>/m, new_verbatim)
    entries['word/styles.xml'] = styles_xml

    prev_zip64 = Zip.write_zip64_support rescue false
    Zip.write_zip64_support = false if defined?(Zip.write_zip64_support)

    begin
      out_io = Zip::OutputStream.write_buffer do |zos|
        entries.each do |name, data|
          zos.put_next_entry(name)
          zos.write(data)
        end
      end
      File.binwrite(target_path, out_io.string)
    ensure
      Zip.write_zip64_support = prev_zip64 if defined?(Zip.write_zip64_support)
    end

    target_path
  rescue StandardError => e
    nil
  end

  # Everything the ZIP export needs: the resolved set name/membership, in the
  # exact order the page shows them.
  def self.export_bundle(slug = 'default')
    key, entry = walkthrough_entry(slug)
    {
      slug:         key,
      name:         entry['name'].to_s,
      doc_type:     normalize_doc_type(entry['doc_type']),
      sealed:       false,
      recordings:   list_for_walkthrough(key),
      unintegrated: list_unintegrated_for_walkthrough(key),
      dir:          walkthrough_dir(key)
    }
  end

  # Formats numeric dimension to include standard 'px' unit for Pandoc attributes
  def self.format_docx_dimension(val)
    return nil if val.nil? || val.to_s.strip.empty?
    v = val.to_s.strip
    v =~ /\A\d+\z/ ? "#{v}px" : v
  end

  # Preprocesses Markdown content specifically for Pandoc DOCX export:
  # - Unwraps images linked to steps (e.g. [![image](...)](step)) so they render as standard inline figures;
  #   OpenXML strictly forbids <w:drawing> inside text <w:hyperlink> elements, which causes Word to suppress them
  # - Translates extended markdown image dimensions (e.g. =400, =400x300, =50%) to Pandoc attributes {width=... height=...}
  # - Translates Obsidian pipe syntax dimensions (e.g. ![alt|400](...), ![400](...)) to Pandoc attributes
  # - Normalizes curly attribute dimensions (e.g. {width=400}, {400x300})
  # - Converts HTML <img> tags with width/height/style to Markdown images with Pandoc attributes
  # - Resolves relative / scoped image paths to absolute filesystem paths on disk so Pandoc embeds them into DOCX
  # - Converts GitHub-style callout alert syntax (> [!NOTE]) to bold callout headings inside styled blockquotes
  def self.preprocess_markdown_for_docx(content, walkthrough: nil)
    # 0. Unwrap linked images: [![alt](img_url)](step_or_page_link) or [<img ...>](link)
    # Microsoft Word / OpenXML strictly forbids <w:drawing> inside text <w:hyperlink> elements.
    # When Pandoc wraps an image in <w:hyperlink>, Word suppresses the picture upon opening.
    # In addition, step links (e.g. #step-*, step:*, /recordings/*) are internal web-app UI routes.
    # Unwrapping the image ensures the picture is cleanly embedded, sized, and rendered in Word.
    processed = content.to_s.gsub(/\[\s*(!\[[^\]]*\]\([^)]+\)(?:\{[^}]+\})?)\s*\]\s*\([^)]+\)/) do
      $1
    end
    processed = processed.gsub(/<a\s+[^>]*>\s*(<img\s+[^>]+>)\s*<\/a>/im) do
      $1
    end

    # 1. Format GitHub-style alert callouts (> [!NOTE], > [!TIP], > [!WARNING], etc.) inside blockquotes
    processed = processed.gsub(/^([ \t]*>[ \t]*)\[!(NOTE|INFO|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(.*)$/i) do
      prefix = $1
      tag = $2.upcase
      rest = $3.to_s.strip
      if rest.empty?
        label = case tag
                when 'NOTE' then 'Note:'
                when 'INFO' then 'Info:'
                when 'TIP' then 'Tip:'
                when 'IMPORTANT' then 'Important:'
                when 'WARNING' then 'Warning:'
                when 'CAUTION' then 'Caution:'
                else "#{tag.capitalize}:"
                end
        "#{prefix}**#{label}**"
      else
        "#{prefix}**#{rest}**"
      end
    end

    # 1. Convert HTML <img> tags to Markdown images with attributes
    processed = processed.gsub(/<img\s+([^>]+)>/i) do |match|
      attrs_str = $1
      src = attrs_str[/src=["']?([^"'\s>]+)["']?/i, 1]
      next match unless src

      alt = attrs_str[/alt=["']([^"']*)["']/i, 1] || ''
      w = attrs_str[/width=["']?(\d+(?:%|px)?)["']?/i, 1]
      h = attrs_str[/height=["']?(\d+(?:%|px)?)["']?/i, 1]

      if (style = attrs_str[/style=["']([^"']*)["']/i, 1])
        w ||= style[/width\s*:\s*(\d+(?:%|px|in|cm)?)/i, 1]
        h ||= style[/height\s*:\s*(\d+(?:%|px|in|cm)?)/i, 1]
      end

      attr_list = []
      attr_list << "width=#{format_docx_dimension(w)}" if w
      attr_list << "height=#{format_docx_dimension(h)}" if h
      attr_suffix = attr_list.empty? ? '' : "{#{attr_list.join(' ')}}"

      "![#{alt}](#{src})#{attr_suffix}"
    end

    # 2. Process Markdown images: ![alt](target){attrs}
    processed.gsub(/!\[(?<alt>[^\]]*)\]\((?<target>[^)]+)\)(?:\{(?<attrs>[^}]+)\})?/) do
      alt = $~[:alt] || ''
      target = $~[:target] || ''
      attrs = $~[:attrs]

      width = nil
      height = nil
      clean_alt = alt.strip

      # Check target for =WxH or =W (e.g. "path/to/img.png =400x300" or "path/to/img.png =400")
      if target =~ /\s+=(\d+(?:%|px)?)(?:\s*x\s*(\d+(?:%|px)?))?/i
        width = $1
        height = $2
        target = target.sub(/\s+=(\d+(?:%|px)?)(?:\s*x\s*(\d+(?:%|px)?))?/i, '').strip
      end

      # Check curly attrs if present
      other_attrs = []
      if attrs && !attrs.strip.empty?
        attrs_trimmed = attrs.strip
        if (dim_m = attrs_trimmed.match(/\A(\d+(?:%|px)?)\s*x\s*(\d+(?:%|px)?)\z/i))
          width ||= dim_m[1]
          height ||= dim_m[2]
        elsif (single_m = attrs_trimmed.match(/\A(\d+(?:%|px)?)\z/i))
          width ||= single_m[1]
        else
          # Key-value attrs: width=..., height=...
          if (w_m = attrs_trimmed.match(/width\s*[:=]\s*["']?(\d+(?:%|px|in|cm)?)["']?/i))
            width ||= w_m[1]
          end
          if (h_m = attrs_trimmed.match(/height\s*[:=]\s*["']?(\d+(?:%|px|in|cm)?)["']?/i))
            height ||= h_m[1]
          end
          # Retain other attributes (classes, IDs, etc.)
          cleaned = attrs_trimmed.gsub(/width\s*[:=]\s*["']?(\d+(?:%|px|in|cm)?)["']?/i, '')
                                 .gsub(/height\s*[:=]\s*["']?(\d+(?:%|px|in|cm)?)["']?/i, '')
                                 .strip
          other_attrs << cleaned unless cleaned.empty?
        end
      end

      # Check alt for Obsidian pipe syntax (e.g. "alt text|400x300", "alt text|400", "400x300", "400")
      if clean_alt =~ /\A(.*)\|(.*)\z/
        clean_alt = $1.strip
        dim_candidate = $2.strip
        if (dim_m = dim_candidate.match(/\A(\d+(?:%|px)?)\s*x\s*(\d+(?:%|px)?)\z/i))
          width ||= dim_m[1]
          height ||= dim_m[2]
        elsif dim_candidate =~ /\A\d+(?:%|px)?\z/i
          width ||= dim_candidate
        end
      elsif clean_alt =~ /\A(\d+(?:%|px)?)\s*x\s*(\d+(?:%|px)?)\z/i
        width ||= $1
        height ||= $2
        clean_alt = ''
      elsif clean_alt =~ /\A\d+(?:%|px)?\z/i
        width ||= clean_alt
        clean_alt = ''
      end

      # Extract URL and optional title from target
      url = target
      title_part = ''
      if target =~ /\A(\S+)\s+(["'].*)\z/
        url = $1
        title_part = " #{$2}"
      end

      # Resolve image path to real filesystem path if not already an existing file
      unless File.file?(url)
        clean_url = url.to_s.sub(/[?#].*\z/, '')
        img_name = if clean_url =~ %r{(?:(?:\.?/)?(?:recordings?/+)+|(?:\./)?|/)images/([a-zA-Z0-9_.-]+)}
                     $1
                   elsif clean_url =~ /\A(?:(?:\.?\/)?(?:recordings?\/+)+[^\/]+\/)?([a-zA-Z0-9_.-]+\.(?:png|jpe?g|svg|gif|webp))\z/i
                     $1
                   end

        if img_name
          real_path = image_path(img_name, walkthrough: walkthrough)
          url = real_path if real_path && File.file?(real_path)
        end
      end

      attr_list = []
      attr_list << "width=#{format_docx_dimension(width)}" if width
      attr_list << "height=#{format_docx_dimension(height)}" if height
      attr_list.concat(other_attrs) unless other_attrs.empty?

      attr_suffix = attr_list.empty? ? '' : "{#{attr_list.join(' ')}}"

      "![#{clean_alt}](#{url}#{title_part})#{attr_suffix}"
    end
  end

  # Converts Markdown content into a Microsoft Word (.docx) document via pandoc,
  # embedding all referenced images directly into the document.
  def self.convert_markdown_to_docx(content, filename: nil, walkthrough: nil)
    require 'open3'
    require 'tmpdir'

    pandoc_bin = `which pandoc 2>/dev/null`.strip
    if pandoc_bin.empty? || !File.executable?(pandoc_bin)
      return { ok: false, error: 'pandoc is not installed on the system. Please ensure pandoc is installed.' }
    end

    # Clean up older export note docx files (>1 hour old)
    Dir.glob(File.join(dir, 'export_note_*_*.docx')).each do |old_docx|
      File.delete(old_docx) rescue nil if File.mtime(old_docx) < (Time.now - 3600)
    end

    clean_name = if filename && !filename.to_s.strip.empty?
                   File.basename(filename.to_s.strip).gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
                 else
                   "note_#{Time.now.strftime('%Y%m%d_%H%M%S')}.docx"
                 end
    clean_name = "#{clean_name}.docx" unless clean_name.downcase.end_with?('.docx')

    target_docx = File.join(dir, "export_note_#{SecureRandom.hex(4)}_#{clean_name}")

    # Preprocess markdown to convert extended image syntax (=400, pipe, curly, html)
    # and resolve image paths so pandoc embeds them with correct dimensions into DOCX
    rewritten = preprocess_markdown_for_docx(content, walkthrough: walkthrough)

    Dir.mktmpdir('ctlabs-docx') do |tmpdir|
      docx_md = prepare_docx_images(rewritten, tmpdir)
      tmp_md = File.join(tmpdir, 'input.md')
      File.write(tmp_md, docx_md, encoding: 'UTF-8')

      pandoc_args = [pandoc_bin, '-f', 'markdown', '-t', 'docx']
      ref_doc = docx_reference_path
      pandoc_args << "--reference-doc=#{ref_doc}" if ref_doc && File.file?(ref_doc)
      pandoc_args.concat(['-o', target_docx, tmp_md])

      stdout, stderr, status = Open3.capture3(*pandoc_args)
      unless status.success? && File.file?(target_docx)
        err_msg = stderr.strip.empty? ? 'Unknown error during pandoc conversion' : stderr.strip
        return { ok: false, error: "Failed to convert Markdown to DOCX: #{err_msg}" }
      end
    end

    { ok: true, path: target_docx }
  rescue StandardError => e
    { ok: false, error: "DOCX generation error: #{e.message}" }
  end

  SVG_PATH_RE = /(file:\/\/|(?<![:\w]))(\/[^\s)"'>]+\.svg)/i

  def self.rewrite_local_svg_paths(markdown)
    cache = {}
    markdown.to_s.gsub(SVG_PATH_RE) do |match|
      prefix = $1
      raw_path = $2
      next match unless File.file?(raw_path)

      replacement = cache.fetch(raw_path) { cache[raw_path] = yield(raw_path) || raw_path }
      "#{prefix}#{replacement}"
    end
  end

  # Pandoc 2.14 embeds raw .svg files into DOCX without PNG fallbacks, which Word,
  # LibreOffice, and Google Docs refuse to render. Convert referenced SVGs to PNG
  # in tmpdir before Pandoc runs without touching the original files on disk.
  def self.rasterize_svg_pairs(pairs)
    return if pairs.empty?

    rsvg_bin = `which rsvg-convert 2>/dev/null`.strip
    if !rsvg_bin.empty? && File.executable?(rsvg_bin)
      pairs.each do |src, dest|
        Open3.capture3(rsvg_bin, '-f', 'png', '-o', dest, src)
      end
      return
    end

    python_bin = `which python3 2>/dev/null`.strip
    return if python_bin.empty? || !File.executable?(python_bin)

    py_script = <<~PY
      import json, sys, gi
      gi.require_version("Rsvg", "2.0")
      from gi.repository import Rsvg
      for src, dest in json.loads(sys.stdin.read()):
          try:
              h = Rsvg.Handle.new_from_file(src)
              pb = h.get_pixbuf()
              if pb and pb.get_width() > 0 and pb.get_height() > 0:
                  pb.savev(dest, "png", [], [])
          except Exception:
              pass
    PY
    Open3.capture3(python_bin, '-c', py_script, stdin_data: JSON.generate(pairs))
  end

  def self.prepare_docx_images(markdown, tmpdir)
    dest_by_src = {}
    idx = 0
    markdown.to_s.scan(SVG_PATH_RE) do |_prefix, raw_path|
      next if dest_by_src.key?(raw_path) || !File.file?(raw_path)

      idx += 1
      dest_by_src[raw_path] = File.join(tmpdir, "docx_#{idx}_#{File.basename(raw_path, '.*')}.png")
    end
    return markdown if dest_by_src.empty?

    rasterize_svg_pairs(dest_by_src.to_a)
    rewrite_local_svg_paths(markdown) do |raw_path|
      dest = dest_by_src[raw_path]
      dest && File.file?(dest) && File.size?(dest) ? dest : raw_path
    end
  end

  # WeasyPrint mishandles D2's nested <svg> and <mask> clipping rects on negative
  # viewBoxes, rendering only a small bar. Write a sanitized copy into tmpdir
  # during PDF export without modifying the original SVG on disk.
  def self.prepare_pdf_images(markdown, tmpdir)
    idx = 0
    rewrite_local_svg_paths(markdown) do |raw_path|
      svg = File.read(raw_path, encoding: 'UTF-8') rescue nil
      if svg && svg.include?('data-d2-version=')
        clean = svg.dup
        if clean =~ /\A(<\?xml[^>]*\?>\s*)?<svg\b[^>]*>(<svg\b[^>]*>.*<\/svg>)<\/svg>\s*\z/m
          clean = "#{$1}#{$2}"
          clean.sub!(/<svg\b([^>]*)>/) do
            attrs = $1
            ns = +''
            ns << ' xmlns="http://www.w3.org/2000/svg"' unless attrs.include?('xmlns=')
            ns << ' xmlns:xlink="http://www.w3.org/1999/xlink"' unless attrs.include?('xmlns:xlink=')
            "<svg#{ns}#{attrs}>"
          end
        end
        clean.gsub!(/\s+mask="url\([^"]+\)"/, '')
        idx += 1
        dest = File.join(tmpdir, "d2_pdf_#{idx}_#{File.basename(raw_path)}")
        File.write(dest, clean, encoding: 'UTF-8')
        dest
      else
        raw_path
      end
    end
  end

  def self.css_string_escape(str)
    str.to_s.strip.gsub('\\', '\\\\').gsub('"', '\\"').gsub(/[\r\n]+/, ' ')
  end

  def self.prepare_pdf_css(tmpdir, running_header: nil, running_left_header: nil)
    base_css = pdf_css_path
    return nil unless base_css
    right_hdr = running_header.to_s.strip
    left_hdr  = running_left_header.to_s.strip
    return base_css if right_hdr.empty? && left_hdr.empty?

    css_text = File.read(base_css, encoding: 'UTF-8')
    replaced = css_text.dup

    unless right_hdr.empty?
      safe_right = css_string_escape(right_hdr)
      if replaced.match?(/(@top-right\s*\{[^}]*?content:\s*)"[^"]*"/m)
        replaced = replaced.sub(/(@top-right\s*\{[^}]*?content:\s*)"[^"]*"/m) { "#{$1}\"#{safe_right}\"" }
      else
        replaced << "\n@page { @top-right { content: \"#{safe_right}\"; } }\n"
      end
    end

    unless left_hdr.empty?
      safe_left = css_string_escape(left_hdr)
      if replaced.match?(/(@top-left\s*\{[^}]*?content:\s*)"[^"]*"/m)
        replaced = replaced.sub(/(@top-left\s*\{[^}]*?content:\s*)"[^"]*"/m) { "#{$1}\"#{safe_left}\"" }
      else
        replaced << "\n@page { @top-left { content: \"#{safe_left}\"; } }\n"
      end
    end

    out_css = File.join(tmpdir, 'export_pdf.css')
    File.write(out_css, replaced, encoding: 'UTF-8')
    out_css
  end

  def self.render_pdf_with_pandoc(pandoc_bin, rewritten_md, target_pdf, title:, running_header: nil, running_left_header: nil, error_label: 'PDF')
    Dir.mktmpdir('ctlabs-pdf') do |tmpdir|
      pdf_md = prepare_pdf_images(rewritten_md, tmpdir)
      tmp_md = File.join(tmpdir, 'input.md')
      File.write(tmp_md, pdf_md, encoding: 'UTF-8')

      css_path = prepare_pdf_css(tmpdir, running_header: running_header, running_left_header: running_left_header)

      pandoc_args = [
        pandoc_bin,
        '-f', 'markdown',
        '-t', 'html5',
        '-s',
        '--pdf-engine=weasyprint',
        "--metadata=pagetitle:#{title}"
      ]
      pandoc_args.concat(['-c', css_path]) if css_path && File.file?(css_path)
      pandoc_args.concat(['-o', target_pdf, tmp_md])

      _stdout, stderr, status = Open3.capture3(*pandoc_args)
      unless status.success? && File.file?(target_pdf)
        err_msg = stderr.strip.empty? ? "Unknown error during pandoc #{error_label} conversion" : stderr.strip
        return "Failed to convert #{error_label}: #{err_msg}"
      end
    end
    nil
  end

  # Converts Markdown content into a styled PDF document via pandoc + weasyprint,
  # embedding all referenced images and applying clean print stylesheet.
  def self.convert_markdown_to_pdf(content, filename: nil, walkthrough: nil, title: nil)
    require 'open3'
    require 'tmpdir'

    pandoc_bin = `which pandoc 2>/dev/null`.strip
    if pandoc_bin.empty? || !File.executable?(pandoc_bin)
      return { ok: false, error: 'pandoc is not installed on the system. Please ensure pandoc is installed.' }
    end

    weasyprint_bin = `which weasyprint 2>/dev/null`.strip
    if weasyprint_bin.empty? || !File.executable?(weasyprint_bin)
      return { ok: false, error: 'weasyprint is not installed on the system. Please ensure weasyprint is installed.' }
    end

    # Clean up older export note pdf files (>1 hour old)
    Dir.glob(File.join(dir, 'export_note_*_*.pdf')).each do |old_pdf|
      File.delete(old_pdf) rescue nil if File.mtime(old_pdf) < (Time.now - 3600)
    end

    clean_name = if filename && !filename.to_s.strip.empty?
                   File.basename(filename.to_s.strip).gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
                 else
                   "note_#{Time.now.strftime('%Y%m%d_%H%M%S')}.pdf"
                 end
    clean_name = "#{clean_name}.pdf" unless clean_name.downcase.end_with?('.pdf')

    target_pdf = File.join(dir, "export_note_#{SecureRandom.hex(4)}_#{clean_name}")

    rewritten = preprocess_markdown_for_docx(content, walkthrough: walkthrough)
    doc_entry = walkthrough && !walkthrough.to_s.strip.empty? ? load_walkthroughs[walkthrough.to_s] : nil
    header_label = doc_entry ? doc_type_label(doc_entry['doc_type']) : 'Notes'
    running_header = "CTLABS #{header_label}"
    step_title = title.to_s.strip
    step_title = File.basename(clean_name, '.pdf').tr('_', ' ') if step_title.empty?

    err = render_pdf_with_pandoc(
      pandoc_bin, rewritten, target_pdf,
      title: step_title,
      running_header: running_header,
      running_left_header: step_title,
      error_label: 'Markdown to PDF'
    )
    return { ok: false, error: err } if err

    { ok: true, path: target_pdf }
  rescue StandardError => e
    { ok: false, error: "PDF generation error: #{e.message}" }
  end

  # Extracts readable terminal text from asciicast (v1/v2/v3) file by stripping ANSI control codes
  def self.extract_cast_terminal_text(path, max_lines: 80)
    return '' unless File.file?(path)
    raw_output = +""
    File.foreach(path, encoding: 'UTF-8', invalid: :replace, undef: :replace).with_index do |line, idx|
      stripped = line.lstrip
      next if stripped.empty? || stripped.start_with?('#')
      if idx == 0
        hdr = (JSON.parse(stripped) rescue nil)
        if hdr.is_a?(Hash) && hdr['version'].to_i == 1 && hdr['stdout'].is_a?(Array)
          hdr['stdout'].each { |ev| raw_output << ev[1].to_s if ev.is_a?(Array) && ev.size >= 2 }
        end
        next
      end
      begin
        event = JSON.parse(stripped)
        raw_output << event[2].to_s if event.is_a?(Array) && event[1] == 'o'
      rescue StandardError
      end
    end
    # Strip ANSI escape codes
    plain = raw_output.gsub(/\e\[[0-9;?]*[a-zA-Z]/, '')
                       .gsub(/\e\([a-zA-Z]/, '')
                       .gsub(/\r\n/, "\n")
                       .gsub(/\r/, "\n")
    lines = plain.lines.map(&:rstrip).reject(&:empty?)
    lines.first(max_lines).join("\n")
  end

  # Converts an entire walkthrough set (all steps in sequence) into a single, unified styled PDF document
  def self.convert_walkthrough_to_pdf(slug, filename: nil)
    require 'open3'
    require 'tmpdir'

    pandoc_bin = `which pandoc 2>/dev/null`.strip
    if pandoc_bin.empty? || !File.executable?(pandoc_bin)
      return { ok: false, error: 'pandoc is not installed on the system. Please ensure pandoc is installed.' }
    end

    weasyprint_bin = `which weasyprint 2>/dev/null`.strip
    if weasyprint_bin.empty? || !File.executable?(weasyprint_bin)
      return { ok: false, error: 'weasyprint is not installed on the system. Please ensure weasyprint is installed.' }
    end

    bundle = export_bundle(slug)
    steps  = bundle[:recordings] || []
    unint  = bundle[:unintegrated] || []

    if steps.empty? && unint.empty?
      return { ok: false, error: 'No steps or notes found in this walkthrough set.' }
    end

    # Clean up older export walkthrough pdf files (>1 hour old)
    Dir.glob(File.join(dir, 'export_walkthrough_*_*.pdf')).each do |old_pdf|
      File.delete(old_pdf) rescue nil if File.mtime(old_pdf) < (Time.now - 3600)
    end

    label = node_slug(bundle[:name])
    label = bundle[:slug] if label.empty?
    label = 'walkthrough' if label.empty?

    clean_name = if filename && !filename.to_s.strip.empty?
                   File.basename(filename.to_s.strip).gsub(/[^a-zA-Z0-9_.-]+/, '_').sub(/\A_+/, '').sub(/_+\z/, '')
                 else
                   "ctlabs_walkthrough_#{label}_#{Time.now.strftime('%Y%m%d_%H%M%S')}.pdf"
                 end
    clean_name = "#{clean_name}.pdf" unless clean_name.downcase.end_with?('.pdf')

    target_pdf = File.join(dir, "export_walkthrough_#{SecureRandom.hex(4)}_#{clean_name}")

    # Build the combined markdown source document
    doc = []
    set_title = bundle[:name].to_s.strip
    set_title = bundle[:slug] if set_title.empty?
    type_heading = doc_type_label(bundle[:doc_type])
    doc_profile = doc_type_profile(bundle[:doc_type])
    item_singular = doc_profile['singular']
    item_plural = doc_profile['plural']
    numbered_items = doc_profile['numbered']
    total_playable_steps = steps.sum { |s| s[:type] == :folder ? Array(s[:children]).size : 1 }

    doc << "# #{type_heading}: #{set_title}\n"
    doc << "**Set:** `#{bundle[:slug]}` &nbsp;|&nbsp; **Type:** #{type_heading} &nbsp;|&nbsp; **Total #{item_plural}:** #{total_playable_steps} &nbsp;|&nbsp; **Exported:** #{Time.now.strftime('%Y-%m-%d %H:%M')}\n"
    doc << "---\n"
    doc << "## Table of Contents\n"

    step_type_label = lambda do |s|
      case s[:type]
      when :markdown   then 'Markdown Note'
      when :flashcards then "Flashcards (#{s[:cards_count].to_i} cards)"
      when :whiteboard then 'Whiteboard Animation'
      when :cast       then "Terminal (#{s[:node] || 'Console'})"
      when :video      then 'Screen Recording'
      when :folder     then 'Folder'
      else s[:type].to_s.capitalize
      end
    end

    steps.each_with_index do |step, idx|
      num = idx + 1
      if step[:type] == :folder
        children = Array(step[:children])
        f_status_part = step[:status] && step[:status] != 'none' ? " &nbsp;[Status: #{step[:status].capitalize}]" : ""
        doc << "#{num}. [#{num} #{step[:title]}](#step-#{num}) *(Folder — #{children.size} #{children.size == 1 ? 'substep' : 'substeps'}#{f_status_part})*"
        children.each_with_index do |child, cidx|
          sub_num = "#{num}.#{cidx + 1}"
          c_label = step_type_label.call(child)
          c_status = child[:status] && child[:status] != 'none' ? " &nbsp;[Status: #{child[:status].capitalize}]" : ""
          doc << "   - [#{sub_num} #{child[:title]}](#step-#{num}-#{cidx + 1}) *(#{c_label}#{c_status})*"
        end
      else
        t_label = step_type_label.call(step)
        status_part = step[:status] && step[:status] != 'none' ? " &nbsp;[Status: #{step[:status].capitalize}]" : ""
        toc_title = numbered_items ? "#{item_singular} #{num}: #{step[:title]}" : step[:title]
        doc << "#{num}. [#{toc_title}](#step-#{num}) *(#{t_label}#{status_part})*"
      end
    end

    if unint.any?
      doc << "\n### Additional Notes & Recordings (Unintegrated)\n"
      unint.each_with_index do |u, idx|
        u_label = case u[:type]
                  when :markdown then 'Markdown Note'
                  when :cast     then "Terminal (#{u[:node] || 'Console'})"
                  when :video    then 'Screen Recording'
                  else u[:type].to_s.capitalize
                  end
        doc << "- [Appendix #{idx + 1}: #{u[:title]}](#appendix-#{idx + 1}) *(#{u_label})*"
      end
    end

    doc << "\n<div style=\"page-break-before: always;\"></div>\n"

    cast_tmpdir = Dir.mktmpdir('ctlabs-cast-svg')
    cast_img_idx = 0
    render_cast_markdown = lambda do |cast_path, cast_title: nil, cast_node: nil|
      cast_img_idx += 1
      svg_path = File.join(cast_tmpdir, "cast_#{cast_img_idx}.svg")
      if CastRenderer.render_svg(cast_path, svg_path, title: cast_title, node: cast_node)
        "![](#{svg_path})"
      else
        "> [!NOTE]\n> Terminal recording session on node `#{cast_node || 'Console'}`.\n"
      end
    end

    # Render each active step in order
    render_step_section = lambda do |step, heading_prefix, anchor_id, heading_level: '#'|
      doc << "#{heading_level} #{heading_prefix} #{step[:title]} {##{anchor_id}}\n"

      type_badge_label = step_type_label.call(step)
      status_badge = if step[:status] && step[:status] != 'none'
                       "&nbsp;|&nbsp; <strong>Status:</strong> <span class=\"status-badge-#{step[:status]}\">#{step[:status].capitalize}</span>"
                     else
                       ""
                     end
      duration_badge = if step[:duration] && step[:duration].to_f > 0
                         dur_s = step[:duration].to_f
                         dur_str = dur_s >= 60 ? "#{dur_s.to_i / 60}m #{dur_s.to_i % 60}s" : "#{dur_s.round(1)}s"
                         "&nbsp;|&nbsp; <strong>Duration:</strong> #{dur_str}"
                       else
                         ""
                       end

      doc << "<div class=\"step-meta-badge\">"
      doc << "  <span class=\"step-badge step-badge-#{step[:type]}\">#{type_badge_label}</span>"
      doc << "  #{status_badge}"
      doc << "  #{duration_badge}"
      doc << "</div>\n"

      if step[:type] == :markdown
        body = File.read(step[:path], encoding: 'UTF-8') rescue ''
        # Strip redundant first-line H1 if it duplicates the step title
        first_line = body.lines.find { |l| !l.strip.empty? }
        if first_line && first_line.strip =~ /\A#\s+(.+)\z/
          h1_text = $1.strip
          if h1_text.downcase == step[:title].to_s.strip.downcase || h1_text.downcase == step[:id].to_s.strip.downcase
            body = body.sub(first_line, '')
          end
        end
        doc << body
      elsif step[:type] == :cast
        doc << render_cast_markdown.call(step[:path], cast_title: step[:title], cast_node: step[:node])
      elsif step[:type] == :video
        doc << "> [!INFO]\n> **Screen Video Recording**\n>\n> *Recorded screen session: #{step[:title]} (Duration: #{step[:duration].to_f >= 60 ? "#{step[:duration].to_i / 60}m #{step[:duration].to_i % 60}s" : "#{step[:duration].to_f.round(1)}s"})*.\n"
      elsif step[:type] == :whiteboard
        wb_data = (JSON.parse(File.read(step[:path], encoding: 'UTF-8')) rescue {})
        wb_src  = wb_data.is_a?(Hash) ? wb_data['source'].to_s : ''
        wb_cfg  = (wb_data.is_a?(Hash) && wb_data['config'].is_a?(Hash)) ? wb_data['config'] : {}
        rendered = (defined?(D2Service) && !wb_src.strip.empty?) ? D2Service.render_scenes(
          wb_src,
          layout: wb_cfg['layout'] || 'tala',
          theme: wb_cfg['boardStyle'] == 'slate' ? 'slate' : '0',
          sketch: wb_cfg.key?('sketch') ? wb_cfg['sketch'] : true,
          walkthrough: bundle[:slug]
        ) : nil
        if rendered && rendered[:ok] && Array(rendered[:scenes]).any?
          final_scene = rendered[:scenes].last
          cast_img_idx += 1
          svg_path = File.join(cast_tmpdir, "wb_#{cast_img_idx}.svg")
          File.write(svg_path, final_scene[:svg], encoding: 'UTF-8')
          doc << "![#{step[:title]}](#{svg_path})\n"
          narrated = rendered[:scenes].each_with_index.select { |sc, _| !sc[:narration].to_s.strip.empty? }
          if narrated.any?
            doc << "### Narration Script\n"
            narrated.each do |sc, sidx|
              doc << "#{sidx + 1}. **Scene #{sidx + 1}:** #{sc[:narration].to_s.strip}"
            end
            doc << ""
          end
        else
          doc << "> [!NOTE]\n> **Live Whiteboard Animation** (`#{step[:title]}`)\n"
        end
      elsif step[:type] == :flashcards
        fc_data = (JSON.parse(File.read(step[:path], encoding: 'UTF-8')) rescue {})
        fc_set  = fc_data.is_a?(Hash) ? (fc_data['set'].is_a?(Hash) ? fc_data['set'] : fc_data) : {}
        cards   = fc_set.is_a?(Hash) && fc_set['cards'].is_a?(Array) ? fc_set['cards'] : []
        if cards.empty?
          doc << "> *No flashcards in this set.*\n"
        else
          cards.each_with_index do |c, cidx|
            q = c['question'].to_s.strip
            ans = Array(c['answers']).select { |a| a.is_a?(Hash) && a['correct'] }.map { |a| a['text'].to_s.strip }.reject(&:empty?)
            ans = Array(c['answers']).map { |a| a.is_a?(Hash) ? a['text'].to_s.strip : a.to_s.strip }.reject(&:empty?) if ans.empty?
            doc << "**Q#{cidx + 1}.** #{q}\n"
            doc << "- **Answer:** #{ans.join('; ')}\n" unless ans.empty?
            info = c['info'].to_s.strip
            doc << "- *Note:* #{info}\n" unless info.empty?
            doc << ""
          end
        end
      end

      doc << "\n<div style=\"page-break-before: always;\"></div>\n"
    end

    steps.each_with_index do |step, idx|
      num = idx + 1
      if step[:type] == :folder
        children = Array(step[:children])
        doc << "# #{num} #{step[:title]} {#step-#{num}}\n"
        f_status_badge = if step[:status] && step[:status] != 'none'
                           "&nbsp;|&nbsp; <strong>Status:</strong> <span class=\"status-badge-#{step[:status]}\">#{step[:status].capitalize}</span>"
                         else
                           ""
                         end
        doc << "<div class=\"step-meta-badge\"><span class=\"step-badge step-badge-folder\">Folder &mdash; #{children.size} #{children.size == 1 ? 'substep' : 'substeps'}</span> #{f_status_badge}</div>\n"
        if children.empty?
          doc << "> *This folder has no steps.*\n"
          doc << "\n<div style=\"page-break-before: always;\"></div>\n"
        else
          children.each_with_index do |child, cidx|
            render_step_section.call(child, "#{num}.#{cidx + 1}", "step-#{num}-#{cidx + 1}", heading_level: '##')
          end
        end
      else
        heading_prefix = numbered_items ? "#{item_singular} #{num}:" : ""
        render_step_section.call(step, heading_prefix, "step-#{num}", heading_level: '#')
      end
    end

    # Render unintegrated notes as an appendix if any
    if unint.any?
      doc << "# Appendix: Additional Notes & Recordings {#appendix}\n"
      unint.each_with_index do |u, idx|
        unum = idx + 1
        doc << "## Appendix #{unum}: #{u[:title]} {#appendix-#{unum}}\n"
        if u[:type] == :markdown
          ubody = File.read(u[:path], encoding: 'UTF-8') rescue ''
          doc << ubody
        elsif u[:type] == :cast
          doc << render_cast_markdown.call(u[:path], cast_title: u[:title], cast_node: u[:node])
        elsif u[:type] == :video
          doc << "> Screen recording: #{u[:title]}\n"
        end
        doc << "\n<div style=\"page-break-before: always;\"></div>\n" unless idx == unint.size - 1
      end
    end

    combined_markdown = doc.join("\n")

    # Preprocess all markdown (resolve image paths, dimensions, callouts)
    rewritten = preprocess_markdown_for_docx(combined_markdown, walkthrough: bundle[:slug])
    running_header = "CTLABS #{type_heading}"
    title = set_title.empty? ? File.basename(clean_name, '.pdf').tr('_', ' ') : set_title

    err = render_pdf_with_pandoc(
      pandoc_bin, rewritten, target_pdf,
      title: title,
      running_header: running_header,
      running_left_header: title,
      error_label: "#{type_heading} to PDF"
    )
    return { ok: false, error: err } if err

    { ok: true, path: target_pdf }
  rescue StandardError => e
    { ok: false, error: "Walkthrough PDF generation error: #{e.message}" }
  ensure
    FileUtils.rm_rf(cast_tmpdir) if defined?(cast_tmpdir) && cast_tmpdir && Dir.exist?(cast_tmpdir)
  end
end
