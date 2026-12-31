/**
 * -----------------------------------------------------------------------------
 * File        : ctlabs/js/markdown_editor.js
 * Description : Markdown Editor, CodeMirror, Graphviz & Git Versioning for ctlabs
 * License     : MIT License
 * -----------------------------------------------------------------------------
 */

(function() {
  'use strict';

  // --- DOM Elements ---
  const mdContainer = document.getElementById('md-container');
  const mdTextarea = document.getElementById('md-textarea');
  const mdContentArea = document.getElementById('md-content-area');
  const mdPreviewPane = document.getElementById('md-preview-pane');
  const mdEditPane = document.getElementById('md-edit-pane');
  const mdSplitter = document.getElementById('md-splitter');
  const mdSaveStatus = document.getElementById('md-save-status');
  const mdTabPreview = document.getElementById('md-tab-preview');
  const mdTabEdit = document.getElementById('md-tab-edit');
  const mdTabSplit = document.getElementById('md-tab-split');
  const mdInsertImgBtn = document.getElementById('md-insert-img-btn');
  const mdImgFileInput = document.getElementById('md-img-file-input');

  const mdGraphvizBtn = document.getElementById('md-graphviz-btn');
  const mdGraphvizModal = document.getElementById('md-graphviz-modal');
  const mdGraphvizName = document.getElementById('md-graphviz-name');
  const mdGraphvizExisting = document.getElementById('md-graphviz-existing');
  const mdGraphvizOpenBtn = document.getElementById('md-graphviz-open-btn');
  const mdGraphvizOpenMenu = document.getElementById('md-graphviz-open-menu');
  const mdGraphvizOpenList = document.getElementById('md-graphviz-open-list');
  const mdGraphvizNewBtn = document.getElementById('md-graphviz-new-btn');
  const mdGraphvizNewModal = document.getElementById('md-graphviz-new-modal');
  const mdGraphvizNewNameInput = document.getElementById('md-graphviz-new-name-input');
  const mdGraphvizNewKindDot = document.getElementById('md-graphviz-new-kind-dot');
  const mdGraphvizNewKindD2 = document.getElementById('md-graphviz-new-kind-d2');
  const mdGraphvizNewKindMermaid = document.getElementById('md-graphviz-new-kind-mermaid');
  const mdGraphvizNewTemplateSelect = document.getElementById('md-graphviz-new-template-select');
  const mdGraphvizNewThemeSelect = document.getElementById('md-graphviz-new-theme-select');
  const mdGraphvizNewEngineSelect = document.getElementById('md-graphviz-new-engine-select');
  const mdGraphvizNewDotEngineWrap = document.getElementById('md-graphviz-new-dot-engine-wrap');
  const mdGraphvizNewD2LayoutWrap = document.getElementById('md-graphviz-new-d2-layout-wrap');
  const mdGraphvizNewD2LayoutSelect = document.getElementById('md-graphviz-new-d2-layout-select');
  const mdGraphvizNewMermaidLookWrap = document.getElementById('md-graphviz-new-mermaid-look-wrap');
  const mdGraphvizNewMermaidLookSelect = document.getElementById('md-graphviz-new-mermaid-look-select');
  const mdGraphvizNewModalCreate = document.getElementById('md-graphviz-new-modal-create');
  const mdGraphvizNewModalCancel = document.getElementById('md-graphviz-new-modal-cancel');
  const mdGraphvizNewModalClose = document.getElementById('md-graphviz-new-modal-close');
  const mdGraphvizNewError = document.getElementById('md-graphviz-new-error');
  const mdGraphvizNewTemplateDesc = document.getElementById('md-graphviz-new-template-desc');
  const mdGraphvizNewPreviewContainer = document.getElementById('md-graphviz-new-preview-container');
  const mdGraphvizNewPreviewLoading = document.getElementById('md-graphviz-new-preview-loading');
  const mdGraphvizNewPreviewSvg = document.getElementById('md-graphviz-new-preview-svg');
  const mdGraphvizNewPreviewStatus = document.getElementById('md-graphviz-new-preview-status');
  const mdGraphvizSaveAsNewBtn = document.getElementById('md-graphviz-save-as-new-btn');
  const mdGraphvizModeBadge = document.getElementById('md-graphviz-mode-badge');
  const mdGraphvizEngine = document.getElementById('md-graphviz-engine');
  const mdGraphvizTemplate = document.getElementById('md-graphviz-template');
  const mdGraphvizTabSource = document.getElementById('md-graphviz-tab-source');
  const mdGraphvizTabSourceLabel = document.getElementById('md-graphviz-tab-source-label');
  const mdGraphvizTabDot = document.getElementById('md-graphviz-tab-dot');
  const mdGraphvizTabDotLabel = document.getElementById('md-graphviz-tab-dot-label');
  const mdGraphvizTabDotBadge = document.getElementById('md-graphviz-tab-dot-badge');
  const mdD2TabAscii = document.getElementById('md-d2-tab-ascii');
  const mdD2AsciiContainer = document.getElementById('md-d2-ascii-container');
  const mdD2AsciiMode = document.getElementById('md-d2-ascii-mode');
  const mdD2AsciiInsertBtn = document.getElementById('md-d2-ascii-insert-btn');
  const mdD2AsciiCopyBtn = document.getElementById('md-d2-ascii-copy-btn');
  const mdD2AsciiCopyText = document.getElementById('md-d2-ascii-copy-text');
  const mdD2AsciiOutput = document.getElementById('md-d2-ascii-output');
  const mdGraphvizDotHeaderLabel = document.getElementById('md-graphviz-dot-header-label');
  const mdDiagramKindDot = document.getElementById('md-diagram-kind-dot');
  const mdDiagramKindD2 = document.getElementById('md-diagram-kind-d2');
  const mdDiagramKindMermaid = document.getElementById('md-diagram-kind-mermaid');
  const mdD2BlocksWrapper = document.getElementById('md-d2-blocks-wrapper');
  const mdD2BlocksBtn = document.getElementById('md-d2-blocks-btn');
  const mdD2BlocksMenu = document.getElementById('md-d2-blocks-menu');
  const mdMermaidBlocksWrapper = document.getElementById('md-mermaid-blocks-wrapper');
  const mdMermaidBlocksBtn = document.getElementById('md-mermaid-blocks-btn');
  const mdMermaidBlocksMenu = document.getElementById('md-mermaid-blocks-menu');
  const mdD2IconsWrapper = document.getElementById('md-d2-icons-wrapper');
  const mdD2IconsBtn = document.getElementById('md-d2-icons-btn');
  const mdD2IconsMenu = document.getElementById('md-d2-icons-menu');
  const mdD2IconsSearch = document.getElementById('md-d2-icons-search');
  const mdD2IconsGrid = document.getElementById('md-d2-icons-grid');
  const mdD2IconsCats = document.getElementById('md-d2-icons-cats');
  const mdD2IconsFooterPreview = document.getElementById('md-d2-icons-footer-preview');
  const mdD2AnimateBtn = document.getElementById('md-d2-animate-btn');
  const mdGvEmojiBtn = document.getElementById('md-gv-emoji-btn');
  const mdGvEmojiMenu = document.getElementById('md-gv-emoji-menu');
  const mdGvEmojiSearch = document.getElementById('md-gv-emoji-search');
  const mdGvEmojiCats = document.getElementById('md-gv-emoji-cats');
  const mdGvEmojiGrid = document.getElementById('md-gv-emoji-grid');
  const mdGvEmojiFooterPreview = document.getElementById('md-gv-emoji-footer-preview');
  const mdD2Layout = document.getElementById('md-d2-layout');
  const mdD2Theme = document.getElementById('md-d2-theme');
  const mdMermaidTheme = document.getElementById('md-mermaid-theme');
  const mdMermaidLook = document.getElementById('md-mermaid-look');
  const mdGraphvizEngineGroup = document.getElementById('md-graphviz-engine-group');
  const mdD2SettingsGroup = document.getElementById('md-d2-settings-group');
  const mdMermaidSettingsGroup = document.getElementById('md-mermaid-settings-group');
  const mdGraphvizModalTitleText = document.getElementById('md-graphviz-modal-title-text');
  let mdDiagramKind = 'dot';
  const mdGraphvizBlocksBtn = document.getElementById('md-graphviz-blocks-btn');
  const mdGraphvizBlocksMenu = document.getElementById('md-graphviz-blocks-menu');
  const mdGraphvizDotContainer = document.getElementById('md-graphviz-dot-container');
  const mdGraphvizDotOutput = document.getElementById('md-graphviz-dot-output');
  const mdGraphvizDotUseBtn = document.getElementById('md-graphviz-dot-use-btn');
  const mdGraphvizDotCopyBtn = document.getElementById('md-graphviz-dot-copy-btn');
  const mdGraphvizDotCopyText = document.getElementById('md-graphviz-dot-copy-text');
  const mdGraphvizSource = document.getElementById('md-graphviz-source');
  const mdGraphvizEditorContainer = document.getElementById('md-graphviz-editor-container');
  const mdGraphvizFontDec = document.getElementById('md-graphviz-font-dec');
  const mdGraphvizFontInc = document.getElementById('md-graphviz-font-inc');
  const mdGraphvizFontSizeLabel = document.getElementById('md-graphviz-font-size-label');
  const mdGraphvizFontFamily = document.getElementById('md-graphviz-font-family');
  const mdGraphvizWrapBtn = document.getElementById('md-graphviz-wrap-btn');
  const mdGraphvizVimBtn = document.getElementById('md-graphviz-vim-btn');
  const mdGraphvizSettingsWrapper = document.getElementById('md-graphviz-settings-wrapper');
  const mdGraphvizSettingsBtn = document.getElementById('md-graphviz-settings-btn');
  const mdGraphvizSettingsMenu = document.getElementById('md-graphviz-settings-menu');
  const mdGraphvizSettingWrapCheckbox = document.getElementById('md-graphviz-setting-wrap-checkbox');
  const mdGraphvizSettingVimCheckbox = document.getElementById('md-graphviz-setting-vim-checkbox');
  const mdGraphvizCustomBlocksContainer = document.getElementById('md-graphviz-custom-blocks-container');
  const mdGraphvizBlockModal = document.getElementById('md-graphviz-block-modal');
  const mdGraphvizBlockModalClose = document.getElementById('md-graphviz-block-modal-close');
  const mdGraphvizBlockModalTitle = document.getElementById('md-graphviz-block-modal-title');
  const mdGraphvizBlockName = document.getElementById('md-graphviz-block-name');
  const mdGraphvizBlockCode = document.getElementById('md-graphviz-block-code');
  const mdGraphvizBlockSnippet = document.getElementById('md-graphviz-block-snippet');
  const mdGraphvizBlockDesc = document.getElementById('md-graphviz-block-desc');
  const mdGraphvizBlockError = document.getElementById('md-graphviz-block-error');
  const mdGraphvizBlockCancelBtn = document.getElementById('md-graphviz-block-cancel-btn');
  const mdGraphvizBlockSaveBtn = document.getElementById('md-graphviz-block-save-btn');
  const mdGraphvizVimStatusBar = document.getElementById('md-graphviz-vim-status-bar');
  const mdGraphvizVimStatusMode = document.getElementById('md-graphviz-vim-status-mode');
  const mdGraphvizVimStatusKey = document.getElementById('md-graphviz-vim-status-key');
  const mdGraphvizBgWhite = document.getElementById('md-graphviz-bg-white');
  const mdGraphvizBgSlate = document.getElementById('md-graphviz-bg-slate');
  const mdGraphvizBgChecker = document.getElementById('md-graphviz-bg-checker');
  const mdGraphvizBgPicker = document.getElementById('md-graphviz-bg-picker');
  const mdGraphvizPreview = document.getElementById('md-graphviz-preview');
  const mdGraphvizPreviewImg = document.getElementById('md-graphviz-preview-img');
  const mdGraphvizPreviewEmpty = document.getElementById('md-graphviz-preview-empty');
  const mdGraphvizError = document.getElementById('md-graphviz-error');
  const mdGraphvizStatus = document.getElementById('md-graphviz-status');
  const mdGraphvizRenderBtn = document.getElementById('md-graphviz-render-btn');
  const mdGraphvizDownloadBtn = document.getElementById('md-graphviz-download-btn');
  const mdGraphvizSaveNewBtn = document.getElementById('md-graphviz-save-new-btn');
  const mdGraphvizInsertBtn = document.getElementById('md-graphviz-insert-btn');
  const mdGraphvizInsertText = document.getElementById('md-graphviz-insert-text');
  const mdGraphvizInsertIcon = document.getElementById('md-graphviz-insert-icon');
  const mdGraphvizCloseBtn = document.getElementById('md-graphviz-close-btn');
  const mdGraphvizZoomIn = document.getElementById('md-graphviz-zoom-in');
  const mdGraphvizZoomOut = document.getElementById('md-graphviz-zoom-out');
  const mdGraphvizZoomReset = document.getElementById('md-graphviz-zoom-reset');
  const mdGraphvizZoomFit = document.getElementById('md-graphviz-zoom-fit');
  const mdGraphvizSplitContainer = document.getElementById('md-graphviz-split-container');
  const mdGraphvizSplitter = document.getElementById('md-graphviz-splitter');
  const mdGraphvizSplitterGrip = document.getElementById('md-graphviz-splitter-grip');
  const mdGraphvizSourcePane = document.getElementById('md-graphviz-source-pane');
  const mdGraphvizPreviewPane = document.getElementById('md-graphviz-preview-pane');
  const mdGraphvizLayoutSide = document.getElementById('md-graphviz-layout-side');
  const mdGraphvizLayoutStack = document.getElementById('md-graphviz-layout-stack');

  const mdTagsBtn = document.getElementById('md-tags-btn');
  const mdSaveBtn = document.getElementById('md-save-btn');
  const mdSaveBtnText = document.getElementById('md-save-btn-text');
  const mdGitWrapper = document.getElementById('md-git-wrapper');
  const mdGitBtn = document.getElementById('md-git-btn');
  const mdGitMenu = document.getElementById('md-git-menu');
  const mdGitCommitBtn = document.getElementById('md-git-commit-btn');
  const mdGitHistoryBtn = document.getElementById('md-git-history-btn');
  const gitHistoryBtn = document.getElementById('git-history-btn');
  const gitHistoryModal = document.getElementById('git-history-modal');
  const gitHistoryScopeBadge = document.getElementById('git-history-scope-badge');
  const gitHistoryList = document.getElementById('git-history-list');
  const gitWorkingTreeBadge = document.getElementById('git-working-tree-badge');
  const gitSnapshotMsg = document.getElementById('git-snapshot-msg');
  const gitSnapshotBtn = document.getElementById('git-snapshot-btn');
  const gitDiffTitle = document.getElementById('git-diff-title');
  const gitDiffMeta = document.getElementById('git-diff-meta');
  const gitDiffActions = document.getElementById('git-diff-actions');
  const gitDiffBody = document.getElementById('git-diff-body');
  const gitRestoreBtn = document.getElementById('git-restore-btn');
  const gitDiscardBtn = document.getElementById('git-discard-btn');

  const mdSettingsWrapper = document.getElementById('md-settings-wrapper');
  const mdSettingsBtn = document.getElementById('md-settings-btn');
  const mdSettingsMenu = document.getElementById('md-settings-menu');
  const mdSettingSplitCheckbox = document.getElementById('md-setting-split-checkbox');
  const mdSettingWrapCheckbox = document.getElementById('md-setting-wrap-checkbox');
  const mdSettingVimCheckbox = document.getElementById('md-setting-vim-checkbox');
  const mdSettingAutosaveSelect = document.getElementById('md-setting-autosave-select');

  const mdVimStatusBar = document.getElementById('md-vim-status-bar');
  const mdVimStatusMode = document.getElementById('md-vim-status-mode');
  const mdVimStatusKey = document.getElementById('md-vim-status-key');

  const mdEmojiWrapper = document.getElementById('md-emoji-wrapper');
  const mdEmojiBtn = document.getElementById('md-emoji-btn');
  const mdEmojiMenu = document.getElementById('md-emoji-menu');
  const mdEmojiSearch = document.getElementById('md-emoji-search');
  const mdEmojiSearchClear = document.getElementById('md-emoji-search-clear');
  const mdEmojiGrid = document.getElementById('md-emoji-grid');
  const mdEmojiFooterPreview = document.getElementById('md-emoji-footer-preview');
  const mdEmojiCatBtns = document.querySelectorAll('.md-emoji-cat-btn');
  const mdEmojiCatPrev = document.getElementById('md-emoji-cat-prev');
  const mdEmojiCatNext = document.getElementById('md-emoji-cat-next');
  const mdEmojiCatViewport = document.getElementById('md-emoji-cat-viewport');
  const mdEmojiCatMenuBtn = document.getElementById('md-emoji-cat-menu-btn');
  const mdEmojiCatDropdown = document.getElementById('md-emoji-cat-dropdown');
  const mdEmojiMenuItems = document.querySelectorAll('.md-emoji-menu-item');

  const mdSnippetsWrapper = document.getElementById('md-snippets-wrapper');
  const mdSnippetsBtn = document.getElementById('md-snippets-btn');
  const mdSnippetsMenu = document.getElementById('md-snippets-menu');

  // --- State Variables ---
  let mdCodeEditor = null;
  let currentMdMode = 'preview';
  let mdCache = {};
  let mdRenderTimeout = null;
  let mdIsDirty = false;
  let mdLastSavedContent = null;
  let mdAutoSaveTimer = null;
  let mdIsSaving = false;
  let mdIsLoading = false;
  let mdSaveStatusTimer = null;

  // Auto-save interval in ms (default 0 = off/manual; 2000, 5000, 15000, etc.)
  let mdAutoSaveInterval = 0;
  try {
    const savedInterval = localStorage.getItem('ctlabs_md_autosave_interval');
    if (savedInterval !== null) {
      const parsed = parseInt(savedInterval, 10);
      if (!isNaN(parsed) && parsed >= 0) {
        mdAutoSaveInterval = parsed;
      }
    }
  } catch (e) {}

  let mdSplitMode = false;
  try {
    mdSplitMode = localStorage.getItem('ctlabs_md_split_mode') === 'true';
  } catch (e) {}

  let mdWrapCode = false;
  try {
    mdWrapCode = localStorage.getItem('ctlabs_md_wrap_code') === 'true';
  } catch (e) {}

  let mdVimMode = false;
  try {
    mdVimMode = localStorage.getItem('ctlabs_md_vim_mode') === 'true';
  } catch (e) {}

  let mdSplitRatio = 50;
  try {
    const savedMdSplit = localStorage.getItem('ctlabs_md_split_ratio');
    if (savedMdSplit) {
      const parsed = parseFloat(savedMdSplit);
      if (!isNaN(parsed) && parsed >= 15 && parsed <= 85) {
        mdSplitRatio = parsed;
      }
    }
  } catch (e) {}

  // Utilities
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  if (!window.escapeHtml) {
    window.escapeHtml = escapeHtml;
  }

  // Scope helpers
  function getActiveWalkthrough() {
    return window.activeWalkthrough || localStorage.getItem('ctlabs_active_walkthrough') || '';
  }

  function getActiveId() {
    return window.activeId || null;
  }

  function getActiveDataType() {
    return window.activeDataType || 'markdown';
  }

  function getActiveNoteTitle() {
    const id = getActiveId();
    if (!id) return '';
    const item = document.querySelector(`.rec-item[data-id="${CSS.escape(id)}"]`);
    return item ? (item.getAttribute('data-title') || id) : id;
  }

  // Helper for dropped files
  function getDroppedFiles(dt) {
    if (!dt) return [];
    if (dt.files && dt.files.length > 0) {
      return Array.from(dt.files);
    }
    if (dt.items && dt.items.length > 0) {
      const list = [];
      for (let i = 0; i < dt.items.length; i++) {
        const item = dt.items[i];
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) list.push(f);
        }
      }
      if (list.length > 0) return list;
    }
    return [];
  }

  function stepIdFromHref(href) {
    if (!href) return null;
    const clean = href.trim();
    if (clean.startsWith('#step-')) return clean.substring(6);
    if (clean.startsWith('step://')) return clean.substring(7);
    return null;
  }

  // --- UI Updates for Settings & Vim ---
  function updateVimModeIndicator(e) {
    if (!mdVimStatusMode) return;
    let mode = e ? e.mode : null;
    let subMode = e ? e.subMode : '';
    if (!mode && mdCodeEditor && mdCodeEditor.state && mdCodeEditor.state.vim) {
      const vState = mdCodeEditor.state.vim;
      if (vState.insertMode) mode = 'insert';
      else if (vState.visualMode) mode = 'visual';
      else mode = 'normal';
    }
    if (!mode) mode = 'normal';

    if (mode === 'insert') {
      mdVimStatusMode.textContent = '-- INSERT --';
      mdVimStatusMode.style.color = '#22c55e';
    } else if (mode === 'visual') {
      if (subMode === 'linewise') {
        mdVimStatusMode.textContent = '-- VISUAL LINE --';
      } else if (subMode === 'block') {
        mdVimStatusMode.textContent = '-- VISUAL BLOCK --';
      } else {
        mdVimStatusMode.textContent = '-- VISUAL --';
      }
      mdVimStatusMode.style.color = '#f59e0b';
    } else if (mode === 'replace') {
      mdVimStatusMode.textContent = '-- REPLACE --';
      mdVimStatusMode.style.color = '#ef4444';
    } else {
      mdVimStatusMode.textContent = '-- NORMAL --';
      mdVimStatusMode.style.color = '#38bdf8';
    }
    if (mdVimStatusKey) mdVimStatusKey.textContent = '';
  }

  function updateMdSettingsBtnUI() {
    if (mdSettingsBtn) {
      const icon = mdSettingsBtn.querySelector('i');
      const isCustom = mdSplitMode || mdWrapCode || mdVimMode || (mdAutoSaveInterval !== 5000);
      if (icon) {
        icon.style.color = isCustom ? '#38bdf8' : '#94a3b8';
      }
      const hints = [];
      if (mdSplitMode) hints.push('Split mode');
      if (mdWrapCode) hints.push('Wrap code');
      if (mdVimMode) hints.push('Vi mode');
      if (mdAutoSaveInterval === 0) hints.push('Autosave: Off');
      else hints.push(`Autosave: ${mdAutoSaveInterval / 1000}s`);
      mdSettingsBtn.title = hints.length > 0 ? `Editor settings (${hints.join(', ')})` : 'Editor settings';
    }
  }

  function updateMdSplitModeUI() {
    if (mdSettingSplitCheckbox) {
      mdSettingSplitCheckbox.checked = mdSplitMode;
    }
    updateMdSettingsBtnUI();
  }

  function updateMdWrapCodeUI() {
    if (mdPreviewPane) {
      if (mdWrapCode) {
        mdPreviewPane.classList.add('wrap-code');
      } else {
        mdPreviewPane.classList.remove('wrap-code');
      }
    }
    if (mdSettingWrapCheckbox) {
      mdSettingWrapCheckbox.checked = mdWrapCode;
    }
    updateMdSettingsBtnUI();
  }

  function updateMdVimModeUI() {
    if (mdSettingVimCheckbox) {
      mdSettingVimCheckbox.checked = mdVimMode;
    }
    if (mdVimStatusBar) {
      mdVimStatusBar.style.display = mdVimMode ? 'inline-flex' : 'none';
    }
    const hints = document.getElementById('md-vim-hints');
    if (hints) {
      hints.style.display = mdVimMode ? 'inline' : 'none';
    }
    if (mdCodeEditor) {
      const currentKeyMap = mdCodeEditor.getOption('keyMap') || 'default';
      if (mdVimMode) {
        ensureCodeMirrorVimClipboard();
        if (!currentKeyMap.startsWith('vim')) {
          mdCodeEditor.setOption('keyMap', 'vim');
          updateVimModeIndicator({ mode: 'normal' });
        }
      } else {
        if (currentKeyMap.startsWith('vim')) {
          mdCodeEditor.setOption('keyMap', 'default');
        }
      }
    }
    updateMdSettingsBtnUI();
  }

  function updateMdAutosaveUI() {
    if (mdSettingAutosaveSelect) {
      mdSettingAutosaveSelect.value = String(mdAutoSaveInterval);
    }
    updateMdSettingsBtnUI();
  }

  function updateMdSettingsUI() {
    updateMdSplitModeUI();
    updateMdWrapCodeUI();
    updateMdVimModeUI();
    updateMdAutosaveUI();
  }

  // --- Extended Markdown Preprocessing ---
  function preprocessExtendedMarkdown(text) {
    if (!text) return '';
    // Normalize any legacy /recordings/images/ paths to relative images/
    text = text.replace(/!\[([^\]]*)\]\((?:(?:\.?\/)?(?:recordings?\/+)+)(?:images\/)([^)\s]+)(.*?)\)/g, '![$1](images/$2$3)');

    // Equal syntax: ![alt](url =300x200), ![alt](url =300), ![alt](url =50%)
    text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\s+=(\d+(?:%|px)?)(?:x(\d+(?:%|px)?))?\)/g, (match, alt, url, w, h) => {
      const dim = h ? `${w}x${h}` : w;
      const cleanAlt = alt ? `${alt}|${dim}` : dim;
      return `![${cleanAlt}](${url})`;
    });

    // Curly attribute syntax: ![alt](url){width=300 height=200}, ![alt](url){300x200}
    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)\{([^}]+)\}/g, (match, alt, url, attrs) => {
      let w = '', h = '';
      const dimMatch = attrs.match(/(\d+(?:%|px)?)\s*x\s*(\d+(?:%|px)?)/i);
      if (dimMatch) {
        w = dimMatch[1];
        h = dimMatch[2];
      } else {
        const wMatch = attrs.match(/width\s*[:=]\s*["']?(\d+(?:%|px)?)["']?/i);
        const hMatch = attrs.match(/height\s*[:=]\s*["']?(\d+(?:%|px)?)["']?/i);
        if (wMatch) w = wMatch[1];
        if (hMatch) h = hMatch[1];
        if (!w && !h) {
          const singleDim = attrs.match(/(\d+(?:%|px)?)/);
          if (singleDim) w = singleDim[1];
        }
      }
      const dim = (w && h) ? `${w}x${h}` : (w || h);
      if (dim) {
        const cleanAlt = alt ? `${alt}|${dim}` : dim;
        return `![${cleanAlt}](${url})`;
      }
      return match;
    });

    // Emoji shortcodes replacement (:rocket: -> 🚀)
    if (typeof replaceEmojiShortcodes === 'function') {
      text = replaceEmojiShortcodes(text);
    }

    return text;
  }

  function updateCursorPos(line, ch) {
    const el = document.getElementById('md-editor-cursor-pos');
    if (el) el.textContent = `Ln ${line + 1}, Col ${ch + 1}`;
  }

  function showMdStatus(state, msg) {
    clearTimeout(mdSaveStatusTimer);
    const saveStatusEl = mdSaveStatus || document.getElementById('md-save-status');
    const saveIcon = mdSaveBtn ? mdSaveBtn.querySelector('i') : null;

    if (state === 'dirty') {
      if (saveStatusEl) {
        saveStatusEl.innerHTML = '<i class="fas fa-pencil-alt" style="color: #f59e0b; margin-right: 4px;"></i> <span style="color: #cbd5e1;">Unsaved edits...</span>';
        saveStatusEl.style.display = 'inline-flex';
      }
      if (mdSaveBtn) {
        mdSaveBtn.style.borderColor = '#38bdf8';
        mdSaveBtn.style.background = '#1e293b';
        mdSaveBtn.style.color = '#38bdf8';
        if (saveIcon) {
          saveIcon.className = 'fas fa-save';
          saveIcon.style.color = '#38bdf8';
        }
        if (mdSaveBtnText) mdSaveBtnText.textContent = 'Save *';
        mdSaveBtn.title = 'Save uncommitted edits to disk (Ctrl+S)';
      }
    } else if (state === 'saving') {
      const text = msg || 'Saving...';
      if (saveStatusEl) {
        saveStatusEl.innerHTML = `<i class="fas fa-spinner fa-spin" style="color: #38bdf8; margin-right: 4px;"></i> <span style="color: #94a3b8;">${text}</span>`;
        saveStatusEl.style.display = 'inline-flex';
      }
      if (mdSaveBtn) {
        mdSaveBtn.style.borderColor = '#38bdf8';
        mdSaveBtn.style.background = '#1e293b';
        mdSaveBtn.style.color = '#94a3b8';
        if (saveIcon) {
          saveIcon.className = 'fas fa-spinner fa-spin';
          saveIcon.style.color = '#38bdf8';
        }
        if (mdSaveBtnText) mdSaveBtnText.textContent = 'Saving...';
      }
    } else if (state === 'saved') {
      const text = msg || 'Saved';
      if (saveStatusEl) {
        saveStatusEl.innerHTML = `<i class="fas fa-check-circle" style="color: #10b981; margin-right: 4px;"></i> <span style="color: #10b981; font-weight: 600;">${text}</span>`;
        saveStatusEl.style.display = 'inline-flex';
      }
      if (mdSaveBtn) {
        mdSaveBtn.style.borderColor = '#10b981';
        mdSaveBtn.style.background = '#065f46';
        mdSaveBtn.style.color = '#ecfdf5';
        if (saveIcon) {
          saveIcon.className = 'fas fa-check';
          saveIcon.style.color = '#34d399';
        }
        if (mdSaveBtnText) mdSaveBtnText.textContent = 'Saved!';
        setTimeout(() => {
          if (!mdIsDirty && mdSaveBtn) {
            mdSaveBtn.style.borderColor = '#475569';
            mdSaveBtn.style.background = '#1e293b';
            mdSaveBtn.style.color = '#cbd5e1';
            const curIcon = mdSaveBtn.querySelector('i');
            if (curIcon) {
              curIcon.className = 'fas fa-save';
              curIcon.style.color = '#38bdf8';
            }
            if (mdSaveBtnText) mdSaveBtnText.textContent = 'Save';
            mdSaveBtn.title = 'Save note to disk (Ctrl+S)';
          }
        }, 1800);
      }
      mdSaveStatusTimer = setTimeout(() => {
        if (!mdIsDirty && saveStatusEl) saveStatusEl.style.display = 'none';
      }, 2500);
    } else if (state === 'error') {
      const text = msg || 'Save failed';
      if (saveStatusEl) {
        saveStatusEl.innerHTML = `<i class="fas fa-exclamation-triangle" style="color: #ef4444; margin-right: 4px;"></i> <span style="color: #ef4444;">${text}</span>`;
        saveStatusEl.style.display = 'inline-flex';
      }
      if (mdSaveBtn) {
        mdSaveBtn.style.borderColor = '#ef4444';
        mdSaveBtn.style.background = '#450a0a';
        mdSaveBtn.style.color = '#f87171';
        if (saveIcon) {
          saveIcon.className = 'fas fa-exclamation-triangle';
          saveIcon.style.color = '#ef4444';
        }
        if (mdSaveBtnText) mdSaveBtnText.textContent = 'Save !';
      }
    }
  }

  function onMarkdownContentChanged() {
    if (mdIsLoading) return;
    const current = mdCodeEditor ? mdCodeEditor.getValue() : (mdTextarea ? mdTextarea.value : '');
    if (mdTextarea && mdCodeEditor) {
      mdTextarea.value = current;
    }
    if (currentMdMode === 'split') {
      clearTimeout(mdRenderTimeout);
      mdRenderTimeout = setTimeout(renderMarkdownPreview, 120);
    }

    if (mdLastSavedContent !== null && current !== mdLastSavedContent) {
      mdIsDirty = true;
      showMdStatus('dirty');
      clearTimeout(mdAutoSaveTimer);
      if (mdAutoSaveInterval > 0) {
        mdAutoSaveTimer = setTimeout(() => {
          saveMarkdownContent(true);
        }, mdAutoSaveInterval);
      }
    } else if (current === mdLastSavedContent) {
      mdIsDirty = false;
      if (mdSaveStatus && !mdIsSaving) mdSaveStatus.style.display = 'none';
    }
  }

  function ensureCodeMirrorFoldHelpers() {
    if (typeof CodeMirror === 'undefined' || !CodeMirror.helpers || !CodeMirror.helpers.fold) return;
    try {
      if (CodeMirror.helpers.fold.markdown && !CodeMirror.helpers.fold.gfm) {
        if (CodeMirror.helpers.fold.combine && CodeMirror.helpers.fold.brace && CodeMirror.helpers.fold.indent) {
          CodeMirror.registerHelper('fold', 'gfm', CodeMirror.helpers.fold.combine(
            CodeMirror.helpers.fold.markdown,
            CodeMirror.helpers.fold.brace,
            CodeMirror.helpers.fold.indent
          ));
        } else {
          CodeMirror.registerHelper('fold', 'gfm', CodeMirror.helpers.fold.markdown);
        }
      }
      if (CodeMirror.helpers.fold.brace && !CodeMirror.helpers.fold.dot) {
        if (CodeMirror.helpers.fold.combine && CodeMirror.helpers.fold.comment && CodeMirror.helpers.fold.indent) {
          CodeMirror.registerHelper('fold', 'dot', CodeMirror.helpers.fold.combine(
            CodeMirror.helpers.fold.brace,
            CodeMirror.helpers.fold.comment,
            CodeMirror.helpers.fold.indent
          ));
        } else {
          CodeMirror.registerHelper('fold', 'dot', CodeMirror.helpers.fold.brace);
        }
      }
    } catch (e) {
      console.warn('Failed to configure CodeMirror fold helpers:', e);
    }
  }

  function ensureCodeMirrorVimFoldBindings() {
    if (typeof CodeMirror === 'undefined' || !CodeMirror.Vim) return;
    try {
      if (CodeMirror.Vim._foldBindingsRegistered) return;
      CodeMirror.Vim.defineAction('toggleFold', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: true });
      });
      CodeMirror.Vim.defineAction('fold', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: true }, 'fold');
      });
      CodeMirror.Vim.defineAction('unfold', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: false }, 'unfold');
      });
      CodeMirror.Vim.defineAction('foldAll', (cm) => {
        if (CodeMirror.commands && CodeMirror.commands.foldAll) CodeMirror.commands.foldAll(cm);
      });
      CodeMirror.Vim.defineAction('unfoldAll', (cm) => {
        if (CodeMirror.commands && CodeMirror.commands.unfoldAll) CodeMirror.commands.unfoldAll(cm);
      });

      CodeMirror.Vim.mapCommand('za', 'action', 'toggleFold');
      CodeMirror.Vim.mapCommand('zo', 'action', 'unfold');
      CodeMirror.Vim.mapCommand('zc', 'action', 'fold');
      CodeMirror.Vim.mapCommand('zM', 'action', 'foldAll');
      CodeMirror.Vim.mapCommand('zR', 'action', 'unfoldAll');

      CodeMirror.Vim.defineEx('fold', 'fold', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: true }, 'fold');
      });
      CodeMirror.Vim.defineEx('unfold', 'unfold', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: false }, 'unfold');
      });
      CodeMirror.Vim.defineEx('foldtoggle', 'za', (cm) => {
        if (typeof cm.foldCode === 'function') cm.foldCode(cm.getCursor(), { scanUp: true });
      });
      CodeMirror.Vim.defineEx('foldall', 'zM', (cm) => {
        if (CodeMirror.commands && CodeMirror.commands.foldAll) CodeMirror.commands.foldAll(cm);
      });
      CodeMirror.Vim.defineEx('unfoldall', 'zR', (cm) => {
        if (CodeMirror.commands && CodeMirror.commands.unfoldAll) CodeMirror.commands.unfoldAll(cm);
      });

      CodeMirror.Vim._foldBindingsRegistered = true;
    } catch (e) {
      console.warn('Failed to register Vim fold bindings:', e);
    }
  }

  function ensureCodeMirrorVimClipboard() {
    if (typeof CodeMirror === 'undefined' || !CodeMirror.Vim) return;
    if (typeof window.ensureCodeMirrorVimConfigured === 'function') {
      window.ensureCodeMirrorVimConfigured();
      return;
    }
    if (CodeMirror.Vim._clipboardConfigured) return;
    CodeMirror.Vim._clipboardConfigured = true;

    try {
      CodeMirror.Vim.unmap('<C-c>', 'insert');
    } catch (e) {}

    try {
      CodeMirror.Vim.defineAction('clipboardCopy', (cm) => {
        if (cm.somethingSelected()) {
          const text = cm.getSelection();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {
              try { document.execCommand('copy'); } catch (err) {}
            });
          } else {
            try { document.execCommand('copy'); } catch (err) {}
          }
          if (typeof CodeMirror.Vim.exitVisualMode === 'function') {
            CodeMirror.Vim.exitVisualMode(cm);
          }
        }
      });
      CodeMirror.Vim.mapCommand('<C-c>', 'action', 'clipboardCopy', {}, { context: 'visual' });
    } catch (e) {}
  }

  function getMdEditor() {
    if (mdCodeEditor) return mdCodeEditor;
    if (typeof CodeMirror === 'undefined') return null;
    const ta = document.getElementById('md-textarea');
    if (!ta) return null;

    try {
      ensureCodeMirrorFoldHelpers();
      const modeConfig = {
        name: (typeof CodeMirror.overlayMode === 'function') ? 'gfm' : 'markdown',
        highlightFormatting: true,
        fencedCodeBlockHighlighting: true,
        tokenTypeOverrides: {
          header: 'header',
          code: 'comment',
          quote: 'quote',
          list1: 'variable-2',
          list2: 'variable-3',
          list3: 'keyword',
          linkText: 'link',
          linkHref: 'string url',
          em: 'em',
          strong: 'strong'
        }
      };

      mdCodeEditor = CodeMirror.fromTextArea(ta, {
        mode: modeConfig,
        theme: 'material-ocean',
        keyMap: mdVimMode ? 'vim' : 'default',
        lineNumbers: true,
        tabSize: 2,
        lineWrapping: true,
        viewportMargin: Infinity,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        foldGutter: true,
        foldOptions: { scanUp: true },
        extraKeys: {
          'Ctrl-Shift-S': () => toggleGraphvizSnippetsMenu(),
          'Cmd-Shift-S': () => toggleGraphvizSnippetsMenu(),
          'Ctrl-Q': (cm) => cm.foldCode(cm.getCursor(), { scanUp: true }),
          'Cmd-Q': (cm) => cm.foldCode(cm.getCursor(), { scanUp: true }),
          'Ctrl-S': () => saveMarkdownContent(false),
          'Cmd-S': () => saveMarkdownContent(false),
          'Ctrl-E': () => toggleMdEmojiMenu(),
          'Cmd-E': () => toggleMdEmojiMenu(),
          'Ctrl-Shift-G': () => openGraphvizModal(),
          'Cmd-Shift-G': () => openGraphvizModal(),
          'Ctrl-Shift-C': () => promptAndCommitNote(),
          'Cmd-Shift-C': () => promptAndCommitNote(),
          'Ctrl-Shift-S': () => toggleMdSnippetsMenu(),
          'Cmd-Shift-S': () => toggleMdSnippetsMenu(),
          'Tab': (cm) => {
            if (cm.somethingSelected()) {
              cm.indentSelection('add');
            } else {
              cm.replaceSelection('  ', 'end');
            }
          }
        }
      });

      if (typeof CodeMirror !== 'undefined' && CodeMirror.Vim) {
        ensureCodeMirrorVimFoldBindings();
        ensureCodeMirrorVimClipboard();
        CodeMirror.Vim.defineEx('write', 'w', (cm) => {
          if (cm && typeof window.wbCodeEditor !== 'undefined' && cm === window.wbCodeEditor) {
            if (window.WhiteboardAnimator && typeof window.WhiteboardAnimator.saveScript === 'function') {
              window.WhiteboardAnimator.saveScript({ closeAfter: false });
            }
          } else if (cm && typeof window.mdGraphvizCodeEditor !== 'undefined' && cm === window.mdGraphvizCodeEditor) {
            if (typeof saveAndInsertGraphviz === 'function') saveAndInsertGraphviz({ saveAsNew: false, closeAfter: false });
          } else {
            saveMarkdownContent(false);
          }
        });
        CodeMirror.Vim.defineEx('wq', 'wq', (cm) => {
          if (cm && typeof window.wbCodeEditor !== 'undefined' && cm === window.wbCodeEditor) {
            if (window.WhiteboardAnimator && typeof window.WhiteboardAnimator.saveScript === 'function') {
              window.WhiteboardAnimator.saveScript({ closeAfter: true });
            }
          } else if (cm && typeof window.mdGraphvizCodeEditor !== 'undefined' && cm === window.mdGraphvizCodeEditor) {
            if (typeof saveAndInsertGraphviz === 'function') saveAndInsertGraphviz({ saveAsNew: false, closeAfter: true });
          } else {
            saveMarkdownContent(false);
          }
        });
        CodeMirror.Vim.defineEx('quit', 'q', (cm) => {
          if (cm && typeof window.wbCodeEditor !== 'undefined' && cm === window.wbCodeEditor) {
            if (window.WhiteboardAnimator && typeof window.WhiteboardAnimator.close === 'function') {
              window.WhiteboardAnimator.close();
            }
          } else if (cm && typeof window.mdGraphvizCodeEditor !== 'undefined' && cm === window.mdGraphvizCodeEditor) {
            if (mdGraphvizModal) mdGraphvizModal.style.display = 'none';
          }
        });
      }

      mdCodeEditor.on('vim-mode-change', (arg) => {
        updateVimModeIndicator(arg);
      });

      mdCodeEditor.on('vim-keypress', (key) => {
        if (mdVimStatusKey) {
          mdVimStatusKey.textContent = key || '';
        }
      });

      mdCodeEditor.setSize('100%', '100%');
      window.cmEditors = window.cmEditors || {};
      window.cmEditors['md-textarea'] = mdCodeEditor;

      mdCodeEditor.on('change', () => {
        onMarkdownContentChanged();
      });

      mdCodeEditor.on('cursorActivity', () => {
        const pos = mdCodeEditor.getCursor();
        updateCursorPos(pos.line, pos.ch);
      });

      mdCodeEditor.on('paste', (cm, e) => {
        const clipboard = e.clipboardData || window.clipboardData;
        if (!clipboard) return;

        if (clipboard.items) {
          for (let i = 0; i < clipboard.items.length; i++) {
            const item = clipboard.items[i];
            if (item.kind === 'file' && item.type.startsWith('image/')) {
              e.preventDefault();
              if (typeof e.stopPropagation === 'function') e.stopPropagation();
              const file = item.getAsFile();
              if (file) uploadAndInsertImage(file, cm.getCursor());
              return;
            }
          }
        }

        const text = clipboard.getData('text/plain');
        if (text) {
          const trimmed = text.trim();
          const isUrl = /^https?:\/\/\S+$/i.test(trimmed) || /^images\/\S+$/i.test(trimmed) || /^#\S+$/i.test(trimmed);
          const isLinkOrImg = /^!?\[.*\]\(.*\)$/.test(trimmed);

          if (cm.somethingSelected() && isUrl) {
            e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            const selectedText = cm.getSelection();
            cm.replaceSelection(`[${selectedText}](${trimmed})`);
            onMarkdownContentChanged();
            saveMarkdownContent(false);
            return;
          }

          if ((isUrl || isLinkOrImg) && !trimmed.includes('\n') && (text.startsWith('\n') || text.endsWith('\n') || text.startsWith('\r') || text.endsWith('\r') || text !== trimmed)) {
            e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            cm.replaceSelection(trimmed);
            onMarkdownContentChanged();
            saveMarkdownContent(false);
            return;
          }
        }
      });

      mdCodeEditor.on('dragover', (cm, e) => {
        if (window.draggedItem) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        const pos = cm.coordsChar({ left: e.clientX, top: e.clientY }, 'window');
        if (pos) {
          cm.setCursor(pos);
        }
      });

      mdCodeEditor.on('drop', (cm, e) => {
        if (window.draggedItem) return;
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        e._ctlabsHandled = true;

        const files = getDroppedFiles(e.dataTransfer);
        if (files && files.length > 0) {
          const isSingleImg = files.length === 1 && (
            (files[0].type && files[0].type.startsWith('image/')) ||
            (/\.(png|jpe?g|gif|svg|webp)$/i.test(files[0].name || ''))
          );

          if (isSingleImg) {
            const dropPos = cm.coordsChar({ left: e.clientX, top: e.clientY }, 'window');
            if (dropPos) cm.setCursor(dropPos);
            uploadAndInsertImage(files[0], dropPos || cm.getCursor());
          } else if (typeof window.uploadImportFiles === 'function') {
            window.uploadImportFiles(files);
          }
          return;
        }

        if (e.dataTransfer) {
          const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
          if (text) {
            const dropPos = cm.coordsChar({ left: e.clientX, top: e.clientY }, 'window') || cm.getCursor();
            const trimmed = text.trim();
            cm.setCursor(dropPos);
            insertMarkdownBlock(trimmed, dropPos, null, true);
          }
        }
      });

      if (window.ResizeObserver && mdEditPane) {
        try {
          const mdResizeObserver = new ResizeObserver(() => {
            if (mdCodeEditor && mdEditPane && mdEditPane.style.display !== 'none' && mdEditPane.offsetWidth > 0) {
              mdCodeEditor.refresh();
            }
          });
          mdResizeObserver.observe(mdEditPane);
        } catch (e) {}
      }

      mdCodeEditor.on('focus', (cm) => {
        cm.refresh();
      });

      return mdCodeEditor;
    } catch (err) {
      console.error('Failed to initialize CodeMirror editor:', err);
      return null;
    }
  }

  // Marked renderer configuration
  if (typeof marked !== 'undefined') {
    marked.setOptions({
      gfm: true,
      breaks: true
    });

    marked.use({
      extensions: [{
        name: 'imageEqSize',
        level: 'inline',
        start(src) { return src.indexOf('!['); },
        tokenizer(src) {
          const match = src.match(/^!\[([^\]]*)\]\(([^\s)]+)\s+=(\d+(?:%|px)?(?:x\d*(?:%|px)?)?|x\d+(?:%|px)?)(?:\s+"([^"]*)")?\)/i);
          if (!match) return;
          return {
            type: 'image',
            raw: match[0],
            href: match[2],
            title: match[4] || '',
            text: match[1] ? `${match[1]}|${match[3]}` : match[3]
          };
        }
      }],
      renderer: {
        blockquote(quote) {
          const quoteHtml = (typeof quote === 'object' && quote !== null) ? (quote.text || '') : (quote || '');
          const pMatch = quoteHtml.match(/^\s*<p>\s*\[!(NOTE|INFO|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*([\s\S]*?)<\/p>([\s\S]*)$/i);
          if (!pMatch) {
            return `<blockquote>${quoteHtml}</blockquote>`;
          }
          const type = pMatch[1].toLowerCase();
          const ALERT_CONFIGS = {
            note:      { title: 'Note',      icon: 'fas fa-info-circle' },
            info:      { title: 'Info',      icon: 'fas fa-info-circle' },
            tip:       { title: 'Tip',       icon: 'fas fa-lightbulb' },
            important: { title: 'Important', icon: 'fas fa-exclamation-circle' },
            warning:   { title: 'Warning',   icon: 'fas fa-exclamation-triangle' },
            caution:   { title: 'Caution',   icon: 'fas fa-fire' }
          };
          const cfg = ALERT_CONFIGS[type] || ALERT_CONFIGS.note;
          const firstPContent = pMatch[2];
          const rest = pMatch[3] || '';

          const lines = firstPContent.split(/<br\s*\/?>|\n/);
          const rawTitle = (lines[0] || '').trim();
          const firstPBody = lines.slice(1).join('<br>').trim();

          if (rawTitle) {
            let body = '';
            if (firstPBody) {
              body += `<p>${firstPBody}</p>`;
            }
            body += rest;

            return `<div class="markdown-alert markdown-alert-${type}">` +
                   `<div class="markdown-alert-title"><i class="${cfg.icon}" title="${cfg.title}"></i> <span>${rawTitle}</span></div>` +
                   (body ? `<div class="markdown-alert-content">${body}</div>` : '') +
                   `</div>`;
          } else {
            let body = '';
            if (firstPBody) {
              body += `<p><i class="${cfg.icon}" title="${cfg.title}"></i> ${firstPBody}</p>`;
            } else {
              body += `<p><i class="${cfg.icon}" title="${cfg.title}"></i></p>`;
            }
            body += rest;

            return `<div class="markdown-alert markdown-alert-${type} markdown-alert-compact">` +
                   `<div class="markdown-alert-content">${body}</div>` +
                   `</div>`;
          }
        },
        image(arg0, arg1, arg2) {
          let href = '', title = '', text = '';
          if (typeof arg0 === 'object' && arg0 !== null) {
            href = arg0.href || '';
            title = arg0.title || '';
            text = arg0.text || '';
          } else {
            href = arg0 || '';
            title = arg1 || '';
            text = arg2 || '';
          }

          if (href) {
            const wk = (typeof getActiveWalkthrough === 'function' ? getActiveWalkthrough() : '') ||
                       (window.CtlabsWalkthrough && typeof window.CtlabsWalkthrough.getActiveWalkthrough === 'function' ? window.CtlabsWalkthrough.getActiveWalkthrough() : '');
            if (href.match(/^(?:(?:\.?\/)?(?:recordings?\/+)+|(?:\.?\/)?)images\//)) {
              const cleanFile = href.replace(/^(?:(?:\.?\/)?(?:recordings?\/+)+|(?:\.?\/)?)images\//, '');
              href = wk ? `/recordings/${encodeURIComponent(wk)}/images/${cleanFile}` : `/recordings/images/${cleanFile}`;
            }
          }

          let width = '';
          let height = '';
          let cleanAlt = text;

          // Support Obsidian pipe syntax: alt|300x200, 300x200, alt|50%, alt|300
          const pipeMatch = text.match(/^(.*?)(?:\|(.*))$/);
          let dimCandidate = '';
          if (pipeMatch) {
            cleanAlt = pipeMatch[1].trim();
            dimCandidate = pipeMatch[2].trim();
          } else if (/^(?:\d+(?:%|px)?(?:\s*x\s*\d*(?:%|px)?)?|x\d+(?:%|px)?)$/i.test(text.trim())) {
            cleanAlt = '';
            dimCandidate = text.trim();
          }

          if (dimCandidate) {
            const xMatch = dimCandidate.match(/^(\d+(?:%|px)?)?\s*x\s*(\d+(?:%|px)?)?$/i);
            if (xMatch) {
              width = xMatch[1] || '';
              height = xMatch[2] || '';
            } else {
              width = dimCandidate;
            }
          }

          let style = [];
          if (width) {
            const wVal = /^\d+$/.test(width) ? `${width}px` : width;
            style.push(`width: ${wVal}`);
          }
          if (height) {
            const hVal = /^\d+$/.test(height) ? `${height}px` : height;
            style.push(`height: ${hVal}`);
          }
          style.push('max-width: 100%');

          const styleAttr = style.length ? ` style="${style.join('; ')};"` : '';
          const widthAttr = width && /^\d+$/.test(width) ? ` width="${width}"` : '';
          const heightAttr = height && /^\d+$/.test(height) ? ` height="${height}"` : '';
          const titleAttr = title ? ` title="${title}"` : '';

          return `<img src="${href}" alt="${cleanAlt}"${titleAttr}${widthAttr}${heightAttr}${styleAttr} />`;
        }
      }
    });
  }

  // --- Split Resizing ---
  function applyMdSplitSizes() {
    if (currentMdMode !== 'split') return;
    if (!mdEditPane || !mdPreviewPane) return;
    mdEditPane.style.flex = `0 0 ${mdSplitRatio}%`;
    mdEditPane.style.maxWidth = `${mdSplitRatio}%`;
    mdEditPane.style.width = `${mdSplitRatio}%`;
    mdPreviewPane.style.flex = '1 1 0%';
    mdPreviewPane.style.minWidth = '0';
    mdPreviewPane.style.maxWidth = '';
    mdPreviewPane.style.width = '';
    const cm = getMdEditor();
    if (cm) cm.refresh();
  }

  let isResizingMdSplit = false;
  let mdSplitRaf = null;

  if (mdSplitter) {
    mdSplitter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (currentMdMode !== 'split') return;
      isResizingMdSplit = true;
      mdSplitter.classList.add('dragging');
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
      if (mdSplitter.setPointerCapture) {
        try { mdSplitter.setPointerCapture(e.pointerId); } catch (err) {}
      }
      e.preventDefault();
    });

    mdSplitter.addEventListener('pointermove', (e) => {
      if (!isResizingMdSplit || !mdContentArea) return;
      const rect = mdContentArea.getBoundingClientRect();
      if (rect.width <= 0) return;
      const offsetX = e.clientX - rect.left;
      let pct = (offsetX / rect.width) * 100;
      const minPx = 150;
      const minPct = (minPx / rect.width) * 100;
      const clampedMin = Math.max(15, minPct);
      const clampedMax = Math.min(85, 100 - minPct);
      pct = Math.max(clampedMin, Math.min(clampedMax, pct));
      mdSplitRatio = Math.round(pct * 10) / 10;
      applyMdSplitSizes();

      if (!mdSplitRaf) {
        mdSplitRaf = requestAnimationFrame(() => {
          mdSplitRaf = null;
          const cm = getMdEditor();
          if (cm) cm.refresh();
        });
      }
    });

    const stopMdSplitResize = (e) => {
      if (!isResizingMdSplit) return;
      isResizingMdSplit = false;
      mdSplitter.classList.remove('dragging');
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      if (e && mdSplitter.releasePointerCapture && e.pointerId !== undefined) {
        try { mdSplitter.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      try {
        localStorage.setItem('ctlabs_md_split_ratio', mdSplitRatio);
      } catch (err) {}
      const cm = getMdEditor();
      if (cm) {
        cm.refresh();
        cm.focus();
      }
    };

    mdSplitter.addEventListener('pointerup', stopMdSplitResize);
    mdSplitter.addEventListener('pointercancel', stopMdSplitResize);

    mdSplitter.addEventListener('dblclick', (e) => {
      e.preventDefault();
      mdSplitRatio = 50;
      applyMdSplitSizes();
      try {
        localStorage.setItem('ctlabs_md_split_ratio', '50');
      } catch (err) {}
    });
  }

  // --- Mode Switching ---
  function setMdMode(mode) {
    currentMdMode = mode;

    const mdEditorToolbar = document.getElementById('md-editor-toolbar');
    if (mdEditorToolbar) {
      mdEditorToolbar.style.display = (mode === 'preview') ? 'none' : 'flex';
    }

    if (mdTabEdit) {
      mdTabEdit.style.display = (mode === 'preview') ? 'inline-flex' : 'none';
    }
    if (mdTabPreview) {
      mdTabPreview.style.display = (mode === 'preview') ? 'none' : 'inline-flex';
    }
    if (mdTabSplit) {
      mdTabSplit.style.display = 'none';
    }

    if (mode === 'split') {
      mdSplitMode = true;
      try { localStorage.setItem('ctlabs_md_split_mode', 'true'); } catch (e) {}
      updateMdSplitModeUI();
    } else if (mode === 'edit') {
      mdSplitMode = false;
      try { localStorage.setItem('ctlabs_md_split_mode', 'false'); } catch (e) {}
      updateMdSplitModeUI();
    }

    // Emoji, diagram, commit, history, and settings buttons are visible in edit or split mode
    if (mdEmojiWrapper) {
      mdEmojiWrapper.style.display = (mode === 'preview') ? 'none' : 'flex';
      if (mode === 'preview') toggleMdEmojiMenu(false);
    }
    if (mdSnippetsWrapper) {
      mdSnippetsWrapper.style.display = (mode === 'preview') ? 'none' : 'inline-flex';
      if (mode === 'preview') toggleMdSnippetsMenu(false);
    }
    if (mdGraphvizBtn) {
      mdGraphvizBtn.style.display = (mode === 'preview') ? 'none' : 'inline-flex';
    }
    if (mdTagsBtn) {
      mdTagsBtn.style.display = (mode === 'preview') ? 'none' : 'inline-flex';
    }
    if (mdSaveBtn) {
      mdSaveBtn.style.display = (mode === 'preview') ? 'none' : 'inline-flex';
    }
    if (mdGitWrapper) {
      mdGitWrapper.style.display = (mode === 'preview') ? 'none' : 'inline-block';
      if (mode === 'preview' && mdGitMenu) {
        mdGitMenu.style.display = 'none';
        if (mdGitBtn) {
          mdGitBtn.style.background = '#1e293b';
          mdGitBtn.style.borderColor = '#475569';
        }
      }
    }
    if (mdSettingsWrapper) {
      mdSettingsWrapper.style.display = (mode === 'preview') ? 'none' : 'inline-block';
      if (mode === 'preview' && mdSettingsMenu) {
        mdSettingsMenu.style.display = 'none';
        if (mdSettingsBtn) {
          mdSettingsBtn.style.background = '#1e293b';
          mdSettingsBtn.style.borderColor = '#475569';
        }
      }
    }

    const cm = getMdEditor();
    if (cm && mdTextarea) {
      mdTextarea.value = cm.getValue();
    }

    // If there are unsaved edits, trigger autosave on mode switch
    if (mdIsDirty && mdAutoSaveInterval > 0) {
      saveMarkdownContent(true);
    }

    if (mode === 'preview') {
      if (mdSplitter) mdSplitter.style.display = 'none';
      if (mdEditPane) {
        mdEditPane.style.display = 'none';
        mdEditPane.style.flex = '1';
        mdEditPane.style.maxWidth = '';
        mdEditPane.style.width = '';
      }
      if (mdPreviewPane) {
        mdPreviewPane.style.display = 'block';
        mdPreviewPane.style.flex = '1';
        mdPreviewPane.style.maxWidth = '';
        mdPreviewPane.style.width = '';
      }
      renderMarkdownPreview();
    } else if (mode === 'edit') {
      if (mdSplitter) mdSplitter.style.display = 'none';
      if (mdEditPane) {
        mdEditPane.style.display = 'flex';
        mdEditPane.style.flex = '1';
        mdEditPane.style.maxWidth = '';
        mdEditPane.style.width = '';
        mdEditPane.style.borderRight = 'none';
      }
      if (mdPreviewPane) mdPreviewPane.style.display = 'none';
      if (cm) {
        setTimeout(() => { cm.refresh(); cm.focus(); }, 40);
      } else if (mdTextarea) {
        mdTextarea.focus();
      }
    } else if (mode === 'split') {
      if (mdEditPane) {
        mdEditPane.style.display = 'flex';
        mdEditPane.style.borderRight = 'none';
      }
      if (mdSplitter) mdSplitter.style.display = 'flex';
      if (mdPreviewPane) {
        mdPreviewPane.style.display = 'block';
      }
      applyMdSplitSizes();
      renderMarkdownPreview();
      if (cm) {
        setTimeout(() => { cm.refresh(); cm.focus(); }, 40);
      }
    }
  }

  const diagramCacheBusters = {};

  function ensureHljsConfigured() {
    if (typeof hljs === 'undefined' || hljs.__ctlabsEnhanced) return;
    hljs.__ctlabsEnhanced = true;

    const COMMON_CLI_COMMANDS = [
      'ping', 'curl', 'wget', 'cat', 'grep', 'sed', 'awk', 'find', 'git', 'ssh', 'scp',
      'sudo', 'systemctl', 'journalctl', 'docker', 'podman', 'kubectl', 'ansible',
      'ansible-playbook', 'python', 'python3', 'ruby', 'node', 'npm', 'yarn', 'tar',
      'zip', 'unzip', 'ls', 'cp', 'mv', 'rm', 'mkdir', 'chmod', 'chown', 'ip', 'ss',
      'netstat', 'traceroute', 'dig', 'nslookup', 'host', 'iptables', 'nft', 'ps',
      'top', 'htop', 'kill', 'killall', 'tail', 'head', 'tee', 'touch', 'which',
      'whereis', 'whoami', 'df', 'du', 'free', 'uname', 'uptime', 'env', 'sh', 'bash'
    ];

    try {
      const origBash = hljs.getLanguage('bash');
      if (origBash && typeof origBash.rawDefinition === 'function') {
        hljs.registerLanguage('bash', function(hljsInstance) {
          const lang = origBash.rawDefinition(hljsInstance);
          if (lang.keywords && Array.isArray(lang.keywords.built_in)) {
            lang.keywords.built_in = [...new Set([...lang.keywords.built_in, ...COMMON_CLI_COMMANDS])];
          }
          lang.contains = lang.contains || [];
          lang.contains.unshift({
            className: 'meta prompt_',
            begin: /^\s{0,3}[a-zA-Z0-9_~/@:.\\-]*[$#>]\s+/
          });
          return lang;
        });
        hljs.registerAliases(['sh', 'zsh', 'bash'], { languageName: 'bash' });
      }
    } catch (e) {
      console.warn('Failed to enhance hljs bash language:', e);
    }
  }

  function renderMarkdownPreview() {
    if (!mdPreviewPane) return;
    const raw = (mdCodeEditor ? mdCodeEditor.getValue() : (mdTextarea ? mdTextarea.value : '')) || '';
    if (typeof marked !== 'undefined') {
      ensureHljsConfigured();
      const preprocessed = preprocessExtendedMarkdown(raw);
      mdPreviewPane.innerHTML = marked.parse(preprocessed);
      if (typeof hljs !== 'undefined') {
        mdPreviewPane.querySelectorAll('pre code').forEach(block => {
          if (!block.className || !block.className.includes('language-')) {
            if (/^\s{0,3}[a-zA-Z0-9_~/@:.\\-]*[$#>]\s+/.test(block.textContent)) {
              block.classList.add('language-sh');
            }
          }
          try { hljs.highlightElement(block); } catch (e) {}
        });
      }

      const activeWk = getActiveWalkthrough();
      mdPreviewPane.querySelectorAll('img').forEach(img => {
        const rawSrc = img.getAttribute('src');
        if (rawSrc && (rawSrc.startsWith('/recordings/images/') || rawSrc.includes('/images/') || rawSrc.startsWith('images/'))) {
          const cleanSrc = rawSrc.split('?')[0];
          const queryParams = [];
          if (activeWk) queryParams.push(`walkthrough=${encodeURIComponent(activeWk)}`);
          const fname = cleanSrc.substring(cleanSrc.lastIndexOf('/') + 1);
          const ts = diagramCacheBusters[cleanSrc] || diagramCacheBusters[fname] || diagramCacheBusters[`/recordings/images/${fname}`] || diagramCacheBusters[`images/${fname}`];
          if (ts) queryParams.push(`t=${ts}`);
          if (queryParams.length > 0) {
            img.src = `${cleanSrc}?${queryParams.join('&')}`;
          }
        }

        const link = img.closest('a[href]');
        if (link) {
          img.title = img.title || (stepIdFromHref(link.getAttribute('href')) ? 'Click to open step' : 'Click to open link');
          img.style.cursor = 'pointer';
          return;
        }
        img.title = img.title || 'Click to enlarge';
        img.addEventListener('click', (e) => {
          e.stopPropagation();
          if (typeof window.openImageModal === 'function') {
            window.openImageModal(img.src, img.alt, img.title);
          }
        });
      });
      updateMdWrapCodeUI();
    } else {
      mdPreviewPane.textContent = raw;
    }
  }

  // --- Load and Save Note Content ---
  function loadMarkdownContent(id) {
    clearTimeout(mdAutoSaveTimer);
    mdIsDirty = false;
    mdIsLoading = true;
    if (mdSaveStatus) mdSaveStatus.style.display = 'none';

    if (mdCache[id] !== undefined) {
      const cached = mdCache[id];
      mdLastSavedContent = cached;
      if (mdTextarea) mdTextarea.value = cached;
      if (mdCodeEditor) {
        mdCodeEditor.setValue(cached);
        mdCodeEditor.clearHistory();
      }
      renderMarkdownPreview();
      mdIsLoading = false;
      return;
    }

    if (mdTextarea) mdTextarea.value = '';
    if (mdCodeEditor) {
      mdCodeEditor.setValue('');
      mdCodeEditor.clearHistory();
    }
    if (mdPreviewPane) mdPreviewPane.innerHTML = '<div style="color: #94a3b8;"><i class="fas fa-spinner fa-spin"></i> Loading note...</div>';

    fetch('/recordings/' + encodeURIComponent(id) + '/content', { credentials: 'same-origin' })
      .then(res => {
        if (!res.ok) throw new Error('Status ' + res.status);
        return res.text();
      })
      .then(content => {
        mdCache[id] = content;
        if (getActiveId() === id) {
          if (mdTextarea) mdTextarea.value = content;
          if (mdCodeEditor) {
            mdCodeEditor.setValue(content);
            mdCodeEditor.clearHistory();
          }
          mdLastSavedContent = content;
          mdIsDirty = false;
          renderMarkdownPreview();
        }
        mdIsLoading = false;
      })
      .catch(err => {
        console.error('Failed to load markdown content:', err);
        mdIsLoading = false;
        if (getActiveId() === id && mdPreviewPane) {
          mdPreviewPane.innerHTML = '<div style="color: #ef4444;"><i class="fas fa-exclamation-triangle"></i> Failed to load note content.</div>';
        }
      });
  }

  // Saves markdown content directly to disk without creating git commits unless commit: true is specified
  function saveMarkdownContent(isAutosave = false, commit = false, commitMessage = null) {
    const activeId = getActiveId();
    const activeDataType = getActiveDataType();
    if (!activeId || activeDataType !== 'markdown') return;
    if (mdIsSaving || mdIsLoading) return;

    const content = mdCodeEditor ? mdCodeEditor.getValue() : (mdTextarea ? mdTextarea.value : '');
    if (content === undefined || content === null || content === 'Loading...') return;

    if (!mdIsDirty && mdLastSavedContent === content && !commit) {
      if (!isAutosave) showMdStatus('saved', 'Saved');
      return;
    }

    clearTimeout(mdAutoSaveTimer);
    mdIsSaving = true;
    showMdStatus('saving', isAutosave ? 'Autosaving...' : (commit ? 'Committing...' : 'Saving...'));

    mdCache[activeId] = content;
    if (mdTextarea) mdTextarea.value = content;

    const payload = { content: content };
    if (!isAutosave) {
      const editTitleEl = document.getElementById('edit-title');
      if (editTitleEl && editTitleEl.value.trim()) {
        payload.title = editTitleEl.value.trim();
      }
    }
    if (commit) {
      payload.commit = true;
      if (commitMessage) payload.message = commitMessage;
    }

    fetch('/recordings/' + encodeURIComponent(activeId) + '/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin'
    })
    .then(res => res.json())
    .then(data => {
      mdIsSaving = false;
      if (data.ok) {
        mdLastSavedContent = content;
        mdIsDirty = false;
        showMdStatus('saved', isAutosave ? 'Autosaved' : (commit ? 'Committed' : 'Saved'));

        if (data.id && data.id !== activeId) {
          const nextId = data.id;
          const oldId = activeId;
          window.activeId = nextId;
          renameNote(oldId, nextId);
          const oldBtn = document.querySelector(`.rec-item[data-id="${CSS.escape(oldId)}"]`);
          if (oldBtn) {
            oldBtn.setAttribute('data-id', nextId);
            oldBtn.setAttribute('data-src', '/recordings/' + encodeURIComponent(nextId));
            const wrapper = oldBtn.closest('.rec-item-wrapper') || document.getElementById('step-' + oldId);
            if (wrapper) {
              wrapper.id = 'step-' + nextId;
              wrapper.setAttribute('data-id', nextId);
            }
          }
          const formRecInput = document.getElementById('walkthrough-form-recording');
          if (formRecInput) formRecInput.value = nextId;
          const url = new URL(window.location);
          url.searchParams.set('recording', nextId);
          window.history.replaceState({}, '', url.toString());
        }

        if (data.title) {
          const currId = (data.id && data.id !== activeId) ? data.id : activeId;
          const activeBtn = document.querySelector(`.rec-item[data-id="${CSS.escape(currId)}"]`);
          if (activeBtn) {
            activeBtn.setAttribute('data-title', data.title);
            const titleSpan = activeBtn.querySelector('.item-title');
            if (titleSpan) titleSpan.textContent = data.title;
            const step = activeBtn.getAttribute('data-step');
            const titleEl = document.getElementById('rec-title');
            if (titleEl) {
              const span = titleEl.querySelector('span');
              if (span) span.textContent = (step ? '#' + step + ': ' : '') + data.title;
            }
            const editTitle = document.getElementById('edit-title');
            if (editTitle) editTitle.value = data.title;
          }
        }
      } else {
        showMdStatus('error', 'Save failed');
        if (!isAutosave) {
          alert('Failed to save note: ' + (data.error || 'Unknown error'));
        }
      }
    })
    .catch(err => {
      mdIsSaving = false;
      console.error('Save error:', err);
      showMdStatus('error', 'Save error');
      if (!isAutosave) {
        alert('Failed to save note content.');
      }
    });
  }

  function renameNote(oldId, newId) {
    if (!oldId || !newId || oldId === newId) return;
    if (mdCache[oldId] !== undefined) {
      mdCache[newId] = mdCache[oldId];
      delete mdCache[oldId];
    }
  }

  window.addEventListener('recording:renamed', (e) => {
    if (e.detail && e.detail.oldId && e.detail.newId) {
      renameNote(e.detail.oldId, e.detail.newId);
    }
  });

  // --- Insertion Helpers ---
  function insertMarkdownInline(snippet, targetPos = null, caretOffset = null) {
    return insertMarkdownBlock(snippet, targetPos, caretOffset, true);
  }

  function computeBlockAffixes(before, after, shouldBeInline, noLeadingBlank = false) {
    if (shouldBeInline) return { prefix: '', suffix: '' };
    const prefix = noLeadingBlank
      ? ((before.length > 0 && !before.endsWith('\n')) ? '\n' : '')
      : ((before.length > 0 && !before.endsWith('\n')) ? '\n\n' : (before.endsWith('\n') && !before.endsWith('\n\n') ? '\n' : ''));
    const suffix = (!after.startsWith('\n')) ? '\n\n' : (after.startsWith('\n') && !after.startsWith('\n\n') ? '\n' : '');
    return { prefix, suffix };
  }

  function insertMarkdownBlock(snippet, targetPos = null, caretOffset = null, isInline = null, options = null) {
    if (typeof snippet !== 'string') snippet = String(snippet || '');
    const trimmedSnippet = snippet.trim();
    const shouldBeInline = (typeof isInline === 'boolean')
      ? isInline
      : (
          !snippet.includes('\n') && (
            /^!\[.*\]\(.*\)$/.test(trimmedSnippet) ||
            /^\[.*\]\(.*\)$/.test(trimmedSnippet) ||
            /^https?:\/\/\S+$/i.test(trimmedSnippet) ||
            /^<img\b[^>]*>$/i.test(trimmedSnippet) ||
            /^<a\b[^>]*>.*?<\/a>$/i.test(trimmedSnippet) ||
            !snippet.includes('\n')
          )
        );
    const noLeadingBlank = Boolean(options && options.noLeadingBlank);

    const offset = (caretOffset === null || caretOffset === undefined) ? snippet.length : caretOffset;
    const cm = getMdEditor();

    if (cm) {
      const doc = cm.getDoc();
      const cursor = targetPos || doc.getCursor();
      const cmVal = cm.getValue();
      const cmIndex = cm.indexFromPos(cursor);
      const before = cmVal.substring(0, cmIndex);
      const after = cmVal.substring(cmIndex);

      const { prefix, suffix } = computeBlockAffixes(before, after, shouldBeInline, noLeadingBlank);
      const block = `${prefix}${snippet}${suffix}`;

      doc.replaceRange(block, cursor);
      const newPos = cm.posFromIndex(cmIndex + prefix.length + offset);
      cm.setCursor(newPos);
      if (!mdGraphvizModal || mdGraphvizModal.style.display !== 'block') {
        if (typeof cm.focus === 'function') cm.focus();
      }
      if (mdTextarea) mdTextarea.value = cm.getValue();
    } else if (mdTextarea) {
      const start = (targetPos && typeof targetPos.index === 'number') ? targetPos.index : (mdTextarea.selectionStart !== undefined ? mdTextarea.selectionStart : mdTextarea.value.length);
      const end = (targetPos && typeof targetPos.index === 'number') ? targetPos.index : (mdTextarea.selectionEnd !== undefined ? mdTextarea.selectionEnd : mdTextarea.value.length);
      const before = mdTextarea.value.substring(0, start);
      const after = mdTextarea.value.substring(end);

      const { prefix, suffix } = computeBlockAffixes(before, after, shouldBeInline, noLeadingBlank);
      const block = `${prefix}${snippet}${suffix}`;

      mdTextarea.value = before + block + after;
      const newPos = start + prefix.length + offset;
      mdTextarea.selectionStart = mdTextarea.selectionEnd = newPos;
      if (!mdGraphvizModal || mdGraphvizModal.style.display !== 'block') {
        if (typeof mdTextarea.focus === 'function') mdTextarea.focus();
      }
    }

    onMarkdownContentChanged();
    saveMarkdownContent(false);
  }

  // --- Snippet Helpers ---
  const MD_SNIPPETS = {
    details_named: {
      template: (selected) => {
        const body = selected ? selected : 'Content goes here...';
        return `<details markdown="1" name="details">\n<summary>Details title</summary>\n\n${body}\n</details>`;
      },
      caretOffset: 49
    },
    details_simple: {
      template: (selected) => {
        const body = selected ? selected : 'Content goes here...';
        return `<details markdown="1">\n<summary>Details title</summary>\n\n${body}\n</details>`;
      },
      caretOffset: 34
    },
    table_2x2: {
      template: () => `| Column 1 | Column 2 |\n| -------- | -------- |\n| Item 1   | Item 2   |\n| Item 3   | Item 4   |`,
      caretOffset: 2,
      noLeadingBlank: true
    },
    table_3x3: {
      template: () => `| Header 1 | Header 2 | Header 3 |\n| -------- | -------- | -------- |\n| Row 1    | Data     | Data     |\n| Row 2    | Data     | Data     |`,
      caretOffset: 2,
      noLeadingBlank: true
    },
    callout_note: {
      template: (selected) => {
        const text = selected ? selected : 'Note details here...';
        return `> [!NOTE] Note\n> ${text}`;
      },
      caretOffset: 14,
      noLeadingBlank: true
    },
    callout_info: {
      template: (selected) => {
        const text = selected ? selected : 'Info details here...';
        return `> [!INFO] Info\n> ${text}`;
      },
      caretOffset: 14,
      noLeadingBlank: true
    },
    callout_tip: {
      template: (selected) => {
        const text = selected ? selected : 'Tip advice here...';
        return `> [!TIP] Tip\n> ${text}`;
      },
      caretOffset: 13,
      noLeadingBlank: true
    },
    callout_warning: {
      template: (selected) => {
        const text = selected ? selected : 'Warning details here...';
        return `> [!WARNING] Warning\n> ${text}`;
      },
      caretOffset: 17,
      noLeadingBlank: true
    },
    callout_important: {
      template: (selected) => {
        const text = selected ? selected : 'Important details here...';
        return `> [!IMPORTANT] Important\n> ${text}`;
      },
      caretOffset: 19,
      noLeadingBlank: true
    },
    callout_caution: {
      template: (selected) => {
        const text = selected ? selected : 'Caution details here...';
        return `> [!CAUTION] Caution\n> ${text}`;
      },
      caretOffset: 17,
      noLeadingBlank: true
    },
    code_block: {
      template: (selected) => {
        const text = selected ? selected : '# commands here';
        return `\`\`\`bash\n${text}\n\`\`\``;
      },
      caretOffset: 8
    },
    task_list: {
      template: () => `- [ ] Todo item\n- [ ] In progress item\n- [x] Completed item`,
      caretOffset: 6
    }
  };

  let activeSnippetIndex = -1;

  function focusMdEditor() {
    const cm = getMdEditor();
    if (cm) {
      cm.focus();
    } else if (mdTextarea) {
      mdTextarea.focus();
    }
  }

  function clearSnippetActive() {
    if (!mdSnippetsMenu) return;
    activeSnippetIndex = -1;
    const items = mdSnippetsMenu.querySelectorAll('.md-snippet-item');
    items.forEach(item => {
      item.classList.remove('active');
      item.style.background = 'transparent';
    });
  }

  function setSnippetActiveIndex(idx, shouldFocus = true) {
    if (!mdSnippetsMenu) return;
    const items = Array.from(mdSnippetsMenu.querySelectorAll('.md-snippet-item'));
    if (!items.length) {
      activeSnippetIndex = -1;
      return;
    }
    if (idx < 0) {
      clearSnippetActive();
      return;
    }
    if (idx >= items.length) idx = items.length - 1;
    activeSnippetIndex = idx;

    items.forEach((item, i) => {
      if (i === idx) {
        item.classList.add('active');
        item.style.background = '#334155';
        if (shouldFocus) {
          try {
            item.focus({ preventScroll: true });
          } catch (err) {
            item.focus();
          }
        }
        if (typeof item.scrollIntoView === 'function') {
          item.scrollIntoView({ block: 'nearest' });
        }
      } else {
        item.classList.remove('active');
        item.style.background = 'transparent';
      }
    });
  }

  function toggleMdSnippetsMenu(force) {
    if (!mdSnippetsMenu) return;
    const isClosed = !mdSnippetsMenu.style.display || mdSnippetsMenu.style.display === 'none';
    const show = (typeof force === 'boolean') ? force : isClosed;
    mdSnippetsMenu.style.display = show ? 'block' : 'none';
    if (mdSnippetsBtn) {
      mdSnippetsBtn.style.background = show ? '#334155' : '#1e293b';
      mdSnippetsBtn.style.borderColor = show ? '#38bdf8' : '#475569';
    }
    if (show) {
      if (mdEmojiMenu && mdEmojiMenu.style.display !== 'none') {
        toggleMdEmojiMenu(false);
      }
      if (mdGitMenu && mdGitMenu.style.display !== 'none') {
        mdGitMenu.style.display = 'none';
      }
      if (mdSettingsMenu && mdSettingsMenu.style.display !== 'none') {
        mdSettingsMenu.style.display = 'none';
      }
      setSnippetActiveIndex(0, true);
      setTimeout(() => {
        if (mdSnippetsMenu && mdSnippetsMenu.style.display !== 'none') {
          setSnippetActiveIndex(activeSnippetIndex >= 0 ? activeSnippetIndex : 0, true);
        }
      }, 30);
    } else {
      setSnippetActiveIndex(-1, false);
      focusMdEditor();
    }
  }

  function insertMarkdownTemplate(tplKey) {
    const templates = window.WalkthroughConfig && window.WalkthroughConfig.markdownTemplates;
    const tpl = templates && templates[tplKey];
    if (!tpl || !tpl.body) return;

    if (currentMdMode === 'preview') {
      setMdMode(mdSplitMode ? 'split' : 'edit');
    }

    const editTitleEl = document.getElementById('edit-title');
    const titleVal = (editTitleEl && editTitleEl.value.trim()) || 'Document';
    const dateVal = new Date().toISOString().slice(0, 10);
    const rendered = String(tpl.body)
      .replaceAll('%{title}', titleVal)
      .replaceAll('%{date}', dateVal);

    const cm = getMdEditor();
    const current = cm ? cm.getValue() : (mdTextarea ? mdTextarea.value : '');
    const isBoilerplate = !current.trim() ||
      /^#\s+[^\n]+\n+Add your (?:step )?notes or (?:instructions|content) here\.\s*$/i.test(current.trim());

    if (isBoilerplate) {
      if (cm) {
        cm.setValue(rendered);
        cm.focus();
      } else if (mdTextarea) {
        mdTextarea.value = rendered;
        mdTextarea.focus();
      }
      if (typeof scheduleMdAutoSave === 'function') scheduleMdAutoSave();
    } else {
      insertMarkdownBlock(rendered, cm ? cm.getCursor('from') : null, rendered.length, null, { noLeadingBlank: false });
    }
    toggleMdSnippetsMenu(false);
  }

  function insertMarkdownSnippet(snippetKey) {
    if (snippetKey && snippetKey.startsWith('tpl_')) {
      insertMarkdownTemplate(snippetKey.slice(4));
      return;
    }
    const config = MD_SNIPPETS[snippetKey];
    if (!config) return;

    if (currentMdMode === 'preview') {
      setMdMode(mdSplitMode ? 'split' : 'edit');
    }

    const cm = getMdEditor();
    let selectedText = '';
    let targetPos = null;

    if (cm) {
      selectedText = cm.getSelection() || '';
      targetPos = cm.getCursor('from');
    } else if (mdTextarea) {
      const start = mdTextarea.selectionStart;
      const end = mdTextarea.selectionEnd;
      if (typeof start === 'number' && typeof end === 'number' && start !== end) {
        selectedText = mdTextarea.value.substring(start, end);
      }
    }

    const snippetText = config.template(selectedText.trim());
    insertMarkdownBlock(snippetText, targetPos, config.caretOffset, null, { noLeadingBlank: config.noLeadingBlank !== false });
    toggleMdSnippetsMenu(false);
  }

  function uploadAndInsertImage(file, targetPos = null) {
    if (!file) return;
    const isImg = (file.type && file.type.startsWith('image/')) ||
                  (/\.(png|jpe?g|gif|svg|webp)$/i.test(file.name || ''));
    if (!isImg) {
      alert('Please select an image file (PNG, JPG, GIF, SVG, WebP).');
      return;
    }

    if (currentMdMode === 'preview') {
      setMdMode(mdSplitMode ? 'split' : 'edit');
    }

    if (mdSaveStatus) {
      mdSaveStatus.innerHTML = '<i class="fas fa-spinner fa-spin" style="color: #38bdf8;"></i> Uploading picture...';
      mdSaveStatus.style.display = 'inline-flex';
    }

    const formData = new FormData();
    formData.append('image', file);
    formData.append('walkthrough', getActiveWalkthrough());

    fetch('/recordings/upload-image', {
      method: 'POST',
      body: formData,
      credentials: 'same-origin'
    })
    .then(res => res.json())
    .then(data => {
      if (data.ok && data.url) {
        const rawName = (file.name || 'Picture').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, ' ').trim();
        const altText = rawName || 'Picture';
        const cm = getMdEditor();
        const imgTarget = data.filename ? `images/${data.filename}` : (data.url || 'images/image.png');
        insertMarkdownBlock(`![${altText}](${imgTarget})`, targetPos || (cm ? cm.getCursor() : null), null, true);
      } else {
        alert('Failed to upload picture: ' + (data.error || 'Unknown error'));
        if (mdSaveStatus) mdSaveStatus.style.display = 'none';
      }
    })
    .catch(err => {
      console.error('Picture upload error:', err);
      alert('Failed to upload picture: ' + err.message);
      if (mdSaveStatus) mdSaveStatus.style.display = 'none';
    });
  }

  // --- Unified Curated Emoji Dictionary (loaded from /recordings/emojis) ---
  const RECENT_EMOJIS_KEY = 'ctlabs_recent_emojis';
  const LAST_EMOJI_CAT_KEY = 'ctlabs_emoji_last_cat';
  const LAST_GV_EMOJI_CAT_KEY = 'ctlabs_graphviz_emoji_last_cat';
  const MAX_RECENT_EMOJIS = 32;

  function getRecentEmojis() {
    try {
      const raw = localStorage.getItem(RECENT_EMOJIS_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function addRecentEmoji(item) {
    if (!item || (!item.code && !item.char)) return;
    try {
      let list = getRecentEmojis();
      const code = item.code ? item.code.toLowerCase() : '';
      const ch = item.char || '';
      list = list.filter(i => {
        if (code && i.code && i.code.toLowerCase() === code) return false;
        if (ch && i.char && i.char === ch) return false;
        return true;
      });
      list.unshift({
        code: item.code || '',
        char: item.char || '',
        name: item.name || item.code || '',
        entity: item.entity || '',
        keywords: item.keywords || '',
        cat: item.cat || 'recent'
      });
      if (list.length > MAX_RECENT_EMOJIS) {
        list = list.slice(0, MAX_RECENT_EMOJIS);
      }
      localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function clearRecentEmojis() {
    try {
      localStorage.removeItem(RECENT_EMOJIS_KEY);
    } catch (e) {}
  }

  function scrollEmojiCatBtnIntoView(viewport, btn) {
    if (!viewport || !btn) return;
    try {
      const vRect = viewport.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      if (bRect.left < vRect.left) {
        viewport.scrollLeft -= (vRect.left - bRect.left + 8);
      } else if (bRect.right > vRect.right) {
        viewport.scrollLeft += (bRect.right - vRect.right + 8);
      }
    } catch (e) {}
  }

  function buildEmojiCellHtml(item, cssClass = 'md-emoji-cell') {
    const code = item.code || '';
    const ch = item.char || '';
    const svg = item.svg || '';
    const gv = item.gv || '';
    const name = item.name || code || '';
    const entity = item.entity || '';
    const titleText = code ? `:${code}: (${name})` : name;
    const inner = svg
      ? `<img src="${svg}" alt="${name}" style="width: 20px; height: 20px; object-fit: contain; pointer-events: none;" />`
      : ch;
    return `<button type="button" class="${cssClass}" data-code="${code}" data-char="${ch}" data-svg="${svg}" data-gv="${gv}" data-entity="${entity}" data-name="${name}" title="${titleText}" style="display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; font-size: 1.25em; color: #f8fafc; font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', 'Segoe UI Symbol', 'DejaVu Sans', sans-serif; border: 1px solid rgba(255, 255, 255, 0.05); background: rgba(255, 255, 255, 0.04); border-radius: 4px; cursor: pointer; transition: background 0.1s, border-color 0.1s, transform 0.1s;" onmouseover="this.style.background='#334155'; this.style.borderColor='#64748b'; this.style.color='#ffffff'; this.style.transform='scale(1.15)';" onmouseout="this.style.background='rgba(255, 255, 255, 0.04)'; this.style.borderColor='rgba(255, 255, 255, 0.05)'; this.style.color='#f8fafc'; this.style.transform='none';">${inner}</button>`;
  }

  window.clearCtlabsRecentEmojis = function() {
    clearRecentEmojis();
    const mdActiveBtn = document.querySelector('.md-emoji-cat-btn.active');
    let mdCat = mdActiveBtn ? mdActiveBtn.getAttribute('data-cat') : 'all';
    if (mdCat === 'recent') mdCat = 'all';
    selectEmojiCategory(mdCat);
  };

  let ctlabsEmojiList = [];
  let ctlabsEmojiMap = {};
  let ctlabsEmojisLoadingPromise = null;

  async function loadCtlabsEmojis() {
    if (ctlabsEmojiList.length > 0) return ctlabsEmojiList;
    if (ctlabsEmojisLoadingPromise) return ctlabsEmojisLoadingPromise;

    ctlabsEmojisLoadingPromise = (async () => {
      try {
        const res = await fetch('/recordings/emojis');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            ctlabsEmojiList = data;
            ctlabsEmojiMap = {};
            data.forEach(item => {
              if (item.code && item.char) {
                ctlabsEmojiMap[item.code] = item.char;
                ctlabsEmojiMap[item.code.toLowerCase()] = item.char;
              }
            });
            window.CTLABS_EMOJI_LIST = ctlabsEmojiList;
            window.CTLABS_EMOJI_MAP = ctlabsEmojiMap;
            window.GITHUB_EMOJI_LIST = ctlabsEmojiList;
            window.GITHUB_EMOJI_MAP = ctlabsEmojiMap;
            window.MARKDOWN_EMOJI_LIST = ctlabsEmojiList;
          }
        }
      } catch (e) {
        console.warn('Failed to load emojis:', e);
      }
      return ctlabsEmojiList;
    })();

    return ctlabsEmojisLoadingPromise;
  }
  // Eagerly fetch emojis in background
  loadCtlabsEmojis();

  function getEmojiMap() {
    if (ctlabsEmojiMap && Object.keys(ctlabsEmojiMap).length > 0) return ctlabsEmojiMap;
    if (typeof window !== 'undefined' && window.GITHUB_EMOJI_MAP) return window.GITHUB_EMOJI_MAP;
    return ctlabsEmojiMap || {};
  }

  function getEmojiList() {
    if (ctlabsEmojiList && ctlabsEmojiList.length > 0) return ctlabsEmojiList;
    if (typeof window !== 'undefined' && Array.isArray(window.GITHUB_EMOJI_LIST) && window.GITHUB_EMOJI_LIST.length > 0) {
      return window.GITHUB_EMOJI_LIST;
    }
    return ctlabsEmojiList || [];
  }

  function replaceEmojiShortcodes(text) {
    if (!text) return text;
    const map = getEmojiMap();
    const codeBlocks = [];
    let cbIdx = 0;
    // Protect fenced code blocks (```...```) and inline code (`...`)
    let processed = text.replace(/(```[\s\S]*?```)/g, (m) => {
      const ph = `__MD_EMOJI_CB_${cbIdx++}__`;
      codeBlocks.push({ ph, val: m });
      return ph;
    });
    processed = processed.replace(/(`[^`\n]+`)/g, (m) => {
      const ph = `__MD_EMOJI_CB_${cbIdx++}__`;
      codeBlocks.push({ ph, val: m });
      return ph;
    });
    // Replace :code: with emoji char if known
    processed = processed.replace(/:([a-zA-Z0-9_+-]+):/g, (match, code) => {
      const lower = code.toLowerCase();
      return map[code] || map[lower] || match;
    });
    // Restore code blocks
    for (let i = codeBlocks.length - 1; i >= 0; i--) {
      processed = processed.replace(codeBlocks[i].ph, codeBlocks[i].val);
    }
    return processed;
  }

  // --- Emoji Picker ---
  function selectEmojiCategory(cat = 'recent') {
    try { localStorage.setItem(LAST_EMOJI_CAT_KEY, cat); } catch (e) {}

    mdEmojiCatBtns.forEach(b => {
      const isMatch = b.getAttribute('data-cat') === cat;
      b.classList.toggle('active', isMatch);
      b.style.background = isMatch ? '#0284c7' : 'transparent';
      b.style.color = isMatch ? '#fff' : '#94a3b8';
      if (isMatch && mdEmojiCatViewport) {
        scrollEmojiCatBtnIntoView(mdEmojiCatViewport, b);
      }
    });

    mdEmojiMenuItems.forEach(m => {
      const isMatch = m.getAttribute('data-cat') === cat;
      m.classList.toggle('active', isMatch);
      m.style.background = isMatch ? '#0284c7' : 'transparent';
      m.style.color = isMatch ? '#fff' : '#cbd5e1';
    });

    if (mdEmojiCatDropdown) mdEmojiCatDropdown.style.display = 'none';

    const recentCountEl = document.getElementById('md-emoji-recent-count');
    if (recentCountEl) {
      recentCountEl.textContent = getRecentEmojis().length;
    }

    const query = mdEmojiSearch ? mdEmojiSearch.value : '';
    renderEmojiGrid(cat, query);
  }

  async function toggleMdEmojiMenu(open) {
    if (!mdEmojiMenu) return;
    const isClosed = !mdEmojiMenu.style.display || mdEmojiMenu.style.display === 'none';
    const shouldOpen = (open !== undefined) ? open : isClosed;
    mdEmojiMenu.style.display = shouldOpen ? 'flex' : 'none';
    if (shouldOpen) {
      if (mdSnippetsMenu && mdSnippetsMenu.style.display !== 'none') {
        toggleMdSnippetsMenu(false);
      }
      if (ctlabsEmojiList.length === 0) {
        await loadCtlabsEmojis();
      }
      if (mdEmojiCatDropdown) mdEmojiCatDropdown.style.display = 'none';
      if (mdEmojiSearch) {
        mdEmojiSearch.value = '';
        if (mdEmojiSearchClear) mdEmojiSearchClear.style.display = 'none';
        setTimeout(() => mdEmojiSearch.focus(), 30);
      }
      let savedCat = 'recent';
      try {
        savedCat = localStorage.getItem(LAST_EMOJI_CAT_KEY) || (getRecentEmojis().length > 0 ? 'recent' : 'all');
      } catch (e) {}
      if (savedCat === 'recent' && getRecentEmojis().length === 0) {
        savedCat = 'all';
      }
      selectEmojiCategory(savedCat);
    } else {
      if (mdEmojiCatDropdown) mdEmojiCatDropdown.style.display = 'none';
    }
  }

  function matchesEmojiFilter(item, rawQuery, cleanQuery) {
    if (!cleanQuery) return true;
    return (
      (item.code && item.code.toLowerCase().includes(cleanQuery)) ||
      (item.name && item.name.toLowerCase().includes(cleanQuery)) ||
      (item.char && item.char.includes(rawQuery)) ||
      (item.keywords && item.keywords.toLowerCase().includes(cleanQuery)) ||
      (item.entity && item.entity.toLowerCase().includes(rawQuery))
    );
  }

  function renderEmojiGrid(cat = 'all', query = '') {
    const list = getEmojiList();
    if (!mdEmojiGrid || !list) return;
    const rawQuery = query.trim().toLowerCase();
    const cleanQuery = rawQuery.replace(/^[:&]+|[:;]+$/g, '');

    // Case 1: Category is 'recent'
    if (cat === 'recent') {
      const recents = getRecentEmojis();
      const filtered = cleanQuery ? recents.filter(item => matchesEmojiFilter(item, rawQuery, cleanQuery)) : recents;

      if (filtered.length === 0) {
        if (cleanQuery) {
          mdEmojiGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 16px; text-align: center; color: #94a3b8; font-size: 0.8em;">No matching recent emojis</div>';
        } else {
          mdEmojiGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 24px 16px; text-align: center; color: #94a3b8; font-size: 0.8em;"><i class="fas fa-history" style="font-size: 1.8em; margin-bottom: 8px; display: block; opacity: 0.4; color: #38bdf8;"></i>No recently used emojis yet.<br><span style="color: #64748b; font-size: 0.9em;">Click any emoji to add it here.</span></div>';
        }
        return;
      }

      const headerHtml = `<div style="grid-column: 1 / -1; font-size: 0.72em; text-transform: uppercase; color: #94a3b8; font-weight: 700; letter-spacing: 0.5px; padding: 2px 4px 4px 4px; display: flex; align-items: center; justify-content: space-between;"><span><i class="fas fa-history" style="color: #38bdf8; margin-right: 5px;"></i> Recently Used (${filtered.length})</span><button type="button" onclick="window.clearCtlabsRecentEmojis()" style="background: transparent; border: none; color: #64748b; font-size: 0.85em; cursor: pointer; text-decoration: underline;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#64748b'">clear all</button></div>`;
      mdEmojiGrid.innerHTML = headerHtml + filtered.map(item => buildEmojiCellHtml(item, 'md-emoji-cell')).join('');
      attachMdEmojiCellListeners();
      return;
    }

    // Case 2: Category is 'all'
    if (cat === 'all') {
      const recents = getRecentEmojis();
      const filtered = list.filter(item => matchesEmojiFilter(item, rawQuery, cleanQuery));

      if (filtered.length === 0) {
        mdEmojiGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 16px; text-align: center; color: #94a3b8; font-size: 0.8em;">No matching emojis or symbols</div>';
        return;
      }

      let gridHtml = '';
      if (!cleanQuery && recents.length > 0) {
        const recentDisplay = recents.slice(0, 16);
        const recentHeader = `<div style="grid-column: 1 / -1; font-size: 0.72em; text-transform: uppercase; color: #94a3b8; font-weight: 700; letter-spacing: 0.5px; padding: 2px 4px 2px 4px; display: flex; align-items: center; justify-content: space-between;"><span><i class="fas fa-history" style="color: #38bdf8; margin-right: 5px;"></i> Recently Used</span><button type="button" onclick="window.clearCtlabsRecentEmojis()" style="background: transparent; border: none; color: #64748b; font-size: 0.85em; cursor: pointer; text-decoration: underline;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#64748b'">clear</button></div>`;
        const recentCells = recentDisplay.map(item => buildEmojiCellHtml(item, 'md-emoji-cell')).join('');

        const allHeader = `<div style="grid-column: 1 / -1; font-size: 0.72em; text-transform: uppercase; color: #94a3b8; font-weight: 700; letter-spacing: 0.5px; padding: 8px 4px 2px 4px; border-top: 1px solid #334155; margin-top: 4px;"><span>⚡ All Emojis &amp; Symbols</span></div>`;
        const allCells = filtered.slice(0, 480).map(item => buildEmojiCellHtml(item, 'md-emoji-cell')).join('');

        gridHtml = recentHeader + recentCells + allHeader + allCells;
      } else {
        const displayItems = cleanQuery ? filtered : filtered.slice(0, 480);
        gridHtml = displayItems.map(item => buildEmojiCellHtml(item, 'md-emoji-cell')).join('');
      }

      mdEmojiGrid.innerHTML = gridHtml;
      attachMdEmojiCellListeners();
      return;
    }

    // Case 3: Other specific categories (smileys, tech, etc.)
    const filtered = list.filter(item => item.cat === cat && matchesEmojiFilter(item, rawQuery, cleanQuery));

    if (filtered.length === 0) {
      mdEmojiGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 16px; text-align: center; color: #94a3b8; font-size: 0.8em;">No matching emojis or symbols</div>';
      return;
    }

    mdEmojiGrid.innerHTML = filtered.map(item => buildEmojiCellHtml(item, 'md-emoji-cell')).join('');
    attachMdEmojiCellListeners();
  }

  function attachMdEmojiCellListeners() {
    if (!mdEmojiGrid) return;
    mdEmojiGrid.querySelectorAll('.md-emoji-cell').forEach(cell => {
      cell.addEventListener('mouseenter', () => {
        if (mdEmojiFooterPreview) {
          const code = cell.getAttribute('data-code');
          const name = cell.getAttribute('data-name');
          const entity = cell.getAttribute('data-entity');
          const codeDisplay = entity ? `:${code}: (${entity})` : `:${code}:`;
          mdEmojiFooterPreview.textContent = `${codeDisplay} — ${name}`;
        }
      });
      const handleInsert = (e, forceCode) => {
        e.preventDefault();
        e.stopPropagation();
        const code = cell.getAttribute('data-code');
        const ch = cell.getAttribute('data-char');
        const svg = cell.getAttribute('data-svg');
        const gv = cell.getAttribute('data-gv');
        const entity = cell.getAttribute('data-entity');
        const name = cell.getAttribute('data-name');

        addRecentEmoji({ code, char: ch, svg, gv, entity, name });

        let snippet = svg ? `![${name || code}](${svg} =20x20)` : ch;
        if (forceCode) {
          snippet = code ? `:${code}:` : (entity || ch);
        }

        if (currentMdMode === 'preview') setMdMode(mdSplitMode ? 'split' : 'edit');
        const cm = getMdEditor();
        if (cm) {
          cm.replaceSelection(snippet, 'end');
          cm.focus();
        } else if (mdTextarea) {
          const start = mdTextarea.selectionStart;
          const end = mdTextarea.selectionEnd;
          mdTextarea.value = mdTextarea.value.substring(0, start) + snippet + mdTextarea.value.substring(end);
          mdTextarea.selectionStart = mdTextarea.selectionEnd = start + snippet.length;
          mdTextarea.focus();
        }
        onMarkdownContentChanged();
        toggleMdEmojiMenu(false);
      };

      cell.addEventListener('click', (e) => handleInsert(e, false));
      cell.addEventListener('contextmenu', (e) => handleInsert(e, true));
    });
  }

  function setupEmojiPicker() {
    if (mdEmojiBtn) {
      mdEmojiBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMdEmojiMenu();
      });
    }

    if (mdEmojiSearch) {
      mdEmojiSearch.addEventListener('input', () => {
        const val = mdEmojiSearch.value;
        if (mdEmojiSearchClear) mdEmojiSearchClear.style.display = val ? 'inline-block' : 'none';
        const activeTab = document.querySelector('.md-emoji-cat-btn.active');
        const cat = activeTab ? activeTab.getAttribute('data-cat') : 'all';
        renderEmojiGrid(cat, val);
      });
    }

    if (mdEmojiSearchClear) {
      mdEmojiSearchClear.addEventListener('click', () => {
        if (mdEmojiSearch) {
          mdEmojiSearch.value = '';
          mdEmojiSearch.focus();
        }
        mdEmojiSearchClear.style.display = 'none';
        const activeTab = document.querySelector('.md-emoji-cat-btn.active');
        const cat = activeTab ? activeTab.getAttribute('data-cat') : 'all';
        renderEmojiGrid(cat, '');
      });
    }

    mdEmojiCatBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = btn.getAttribute('data-cat') || 'all';
        selectEmojiCategory(cat);
      });
    });

    mdEmojiMenuItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = item.getAttribute('data-cat') || 'all';
        selectEmojiCategory(cat);
      });
    });

    if (mdEmojiCatPrev && mdEmojiCatViewport) {
      mdEmojiCatPrev.addEventListener('click', (e) => {
        e.stopPropagation();
        const current = mdEmojiCatViewport.scrollLeft;
        const scrollStep = 264;
        if (current <= 10) {
          mdEmojiCatViewport.scrollTo({ left: mdEmojiCatViewport.scrollWidth, behavior: 'smooth' });
        } else {
          mdEmojiCatViewport.scrollBy({ left: -scrollStep, behavior: 'smooth' });
        }
      });
    }

    if (mdEmojiCatNext && mdEmojiCatViewport) {
      mdEmojiCatNext.addEventListener('click', (e) => {
        e.stopPropagation();
        const current = mdEmojiCatViewport.scrollLeft;
        const maxScroll = mdEmojiCatViewport.scrollWidth - mdEmojiCatViewport.clientWidth - 10;
        const scrollStep = 264;
        if (current >= maxScroll) {
          mdEmojiCatViewport.scrollTo({ left: 0, behavior: 'smooth' });
        } else {
          mdEmojiCatViewport.scrollBy({ left: scrollStep, behavior: 'smooth' });
        }
      });
    }

    if (mdEmojiCatMenuBtn && mdEmojiCatDropdown) {
      mdEmojiCatMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isClosed = !mdEmojiCatDropdown.style.display || mdEmojiCatDropdown.style.display === 'none';
        mdEmojiCatDropdown.style.display = isClosed ? 'flex' : 'none';
        if (isClosed) {
          const activeItem = mdEmojiCatDropdown.querySelector('.md-emoji-menu-item.active');
          if (activeItem) activeItem.scrollIntoView({ block: 'nearest' });
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (mdEmojiCatDropdown && mdEmojiCatDropdown.style.display !== 'none') {
        if (!mdEmojiCatDropdown.contains(e.target) && e.target !== mdEmojiCatMenuBtn && !mdEmojiCatMenuBtn.contains(e.target)) {
          mdEmojiCatDropdown.style.display = 'none';
        }
      }
      if (mdEmojiMenu && mdEmojiMenu.style.display !== 'none') {
        if (!mdEmojiMenu.contains(e.target) && e.target !== mdEmojiBtn && !mdEmojiBtn.contains(e.target)) {
          toggleMdEmojiMenu(false);
        }
      }
    });
  }

  // --- Graphviz Diagram Editor ---
  let mdGraphvizCodeEditor = null;
  let mdGraphvizDotEditor = null;
  let mdGraphvizFontSize = 13;
  let mdGraphvizFont = 'courier';
  let mdGraphvizBg = 'white';
  let mdGraphvizLineWrap = true;
  let mdGraphvizVimMode = false;
  let mdGraphvizPreviewUrl = null;
  let mdGraphvizCurrentSvg = '';
  let mdGraphvizScale = 1;
  let mdGraphvizPanX = 0;
  let mdGraphvizPanY = 0;
  let mdGraphvizDragging = false;
  let mdGraphvizDragStart = null;
  let mdGraphvizPendingFit = true;
  let mdGraphvizDebounceTimer = null;
  let mdGraphvizRenderSeq = 0;
  let cachedDiagramBases = new Set();

  const GRAPHVIZ_FONTS = {
    courier: "'Courier New', Courier, monospace",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    consolas: "Consolas, 'Liberation Mono', Menlo, Courier, monospace",
    fira: "'Fira Code', 'JetBrains Mono', Consolas, monospace"
  };

  try {
    const savedSize = parseInt(localStorage.getItem('ctlabs_graphviz_font_size'), 10);
    if (!isNaN(savedSize) && savedSize >= 10 && savedSize <= 26) mdGraphvizFontSize = savedSize;
    const savedFont = localStorage.getItem('ctlabs_graphviz_font_family');
    if (savedFont && GRAPHVIZ_FONTS[savedFont]) mdGraphvizFont = savedFont;
    const savedBg = localStorage.getItem('ctlabs_graphviz_bg');
    if (savedBg) mdGraphvizBg = savedBg;
    const savedWrap = localStorage.getItem('ctlabs_graphviz_line_wrap');
    if (savedWrap !== null) mdGraphvizLineWrap = savedWrap === 'true';
    const savedVim = localStorage.getItem('ctlabs_graphviz_vim_mode');
    if (savedVim !== null) {
      mdGraphvizVimMode = savedVim === 'true';
    } else {
      mdGraphvizVimMode = localStorage.getItem('ctlabs_md_vim_mode') === 'true';
    }
  } catch (e) {}

  let mdGraphvizLayout = 'side';
  try {
    mdGraphvizLayout = localStorage.getItem('ctlabs_graphviz_layout') || 'side';
  } catch (e) {}

  let mdGraphvizSplitCol = 50;
  let mdGraphvizSplitRow = 50;
  try {
    const savedCol = parseFloat(localStorage.getItem('ctlabs_graphviz_split_col'));
    if (!isNaN(savedCol) && savedCol >= 15 && savedCol <= 85) mdGraphvizSplitCol = savedCol;
    const savedRow = parseFloat(localStorage.getItem('ctlabs_graphviz_split_row'));
    if (!isNaN(savedRow) && savedRow >= 15 && savedRow <= 85) mdGraphvizSplitRow = savedRow;
  } catch (e) {}

  let mdGraphvizActiveTab = 'source';
  let mdGraphvizLastDot = '';

  const GRAPHVIZ_DOC_HEADER_REGEX = /^#[ \t]*-{40,}[ \t]*\r?\n#[ \t]*File:[ \t]*[^\r\n]*\r?\n#[ \t]*-{40,}[ \t]*\r?\n?/;

  function formatGraphvizDocHeader(name) {
    const filename = (name || 'diagram').trim();
    return `# ------------------------------------------------------------------------------\n# File: ${filename}\n# ------------------------------------------------------------------------------\n`;
  }

  function updateGraphvizDocHeader(source, name) {
    const header = formatGraphvizDocHeader(name);
    if (GRAPHVIZ_DOC_HEADER_REGEX.test(source)) {
      return source.replace(GRAPHVIZ_DOC_HEADER_REGEX, header);
    }
    return header + source;
  }

  function makeGraphvizDefaultSource(name = 'diagram') {
    return `${formatGraphvizDocHeader(name)}digraph G {
  <%= graph_header("My Diagram", rankdir: "LR") %>

  <%= host("h1", name: "Host 1", ip: "192.168.1.10") %>
  <%= host("h2", name: "Host 2", ip: "192.168.1.11") %>
  <%= link("h1", "h2", label: "sync") %>
}`;
  }

  const MD_GRAPHVIZ_DEFAULT = makeGraphvizDefaultSource('diagram');

  function isDefaultGraphvizSource(source) {
    if (!source || !source.trim()) return true;
    const stripped = source.replace(GRAPHVIZ_DOC_HEADER_REGEX, '').trim();
    const defaultStripped = MD_GRAPHVIZ_DEFAULT.replace(GRAPHVIZ_DOC_HEADER_REGEX, '').trim();
    return stripped === defaultStripped;
  }

  const MD_GRAPHVIZ_SNIPPETS = {
    // ERB Loops & Logic (On top!)
    header: '<%= graph_header("Network Topology", rankdir: "LR") %>',
    loop: `<% (1..3).each do |i| %>
  <%= host("node0" + i.to_s, name: "Node " + i.to_s, ip: "10.0.1." + (10 + i).to_s) %>
<% end %>`,
    condition: `<% if true %>
  <%= badge("env", "PRODUCTION", color: "#ef4444") %>
<% else %>
  <%= badge("env", "STAGING", color: "#f59e0b") %>
<% end %>`,

    // General Nodes & HTML Formatting
    step: '<%= step("step1", name: "Process Task", subtitle: "Worker") %>',
    decision: '<%= decision("check", label: "Is Valid?") %>',
    state_node: '<%= state_node("state1", label: "Active") %>',
    plain_node: '<%= plain_node("node1", label: "Application Server", icon: :server, shape: "box") %>',
    plain_node_dot: `node1 [label="Application Server", shape=box, style="rounded,filled", color="#38bdf8", fillcolor="#0f172a", fontcolor="#f8fafc"];`,
    image_node: '<%= image_node("img1", image: :router) %>',
    html_node: '<%= html_node("web01", title: "Web Frontend", content: "Nginx • Port 443", color: "#38bdf8", text_color: "#38bdf8", font: "Helvetica") %>',
    html_node_dot: `html_card [shape=plain, label=<
  <table border="1" cellborder="0" cellspacing="0" cellpadding="6" bgcolor="#0f172a" color="#38bdf8">
    <tr>
      <td bgcolor="#1e293b" align="center"><font color="#38bdf8" face="Helvetica, Arial, sans-serif" point-size="13"><b>Web Service</b></font></td>
    </tr>
    <tr>
      <td align="left"><font color="#cbd5e1" face="Helvetica, Arial, sans-serif" point-size="11">Status: Active</font></td>
    </tr>
    <tr>
      <td align="left"><font color="#94a3b8" face="Helvetica, Arial, sans-serif" point-size="11">Port: 443</font></td>
    </tr>
  </table>
>];`,
    html_font_attr: `<font color="#38bdf8" face="Helvetica, Arial, sans-serif" point-size="12">Label Text</font>`,
    table_node: '<%= table_node("metrics", title: "Node Metrics", rows: [["CPU", "4 Cores"], ["RAM", "16 GB"], ["Disk", "250 GB SSD"]]) %>',
    badge: '<%= badge("status", "HEALTHY", color: "#22c55e") %>',

    // Network & Hardware
    host: '<%= host("h1", name: "Workstation", ip: "192.168.1.10") %>',
    server: '<%= server("srv1", name: "Web Server", ip: "192.168.1.20") %>',
    router: '<%= router("rtr1", name: "Core Router", ip: "10.0.0.1") %>',
    switch: '<%= switch("sw1", name: "Access Switch", subtitle: "VLAN 10") %>',
    firewall: '<%= firewall("fw1", name: "Edge Firewall", ip: "203.0.113.1") %>',
    gateway: '<%= gateway("gw1", name: "NAT Gateway", ip: "192.168.1.1") %>',
    loadbalancer: '<%= loadbalancer("lb1", name: "Load Balancer", ip: "192.168.1.1") %>',
    cloud: '<%= cloud("inet", name: "Internet / WAN", subtitle: "Public Cloud") %>',

    // Workloads & Data
    database: '<%= database("db1", name: "Primary DB", ip: "10.0.2.10", engine: "PostgreSQL 16") %>',
    k8s_pod: '<%= k8s_pod("api_pod", name: "API Service", namespace: "prod", ip: "10.244.1.5") %>',

    // Clusters & Edges
    cluster: `<% cluster("app_tier", label: "Application Tier (10.0.1.0/24)", color: "#38bdf8") do %>
  <%= host("app01", name: "App 01", ip: "10.0.1.11") %>
  <%= host("app02", name: "App 02", ip: "10.0.1.12") %>
<% end %>`,
    nested_cluster: `<% cluster("vpc", label: "Virtual Private Cloud (VPC)", color: "#38bdf8") do %>
  <%= host("gw01", name: "NAT Gateway", ip: "10.0.0.1") %>
  <% cluster("private_subnet", label: "Private Subnet (10.0.1.0/24)", color: "#10b981") do %>
    <%= host("app01", name: "App 01", ip: "10.0.1.10") %>
    <%= database("db01", name: "Internal DB", ip: "10.0.1.20") %>
  <% end %>
<% end %>`,
    link: '<%= link("src_id", "dst_id", label: "10 Gbps") %>',
    link_undirected: '<%= link("node_a", "node_b", directed: false, label: "trunk") %>',
    links: '<%= links("rtr1", "app01", "app02") %>',
    chain: '<%= chain("client", "fw1", "rtr1", "app01") %>',

    // Layout & Alignment (General: no graph-type specific edges)
    layout_tb: `rankdir="TB";`,
    layout_lr: `rankdir="LR";`,
    same_rank: `{ rank=same; node_a; node_b; }`,
    rank_source: `{ rank=source; ingress_node; }`,
    rank_sink: `{ rank=sink; egress_node; }`,
    spacer_node: `spacer_1 [style=invis, shape=point, width=0.1, label=""];`,

    // Layout Themes
    theme_slate: '<%= graph_header("Architecture Diagram", theme: :slate, rankdir: "TB") %>',
    theme_light: '<%= graph_header("Architecture Diagram", theme: :light, rankdir: "TB") %>',
    theme_nord: '<%= graph_header("Architecture Diagram", theme: :nord, rankdir: "TB") %>',
    theme_dracula: '<%= graph_header("Architecture Diagram", theme: :dracula, rankdir: "TB") %>',
    theme_amber: '<%= graph_header("Architecture Diagram", theme: :amber, rankdir: "TB") %>',
    theme_emerald: '<%= graph_header("Architecture Diagram", theme: :emerald, rankdir: "TB") %>'
  };

  const MD_GRAPHVIZ_TEMPLATES = {
    erb_enterprise: `digraph EnterpriseNetwork {
  <%= graph_header("Enterprise Network Architecture", theme: :slate, rankdir: "TB") %>

  <%= cloud("wan", name: "Internet / WAN", subtitle: "BGP AS 65000") %>
  <%= firewall("edge_fw", name: "Perimeter Firewall", ip: "203.0.113.1") %>
  <%= router("core_rtr", name: "Core Router", ip: "10.0.0.1") %>

  <%= cluster_start("dmz", label: "DMZ (10.0.1.0/24)", color: "#f59e0b") %>
    <%= loadbalancer("proxy", name: "Reverse Proxy / LB", ip: "10.0.1.5") %>
  <%= cluster_end %>

  <%= cluster_start("app_tier", label: "Application Tier (10.0.2.0/24)", color: "#38bdf8") %>
    <% (1..2).each do |i| %>
      <%= host("web0" + i.to_s, name: "Web App 0" + i.to_s, ip: "10.0.2.1" + i.to_s) %>
    <% end %>
  <%= cluster_end %>

  <%= cluster_start("data_tier", label: "Data Tier (10.0.3.0/24)", color: "#ec4899") %>
    <%= database("pg01", name: "Primary DB", ip: "10.0.3.10", engine: "PostgreSQL 16") %>
    <%= database("redis01", name: "Cache", ip: "10.0.3.11", engine: "Redis 7") %>
  <%= cluster_end %>

  <%= link("wan", "edge_fw") %>
  <%= link("edge_fw", "core_rtr") %>
  <%= link("core_rtr", "proxy") %>
  <%= links("proxy", "web01", "web02") %>
  <%= links("web01", "pg01", "redis01") %>
  <%= links("web02", "pg01", "redis01") %>
}`,
    erb_cloud_vpc: `digraph CloudVPC {
  <%= graph_header("Cloud Virtual Private Cloud (VPC)", theme: :nord, rankdir: "TB") %>

  <%= cloud("inet", name: "Internet / Users", subtitle: "Public Traffic") %>
  <%= gateway("igw", name: "Internet Gateway", ip: "198.51.100.1") %>

  <%= cluster_start("vpc", label: "AWS VPC (10.100.0.0/16)", color: "#88c0d0") %>
    <%= cluster_start("public_subnet", label: "Public Subnet (10.100.1.0/24)", color: "#81a1c1") %>
      <%= loadbalancer("alb", name: "Application LB", ip: "10.100.1.10") %>
      <%= host("bastion", name: "SSH Bastion", ip: "10.100.1.20") %>
      <%= gateway("nat_gw", name: "NAT Gateway", ip: "10.100.1.5") %>
    <%= cluster_end %>

    <%= cluster_start("private_app", label: "Private App Subnet (10.100.10.0/24)", color: "#5e81ac") %>
      <%= host("app01", name: "App Worker 01", ip: "10.100.10.11") %>
      <%= host("app02", name: "App Worker 02", ip: "10.100.10.12") %>
    <%= cluster_end %>

    <%= cluster_start("db_subnet", label: "Isolated Database Subnet (10.100.20.0/24)", color: "#b48ead") %>
      <%= database("rds_primary", name: "Aurora Primary", ip: "10.100.20.15", engine: "PostgreSQL 16") %>
      <%= database("rds_replica", name: "Aurora Read Replica", ip: "10.100.20.16", engine: "PostgreSQL 16") %>
    <%= cluster_end %>
  <%= cluster_end %>

  <%= link("inet", "igw") %>
  <%= link("igw", "alb", label: ":443 HTTPS") %>
  <%= link("igw", "bastion", label: ":22 SSH") %>
  <%= links("alb", "app01", "app02") %>
  <%= link("bastion", "app01", style: "dotted", label: "mgmt") %>
  <%= link("bastion", "app02", style: "dotted", label: "mgmt") %>
  <%= link("app01", "nat_gw", style: "dashed", label: "outbound") %>
  <%= link("app02", "nat_gw", style: "dashed", label: "outbound") %>
  <%= link("nat_gw", "igw", style: "dashed") %>
  <%= link("app01", "rds_primary", label: "read/write") %>
  <%= link("app02", "rds_replica", label: "read only") %>
  <%= link("rds_primary", "rds_replica", style: "dashed", label: "sync") %>
}`,
    erb_k8s: `digraph KubernetesCluster {
  <%= graph_header("Kubernetes Cluster Topology", theme: :nord, rankdir: "LR") %>

  <%= gateway("ingress", name: "Ingress Controller", ip: "192.168.10.50") %>

  <%= cluster_start("prod_ns", label: "Namespace: production", color: "#88c0d0") %>
    <%= k8s_pod("frontend", name: "frontend-deploy", namespace: "production", ip: "10.244.1.15") %>
    <%= k8s_pod("api", name: "api-service", namespace: "production", ip: "10.244.2.22") %>
    <%= database("db", name: "postgres-statefulset", ip: "10.244.3.4", engine: "Postgres 16") %>
  <%= cluster_end %>

  <%= cluster_start("monitoring_ns", label: "Namespace: monitoring", color: "#b48ead") %>
    <%= k8s_pod("prom", name: "prometheus-k8s", namespace: "monitoring") %>
    <%= k8s_pod("grafana", name: "grafana", namespace: "monitoring") %>
  <%= cluster_end %>

  <%= link("ingress", "frontend", label: "/app") %>
  <%= link("ingress", "grafana", label: "/grafana") %>
  <%= link("frontend", "api", label: "gRPC") %>
  <%= link("api", "db", label: "SQL") %>
  <%= links("prom", "frontend", "api", "db") %>
}`,
    erb_cicd: `digraph CICDPipeline {
  <%= graph_header("Automated CI/CD Delivery Pipeline", theme: :emerald, rankdir: "LR") %>

  <%= host("dev", name: "Engineer Workstation", subtitle: "Git Push") %>
  <%= gateway("scm", name: "GitHub / GitLab", subtitle: "Webhook Trigger") %>

  <%= cluster_start("ci_stage", label: "Continuous Integration (CI)", color: "#10b981") %>
    <%= host("lint", name: "Static Lint & Test", subtitle: "Pytest / Jest") %>
    <%= host("sec_scan", name: "Security & SAST", subtitle: "Trivy / Sonar") %>
    <%= host("builder", name: "Docker Container Build", subtitle: "Multi-arch image") %>
  <%= cluster_end %>

  <%= database("registry", name: "Container Registry", engine: "Harbor / ECR") %>

  <%= cluster_start("cd_stage", label: "Continuous Delivery (CD)", color: "#34d399") %>
    <%= k8s_pod("staging", name: "Staging Cluster", namespace: "staging") %>
    <%= switch("gate", name: "Approval Gate", subtitle: "Automated Smoke Tests") %>
    <%= k8s_pod("prod", name: "Production Fleet", namespace: "production") %>
  <%= cluster_end %>

  <%= link("dev", "scm", label: "git commit") %>
  <%= link("scm", "lint", label: "push main") %>
  <%= link("lint", "sec_scan", label: "passed") %>
  <%= link("sec_scan", "builder", label: "clean") %>
  <%= link("builder", "registry", label: "push image") %>
  <%= link("registry", "staging", label: "deploy") %>
  <%= link("staging", "gate", label: "e2e tests") %>
  <%= link("gate", "prod", label: "promote v1.4.0") %>
}`,
    erb_microservices: `digraph MicroservicesSystem {
  <%= graph_header("Microservices Architecture", theme: :dracula, rankdir: "TB") %>

  <%= gateway("apigw", name: "API Gateway (Kong)", ip: "10.0.0.10") %>

  <%= cluster_start("services", label: "Microservices", color: "#bd93f9") %>
    <%= host("auth_svc", name: "Auth Service", subtitle: "Go / JWT") %>
    <%= host("user_svc", name: "User Service", subtitle: "Node.js") %>
    <%= host("order_svc", name: "Order Service", subtitle: "Rust") %>
  <%= cluster_end %>

  <%= switch("event_bus", name: "Kafka Event Bus", subtitle: "Cluster") %>

  <%= cluster_start("storage", label: "Datastores", color: "#ff79c6") %>
    <%= database("auth_redis", name: "Token Cache", engine: "Redis") %>
    <%= database("user_db", name: "Users DB", engine: "PostgreSQL") %>
    <%= database("order_db", name: "Orders DB", engine: "PostgreSQL") %>
  <%= cluster_end %>

  <%= links("apigw", "auth_svc", "user_svc", "order_svc") %>
  <%= link("auth_svc", "auth_redis") %>
  <%= link("user_svc", "user_db") %>
  <%= link("order_svc", "order_db") %>
  <%= links("event_bus", "user_svc", "order_svc") %>
}`,
    erb_raft: `digraph RaftConsensus {
  <%= graph_header("Distributed Consensus (Raft Protocol)", theme: :amber, rankdir: "TB") %>

  <%= host("client", name: "Client Application", ip: "10.0.0.50", subtitle: "Write Request") %>

  <%= cluster_start("quorum", label: "Raft Cluster Quorum (Term 4)", color: "#f59e0b") %>
    <%= router("leader", name: "Node A (Leader)", ip: "10.0.0.1", subtitle: "Lease Active") %>
    <%= host("follower_b", name: "Node B (Follower)", ip: "10.0.0.2", subtitle: "State: In-Sync") %>
    <%= host("follower_c", name: "Node C (Follower)", ip: "10.0.0.3", subtitle: "State: In-Sync") %>
    <%= host("candidate_d", name: "Node D (Follower)", ip: "10.0.0.4", subtitle: "Election Timer") %>
  <%= cluster_end %>

  <%= database("wal_log", name: "Replicated WAL Log", engine: "Disk Append Only") %>

  <%= link("client", "leader", label: "PUT /key") %>
  <%= link("leader", "wal_log", label: "Append Entries") %>
  <%= link("leader", "follower_b", label: "Heartbeat / Replicate") %>
  <%= link("leader", "follower_c", label: "Heartbeat / Replicate") %>
  <%= link("leader", "candidate_d", style: "dashed", label: "Heartbeat") %>
  <%= link("follower_b", "wal_log", style: "dotted", label: "Commit Ack") %>
  <%= link("follower_c", "wal_log", style: "dotted", label: "Commit Ack") %>
}`,
    erb_data_pipeline: `digraph DataPipeline {
  <%= graph_header("Real-Time Analytics & Big Data Pipeline", theme: :slate, rankdir: "LR") %>

  <%= cloud("iot_sources", name: "IoT Edge Devices", subtitle: "MQTT Feeds") %>
  <%= database("cdc_db", name: "Transactional OLTP", engine: "PostgreSQL Debezium") %>

  <%= switch("kafka", name: "Apache Kafka Streaming", subtitle: "Topics: telemetry, events") %>

  <%= cluster_start("processing", label: "Stream Processing", color: "#38bdf8") %>
    <%= host("flink", name: "Apache Flink", subtitle: "Stateful Windowing") %>
    <%= host("spark", name: "Spark Streaming", subtitle: "ETL & Aggregations") %>
  <%= cluster_end %>

  <%= database("s3_lake", name: "Object Storage Lake", engine: "MinIO / S3 Parquet") %>
  <%= database("clickhouse", name: "ClickHouse OLAP", engine: "Real-Time Analytical DB") %>

  <%= host("grafana", name: "Grafana Dashboards", subtitle: "Executive Metrics") %>
  <%= host("ml_model", name: "ML Inference API", subtitle: "Anomaly Detection") %>

  <%= link("iot_sources", "kafka") %>
  <%= link("cdc_db", "kafka") %>
  <%= link("kafka", "flink", label: "consume") %>
  <%= link("kafka", "spark", label: "batch micro") %>
  <%= link("flink", "clickhouse", label: "sub-second write") %>
  <%= link("spark", "s3_lake", label: "historical write") %>
  <%= link("s3_lake", "clickhouse", style: "dashed", label: "backfill") %>
  <%= link("clickhouse", "grafana", label: "live queries") %>
  <%= link("clickhouse", "ml_model", label: "feature store") %>
}`,
    erb_erd: `digraph RelationalSchema {
  <%= graph_header("Relational Database Schema (ERD)", theme: :light, rankdir: "LR") %>

  users [shape=plain, label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="4" bgcolor="#ffffff" color="#0284c7">
      <tr><td bgcolor="#0284c7" align="center"><font color="#ffffff" face="Helvetica"><b>users</b></font></td></tr>
      <tr><td align="left"><font color="#0284c7"><b>PK</b></font> id: UUID</td></tr>
      <tr><td align="left">   email: VARCHAR(255)</td></tr>
      <tr><td align="left">   password_hash: VARCHAR</td></tr>
      <tr><td align="left">   created_at: TIMESTAMP</td></tr>
    </table>
  >];

  orders [shape=plain, label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="4" bgcolor="#ffffff" color="#0284c7">
      <tr><td bgcolor="#0284c7" align="center"><font color="#ffffff" face="Helvetica"><b>orders</b></font></td></tr>
      <tr><td align="left"><font color="#0284c7"><b>PK</b></font> id: UUID</td></tr>
      <tr><td align="left"><font color="#64748b"><b>FK</b></font> user_id: UUID</td></tr>
      <tr><td align="left">   status: VARCHAR(32)</td></tr>
      <tr><td align="left">   total_cents: INT</td></tr>
      <tr><td align="left">   created_at: TIMESTAMP</td></tr>
    </table>
  >];

  order_items [shape=plain, label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="4" bgcolor="#ffffff" color="#0284c7">
      <tr><td bgcolor="#0284c7" align="center"><font color="#ffffff" face="Helvetica"><b>order_items</b></font></td></tr>
      <tr><td align="left"><font color="#0284c7"><b>PK</b></font> id: UUID</td></tr>
      <tr><td align="left"><font color="#64748b"><b>FK</b></font> order_id: UUID</td></tr>
      <tr><td align="left"><font color="#64748b"><b>FK</b></font> product_id: UUID</td></tr>
      <tr><td align="left">   quantity: INT</td></tr>
      <tr><td align="left">   unit_price: INT</td></tr>
    </table>
  >];

  products [shape=plain, label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="4" bgcolor="#ffffff" color="#0284c7">
      <tr><td bgcolor="#0284c7" align="center"><font color="#ffffff" face="Helvetica"><b>products</b></font></td></tr>
      <tr><td align="left"><font color="#0284c7"><b>PK</b></font> id: UUID</td></tr>
      <tr><td align="left">   sku: VARCHAR(64)</td></tr>
      <tr><td align="left">   title: VARCHAR(255)</td></tr>
      <tr><td align="left">   price_cents: INT</td></tr>
      <tr><td align="left">   stock: INT</td></tr>
    </table>
  >];

  payments [shape=plain, label=<
    <table border="1" cellborder="0" cellspacing="0" cellpadding="4" bgcolor="#ffffff" color="#0284c7">
      <tr><td bgcolor="#0284c7" align="center"><font color="#ffffff" face="Helvetica"><b>payments</b></font></td></tr>
      <tr><td align="left"><font color="#0284c7"><b>PK</b></font> id: UUID</td></tr>
      <tr><td align="left"><font color="#64748b"><b>FK</b></font> order_id: UUID</td></tr>
      <tr><td align="left">   provider: VARCHAR(64)</td></tr>
      <tr><td align="left">   amount: INT</td></tr>
      <tr><td align="left">   status: VARCHAR(32)</td></tr>
    </table>
  >];

  users -> orders [label="1 : N", color="#0284c7", fontcolor="#0284c7", fontsize=10];
  orders -> order_items [label="1 : N", color="#0284c7", fontcolor="#0284c7", fontsize=10];
  products -> order_items [label="1 : N", color="#0284c7", fontcolor="#0284c7", fontsize=10];
  orders -> payments [label="1 : 1", color="#0284c7", fontcolor="#0284c7", fontsize=10];
}`,
    erb_c4: `digraph C4ContainerDiagram {
  <%= graph_header("C4 Model: Container Architecture", theme: :slate, rankdir: "TB") %>

  <%= host("user", name: "Customer [Person]", subtitle: "E-Commerce Shopper") %>

  <%= cluster_start("boundary", label: "Software System Boundary", color: "#38bdf8") %>
    <%= host("spa", name: "Single-Page Application", subtitle: "TypeScript / React [Web]") %>
    <%= host("mobile", name: "Mobile Application", subtitle: "Flutter / iOS / Android [App]") %>
    <%= gateway("apigw", name: "API Gateway", subtitle: "Envoy Reverse Proxy") %>

    <%= cluster_start("services", label: "Microservices", color: "#10b981") %>
      <%= host("auth_svc", name: "Auth & Identity", subtitle: "Go Service") %>
      <%= host("catalog_svc", name: "Product Catalog", subtitle: "Java / Spring Boot") %>
      <%= host("order_svc", name: "Order Processing", subtitle: "Node.js / Express") %>
    <%= cluster_end %>

    <%= cluster_start("data_layer", label: "Persistence & Messaging", color: "#ec4899") %>
      <%= database("main_db", name: "Primary Database", engine: "PostgreSQL 16") %>
      <%= database("cache", name: "Session Cache", engine: "Redis Cluster") %>
      <%= switch("mq", name: "Event Bus", subtitle: "RabbitMQ") %>
    <%= cluster_end %>
  <%= cluster_end %>

  <%= link("user", "spa", label: "Visits shop") %>
  <%= link("user", "mobile", label: "Uses app") %>
  <%= link("spa", "apigw", label: "HTTPS / JSON") %>
  <%= link("mobile", "apigw", label: "HTTPS / JSON") %>
  <%= links("apigw", "auth_svc", "catalog_svc", "order_svc") %>
  <%= link("auth_svc", "cache", label: "Tokens") %>
  <%= link("catalog_svc", "main_db", label: "Reads/Writes") %>
  <%= link("order_svc", "main_db", label: "ACID Orders") %>
  <%= link("order_svc", "mq", label: "OrderCreated Event") %>
}`,
    erb_dynamic_loop: `digraph DynamicCluster {
  <%= graph_header("Dynamic Server Farm", theme: :slate, rankdir: "TB") %>

  <%= router("lb01", name: "HAProxy Load Balancer", ip: "10.10.0.1") %>

  <%= cluster_start("nodes", label: "Computed Worker Nodes", color: "#10b981") %>
    <% 1.upto(4) do |i| %>
      <%= host("node_0" + i.to_s, name: "Worker 0" + i.to_s, ip: "10.10.1." + (20 + i).to_s, subtitle: (i == 1 ? "Leader" : "Follower")) %>
    <% end %>
  <%= cluster_end %>

  <%= database("shared_storage", name: "NFS / S3 Storage", engine: "ZFS Pool") %>

  <% 1.upto(4) do |i| %>
    <%= link("lb01", "node_0" + i.to_s) %>
    <%= link("node_0" + i.to_s, "shared_storage", style: "dashed") %>
  <% end %>
}`,
    erb_network: `digraph MultiTierNetwork {
  <%= graph_header("Multi-Tier Network Architecture", theme: :slate, rankdir: "TB") %>

  <%= cloud("inet", name: "Internet / WAN", subtitle: "Public IP") %>
  <%= firewall("edge_fw", name: "Edge Firewall", ip: "198.51.100.1") %>
  <%= router("core_rtr", name: "Core Router", ip: "10.0.0.1") %>

  <%= cluster_start("dmz", label: "DMZ Subnet (10.0.1.0/24)", color: "#f59e0b") %>
    <%= loadbalancer("lb", name: "Nginx Load Balancer", ip: "10.0.1.10") %>
  <%= cluster_end %>

  <%= cluster_start("app_tier", label: "Application Tier (10.0.2.0/24)", color: "#38bdf8") %>
    <%= host("app1", name: "App Server 1", ip: "10.0.2.11") %>
    <%= host("app2", name: "App Server 2", ip: "10.0.2.12") %>
  <%= cluster_end %>

  <%= cluster_start("db_tier", label: "Database Tier (10.0.3.0/24)", color: "#ec4899") %>
    <%= database("pg_db", name: "PostgreSQL Primary", ip: "10.0.3.10", engine: "PostgreSQL 16") %>
    <%= database("redis_cache", name: "Redis Cache", ip: "10.0.3.20", engine: "Redis 7") %>
  <%= cluster_end %>

  <%= chain("inet", "edge_fw", "core_rtr", "lb") %>
  <%= links("lb", "app1", "app2") %>
  <%= links("app1", "pg_db", "redis_cache") %>
  <%= links("app2", "pg_db", "redis_cache") %>
}`,
    erb_flowchart: `digraph ProcessFlowchart {
  <%= graph_header("Order Processing Flow", theme: :light, rankdir: "TB") %>

  <%= plain_node("start", label: "Start Request", shape: "ellipse", color: "#0284c7") %>
  <%= step("validate", name: "Validate Order Payload", subtitle: "JSON Schema") %>
  <%= decision("check_stock", label: "Items in Stock?", color: "#d97706") %>
  <%= step("charge_card", name: "Charge Payment", subtitle: "Stripe API", color: "#16a34a") %>
  <%= step("reject", name: "Out of Stock Notification", subtitle: "Send Email", color: "#dc2626") %>
  <%= plain_node("done", label: "Order Fulfilled (200 OK)", shape: "ellipse", color: "#16a34a") %>

  <%= link("start", "validate") %>
  <%= link("validate", "check_stock") %>
  <%= link("check_stock", "charge_card", label: "Yes (Available)") %>
  <%= link("check_stock", "reject", label: "No (Depleted)", color: "#dc2626") %>
  <%= link("charge_card", "done") %>
}`,
    erb_pipeline: `digraph DataProcessingPipeline {
  <%= graph_header("Data Processing Pipeline", theme: :nord, rankdir: "LR") %>

  <%= cloud("source", name: "External Data Feeds", subtitle: "REST / S3") %>
  <%= step("ingest", name: "Ingestion Worker", subtitle: "Batch Ingest", color: "#88c0d0") %>
  <%= step("transform", name: "Transform & Cleanse", subtitle: "Deduplication", color: "#81a1c1") %>
  <%= database("lake", name: "Data Warehouse", engine: "ClickHouse OLAP", color: "#b48ead") %>
  <%= host("dashboard", name: "Analytics Dashboard", subtitle: "Metabase", color: "#a3be8c") %>

  <%= chain("source", "ingest", "transform", "lake", "dashboard") %>
}`,
    erb_state_machine: `digraph OrderLifecycleFSM {
  <%= graph_header("Order Lifecycle State Machine", theme: :amber, rankdir: "LR") %>

  <%= state_node("init", type: :start, color: "#f59e0b") %>
  <%= state_node("pending", label: "Pending", color: "#38bdf8") %>
  <%= state_node("processing", label: "Processing", color: "#f59e0b") %>
  <%= state_node("completed", label: "Completed", type: :done, color: "#22c55e") %>
  <%= state_node("cancelled", label: "Cancelled", type: :error, color: "#ef4444") %>

  <%= link("init", "pending", label: "create") %>
  <%= link("pending", "processing", label: "pay_received") %>
  <%= link("pending", "cancelled", label: "timeout") %>
  <%= link("processing", "completed", label: "shipped") %>
  <%= link("processing", "cancelled", label: "refunded") %>
}`,
    erb_records: `digraph MemoryDataStructures {
  <%= graph_header("Memory Record & Buffer Structures", theme: :slate, rankdir: "LR") %>

  <%= table_node("user_record", title: "User Struct (0x7ffe)", rows: [
    ["id", "uint64 (42)"],
    ["flags", "0x00FF"],
    ["email_ptr", "*const char"],
    ["next", "*Node -> 0x80a0"]
  ], color: "#38bdf8") %>

  <%= table_node("session_record", title: "Session Buffer (0x80a0)", rows: [
    ["session_id", "UUID v4"],
    ["expires_at", "int64 (Unix timestamp)"],
    ["role", "Role::Admin"],
    ["next", "nullptr"]
  ], color: "#10b981") %>

  <%= link("user_record", "session_record", label: "next pointer", color: "#38bdf8") %>
}`,
    // Backward compatibility aliases
    flowchart_clean_light: `digraph ProcessFlowchart {
  <%= graph_header("Order Processing Flow", theme: :light, rankdir: "TB") %>

  <%= plain_node("start", label: "Start Request", shape: "ellipse", color: "#0284c7") %>
  <%= step("validate", name: "Validate Order Payload", subtitle: "JSON Schema") %>
  <%= decision("check_stock", label: "Items in Stock?", color: "#d97706") %>
  <%= step("charge_card", name: "Charge Payment", subtitle: "Stripe API", color: "#16a34a") %>
  <%= step("reject", name: "Out of Stock Notification", subtitle: "Send Email", color: "#dc2626") %>
  <%= plain_node("done", label: "Order Fulfilled (200 OK)", shape: "ellipse", color: "#16a34a") %>

  <%= link("start", "validate") %>
  <%= link("validate", "check_stock") %>
  <%= link("check_stock", "charge_card", label: "Yes (Available)") %>
  <%= link("check_stock", "reject", label: "No (Depleted)", color: "#dc2626") %>
  <%= link("charge_card", "done") %>
}`,
    flowchart_lr: `digraph ProcessFlowchartLR {
  <%= graph_header("Process Flowchart", theme: :nord, rankdir: "LR") %>

  <%= plain_node("start", label: "Start", shape: "ellipse", color: "#38bdf8") %>
  <%= step("step1", name: "Process Task", subtitle: "Worker") %>
  <%= decision("check", label: "Success?", color: "#f59e0b") %>
  <%= plain_node("done", label: "Done", shape: "ellipse", color: "#22c55e") %>

  <%= link("start", "step1") %>
  <%= link("step1", "check") %>
  <%= link("check", "done", label: "Yes") %>
  <%= link("check", "step1", label: "Retry (No)", color: "#ef4444") %>
}`,
    flowchart_tb: `digraph PipelineFlowchartTB {
  <%= graph_header("Request Pipeline", theme: :slate, rankdir: "TB") %>

  <%= plain_node("input", label: "User Input", shape: "ellipse", color: "#38bdf8") %>
  <%= step("parse", name: "Validate & Parse", subtitle: "JSON Schema") %>
  <%= decision("route", label: "Route Request", color: "#f59e0b") %>
  <%= step("render", name: "Render View", subtitle: "HTML Engine") %>
  <%= step("api", name: "JSON API Response", subtitle: "FastAPI") %>

  <%= link("input", "parse") %>
  <%= link("parse", "route") %>
  <%= link("route", "render", label: "HTML") %>
  <%= link("route", "api", label: "JSON") %>
}`,
    network: `digraph MultiTierNetwork {
  <%= graph_header("Multi-Tier Network Architecture", theme: :slate, rankdir: "TB") %>

  <%= cloud("inet", name: "Internet / WAN", subtitle: "Public IP") %>
  <%= firewall("edge_fw", name: "Edge Firewall", ip: "198.51.100.1") %>
  <%= router("core_rtr", name: "Core Router", ip: "10.0.0.1") %>

  <%= cluster_start("dmz", label: "DMZ Subnet (10.0.1.0/24)", color: "#f59e0b") %>
    <%= loadbalancer("lb", name: "Nginx Load Balancer", ip: "10.0.1.10") %>
  <%= cluster_end %>

  <%= cluster_start("app_tier", label: "Application Tier (10.0.2.0/24)", color: "#38bdf8") %>
    <%= host("app1", name: "App Server 1", ip: "10.0.2.11") %>
    <%= host("app2", name: "App Server 2", ip: "10.0.2.12") %>
  <%= cluster_end %>

  <%= cluster_start("db_tier", label: "Database Tier (10.0.3.0/24)", color: "#ec4899") %>
    <%= database("pg_db", name: "PostgreSQL Primary", ip: "10.0.3.10", engine: "PostgreSQL 16") %>
    <%= database("redis_cache", name: "Redis Cache", ip: "10.0.3.20", engine: "Redis 7") %>
  <%= cluster_end %>

  <%= chain("inet", "edge_fw", "core_rtr", "lb") %>
  <%= links("lb", "app1", "app2") %>
  <%= links("app1", "pg_db", "redis_cache") %>
  <%= links("app2", "pg_db", "redis_cache") %>
}`,
    state_machine: `digraph OrderLifecycleFSM {
  <%= graph_header("Order Lifecycle State Machine", theme: :amber, rankdir: "LR") %>

  <%= state_node("init", type: :start, color: "#f59e0b") %>
  <%= state_node("pending", label: "Pending", color: "#38bdf8") %>
  <%= state_node("processing", label: "Processing", color: "#f59e0b") %>
  <%= state_node("completed", label: "Completed", type: :done, color: "#22c55e") %>
  <%= state_node("cancelled", label: "Cancelled", type: :error, color: "#ef4444") %>

  <%= link("init", "pending", label: "create") %>
  <%= link("pending", "processing", label: "pay_received") %>
  <%= link("pending", "cancelled", label: "timeout") %>
  <%= link("processing", "completed", label: "shipped") %>
  <%= link("processing", "cancelled", label: "refunded") %>
}`,
    records: `digraph MemoryDataStructures {
  <%= graph_header("Memory Record & Buffer Structures", theme: :slate, rankdir: "LR") %>

  <%= table_node("user_record", title: "User Struct (0x7ffe)", rows: [
    ["id", "uint64 (42)"],
    ["flags", "0x00FF"],
    ["email_ptr", "*const char"],
    ["next", "*Node -> 0x80a0"]
  ], color: "#38bdf8") %>

  <%= table_node("session_record", title: "Session Buffer (0x80a0)", rows: [
    ["session_id", "UUID v4"],
    ["expires_at", "int64 (Unix timestamp)"],
    ["role", "Role::Admin"],
    ["next", "nullptr"]
  ], color: "#10b981") %>

  <%= link("user_record", "session_record", label: "next pointer", color: "#38bdf8") %>
}`,
    erb_mindmap_tree: `digraph PlatformMindmap {
  <%= graph_header(nil, theme: :slate, rankdir: "LR", splines: "curved", nodesep: "0.35", ranksep: "0.9") %>

  <%= mindmap("Platform Engineering", icon: "🧠", data: {
    "Infrastructure" => {
      color: "#38bdf8",
      icon: "☁️",
      items: [
        "Kubernetes (k3s)",
        { "Terraform" => ["VPC & Subnets", "IAM & WIF", "Cloud SQL"] },
        "Podman & QEMU"
      ]
    },
    "Automation" => {
      color: "#10b981",
      icon: "⚙️",
      items: [
        "Ansible Playbooks",
        "CI/CD Pipelines",
        "GitOps"
      ]
    },
    "Networking" => {
      color: "#f59e0b",
      icon: "🌐",
      items: [
        "BGP / FRR",
        "OpenVPN Tunnels",
        "DNS (BIND + dnsmasq)"
      ]
    },
    "Observability" => {
      color: "#ec4899",
      icon: "📊",
      items: [
        "Prometheus",
        "Grafana Dashboards",
        "Vault Audit Logs"
      ]
    }
  }) %>
}`,
    erb_mindmap_radial: `digraph RadialMindmap {
  <%= graph_header(nil, theme: :nord, splines: "curved", overlap: "false", ranksep: "1.35") %>

  <%= mindmap("System Architecture", icon: "🧭", radial: true, data: {
    "Frontend" => {
      color: "#88c0d0",
      icon: "🖥️",
      items: ["Web UI", "CLI", "API Client"]
    },
    "Backend" => {
      color: "#a3be8c",
      icon: "⚡",
      items: ["Auth & RBAC", "Workers", "Scheduler"]
    },
    "Data" => {
      color: "#ebcb8b",
      icon: "🗄️",
      items: ["PostgreSQL", "Redis Cache", "Object Store"]
    },
    "Security" => {
      color: "#bf616a",
      icon: "🛡️",
      items: ["TLS / PKI", "Vault Secrets", "Audit Trail"]
    },
    "Operations" => {
      color: "#b48ead",
      icon: "🚀",
      items: ["Monitoring", "Backups", "Runbooks"]
    }
  }) %>
}`
  };

  function updateGraphvizVimIndicator(e) {
    if (!mdGraphvizVimStatusMode) return;
    let mode = e ? e.mode : null;
    let subMode = e ? e.subMode : '';
    if (!mode && mdGraphvizCodeEditor && mdGraphvizCodeEditor.state && mdGraphvizCodeEditor.state.vim) {
      const vState = mdGraphvizCodeEditor.state.vim;
      if (vState.insertMode) mode = 'insert';
      else if (vState.visualMode) mode = 'visual';
      else mode = 'normal';
    }
    if (!mode) mode = 'normal';

    if (mode === 'insert') {
      mdGraphvizVimStatusMode.textContent = '-- INSERT --';
      mdGraphvizVimStatusMode.style.color = '#38bdf8';
    } else if (mode === 'visual') {
      mdGraphvizVimStatusMode.textContent = subMode === 'linewise' ? '-- VISUAL LINE --' : (subMode === 'blockwise' ? '-- VISUAL BLOCK --' : '-- VISUAL --');
      mdGraphvizVimStatusMode.style.color = '#f59e0b';
    } else if (mode === 'replace') {
      mdGraphvizVimStatusMode.textContent = '-- REPLACE --';
      mdGraphvizVimStatusMode.style.color = '#ef4444';
    } else {
      mdGraphvizVimStatusMode.textContent = '-- NORMAL --';
      mdGraphvizVimStatusMode.style.color = '#22c55e';
    }
    if (mdGraphvizVimStatusKey && e && e.keyBuffer === '') {
      mdGraphvizVimStatusKey.textContent = '';
    }
  }

  function setGraphvizLineWrap(enabled) {
    mdGraphvizLineWrap = !!enabled;
    try {
      localStorage.setItem('ctlabs_graphviz_line_wrap', mdGraphvizLineWrap ? 'true' : 'false');
    } catch (e) {}

    if (mdGraphvizWrapBtn) {
      if (mdGraphvizLineWrap) {
        mdGraphvizWrapBtn.style.background = '#0284c7';
        mdGraphvizWrapBtn.style.color = '#ffffff';
        mdGraphvizWrapBtn.style.borderColor = '#38bdf8';
      } else {
        mdGraphvizWrapBtn.style.background = '#0f172a';
        mdGraphvizWrapBtn.style.color = '#94a3b8';
        mdGraphvizWrapBtn.style.borderColor = '#475569';
      }
    }

    if (mdGraphvizSettingWrapCheckbox) {
      mdGraphvizSettingWrapCheckbox.checked = mdGraphvizLineWrap;
    }

    if (mdGraphvizCodeEditor) {
      mdGraphvizCodeEditor.setOption('lineWrapping', mdGraphvizLineWrap);
      mdGraphvizCodeEditor.refresh();
    } else if (mdGraphvizSource) {
      mdGraphvizSource.wrap = mdGraphvizLineWrap ? 'soft' : 'off';
    }

    if (mdGraphvizDotEditor) {
      mdGraphvizDotEditor.setOption('lineWrapping', mdGraphvizLineWrap);
      mdGraphvizDotEditor.refresh();
    }
    if (mdGraphvizDotOutput) {
      mdGraphvizDotOutput.wrap = mdGraphvizLineWrap ? 'soft' : 'off';
      mdGraphvizDotOutput.style.whiteSpace = mdGraphvizLineWrap ? 'pre-wrap' : 'pre';
    }
  }

  function setGraphvizVimMode(enabled) {
    mdGraphvizVimMode = !!enabled;
    try {
      localStorage.setItem('ctlabs_graphviz_vim_mode', mdGraphvizVimMode ? 'true' : 'false');
    } catch (e) {}

    if (mdGraphvizVimBtn) {
      if (mdGraphvizVimMode) {
        mdGraphvizVimBtn.style.background = '#16a34a';
        mdGraphvizVimBtn.style.color = '#ffffff';
        mdGraphvizVimBtn.style.borderColor = '#22c55e';
      } else {
        mdGraphvizVimBtn.style.background = '#0f172a';
        mdGraphvizVimBtn.style.color = '#94a3b8';
        mdGraphvizVimBtn.style.borderColor = '#475569';
      }
    }

    if (mdGraphvizSettingVimCheckbox) {
      mdGraphvizSettingVimCheckbox.checked = mdGraphvizVimMode;
    }

    if (mdGraphvizVimStatusBar) {
      mdGraphvizVimStatusBar.style.display = mdGraphvizVimMode ? 'flex' : 'none';
    }

    if (mdGraphvizCodeEditor) {
      const currentKeyMap = mdGraphvizCodeEditor.getOption('keyMap') || 'default';
      if (mdGraphvizVimMode) {
        ensureCodeMirrorVimClipboard();
        if (!currentKeyMap.startsWith('vim')) {
          mdGraphvizCodeEditor.setOption('keyMap', 'vim');
          updateGraphvizVimIndicator({ mode: 'normal' });
        }
      } else {
        if (currentKeyMap.startsWith('vim')) {
          mdGraphvizCodeEditor.setOption('keyMap', 'default');
        }
      }
    }
  }

  function toggleGraphvizSettingsMenu(open) {
    if (!mdGraphvizSettingsMenu) return;
    const isClosed = !mdGraphvizSettingsMenu.style.display || mdGraphvizSettingsMenu.style.display === 'none';
    const shouldOpen = (open !== undefined) ? open : isClosed;
    mdGraphvizSettingsMenu.style.display = shouldOpen ? 'block' : 'none';
    if (shouldOpen) {
      if (mdGraphvizOpenMenu) mdGraphvizOpenMenu.style.display = 'none';
      if (mdGraphvizBlocksMenu) mdGraphvizBlocksMenu.style.display = 'none';
      if (mdGraphvizSettingWrapCheckbox) mdGraphvizSettingWrapCheckbox.checked = !!mdGraphvizLineWrap;
      if (mdGraphvizSettingVimCheckbox) mdGraphvizSettingVimCheckbox.checked = !!mdGraphvizVimMode;
      if (mdGraphvizFontFamily) mdGraphvizFontFamily.value = mdGraphvizFont;
      if (mdGraphvizFontSizeLabel) mdGraphvizFontSizeLabel.textContent = `${mdGraphvizFontSize}px`;
    }
  }

  function setGraphvizActiveTab(tab) {
    if (tab === 'dot' && mdDiagramKind !== 'mermaid') {
      mdGraphvizActiveTab = 'dot';
    } else if (tab === 'ascii' && mdDiagramKind === 'd2') {
      mdGraphvizActiveTab = 'ascii';
    } else {
      mdGraphvizActiveTab = 'source';
    }

    const styleTabBtn = (btn, active) => {
      if (!btn) return;
      btn.style.background = active ? '#0284c7' : 'transparent';
      btn.style.color = active ? '#ffffff' : '#94a3b8';
      btn.style.fontWeight = active ? '600' : '500';
    };
    styleTabBtn(mdGraphvizTabSource, mdGraphvizActiveTab === 'source');
    styleTabBtn(mdGraphvizTabDot, mdGraphvizActiveTab === 'dot');
    styleTabBtn(mdD2TabAscii, mdGraphvizActiveTab === 'ascii');

    if (mdGraphvizActiveTab === 'dot') {
      if (mdGraphvizEditorContainer) mdGraphvizEditorContainer.style.display = 'none';
      if (mdGraphvizDotContainer) mdGraphvizDotContainer.style.display = 'flex';
      if (mdD2AsciiContainer) mdD2AsciiContainer.style.display = 'none';
      if (mdGraphvizVimStatusBar) mdGraphvizVimStatusBar.style.display = 'none';
      initGraphvizDotEditor();
      updateGraphvizDotDisplay();
      if (mdGraphvizDotEditor) {
        setTimeout(() => mdGraphvizDotEditor.refresh(), 10);
      }
    } else if (mdGraphvizActiveTab === 'ascii') {
      if (mdGraphvizEditorContainer) mdGraphvizEditorContainer.style.display = 'none';
      if (mdGraphvizDotContainer) mdGraphvizDotContainer.style.display = 'none';
      if (mdD2AsciiContainer) mdD2AsciiContainer.style.display = 'flex';
      if (mdGraphvizVimStatusBar) mdGraphvizVimStatusBar.style.display = 'none';
      renderD2Ascii();
    } else {
      if (mdGraphvizEditorContainer) mdGraphvizEditorContainer.style.display = 'flex';
      if (mdGraphvizDotContainer) mdGraphvizDotContainer.style.display = 'none';
      if (mdD2AsciiContainer) mdD2AsciiContainer.style.display = 'none';
      if (mdGraphvizVimMode && mdGraphvizVimStatusBar) mdGraphvizVimStatusBar.style.display = 'flex';
      if (mdGraphvizCodeEditor) {
        mdGraphvizCodeEditor.refresh();
        mdGraphvizCodeEditor.focus();
      }
    }
  }

  function renderD2Ascii() {
    if (!mdD2AsciiOutput || mdDiagramKind !== 'd2') return Promise.resolve(false);
    const source = getGraphvizEditorValue();
    if (!source.trim()) {
      mdD2AsciiOutput.textContent = '// Enter some D2 source first.';
      return Promise.resolve(false);
    }
    mdD2AsciiOutput.textContent = 'Rendering ASCII...';
    const activeWalkthrough = getActiveWalkthrough();
    const body = new URLSearchParams();
    body.set('source', source);
    body.set('format', 'txt');
    body.set('layout', (mdD2Layout && mdD2Layout.value) || 'tala');
    body.set('theme', (mdD2Theme && mdD2Theme.value) || 'slate');
    body.set('ascii_mode', (mdD2AsciiMode && mdD2AsciiMode.value) || 'extended');
    body.set('walkthrough', activeWalkthrough || '');

    return fetch('/recordings/d2/preview', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body
    })
    .then(res => res.json())
    .then(data => {
      if (data.ok && typeof data.ascii === 'string') {
        mdD2AsciiOutput.textContent = data.ascii;
        return true;
      }
      mdD2AsciiOutput.textContent = '// ' + (data.error || 'Failed to render ASCII diagram.');
      return false;
    })
    .catch(err => {
      mdD2AsciiOutput.textContent = '// Render failed: ' + (err.message || 'network error');
      return false;
    });
  }

  function updateGraphvizDotDisplay() {
    if (!mdGraphvizDotOutput) return;
    let displayDot = '';
    if (mdGraphvizLastDot && mdGraphvizLastDot.trim()) {
      displayDot = mdGraphvizLastDot;
      if (mdGraphvizTabDotBadge) mdGraphvizTabDotBadge.style.display = 'inline-block';
    } else {
      const src = getGraphvizEditorValue();
      if (src.includes('<%')) {
        displayDot = '// Press Render (Ctrl+Enter) to compile ERB template into DOT';
      } else {
        displayDot = src || '// No DOT code';
      }
      if (mdGraphvizTabDotBadge) mdGraphvizTabDotBadge.style.display = 'none';
    }

    mdGraphvizDotOutput.value = displayDot;
    mdGraphvizDotOutput.textContent = displayDot;
    if (mdGraphvizDotEditor) {
      if (mdGraphvizDotEditor.getValue() !== displayDot) {
        mdGraphvizDotEditor.setValue(displayDot);
      }
      if (mdGraphvizActiveTab === 'dot') {
        mdGraphvizDotEditor.refresh();
      }
    }
  }

  function insertGraphvizSnippet(snippetKey) {
    const rawText = MD_GRAPHVIZ_SNIPPETS[snippetKey] || snippetKey;
    if (!rawText) return;
    const text = String(rawText).replace(/\n+$/, '');

    if (mdGraphvizActiveTab !== 'source') {
      setGraphvizActiveTab('source');
    }

    if (mdGraphvizCodeEditor) {
      const doc = mdGraphvizCodeEditor.getDoc();
      const cursor = doc.getCursor();
      const lineText = doc.getLine(cursor.line) || '';
      const hasNextLine = cursor.line < doc.lastLine();
      const suffix = (lineText.trim() === '' && hasNextLine) ? '' : '\n';
      doc.replaceRange(text + suffix, cursor);
      mdGraphvizCodeEditor.focus();
    } else if (mdGraphvizSource) {
      const start = mdGraphvizSource.selectionStart || 0;
      const end = mdGraphvizSource.selectionEnd || 0;
      const current = mdGraphvizSource.value;
      const after = current.substring(end);
      const suffix = after.startsWith('\n') ? '' : '\n';
      mdGraphvizSource.value = current.substring(0, start) + text + suffix + after;
      mdGraphvizSource.selectionStart = mdGraphvizSource.selectionEnd = start + text.length + suffix.length;
      mdGraphvizSource.focus();
    }

    if (mdGraphvizBlocksMenu) mdGraphvizBlocksMenu.style.display = 'none';
  }

  function escapeHtmlAttr(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  let mdGraphvizGlobalBlocks = [];

  async function fetchGlobalCustomBlocks() {
    try {
      const res = await fetch('/recordings/graphviz/custom_blocks');
      if (res.ok) {
        const data = await res.json();
        if (data && data.blocks) {
          mdGraphvizGlobalBlocks = data.blocks;
          renderGraphvizBlocksMenu();
        }
      }
    } catch (e) {
      console.warn('Failed to fetch global custom blocks:', e);
    }
  }

  function renderGraphvizBlocksMenu() {
    if (!mdGraphvizCustomBlocksContainer) return;

    const globalBlocks = mdGraphvizGlobalBlocks || [];

    let html = `
      <div style="padding: 4px 10px; font-size: 0.72em; text-transform: uppercase; letter-spacing: 0.5px; color: #4ade80; font-weight: 700; background: #1e293b; display: flex; justify-content: space-between; align-items: center;">
        <span>Custom Blocks</span>
        <button type="button" class="md-gv-add-custom-block-btn" style="background: transparent; border: 1px solid #22c55e; color: #4ade80; border-radius: 3px; padding: 1px 6px; font-size: 0.85em; cursor: pointer; transition: all 0.15s;" onmouseover="this.style.background='#15803d'; this.style.color='#fff';" onmouseout="this.style.background='transparent'; this.style.color='#4ade80';">+ New</button>
      </div>
    `;

    if (globalBlocks.length === 0) {
      html += `<div style="padding: 6px 12px; font-size: 0.75em; color: #64748b;">No global custom blocks yet</div>`;
    } else {
      globalBlocks.forEach(b => {
        const snip = b.snippet || `<%= ${b.name}("id") %>`;
        html += `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 4px 8px 4px 12px; border-bottom: 1px solid #1e293b;">
            <button type="button" class="md-gv-custom-snippet-item" data-snippet="${escapeHtmlAttr(snip)}" title="${escapeHtmlAttr(b.description || snip)}" style="display: flex; align-items: center; gap: 8px; flex: 1; text-align: left; background: transparent; border: none; color: #e2e8f0; cursor: pointer; font-size: 0.82em; padding: 3px 0; overflow: hidden;">
              <span style="color: #4ade80; font-weight: 600;">📦 ${escapeHtmlAttr(b.name)}</span>
              <code style="font-size: 0.8em; color: #94a3b8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtmlAttr(snip)}</code>
            </button>
            <div style="display: flex; align-items: center; gap: 4px; margin-left: 6px;">
              <button type="button" class="md-gv-edit-global-block-btn" data-name="${escapeHtmlAttr(b.name)}" title="Edit global block" style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 2px 4px; font-size: 0.8em;" onmouseover="this.style.color='#38bdf8';" onmouseout="this.style.color='#94a3b8';"><i class="fas fa-edit"></i></button>
              <button type="button" class="md-gv-delete-global-block-btn" data-name="${escapeHtmlAttr(b.name)}" title="Delete global block" style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 2px 4px; font-size: 0.8em;" onmouseover="this.style.color='#ef4444';" onmouseout="this.style.color='#94a3b8';"><i class="fas fa-trash-alt"></i></button>
            </div>
          </div>
        `;
      });
    }

    mdGraphvizCustomBlocksContainer.innerHTML = html;
    wireCustomBlockActions();
  }

  function wireCustomBlockActions() {
    if (!mdGraphvizCustomBlocksContainer) return;

    mdGraphvizCustomBlocksContainer.querySelectorAll('.md-gv-custom-snippet-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        insertGraphvizSnippet(btn.dataset.snippet);
      });
    });

    mdGraphvizCustomBlocksContainer.querySelectorAll('.md-gv-add-custom-block-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openCustomBlockModal(null);
      });
    });

    mdGraphvizCustomBlocksContainer.querySelectorAll('.md-gv-edit-global-block-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const blockName = btn.dataset.name;
        const block = (mdGraphvizGlobalBlocks || []).find(b => b.name === blockName);
        openCustomBlockModal(block || { name: blockName });
      });
    });

    mdGraphvizCustomBlocksContainer.querySelectorAll('.md-gv-delete-global-block-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteCustomBlockGlobally(btn.dataset.name);
      });
    });
  }

  function openCustomBlockModal(block = null) {
    if (!mdGraphvizBlockModal) return;
    if (mdGraphvizBlocksMenu) mdGraphvizBlocksMenu.style.display = 'none';

    if (mdGraphvizBlockError) {
      mdGraphvizBlockError.style.display = 'none';
      mdGraphvizBlockError.textContent = '';
    }

    if (block) {
      if (mdGraphvizBlockModalTitle) mdGraphvizBlockModalTitle.textContent = block.isDocument ? 'Save In-Document Block to Global' : 'Edit Global Custom Block';
      if (mdGraphvizBlockName) {
        mdGraphvizBlockName.value = block.name || '';
        mdGraphvizBlockName.readOnly = false;
      }
      if (mdGraphvizBlockCode) mdGraphvizBlockCode.value = block.code || '';
      if (mdGraphvizBlockSnippet) mdGraphvizBlockSnippet.value = block.snippet || '';
      if (mdGraphvizBlockDesc) mdGraphvizBlockDesc.value = block.description || block.desc || '';
    } else {
      if (mdGraphvizBlockModalTitle) mdGraphvizBlockModalTitle.textContent = 'Create New Global Custom Block';
      if (mdGraphvizBlockName) {
        mdGraphvizBlockName.value = '';
        mdGraphvizBlockName.readOnly = false;
      }
      if (mdGraphvizBlockCode) mdGraphvizBlockCode.value = 'def my_block(id, label: nil, **attr)\n  host(id, name: label || id, icon: "💻", **attr)\nend';
      if (mdGraphvizBlockSnippet) mdGraphvizBlockSnippet.value = '<%= my_block("srv1") %>';
      if (mdGraphvizBlockDesc) mdGraphvizBlockDesc.value = '';
    }

    mdGraphvizBlockModal.style.display = 'block';
    setTimeout(() => {
      if (mdGraphvizBlockName && !mdGraphvizBlockName.value) {
        mdGraphvizBlockName.focus();
      } else if (mdGraphvizBlockCode) {
        mdGraphvizBlockCode.focus();
      }
    }, 50);
  }

  function closeCustomBlockModal() {
    if (mdGraphvizBlockModal) mdGraphvizBlockModal.style.display = 'none';
  }

  async function saveCustomBlockGlobally() {
    const name = mdGraphvizBlockName ? mdGraphvizBlockName.value.trim() : '';
    const code = mdGraphvizBlockCode ? mdGraphvizBlockCode.value.trim() : '';
    const snippet = mdGraphvizBlockSnippet ? mdGraphvizBlockSnippet.value.trim() : '';
    const description = mdGraphvizBlockDesc ? mdGraphvizBlockDesc.value.trim() : '';

    if (!name) {
      if (mdGraphvizBlockError) {
        mdGraphvizBlockError.textContent = 'Block name is required (e.g. app_tier, k8s_service).';
        mdGraphvizBlockError.style.display = 'block';
      }
      if (mdGraphvizBlockName) mdGraphvizBlockName.focus();
      return;
    }

    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
      if (mdGraphvizBlockError) {
        mdGraphvizBlockError.textContent = 'Invalid block name: must be a valid Ruby identifier (letters, digits, underscores).';
        mdGraphvizBlockError.style.display = 'block';
      }
      if (mdGraphvizBlockName) mdGraphvizBlockName.focus();
      return;
    }

    if (!code) {
      if (mdGraphvizBlockError) {
        mdGraphvizBlockError.textContent = 'Ruby implementation code is required.';
        mdGraphvizBlockError.style.display = 'block';
      }
      if (mdGraphvizBlockCode) mdGraphvizBlockCode.focus();
      return;
    }

    if (mdGraphvizBlockSaveBtn) {
      mdGraphvizBlockSaveBtn.disabled = true;
      mdGraphvizBlockSaveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    }

    try {
      const res = await fetch('/recordings/graphviz/custom_blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, code, snippet, description })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (mdGraphvizBlockError) {
          mdGraphvizBlockError.textContent = data.error || 'Failed to save block';
          mdGraphvizBlockError.style.display = 'block';
        }
        return;
      }

      if (data.blocks) {
        mdGraphvizGlobalBlocks = data.blocks;
      } else {
        await fetchGlobalCustomBlocks();
      }

      closeCustomBlockModal();
      renderGraphvizBlocksMenu();
      if (mdGraphvizStatus) {
        mdGraphvizStatus.textContent = `Saved global block: ${name}`;
        mdGraphvizStatus.style.color = '#4ade80';
      }
    } catch (err) {
      if (mdGraphvizBlockError) {
        mdGraphvizBlockError.textContent = err.message || 'Network error saving block';
        mdGraphvizBlockError.style.display = 'block';
      }
    } finally {
      if (mdGraphvizBlockSaveBtn) {
        mdGraphvizBlockSaveBtn.disabled = false;
        mdGraphvizBlockSaveBtn.innerHTML = '<i class="fas fa-save"></i> Save Global Block';
      }
    }
  }

  async function deleteCustomBlockGlobally(name) {
    if (!name) return;
    if (!confirm(`Delete global custom block "${name}"? Templates relying on it may fail to render.`)) {
      return;
    }

    try {
      const res = await fetch(`/recordings/graphviz/custom_blocks/${encodeURIComponent(name)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.blocks) {
          mdGraphvizGlobalBlocks = data.blocks;
        } else {
          await fetchGlobalCustomBlocks();
        }
        renderGraphvizBlocksMenu();
        if (mdGraphvizStatus) {
          mdGraphvizStatus.textContent = `Deleted global block: ${name}`;
          mdGraphvizStatus.style.color = '#38bdf8';
        }
      } else {
        alert(data.error || 'Failed to delete custom block');
      }
    } catch (e) {
      alert('Error deleting custom block: ' + e.message);
    }
  }

  function setGraphvizPreviewBg(bg) {
    mdGraphvizBg = bg || 'white';
    try { localStorage.setItem('ctlabs_graphviz_bg', mdGraphvizBg); } catch (e) {}

    if (!mdGraphvizPreview) return;

    [mdGraphvizBgWhite, mdGraphvizBgSlate, mdGraphvizBgChecker].forEach(btn => {
      if (btn) btn.style.border = '1px solid #475569';
    });
    if (mdGraphvizBgPicker && mdGraphvizBgPicker.parentElement) {
      mdGraphvizBgPicker.parentElement.style.border = '1px solid #475569';
    }

    if (mdGraphvizBg === 'white') {
      mdGraphvizPreview.style.background = '#ffffff';
      if (mdGraphvizBgWhite) mdGraphvizBgWhite.style.border = '2px solid #38bdf8';
    } else if (mdGraphvizBg === 'slate') {
      mdGraphvizPreview.style.background = '#0f172a';
      if (mdGraphvizBgSlate) mdGraphvizBgSlate.style.border = '2px solid #38bdf8';
    } else if (mdGraphvizBg === 'checker') {
      mdGraphvizPreview.style.background = 'repeating-conic-gradient(#cbd5e1 0% 25%, #f1f5f9 0% 50%) 50% / 16px 16px';
      if (mdGraphvizBgChecker) mdGraphvizBgChecker.style.border = '2px solid #38bdf8';
    } else {
      mdGraphvizPreview.style.background = mdGraphvizBg;
      if (mdGraphvizBgPicker) {
        mdGraphvizBgPicker.value = mdGraphvizBg;
        if (mdGraphvizBgPicker.parentElement) {
          mdGraphvizBgPicker.parentElement.style.border = '2px solid #38bdf8';
        }
      }
    }
  }

  function applyGraphvizEditorFont() {
    const fontStack = GRAPHVIZ_FONTS[mdGraphvizFont] || GRAPHVIZ_FONTS.courier;
    if (mdGraphvizFontSizeLabel) mdGraphvizFontSizeLabel.textContent = `${mdGraphvizFontSize}px`;
    if (mdGraphvizFontFamily) mdGraphvizFontFamily.value = mdGraphvizFont;

    [mdGraphvizCodeEditor, mdGraphvizDotEditor].forEach(ed => {
      if (!ed) return;
      const wrapper = ed.getWrapperElement();
      if (wrapper) {
        wrapper.style.fontSize = `${mdGraphvizFontSize}px`;
        wrapper.style.fontFamily = fontStack;
        const cmLines = wrapper.querySelectorAll('.CodeMirror-line, .CodeMirror-linenumber, .CodeMirror-lines');
        cmLines.forEach(el => { el.style.fontFamily = fontStack; });
      }
      ed.refresh();
    });
    if (mdGraphvizSource) {
      mdGraphvizSource.style.fontSize = `${mdGraphvizFontSize}px`;
      mdGraphvizSource.style.fontFamily = fontStack;
    }
    if (mdGraphvizDotOutput) {
      mdGraphvizDotOutput.style.fontSize = `${mdGraphvizFontSize}px`;
      mdGraphvizDotOutput.style.fontFamily = fontStack;
    }
  }

  function getGraphvizEditorValue() {
    if (mdGraphvizCodeEditor) return mdGraphvizCodeEditor.getValue();
    return mdGraphvizSource ? mdGraphvizSource.value : '';
  }

  function setGraphvizEditorValue(val) {
    if (mdGraphvizCodeEditor) {
      mdGraphvizCodeEditor.setValue(val || '');
    }
    if (mdGraphvizSource) {
      mdGraphvizSource.value = val || '';
    }
  }

  function ensureGraphvizDotMode() {
    if (typeof CodeMirror === 'undefined' || typeof CodeMirror.defineSimpleMode !== 'function') return false;
    if (CodeMirror.modes && CodeMirror.modes.dot) return true;

    try {
      CodeMirror.defineSimpleMode('dot', {
        start: [
          // ERB tags
          { regex: /<%=?|%>/, token: 'meta' },
          // Keywords & graph declarations (+ common Ruby/DSL keywords inside ERB)
          { regex: /\b(?:strict|digraph|graph|subgraph|node|edge|do|end|if|else|elsif|unless|each|upto|downto)\b/i, token: 'keyword' },
          // Common Graphviz & HTML-label attribute names
          { regex: /\b(?:label|xlabel|taillabel|headlabel|labelloc|labeljust|shape|style|fillcolor|color|bgcolor|pencolor|fontname|fontcolor|fontsize|rankdir|compound|constraint|minlen|ltail|lhead|newrank|concentrate|peripheries|dir|arrowhead|arrowtail|arrowsize|penwidth|weight|len|rank|same|min|max|source|sink|headport|tailport|margin|pad|pack|packmode|sep|esep|width|height|fixedsize|nodesep|ranksep|splines|overlap|layout|size|ratio|dpi|id|tooltip|href|target|group|pos|pin| border|cellborder|cellspacing|cellpadding|colspan|rowspan|align|valign|point-size)\b/i, token: 'builtin' },
          // Edge operators (-> for directed digraphs, -- for undirected graphs)
          { regex: /->|--/, token: 'operator' },
          // Booleans / constants / rank directions
          { regex: /\b(?:true|false|nil|none|both|forward|back|same|LR|TB|RL|BT|ortho|polyline|curved|spline|line)\b/i, token: 'atom' },
          // Strings (double quotes with escape support)
          { regex: /"(?:[^\\]|\\.)*?(?:"|$)/, token: 'string' },
          // HTML-like label tags: <table>, <tr>, <td>, <b>, <font...>, <hr/>, etc.
          { regex: /<\/?[a-zA-Z0-9_]+(?:\s+[^>]*)?\/?>/, token: 'tag' },
          // Numeric values and hex colors (#f8fafc)
          { regex: /#[a-fA-F0-9]{3,8}\b/, token: 'atom' },
          { regex: /\b[-+]?(?:\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?\b/i, token: 'number' },
          // Comments: //, /* */, and #
          { regex: /\/\/.*/, token: 'comment' },
          { regex: /\#.*/, token: 'comment' },
          { regex: /\/\*/, token: 'comment', next: 'comment' },
          // Operators and punctuation
          { regex: /[=;,<>:]/, token: 'operator' },
          { regex: /[{}\[\]()]/, token: 'bracket' },
          // Node identifiers / attributes values
          { regex: /[a-zA-Z_][a-zA-Z0-9_]*/, token: 'variable' }
        ],
        comment: [
          { regex: /.*?\*\//, token: 'comment', next: 'start' },
          { regex: /.*/, token: 'comment' }
        ],
        meta: {
          lineComment: '//',
          blockCommentStart: '/*',
          blockCommentEnd: '*/'
        }
      });
      return true;
    } catch (e) {
      console.warn('Could not register CodeMirror dot mode:', e);
      return false;
    }
  }

  // Register mode and fold helpers early if CodeMirror is already present
  ensureGraphvizDotMode();
  ensureCodeMirrorFoldHelpers();
  ensureCodeMirrorVimFoldBindings();

  function initGraphvizDotEditor() {
    ensureGraphvizDotMode();
    ensureCodeMirrorFoldHelpers();
    if (mdGraphvizDotEditor) {
      if (mdGraphvizDotEditor.getOption('mode') !== 'dot') {
        mdGraphvizDotEditor.setOption('mode', 'dot');
      }
      return mdGraphvizDotEditor;
    }
    if (typeof CodeMirror === 'undefined') return null;
    const dotTa = document.getElementById('md-graphviz-dot-output');
    if (!dotTa) return null;

    try {
      mdGraphvizDotEditor = CodeMirror.fromTextArea(dotTa, {
        mode: 'dot',
        theme: 'material-ocean',
        readOnly: true,
        lineNumbers: true,
        tabSize: 2,
        lineWrapping: mdGraphvizLineWrap,
        viewportMargin: 10,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        foldGutter: true,
        foldOptions: { scanUp: true }
      });
      mdGraphvizDotEditor.setSize('100%', '100%');
      window.cmEditors = window.cmEditors || {};
      window.cmEditors['md-graphviz-dot-output'] = mdGraphvizDotEditor;
      applyGraphvizEditorFont();
      setTimeout(() => mdGraphvizDotEditor.refresh(), 30);
      return mdGraphvizDotEditor;
    } catch (e) {
      console.warn('Could not initialize DOT CodeMirror viewer:', e);
      return null;
    }
  }

  function initGraphvizCodeEditor() {
    ensureGraphvizDotMode();
    ensureCodeMirrorFoldHelpers();
    ensureCodeMirrorVimFoldBindings();
    if (mdGraphvizCodeEditor) {
      if (mdGraphvizCodeEditor.getOption('mode') !== 'dot') {
        mdGraphvizCodeEditor.setOption('mode', 'dot');
      }
      return mdGraphvizCodeEditor;
    }
    if (typeof CodeMirror === 'undefined') return null;
    const ta = document.getElementById('md-graphviz-source');
    if (!ta) return null;

    try {
      mdGraphvizCodeEditor = CodeMirror.fromTextArea(ta, {
        mode: 'dot',
        theme: 'material-ocean',
        lineNumbers: true,
        tabSize: 2,
        lineWrapping: mdGraphvizLineWrap,
        keyMap: mdGraphvizVimMode ? 'vim' : 'default',
        viewportMargin: 10,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
        foldGutter: true,
        foldOptions: { scanUp: true },
        extraKeys: {
          'Ctrl-Shift-S': () => toggleGraphvizSnippetsMenu(),
          'Cmd-Shift-S': () => toggleGraphvizSnippetsMenu(),
          'Ctrl-Q': (cm) => cm.foldCode(cm.getCursor(), { scanUp: true }),
          'Cmd-Q': (cm) => cm.foldCode(cm.getCursor(), { scanUp: true }),
          'Ctrl-S': () => saveAndInsertGraphviz({ saveAsNew: false, closeAfter: false }),
          'Cmd-S': () => saveAndInsertGraphviz({ saveAsNew: false, closeAfter: false }),
          'Ctrl-Enter': () => renderGraphviz(),
          'Cmd-Enter': () => renderGraphviz(),
          'Tab': (cm) => {
            if (cm.somethingSelected()) {
              cm.indentSelection('add');
            } else {
              cm.replaceSelection('  ', 'end');
            }
          },
          'Shift-Tab': (cm) => {
            cm.indentSelection('subtract');
          }
        }
      });

      mdGraphvizCodeEditor.on('vim-mode-change', (arg) => {
        updateGraphvizVimIndicator(arg);
      });

      mdGraphvizCodeEditor.on('vim-keypress', (key) => {
        if (mdGraphvizVimStatusKey) {
          mdGraphvizVimStatusKey.textContent = key || '';
        }
      });

      mdGraphvizCodeEditor.setSize('100%', '100%');
      window.cmEditors = window.cmEditors || {};
      window.cmEditors['md-graphviz-source'] = mdGraphvizCodeEditor;
      window.mdGraphvizCodeEditor = mdGraphvizCodeEditor;
      mdGraphvizCodeEditor.on('change', () => {
        if (mdGraphvizSource) mdGraphvizSource.value = mdGraphvizCodeEditor.getValue();
        scheduleGraphvizPreview();
      });

      applyGraphvizEditorFont();
      setTimeout(() => mdGraphvizCodeEditor.refresh(), 30);
      return mdGraphvizCodeEditor;
    } catch (e) {
      console.error('Failed to initialize CodeMirror for Graphviz:', e);
      return null;
    }
  }

  function setGraphvizError(message) {
    if (!mdGraphvizError) return;
    if (message) {
      mdGraphvizError.textContent = message;
      mdGraphvizError.style.display = 'block';
    } else {
      mdGraphvizError.textContent = '';
      mdGraphvizError.style.display = 'none';
    }
  }

  function setGraphvizStatus(message) {
    if (mdGraphvizStatus) mdGraphvizStatus.textContent = message || '';
  }

  function applyGraphvizTransform() {
    if (!mdGraphvizPreviewImg) return;
    mdGraphvizPreviewImg.style.transform = `translate(${mdGraphvizPanX}px, ${mdGraphvizPanY}px) scale(${mdGraphvizScale})`;
    if (mdGraphvizZoomReset) {
      mdGraphvizZoomReset.textContent = `${Math.round(mdGraphvizScale * 100)}%`;
    }
  }

  function applyGraphvizPaneSizes() {
    const isStacked = mdGraphvizLayout === 'stacked';
    if (isStacked) {
      if (mdGraphvizPreviewPane) {
        mdGraphvizPreviewPane.style.width = '100%';
        mdGraphvizPreviewPane.style.height = `calc(${mdGraphvizSplitRow}% - 5px)`;
        mdGraphvizPreviewPane.style.flex = 'none';
      }
      if (mdGraphvizSourcePane) {
        mdGraphvizSourcePane.style.width = '100%';
        mdGraphvizSourcePane.style.height = `calc(${100 - mdGraphvizSplitRow}% - 5px)`;
        mdGraphvizSourcePane.style.flex = 'none';
      }
    } else {
      if (mdGraphvizSourcePane) {
        mdGraphvizSourcePane.style.height = '100%';
        mdGraphvizSourcePane.style.width = `calc(${mdGraphvizSplitCol}% - 5px)`;
        mdGraphvizSourcePane.style.flex = 'none';
      }
      if (mdGraphvizPreviewPane) {
        mdGraphvizPreviewPane.style.height = '100%';
        mdGraphvizPreviewPane.style.width = `calc(${100 - mdGraphvizSplitCol}% - 5px)`;
        mdGraphvizPreviewPane.style.flex = 'none';
      }
    }
    if (mdGraphvizCodeEditor) {
      mdGraphvizCodeEditor.refresh();
    }
  }

  function setGraphvizLayout(layout) {
    mdGraphvizLayout = (layout === 'stacked') ? 'stacked' : 'side';
    try {
      localStorage.setItem('ctlabs_graphviz_layout', mdGraphvizLayout);
    } catch (e) {}

    const isStacked = mdGraphvizLayout === 'stacked';
    if (mdGraphvizSplitContainer) {
      mdGraphvizSplitContainer.style.flexDirection = isStacked ? 'column' : 'row';
    }

    if (mdGraphvizSplitter) {
      if (isStacked) {
        mdGraphvizSplitter.style.width = '100%';
        mdGraphvizSplitter.style.height = '10px';
        mdGraphvizSplitter.style.cursor = 'row-resize';
        mdGraphvizSplitter.style.margin = '2px 0';
        mdGraphvizSplitter.style.borderTop = '1px solid #334155';
        mdGraphvizSplitter.style.borderBottom = '1px solid #334155';
        mdGraphvizSplitter.style.borderLeft = 'none';
        mdGraphvizSplitter.style.borderRight = 'none';
        mdGraphvizSplitter.style.order = '2';
      } else {
        mdGraphvizSplitter.style.width = '10px';
        mdGraphvizSplitter.style.height = '100%';
        mdGraphvizSplitter.style.cursor = 'col-resize';
        mdGraphvizSplitter.style.margin = '0 2px';
        mdGraphvizSplitter.style.borderLeft = '1px solid #334155';
        mdGraphvizSplitter.style.borderRight = '1px solid #334155';
        mdGraphvizSplitter.style.borderTop = 'none';
        mdGraphvizSplitter.style.borderBottom = 'none';
        mdGraphvizSplitter.style.order = '2';
      }
    }

    if (mdGraphvizSplitterGrip) {
      mdGraphvizSplitterGrip.className = isStacked ? 'fas fa-grip-lines' : 'fas fa-grip-vertical';
    }

    if (mdGraphvizSourcePane) {
      mdGraphvizSourcePane.style.order = isStacked ? '3' : '1';
    }
    if (mdGraphvizPreviewPane) {
      mdGraphvizPreviewPane.style.order = isStacked ? '1' : '3';
    }

    applyGraphvizPaneSizes();

    if (mdGraphvizLayoutSide) {
      mdGraphvizLayoutSide.style.background = isStacked ? 'transparent' : '#0284c7';
      mdGraphvizLayoutSide.style.color = isStacked ? '#94a3b8' : '#ffffff';
      mdGraphvizLayoutSide.style.fontWeight = isStacked ? '400' : '600';
    }
    if (mdGraphvizLayoutStack) {
      mdGraphvizLayoutStack.style.background = isStacked ? '#0284c7' : 'transparent';
      mdGraphvizLayoutStack.style.color = isStacked ? '#ffffff' : '#94a3b8';
      mdGraphvizLayoutStack.style.fontWeight = isStacked ? '600' : '400';
    }

    setTimeout(() => {
      if (mdGraphvizCodeEditor) {
        mdGraphvizCodeEditor.refresh();
      }
      if (mdGraphvizPreviewImg && mdGraphvizPreviewImg.style.display !== 'none') {
        fitGraphvizToView();
      }
    }, 35);
  }

  function dismissPreviewContextMenus() {
    if (typeof window.dismissImageContextMenus === 'function') window.dismissImageContextMenus();
    if (typeof window.hideImageContextMenu === 'function') window.hideImageContextMenu();
  }

  function resetGraphvizView() {
    dismissPreviewContextMenus();
    mdGraphvizScale = 1;
    if (mdGraphvizPreview && mdGraphvizPreviewImg) {
      const nw = mdGraphvizPreviewImg.naturalWidth || 0;
      const nh = mdGraphvizPreviewImg.naturalHeight || 0;
      mdGraphvizPanX = nw ? (mdGraphvizPreview.clientWidth - nw) / 2 : 0;
      mdGraphvizPanY = nh ? (mdGraphvizPreview.clientHeight - nh) / 2 : 0;
    } else {
      mdGraphvizPanX = 0;
      mdGraphvizPanY = 0;
    }
    applyGraphvizTransform();
  }

  function fitGraphvizToView() {
    dismissPreviewContextMenus();
    if (!mdGraphvizPreview || !mdGraphvizPreviewImg) return;
    let nw = mdGraphvizPreviewImg.naturalWidth;
    let nh = mdGraphvizPreviewImg.naturalHeight;
    if ((!nw || !nh) && mdGraphvizCurrentSvg) {
      const vbMatch = mdGraphvizCurrentSvg.match(/\bviewBox\s*=\s*["'][^"']*?([\d.]+)\s+([\d.]+)["']/i);
      if (vbMatch) {
        nw = parseFloat(vbMatch[1]) || 0;
        nh = parseFloat(vbMatch[2]) || 0;
      }
    }
    if (!nw || !nh) {
      nw = mdGraphvizPreviewImg.clientWidth;
      nh = mdGraphvizPreviewImg.clientHeight;
    }
    if (!nw || !nh) return;

    const cw = mdGraphvizPreview.clientWidth - 24;
    const ch = mdGraphvizPreview.clientHeight - 24;
    if (cw <= 0 || ch <= 0) return;

    const scale = Math.min(8, Math.max(0.1, Math.min(cw / nw, ch / nh)));
    mdGraphvizScale = scale;
    mdGraphvizPanX = (mdGraphvizPreview.clientWidth - nw * scale) / 2;
    mdGraphvizPanY = (mdGraphvizPreview.clientHeight - nh * scale) / 2;
    applyGraphvizTransform();
  }

  function zoomGraphvizAt(clientX, clientY, factor) {
    dismissPreviewContextMenus();
    if (!mdGraphvizPreview || !mdGraphvizPreviewImg) return;
    const rect = mdGraphvizPreview.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const previous = mdGraphvizScale;
    const next = Math.min(8, Math.max(0.1, previous * factor));
    if (next === previous) return;

    mdGraphvizPanX = cx - (cx - mdGraphvizPanX) * (next / previous);
    mdGraphvizPanY = cy - (cy - mdGraphvizPanY) * (next / previous);
    mdGraphvizScale = next;
    applyGraphvizTransform();
  }

  function zoomGraphvizBy(factor) {
    if (!mdGraphvizPreview) return;
    const rect = mdGraphvizPreview.getBoundingClientRect();
    zoomGraphvizAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  function setGraphvizPreview(svgText) {
    if (mdGraphvizPreviewUrl) {
      URL.revokeObjectURL(mdGraphvizPreviewUrl);
      mdGraphvizPreviewUrl = null;
    }
    mdGraphvizCurrentSvg = svgText || '';
    if (!mdGraphvizPreviewImg) return;
    if (!svgText) {
      mdGraphvizPreviewImg.style.display = 'none';
      mdGraphvizPreviewImg.removeAttribute('src');
      if (mdGraphvizPreviewEmpty) mdGraphvizPreviewEmpty.style.display = 'flex';
      return;
    }
    const shouldFit = mdGraphvizPendingFit;
    mdGraphvizPendingFit = false;
    mdGraphvizPreviewUrl = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    mdGraphvizPreviewImg.onload = () => {
      if (shouldFit) {
        fitGraphvizToView();
      } else {
        applyGraphvizTransform();
      }
    };
    mdGraphvizPreviewImg.src = mdGraphvizPreviewUrl;
    mdGraphvizPreviewImg.style.display = 'block';
    if (mdGraphvizPreviewEmpty) mdGraphvizPreviewEmpty.style.display = 'none';
  }

  function scheduleGraphvizPreview() {
    clearTimeout(mdGraphvizDebounceTimer);
    if (mdGraphvizCurrentMode === 'saved') {
      setGraphvizEditorMode('modified', mdGraphvizName ? mdGraphvizName.value : '');
    }
    mdGraphvizDebounceTimer = setTimeout(() => {
      if (!mdGraphvizModal || mdGraphvizModal.style.display !== 'block') return;
      const currentVal = getGraphvizEditorValue();
      if (!currentVal.trim()) {
        mdGraphvizRenderSeq += 1;
        setGraphvizError('');
        setGraphvizPreview(null);
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        return;
      }
      renderGraphviz({ silent: true });
    }, 400);
  }

  function isDiagramReferencedInActiveNote(base, filename) {
    const cm = getMdEditor();
    const text = cm ? cm.getValue() : (mdTextarea ? mdTextarea.value : '');
    if (!text) return false;
    if (filename && text.includes(filename)) return true;
    if (base && (text.includes(`${base}.svg`) || text.includes(`${base}.png`))) return true;
    return false;
  }

  function suggestNewDiagramName() {
    let base = 'diagram';
    if (!cachedDiagramBases || !cachedDiagramBases.has(base)) return base;
    let idx = 1;
    while (cachedDiagramBases.has(`${base}-${idx}`)) {
      idx++;
    }
    return `${base}-${idx}`;
  }

  let mdGraphvizCurrentMode = 'new'; // 'new' | 'saved' | 'modified'

  function setGraphvizEditorMode(mode, name = '') {
    mdGraphvizCurrentMode = mode;
    const isNew = mode === 'new';
    const isSaved = mode === 'saved';
    const isModified = mode === 'modified';

    if (mdGraphvizModeBadge) {
      if (isNew) {
        mdGraphvizModeBadge.textContent = 'NEW';
        mdGraphvizModeBadge.title = 'New unsaved diagram';
        mdGraphvizModeBadge.style.background = '#065f46';
        mdGraphvizModeBadge.style.color = '#6ee7b7';
        mdGraphvizModeBadge.style.border = '1px solid #059669';
      } else if (isModified) {
        mdGraphvizModeBadge.textContent = 'MODIFIED';
        mdGraphvizModeBadge.title = 'Diagram has unsaved changes';
        mdGraphvizModeBadge.style.background = '#78350f';
        mdGraphvizModeBadge.style.color = '#fde68a';
        mdGraphvizModeBadge.style.border = '1px solid #b45309';
      } else {
        mdGraphvizModeBadge.textContent = 'SAVED';
        mdGraphvizModeBadge.title = 'Saved diagram';
        mdGraphvizModeBadge.style.background = '#0369a1';
        mdGraphvizModeBadge.style.color = '#bae6fd';
        mdGraphvizModeBadge.style.border = '1px solid #0284c7';
      }
    }

    if (isNew) {
      if (mdGraphvizExisting) mdGraphvizExisting.value = '';
      if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.style.display = 'none';
      if (mdGraphvizInsertIcon) mdGraphvizInsertIcon.className = 'fas fa-plus';
      if (mdGraphvizInsertText) mdGraphvizInsertText.textContent = 'Save & Insert';
    } else {
      const activeBase = name || (mdGraphvizExisting && mdGraphvizExisting.value) || (mdGraphvizName && mdGraphvizName.value) || '';
      if (mdGraphvizExisting && activeBase && cachedDiagramBases && cachedDiagramBases.has(activeBase)) {
        mdGraphvizExisting.value = activeBase;
      }
      if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.style.display = 'inline-flex';

      const isReferenced = isDiagramReferencedInActiveNote(activeBase, `${activeBase}.svg`);
      if (mdGraphvizInsertIcon) mdGraphvizInsertIcon.className = isReferenced ? 'fas fa-save' : 'fas fa-plus';
      if (mdGraphvizInsertText) mdGraphvizInsertText.textContent = isReferenced ? 'Save Changes' : 'Save & Insert';
    }
  }

  function updateGraphvizOpenList(list) {
    if (!mdGraphvizOpenList) return;
    mdGraphvizOpenList.innerHTML = '';
    const items = Array.isArray(list)
      ? list.filter(item => item && item.base)
      : Array.from(cachedDiagramBases || []).map(base => ({ base, kind: 'dot' }));
    if (!items || items.length === 0) {
      const empty = document.createElement('div');
      empty.style.padding = '10px 14px';
      empty.style.color = '#64748b';
      empty.style.fontSize = '0.82em';
      empty.textContent = 'No saved diagrams found';
      mdGraphvizOpenList.appendChild(empty);
      return;
    }
    const kindBadgeColors = {
      dot: { label: 'DOT', bg: '#0c4a6e', color: '#7dd3fc' },
      d2: { label: 'D2', bg: '#3b0764', color: '#d8b4fe' },
      mermaid: { label: 'MMD', bg: '#064e3b', color: '#6ee7b7' }
    };
    items.forEach(item => {
      const base = item.base;
      const badge = kindBadgeColors[item.kind] || kindBadgeColors.dot;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'md-gv-open-item';
      btn.style.display = 'flex';
      btn.style.alignItems = 'center';
      btn.style.justifyContent = 'space-between';
      btn.style.width = '100%';
      btn.style.textAlign = 'left';
      btn.style.padding = '8px 14px';
      btn.style.background = 'transparent';
      btn.style.border = 'none';
      btn.style.color = '#e2e8f0';
      btn.style.cursor = 'pointer';
      btn.style.fontSize = '0.84em';
      btn.style.fontFamily = 'monospace';
      btn.style.transition = 'background 0.15s, color 0.15s';
      btn.innerHTML = `<span style="display:flex;align-items:center;gap:8px;min-width:0;"><i class="fas fa-file-code" style="color:#38bdf8;flex-shrink:0;"></i><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(base)}.svg</span></span><span style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;"><span style="font-size:0.68em;padding:1px 5px;border-radius:3px;background:${badge.bg};color:${badge.color};font-weight:700;">${badge.label}</span><i class="fas fa-chevron-right" style="font-size:0.75em;color:#64748b;"></i></span>`;
      btn.onmouseover = () => { btn.style.background = '#1e293b'; btn.style.color = '#38bdf8'; };
      btn.onmouseout = () => { btn.style.background = 'transparent'; btn.style.color = '#e2e8f0'; };
      btn.onclick = () => {
        if (mdGraphvizOpenMenu) mdGraphvizOpenMenu.style.display = 'none';
        loadGraphvizSource(base);
      };
      mdGraphvizOpenList.appendChild(btn);
    });
  }

  function loadGraphvizSources(selectedBase = '') {
    const activeWalkthrough = getActiveWalkthrough();
    return fetch(`/walkthroughs/${encodeURIComponent(activeWalkthrough || '')}/graphviz/sources`, {
      credentials: 'same-origin'
    })
    .then(res => res.json())
    .then(list => {
      if (!Array.isArray(list)) return;
      cachedDiagramBases = new Set(list.map(item => item && item.base).filter(Boolean));
      if (window.CtlabsWalkthrough) {
        window.CtlabsWalkthrough.cachedDiagramBases = cachedDiagramBases;
      }
      updateGraphvizOpenList(list);

      const current = selectedBase || (mdGraphvizExisting && mdGraphvizExisting.value) || '';
      if (current && cachedDiagramBases.has(current)) {
        if (mdGraphvizExisting) mdGraphvizExisting.value = current;
        if (mdGraphvizName) mdGraphvizName.value = current;
        setGraphvizEditorMode('saved', current);
      } else {
        if (mdGraphvizExisting) mdGraphvizExisting.value = '';
        const nameVal = (mdGraphvizName && mdGraphvizName.value && mdGraphvizName.value.trim()) || '';
        setGraphvizEditorMode('new', nameVal);
      }
    })
    .catch(() => {});
  }

  const MD_D2_SNIPPETS = {
    d2_header: `<%= d2_header("Diagram Title", direction: "down", theme: :slate, sketch: true) %>`,
    d2_layout_grid: `<%= layout(:grid, map: [["top_left", "top_right"], ["bottom", "bottom"]]) %>`,
    d2_layout_hierarchical: `<%= layout(:hierarchical) %>`,
    d2_layout_cycle: `<%= layout(:cycle) %>`,
    d2_layout_orthogonal: `<%= layout(:orthogonal) %>`,
    d2_seq: `<%= layout(:sequence) %>`,
    d2_loop: `<% (1..3).each do |i| %>\n  <%= server("app0#{i}", name: "App 0#{i}") %>\n<% end %>`,
    d2_node: `<%= node("item", name: "Label", shape: "rectangle") %>`,
    d2_diamond: `<%= node("check", name: "Valid?", shape: "diamond") %>`,
    d2_document: `<%= node("doc", name: "Spec", shape: "document") %>`,
    d2_package: `<%= node("pkg", name: "Module", shape: "package") %>`,
    d2_stored_data: `<%= node("store", name: "Data Store", shape: "stored_data") %>`,
    d2_step: `<%= node("proc", name: "Process", shape: "step") %>`,
    d2_callout: `<%= node("note", name: "Callout Note", shape: "callout") %>`,
    d2_oval: `<%= node("pill", name: "Start / End", shape: "oval") %>`,
    d2_server: `<%= server("api", name: "API Server", subtitle: "Stateless") %>`,
    d2_router: `<%= router("rtr1", name: "Core Router", subtitle: "10.0.0.1") %>`,
    d2_switch: `<%= switch("sw1", name: "Switch", subtitle: "VLAN 10") %>`,
    d2_firewall: `<%= firewall("fw1", name: "Firewall", subtitle: "Edge") %>`,
    d2_gateway: `<%= gateway("gw1", name: "API Gateway", subtitle: ":443") %>`,
    d2_db: `<%= database("db", name: "Primary DB", engine: "PostgreSQL") %>`,
    d2_lb: `<%= loadbalancer("lb", name: "Load Balancer", subtitle: "HTTPS") %>`,
    d2_cloud: `<%= cloud("cdn", name: "DNS & CDN", subtitle: "Edge") %>`,
    d2_host: `<%= host("host1", name: "Host", subtitle: "10.0.0.10") %>`,
    d2_k8s_pod: `<%= k8s_pod("pod1", name: "api-pod", namespace: "prod") %>`,
    d2_client: `<%= client("user", name: "Clients", subtitle: "Web / Mobile") %>`,
    d2_queue: `<%= queue("mq", name: "Message Queue", subtitle: "Kafka") %>`,
    d2_hex: `<%= microservice("svc", name: "Auth Service") %>`,
    d2_container: `<% container("app", label: "Application", layout: :hierarchical) do %>\n  <%= server("api1", name: "API 1") %>\n<% end %>`,
    d2_link: `<%= link("a", "b", label: "HTTPS") %>`,
    d2_link_animated: `<%= link("a", "b", label: "stream", animated: true) %>`,
    d2_link_dashed: `<%= link("a", "b", label: "async", dashed: true) %>`,
    d2_links: `<%= links("lb", "app1", "app2") %>`,
    d2_chain: `<%= chain("client", "cdn", "lb") %>`
  };

  const MD_D2_TEMPLATES = {
    d2_system_design: `<%= d2_header("System Design Architecture", direction: "down", theme: :slate, sketch: true) %>

<%= client("clients", name: "Clients", subtitle: "Web / Mobile") %>
<%= cloud("cdn", name: "DNS & CDN", subtitle: "Static Assets") %>
<%= loadbalancer("lb", name: "Load Balancer", subtitle: "Nginx / ALB") %>

<% container("app", label: "Application Tier", dashed: true) do %>
  <%= server("api1", name: "API Server 1", subtitle: "Stateless") %>
  <%= server("api2", name: "API Server 2", subtitle: "Stateless") %>
<% end %>

<%= database("cache", name: "Redis Cache", engine: "In-Memory") %>

<% container("db", label: "Data Tier", dashed: true) do %>
  <%= database("primary", name: "Primary DB", engine: "Writes") %>
  <%= database("replica", name: "Read Replica", engine: "Reads") %>
  <%= link("primary", "replica", label: "Replicate", dashed: true) %>
<% end %>

<%= chain("clients", "cdn", "lb") %>
<%= links("lb", "app.api1", "app.api2") %>
<%= link("app.api1", "cache") %>
<%= link("app.api2", "cache") %>
<%= link("app.api1", "db.primary", label: "Write") %>
<%= link("app.api2", "db.replica", label: "Read") %>`,
    d2_mixed_layouts: `<%= d2_header("Distributed Write & Replication", theme: :slate, sketch: false) %>
<%= layout(:grid, map: [["routes", "ring"], ["write", "write"]]) %>

<% container("routes", label: "Write routing", layout: :hierarchical) do %>
  <%= link("API", "A") %>
  <%= link("API", "B") %>
  <%= link("API", "C") %>
<% end %>

<% container("ring", label: "Replica order", layout: :cycle) do %>
  <%= chain("A", "B", "C", "A") %>
<% end %>

<% container("write", label: "One write", layout: :sequence) do %>
  <%= link("API", "B", label: "Store") %>
  <%= link("B", "C", label: "Replicate") %>
  <%= link("C", "B", label: "Stored") %>
  <%= link("B", "API", label: "Done") %>
<% end %>`,
    d2_sequence: `<%= d2_header("API Request Sequence", theme: :slate, sketch: false) %>
<%= layout(:sequence) %>

<%= client("client", name: "Client") %>
<%= gateway("gw", name: "API Gateway") %>
<%= microservice("auth", name: "Auth Service") %>
<%= database("db", name: "Primary DB") %>

<%= link("client", "gw", label: "POST /api/login") %>
<%= link("gw", "auth", label: "Verify credentials") %>
<%= link("auth", "db", label: "Lookup user") %>
<%= link("db", "auth", label: "User record") %>
<%= link("auth", "gw", label: "JWT token") %>
<%= link("gw", "client", label: "200 OK (token)") %>`,
    d2_blank: `<%= d2_header("New D2 Diagram", direction: "right", theme: :slate, sketch: true) %>

<%= server("svc_a", name: "Service A") %>
<%= server("svc_b", name: "Service B") %>
<%= database("db", name: "Database", engine: "PostgreSQL") %>

<%= link("svc_a", "svc_b", label: "HTTPS") %>
<%= link("svc_b", "db", label: "SQL") %>`,
    d2_enterprise: `<%= d2_header("Enterprise Multi-Tier Architecture", direction: "down", theme: :slate, sketch: false) %>

<%= cloud("wan", name: "Internet / WAN", subtitle: "External Users") %>
<%= firewall("fw", name: "Perimeter Firewall", subtitle: "WAF + IPS") %>

<% container("dmz", label: "DMZ Subnet (10.10.1.0/24)", dashed: true) do %>
  <%= loadbalancer("lb", name: "HA Load Balancer", subtitle: "TLS Termination") %>
  <%= server("proxy1", name: "Reverse Proxy 1", subtitle: "Nginx") %>
  <%= server("proxy2", name: "Reverse Proxy 2", subtitle: "Nginx") %>
  <%= links("lb", "proxy1", "proxy2") %>
<% end %>

<% container("app", label: "Application Tier (10.10.2.0/24)", dashed: true) do %>
  <%= server("app1", name: "App Server 1", subtitle: "Ruby / API") %>
  <%= server("app2", name: "App Server 2", subtitle: "Ruby / API") %>
  <%= database("redis", name: "Redis Cluster", engine: "Session Cache") %>
  <%= link("app1", "redis") %>
  <%= link("app2", "redis") %>
<% end %>

<% container("data", label: "Data Tier (10.10.3.0/24)", dashed: true) do %>
  <%= database("pg_primary", name: "PostgreSQL Primary", engine: "Read / Write") %>
  <%= database("pg_standby", name: "PostgreSQL Standby", engine: "Sync Replica") %>
  <%= link("pg_primary", "pg_standby", label: "WAL Stream", dashed: true, animated: true) %>
<% end %>

<%= chain("wan", "fw", "dmz.lb") %>
<%= link("dmz.proxy1", "app.app1", label: "HTTP") %>
<%= link("dmz.proxy2", "app.app2", label: "HTTP") %>
<%= link("app.app1", "data.pg_primary", label: "SQL") %>
<%= link("app.app2", "data.pg_primary", label: "SQL") %>`,
    d2_cloud_vpc: `<%= d2_header("Cloud VPC & Multi-AZ Subnets", direction: "down", theme: :nord, sketch: false) %>

<%= cloud("igw", name: "Internet Gateway", subtitle: "Public Ingress") %>

<% container("vpc", label: "Production VPC (10.0.0.0/16)", dashed: true) do %>
  <% container("pub", label: "Public Subnet (10.0.1.0/24)") do %>
    <%= loadbalancer("alb", name: "Application LB", subtitle: ":443 HTTPS") %>
    <%= gateway("nat", name: "NAT Gateway", subtitle: "Egress") %>
    <%= host("bastion", name: "Bastion Host", subtitle: "SSH / SSM") %>
  <% end %>

  <% container("priv", label: "Private App Subnet (10.0.10.0/24)") do %>
    <%= server("svc1", name: "App Node AZ-a", subtitle: "ECS / VM") %>
    <%= server("svc2", name: "App Node AZ-b", subtitle: "ECS / VM") %>
  <% end %>

  <% container("dbsub", label: "Database Subnet (10.0.20.0/24)") do %>
    <%= database("aurora_w", name: "Aurora Writer", engine: "AZ-a") %>
    <%= database("aurora_r", name: "Aurora Reader", engine: "AZ-b") %>
    <%= link("aurora_w", "aurora_r", label: "Storage Sync", dashed: true) %>
  <% end %>

  <%= links("pub.alb", "priv.svc1", "priv.svc2", label: "Target Group") %>
  <%= link("priv.svc1", "pub.nat", label: "Outbound", dashed: true) %>
  <%= link("pub.bastion", "priv.svc1", label: "SSH", dashed: true) %>
  <%= link("priv.svc1", "dbsub.aurora_w", label: "Write") %>
  <%= link("priv.svc2", "dbsub.aurora_r", label: "Read") %>
<% end %>

<%= link("igw", "vpc.pub.alb", label: "HTTPS") %>`,
    d2_k8s: `<%= d2_header("Kubernetes Cluster Architecture", direction: "down", theme: :slate, sketch: false) %>

<%= client("user", name: "Clients", subtitle: "HTTPS") %>

<% container("cluster", label: "Kubernetes Cluster", dashed: true) do %>
  <% container("cp", label: "Control Plane") do %>
    <%= server("apiserver", name: "kube-apiserver", subtitle: "Control API") %>
    <%= database("etcd", name: "etcd", engine: "Cluster State") %>
    <%= link("apiserver", "etcd", label: "gRPC") %>
  <% end %>

  <% container("ns_ingress", label: "Namespace: ingress-nginx") do %>
    <%= gateway("ingress", name: "Ingress Controller", subtitle: "TLS + Routing") %>
  <% end %>

  <% container("ns_app", label: "Namespace: production") do %>
    <%= loadbalancer("svc_api", name: "Service: api-svc", subtitle: "ClusterIP :8080") %>
    <%= k8s_pod("pod1", name: "api-pod-1", namespace: "prod") %>
    <%= k8s_pod("pod2", name: "api-pod-2", namespace: "prod") %>
    <%= k8s_pod("worker", name: "worker-pod", namespace: "prod") %>
    <%= links("svc_api", "pod1", "pod2") %>
  <% end %>

  <% container("ns_data", label: "Namespace: data") do %>
    <%= database("pg", name: "StatefulSet: postgres", engine: "PVC 100Gi") %>
    <%= queue("nats", name: "NATS / Redis", subtitle: "Queue") %>
  <% end %>

  <%= link("ns_ingress.ingress", "ns_app.svc_api", label: "/api/*") %>
  <%= link("ns_app.pod1", "ns_data.pg", label: "SQL") %>
  <%= link("ns_app.pod2", "ns_data.nats", label: "Publish", animated: true) %>
  <%= link("ns_data.nats", "ns_app.worker", label: "Consume", animated: true) %>
  <%= link("cp.apiserver", "ns_app.pod1", label: "Watch", dashed: true) %>
<% end %>

<%= link("user", "cluster.ns_ingress.ingress", label: "HTTPS") %>`,
    d2_cicd: `<%= d2_header("Automated CI/CD Delivery Pipeline", direction: "right", theme: :emerald, sketch: false) %>

<%= client("dev", name: "Developer", subtitle: "git push") %>

<% container("ci", label: "CI Pipeline", dashed: true) do %>
  <%= node("git", name: "Git Repo", subtitle: "PR / Main", shape: "package") %>
  <%= node("test", name: "Unit & Lint", subtitle: "Parallel Jobs", shape: "step") %>
  <%= node("scan", name: "SAST & Trivy", subtitle: "Security Gate", shape: "diamond") %>
  <%= node("build", name: "Container Build", subtitle: "OCI Image", shape: "step") %>
  <%= chain("git", "test", "scan", "build") %>
<% end %>

<%= database("registry", name: "Container Registry", engine: "Signed Images") %>

<% container("cd", label: "CD Rollout", dashed: true) do %>
  <%= server("staging", name: "Staging Env", subtitle: "Auto Deploy") %>
  <%= node("approve", name: "Canary OK?", shape: "diamond") %>
  <%= server("prod", name: "Production", subtitle: "Blue / Green") %>
  <%= chain("staging", "approve", "prod") %>
<% end %>

<%= link("dev", "ci.git", label: "Push") %>
<%= link("ci.build", "registry", label: "Push Tag") %>
<%= link("registry", "cd.staging", label: "Pull") %>
<%= link("registry", "cd.prod", label: "Promote", dashed: true) %>`,
    d2_network: `<%= d2_header("Multi-Tier Network & DMZ Topology", direction: "down", theme: :slate, sketch: false) %>

<%= cloud("isp", name: "Upstream ISP", subtitle: "BGP AS65000") %>
<%= router("edge_rtr", name: "Edge Router", subtitle: "192.168.15.1") %>
<%= firewall("fw", name: "Core Firewall", subtitle: "Stateful ACL + NAT") %>

<% container("mgmt", label: "Management Plane (192.168.99.0/24)", dashed: true) do %>
  <%= switch("sw0", name: "OVS Mgmt Switch", subtitle: "sw0 · VRF 99") %>
  <%= server("ansible", name: "Ansible Controller", subtitle: "192.168.99.5") %>
  <%= link("sw0", "ansible", label: "eth0") %>
<% end %>

<% container("data", label: "Data Plane (192.168.10.0/24)", dashed: true) do %>
  <%= switch("sw1", name: "Core Switch", subtitle: "sw1 · VLAN 10") %>
  <%= host("web1", name: "web01", subtitle: "192.168.10.11") %>
  <%= host("web2", name: "web02", subtitle: "192.168.10.12") %>
  <%= database("db1", name: "db01", engine: "192.168.10.20") %>
  <%= links("sw1", "web1", "web2", "db1") %>
<% end %>

<%= chain("isp", "edge_rtr", "fw") %>
<%= link("fw", "mgmt.sw0", label: "Mgmt Trunk", dashed: true) %>
<%= link("fw", "data.sw1", label: "Data Trunk") %>`,
    d2_microservices: `<%= d2_header("Event-Driven Microservices & Kafka", direction: "right", theme: :dracula, sketch: false) %>

<%= client("clients", name: "Web / Mobile", subtitle: "REST / GraphQL") %>
<%= gateway("gw", name: "API Gateway", subtitle: "Auth + Rate Limit") %>

<% container("services", label: "Core Microservices", dashed: true) do %>
  <%= microservice("orders", name: "Order Service") %>
  <%= microservice("payments", name: "Payment Service") %>
  <%= microservice("notify", name: "Notification Service") %>
<% end %>

<%= queue("kafka", name: "Apache Kafka", subtitle: "Event Bus") %>

<% container("stores", label: "Polyglot Persistence", dashed: true) do %>
  <%= database("orders_db", name: "Orders DB", engine: "PostgreSQL") %>
  <%= database("ledger_db", name: "Ledger DB", engine: "CockroachDB") %>
<% end %>

<%= link("clients", "gw", label: "HTTPS") %>
<%= links("gw", "services.orders", "services.payments") %>
<%= link("services.orders", "kafka", label: "OrderCreated", animated: true) %>
<%= link("kafka", "services.payments", label: "Charge", animated: true) %>
<%= link("kafka", "services.notify", label: "Send Email", animated: true) %>
<%= link("services.orders", "stores.orders_db") %>
<%= link("services.payments", "stores.ledger_db") %>`,
    d2_raft: `<%= d2_header("Distributed Consensus (Raft Protocol)", direction: "right", theme: :amber, sketch: false) %>

<%= client("client", name: "Client", subtitle: "Write Command") %>

<% container("cluster", label: "Raft Consensus Group (Term 7)", dashed: true) do %>
  <%= server("leader", name: "Node 1 (Leader)", subtitle: "AppendEntries RPC", color: "#f59e0b") %>
  <%= server("f1", name: "Node 2 (Follower)", subtitle: "Log Index: 42") %>
  <%= server("f2", name: "Node 3 (Follower)", subtitle: "Log Index: 42") %>
  <%= database("wal", name: "Replicated WAL", engine: "Quorum Commit") %>

  <%= link("leader", "f1", label: "Heartbeat + Log", animated: true) %>
  <%= link("leader", "f2", label: "Heartbeat + Log", animated: true) %>
  <%= link("f1", "leader", label: "ACK", dashed: true) %>
  <%= link("f2", "leader", label: "ACK", dashed: true) %>
  <%= link("leader", "wal", label: "Commit") %>
<% end %>

<%= link("client", "cluster.leader", label: "SET k=v") %>
<%= link("cluster.leader", "client", label: "Committed", dashed: true) %>`,
    d2_data_pipeline: `<%= d2_header("Real-Time Data & Analytics Pipeline", direction: "right", theme: :slate, sketch: false) %>

<% container("ingest", label: "Ingestion", dashed: true) do %>
  <%= server("producers", name: "App Telemetry", subtitle: "JSON / Protobuf") %>
  <%= queue("kafka", name: "Kafka Topics", subtitle: "Partitioned Stream") %>
  <%= link("producers", "kafka", label: "Events", animated: true) %>
<% end %>

<% container("process", label: "Stream Processing", dashed: true) do %>
  <%= microservice("flink", name: "Apache Flink", subtitle: "Window Aggregations") %>
  <%= node("enrich", name: "Schema Validation", shape: "step") %>
  <%= link("enrich", "flink") %>
<% end %>

<% container("serve", label: "Storage & BI", dashed: true) do %>
  <%= database("lake", name: "S3 Data Lake", engine: "Parquet / Iceberg") %>
  <%= database("olap", name: "ClickHouse OLAP", engine: "Real-Time Queries") %>
  <%= client("dash", name: "Grafana / BI", subtitle: "Dashboards") %>
  <%= link("olap", "dash", label: "SQL") %>
<% end %>

<%= link("ingest.kafka", "process.enrich", label: "Stream", animated: true) %>
<%= link("process.flink", "serve.lake", label: "Batch Sink") %>
<%= link("process.flink", "serve.olap", label: "Low-Latency Sink", animated: true) %>`,
    d2_erd: `<%= d2_header("Relational Database Schema (ERD)", direction: "right", theme: :light, sketch: false) %>

users: {
  shape: sql_table
  id: bigint {constraint: primary_key}
  email: varchar(255) {constraint: unique}
  full_name: varchar(120)
  created_at: timestamp
}

orders: {
  shape: sql_table
  id: bigint {constraint: primary_key}
  user_id: bigint {constraint: foreign_key}
  status: varchar(32)
  total_cents: integer
  created_at: timestamp
}

order_items: {
  shape: sql_table
  id: bigint {constraint: primary_key}
  order_id: bigint {constraint: foreign_key}
  product_id: bigint {constraint: foreign_key}
  quantity: integer
}

products: {
  shape: sql_table
  id: bigint {constraint: primary_key}
  sku: varchar(64) {constraint: unique}
  name: varchar(200)
  price_cents: integer
}

orders.user_id -> users.id: "1:N"
order_items.order_id -> orders.id: "1:N"
order_items.product_id -> products.id: "N:1"`,
    d2_c4: `<%= d2_header("C4 Container Architecture Overview", direction: "down", theme: :slate, sketch: false) %>

<%= client("person", name: "Platform Engineer", subtitle: "[Person] Manages virtual labs") %>

<% container("sys", label: "CTLABS Platform [Software System]", dashed: true) do %>
  <%= node("web", name: "Web Workbench", subtitle: "[Sinatra + JS] Topology & Notebooks", shape: "rectangle") %>
  <%= node("core", name: "Lab Core Engine", subtitle: "[Ruby lib/] Lifecycle, VRF & DNAT", shape: "rectangle") %>
  <%= node("ctrl", name: "Automation Runner", subtitle: "[Ansible + Terraform] Node Provisioning", shape: "rectangle") %>
  <%= database("fs", name: "Git & Media Store", engine: "[Filesystem / Git] Labs & Notebooks") %>

  <%= link("web", "core", label: "Invokes lifecycle") %>
  <%= link("core", "ctrl", label: "Runs playbooks") %>
  <%= link("web", "fs", label: "Reads / Commits") %>
<% end %>

<%= cloud("engine", name: "Podman & QEMU/KVM", subtitle: "[External System] Containers & VMs") %>

<%= link("person", "sys.web", label: "Uses [HTTPS]") %>
<%= link("sys.core", "engine", label: "Starts nodes & veths") %>`,
    d2_dynamic_loop: `<%= d2_header("Dynamic Server Farm (Ruby ERB Loop)", direction: "down", theme: :slate, sketch: false) %>

<%= loadbalancer("lb", name: "Edge Load Balancer", subtitle: "HAProxy :443") %>

<% container("workers", label: "Worker Pool (Generated via Loop)", dashed: true) do %>
<% (1..4).each do |i| %>
  <%= server("worker0#{i}", name: "worker-0#{i}", subtitle: "10.20.0.1#{i}") %>
<% end %>
<% end %>

<%= database("db", name: "Shared Storage", engine: "PostgreSQL") %>

<% (1..4).each do |i| %>
<%= link("lb", "workers.worker0#{i}", label: "HTTP") %>
<%= link("workers.worker0#{i}", "db", label: "SQL", dashed: true) %>
<% end %>`,
    d2_flowchart: `<%= d2_header("Request Processing Flowchart", direction: "down", theme: :light, sketch: false) %>

<%= node("start", name: "Incoming Request", shape: "oval") %>
<%= node("auth", name: "Valid Token?", shape: "diamond") %>
<%= node("reject", name: "Return 401", shape: "oval", color: "#ef4444") %>
<%= node("cache", name: "Cache Hit?", shape: "diamond") %>
<%= node("query", name: "Query Database", shape: "step") %>
<%= node("store", name: "Update Cache", shape: "step") %>
<%= node("done", name: "Return 200 JSON", shape: "oval", color: "#10b981") %>

<%= link("start", "auth") %>
<%= link("auth", "reject", label: "No", dashed: true) %>
<%= link("auth", "cache", label: "Yes") %>
<%= link("cache", "done", label: "Hit") %>
<%= link("cache", "query", label: "Miss") %>
<%= chain("query", "store", "done") %>`,
    d2_pipeline: `<%= d2_header("Data & Task Processing Pipeline", direction: "right", theme: :nord, sketch: false) %>

<%= node("src", name: "Input Queue", shape: "queue") %>
<%= node("parse", name: "1. Parse & Validate", shape: "step") %>
<%= node("enrich", name: "2. Enrich Metadata", shape: "step") %>
<%= node("route", name: "Priority?", shape: "diamond") %>
<%= node("fast", name: "Fast Worker Pool", shape: "hexagon") %>
<%= node("batch", name: "Batch Worker Pool", shape: "hexagon") %>
<%= database("sink", name: "Output Store", engine: "Indexed Results") %>

<%= chain("src", "parse", "enrich", "route") %>
<%= link("route", "fast", label: "High", animated: true) %>
<%= link("route", "batch", label: "Normal", dashed: true) %>
<%= link("fast", "sink") %>
<%= link("batch", "sink") %>`,
    d2_state_machine: `<%= d2_header("Service Lifecycle State Machine", direction: "right", theme: :amber, sketch: false) %>

<%= node("idle", name: "Stopped", shape: "oval") %>
<%= node("boot", name: "Provisioning", shape: "rectangle") %>
<%= node("ready", name: "Running / Healthy", shape: "rectangle", color: "#10b981") %>
<%= node("degraded", name: "Degraded", shape: "rectangle", color: "#f59e0b") %>
<%= node("stopping", name: "Draining", shape: "rectangle") %>

<%= link("idle", "boot", label: "up") %>
<%= link("boot", "ready", label: "healthcheck OK") %>
<%= link("boot", "idle", label: "timeout / fail", dashed: true) %>
<%= link("ready", "degraded", label: "probe failed") %>
<%= link("degraded", "ready", label: "recovered", dashed: true) %>
<%= link("ready", "stopping", label: "down") %>
<%= link("degraded", "stopping", label: "down") %>
<%= link("stopping", "idle", label: "cleaned up") %>`,
    d2_mindmap: `<%= d2_header("Platform Architecture Mindmap", direction: "right", theme: :slate, sketch: true) %>

<%= node("root", name: "Cloud Platform", shape: "oval", color: "#38bdf8") %>

<%= node("net", name: "Networking", color: "#60a5fa") %>
<%= node("net_dns", name: "Split DNS", shape: "callout") %>
<%= node("net_vrf", name: "Mgmt VRF", shape: "callout") %>
<%= node("net_bgp", name: "BGP / OVS", shape: "callout") %>

<%= node("sec", name: "Security", color: "#f59e0b") %>
<%= node("sec_ca", name: "Internal PKI", shape: "callout") %>
<%= node("sec_vault", name: "Vault Secrets", shape: "callout") %>
<%= node("sec_ssh", name: "Ephemeral SSH", shape: "callout") %>

<%= node("ops", name: "Automation", color: "#10b981") %>
<%= node("ops_ans", name: "Ansible Roles", shape: "callout") %>
<%= node("ops_tf", name: "Terraform", shape: "callout") %>
<%= node("ops_docs", name: "Notebooks", shape: "callout") %>

<%= links("root", "net", "sec", "ops") %>
<%= links("net", "net_dns", "net_vrf", "net_bgp") %>
<%= links("sec", "sec_ca", "sec_vault", "sec_ssh") %>
<%= links("ops", "ops_ans", "ops_tf", "ops_docs") %>`
  };

  const MD_MERMAID_SNIPPETS = {
    mmd_subgraph: `subgraph Cluster["Cluster / Zone"]\n  A[Service A] --> B[Service B]\nend`,
    mmd_decision: `Check{"Valid?"}\nCheck -->|Yes| OK[Continue]\nCheck -->|No| Err[Handle Error]`,
    mmd_database: `DB[("PostgreSQL")]`,
    mmd_stadium: `Start(["Start"])`,
    mmd_dashed: `A -.->|"async event"| B`,
    mmd_thick: `A ==>|"primary path"| B`,
    mmd_classdef: `classDef highlight fill:#0369a1,stroke:#38bdf8,stroke-width:2px,color:#ffffff\nclass NodeA highlight`,
    mmd_seq_alt: `alt Valid Token\n  API-->>Client: 200 OK\nelse Expired\n  API-->>Client: 401 Unauthorized\nend`,
    mmd_seq_loop: `loop Every 30s\n  Agent->>Controller: Heartbeat\nend`,
    mmd_seq_note: `Note over Client,API: Mutual TLS (mTLS) session`,
    mmd_state_composite: `state Running {\n  [*] --> Healthy\n  Healthy --> Degraded : High latency\n  Degraded --> Healthy : Recovered\n}`,
    mmd_er_entity: `NODE {\n  string name PK\n  string ip\n  string plane\n}`
  };

  const MD_MERMAID_TEMPLATES = {
    mmd_flowchart: `flowchart LR
  Client(["Client Browser"]) --> Edge["Edge Reverse Proxy"]
  Edge --> Auth{"Authenticated?"}
  Auth -->|Yes| API["App Server"]
  Auth -->|No| Login["SSO / Vault Login"]
  Login -.-> Edge
  subgraph Backend["Internal Services"]
    API --> Cache[("Redis Cache")]
    API --> DB[("PostgreSQL")]
  end`,
    mmd_sequence: `sequenceDiagram
  autonumber
  actor User
  participant GW as API Gateway
  participant Auth as Auth Service
  participant DB as Database

  User->>GW: POST /v1/orders
  GW->>Auth: Verify JWT
  alt Valid Token
    Auth-->>GW: 200 Claims
    GW->>DB: INSERT order
    DB-->>GW: Order ID
    GW-->>User: 201 Created
  else Invalid / Expired
    Auth-->>GW: 401 Unauthorized
    GW-->>User: 401 Unauthorized
  end`,
    mmd_state: `stateDiagram-v2
  [*] --> Provisioning
  Provisioning --> Booting : Containers started
  Booting --> Ready : Healthchecks pass
  Ready --> Degraded : Node unreachable
  Degraded --> Ready : Auto-recovered
  Ready --> Stopping : lab down
  Degraded --> Stopping : lab down
  Stopping --> [*]`,
    mmd_er: `erDiagram
  LAB ||--o{ NODE : contains
  NODE ||--o{ INTERFACE : has
  INTERFACE }o--|| NETWORK : attaches_to
  LAB {
    string name PK
    string domain
    string status
  }
  NODE {
    string hostname PK
    string profile
    string plane
  }
  INTERFACE {
    string nic PK
    string ip_cidr
    string gateway
  }
  NETWORK {
    string bridge PK
    string subnet
  }`,
    mmd_gantt: `gantt
  title Lab Migration Rollout
  dateFormat YYYY-MM-DD
  section Preparation
    Inventory & Backups   :done, prep1, 2026-01-05, 3d
    Provision Staging Lab :active, prep2, after prep1, 4d
  section Execution
    Ansible Playbook Run  :exec1, after prep2, 2d
    DNS & Cutover         :milestone, m1, after exec1, 0d
  section Validation
    Smoke Tests & Signoff :val1, after m1, 3d`,
    mmd_gitgraph: `gitGraph
  commit id: "init"
  branch feature/auth
  checkout feature/auth
  commit id: "add oidc"
  commit id: "add tests"
  checkout main
  commit id: "hotfix dns"
  merge feature/auth id: "merge auth"
  commit id: "release v1.2" tag: "v1.2"`,
    mmd_blank: `flowchart LR
  Start(["Start"]) --> Process["Process"]
  Process --> Done(["Done"])`,
    mmd_enterprise: `flowchart TD
  WAN(("Internet / WAN")) --> FW["Perimeter Firewall"]
  subgraph DMZ["DMZ Subnet (10.10.1.0/24)"]
    LB["HA Load Balancer"] --> P1["Reverse Proxy 1"]
    LB --> P2["Reverse Proxy 2"]
  end
  subgraph App["Application Tier (10.10.2.0/24)"]
    A1["App Server 1"]
    A2["App Server 2"]
    Redis[("Redis Cache")]
    A1 --> Redis
    A2 --> Redis
  end
  subgraph Data["Data Tier (10.10.3.0/24)"]
    PG1[("PostgreSQL Primary")] -.->|"WAL Replication"| PG2[("PostgreSQL Standby")]
  end
  FW --> LB
  P1 --> A1
  P2 --> A2
  A1 --> PG1
  A2 --> PG1`,
    mmd_cloud_vpc: `flowchart TD
  IGW(("Internet Gateway")) --> ALB
  subgraph VPC["Production VPC (10.0.0.0/16)"]
    subgraph Public["Public Subnet (10.0.1.0/24)"]
      ALB["Application LB :443"]
      NAT["NAT Gateway"]
      Bastion["Bastion Host"]
    end
    subgraph Private["Private App Subnet (10.0.10.0/24)"]
      AppA["App Node AZ-a"]
      AppB["App Node AZ-b"]
    end
    subgraph DBSub["Database Subnet (10.0.20.0/24)"]
      Writer[("Aurora Writer AZ-a")] -.->|"Sync"| Reader[("Aurora Reader AZ-b")]
    end
    ALB --> AppA
    ALB --> AppB
    AppA -.->|"Egress"| NAT
    Bastion -.->|"SSH"| AppA
    AppA -->|"Write"| Writer
    AppB -->|"Read"| Reader
  end`,
    mmd_k8s: `flowchart TD
  User(["Clients (HTTPS)"]) --> Ingress
  subgraph Cluster["Kubernetes Cluster"]
    subgraph CP["Control Plane"]
      API["kube-apiserver"] --> Etcd[("etcd")]
    end
    subgraph NS_Ing["Namespace: ingress-nginx"]
      Ingress["Ingress Controller"]
    end
    subgraph NS_App["Namespace: production"]
      Svc["Service: api-svc"] --> Pod1["api-pod-1"]
      Svc --> Pod2["api-pod-2"]
      Worker["worker-pod"]
    end
    subgraph NS_Data["Namespace: data"]
      PG[("StatefulSet: postgres")]
      MQ[["NATS / Redis Queue"]]
    end
    Ingress -->|"/api/*"| Svc
    Pod1 --> PG
    Pod2 --> MQ
    MQ --> Worker
    API -.->|"Watch"| Pod1
  end`,
    mmd_cicd: `flowchart LR
  Dev(["Developer"]) -->|"git push"| Git["Git Repository"]
  subgraph CI["CI Pipeline"]
    Git --> Test["Unit & Lint"]
    Test --> Scan{"SAST & Trivy OK?"}
    Scan -->|Yes| Build["Build OCI Image"]
    Scan -->|No| Fail(["Notify Author"])
  end
  Build --> Reg[("Container Registry")]
  subgraph CD["CD Rollout"]
    Reg --> Stage["Deploy Staging"]
    Stage --> Gate{"Canary Healthy?"}
    Gate -->|Yes| Prod["Promote Production"]
    Gate -->|No| Rollback(["Auto Rollback"])
  end`,
    mmd_network: `flowchart TD
  ISP(("Upstream ISP")) --> Edge["Edge Router (192.168.15.1)"]
  Edge --> FW["Core Firewall (ACL + NAT)"]
  subgraph Mgmt["Management Plane (192.168.99.0/24)"]
    SW0["OVS Switch sw0 (VRF 99)"] --- Ctrl["Ansible Controller (.99.5)"]
  end
  subgraph Data["Data Plane (192.168.10.0/24)"]
    SW1["Core Switch sw1 (VLAN 10)"] --- Web1["web01 (.10.11)"]
    SW1 --- Web2["web02 (.10.12)"]
    SW1 --- DB1[("db01 (.10.20)")]
  end
  FW -.->|"Mgmt Trunk"| SW0
  FW ==>|"Data Trunk"| SW1`,
    mmd_microservices: `flowchart LR
  Clients(["Web / Mobile"]) -->|"HTTPS"| GW["API Gateway"]
  subgraph Services["Core Microservices"]
    Orders{{"Order Service"}}
    Payments{{"Payment Service"}}
    Notify{{"Notification Service"}}
  end
  Kafka[["Apache Kafka Event Bus"]]
  subgraph Stores["Persistence"]
    ODB[("Orders PostgreSQL")]
    LDB[("Ledger DB")]
  end
  GW --> Orders
  GW --> Payments
  Orders ==>|"OrderCreated"| Kafka
  Kafka ==>|"Charge"| Payments
  Kafka -.->|"Email / Push"| Notify
  Orders --> ODB
  Payments --> LDB`,
    mmd_raft: `flowchart LR
  Client(["Client"]) -->|"SET k=v"| Leader
  subgraph Raft["Raft Consensus Group (Term 7)"]
    Leader["Node 1 (Leader)"] ==>|"AppendEntries"| F1["Node 2 (Follower)"]
    Leader ==>|"AppendEntries"| F2["Node 3 (Follower)"]
    F1 -.->|"ACK"| Leader
    F2 -.->|"ACK"| Leader
    Leader --> WAL[("Replicated WAL")]
  end
  Leader -.->|"Committed"| Client`,
    mmd_data_pipeline: `flowchart LR
  subgraph Ingest["Ingestion"]
    Apps["App Telemetry"] --> Kafka[["Kafka Topics"]]
  end
  subgraph Process["Stream Processing"]
    Valid["Schema Validation"] --> Flink{{"Apache Flink"}}
  end
  subgraph Serve["Storage & Analytics"]
    Lake[("S3 Data Lake (Iceberg)")]
    OLAP[("ClickHouse OLAP")]
    BI(["Grafana / BI Dashboards"])
    OLAP --> BI
  end
  Kafka ==> Valid
  Flink -->|"Batch Sink"| Lake
  Flink ==>|"Real-Time Sink"| OLAP`,
    mmd_c4: `flowchart TD
  Eng(["Platform Engineer<br/>[Person]"]) -->|"HTTPS"| Web
  subgraph System["CTLABS Platform [Software System]"]
    Web["Web Workbench<br/>[Container: Sinatra + JS]"]
    Core["Lab Core Engine<br/>[Container: Ruby lib/]"]
    Auto["Automation Runner<br/>[Container: Ansible + Terraform]"]
    Store[("Git & Media Store<br/>[Container: Filesystem / Git]")]
    Web -->|"Invokes lifecycle"| Core
    Core -->|"Runs playbooks"| Auto
    Web -->|"Reads / Commits"| Store
  end
  Runtime[["Podman & QEMU/KVM<br/>[External System]"]]
  Core -->|"Starts nodes & veths"| Runtime`,
    mmd_class: `classDiagram
  class Lab {
    +String name
    +String domain
    +up()
    +down()
    +inventory()
  }
  class Node {
    +String hostname
    +String profile
    +String plane
    +run()
    +stop()
  }
  class Link {
    +String source
    +String target
    +connect()
    +disconnect()
  }
  Lab "1" *-- "1..*" Node : manages
  Lab "1" *-- "0..*" Link : wires
  Link --> Node : connects`,
    mmd_pipeline: `flowchart LR
  In[["Input Queue"]] --> Parse["1. Parse & Validate"]
  Parse --> Enrich["2. Enrich Metadata"]
  Enrich --> Prio{"Priority?"}
  Prio ==>|"High"| Fast{{"Fast Worker Pool"}}
  Prio -.->|"Normal"| Batch{{"Batch Worker Pool"}}
  Fast --> Sink[("Output Store")]
  Batch --> Sink`,
    mmd_mindmap: `mindmap
  root((Cloud Platform))
    Networking
      Split DNS
      Mgmt VRF
      BGP & OVS
    Security
      Internal PKI
      Vault Secrets
      Ephemeral SSH
    Automation
      Ansible Roles
      Terraform
      Notebooks`
  };

  const MD_MERMAID_THEME_PRESETS = {
    slate: {
      mermaidTheme: 'base',
      bg: '#0f172a',
      themeVariables: {
        darkMode: true,
        background: '#0f172a',
        primaryColor: '#1e293b',
        primaryTextColor: '#f8fafc',
        primaryBorderColor: '#38bdf8',
        secondaryColor: '#172554',
        secondaryTextColor: '#e2e8f0',
        secondaryBorderColor: '#60a5fa',
        tertiaryColor: '#131d31',
        tertiaryTextColor: '#cbd5e1',
        tertiaryBorderColor: '#475569',
        lineColor: '#94a3b8',
        textColor: '#f8fafc',
        mainBkg: '#1e293b',
        nodeBorder: '#38bdf8',
        clusterBkg: '#131d31',
        clusterBorder: '#334155',
        titleColor: '#38bdf8',
        edgeLabelBackground: '#0f172a',
        actorBkg: '#1e293b',
        actorBorder: '#38bdf8',
        actorTextColor: '#f8fafc',
        actorLineColor: '#64748b',
        signalColor: '#e2e8f0',
        signalTextColor: '#f8fafc',
        labelBoxBkgColor: '#1e293b',
        labelBoxBorderColor: '#38bdf8',
        labelTextColor: '#f8fafc',
        loopTextColor: '#cbd5e1',
        noteBkgColor: '#1e3a5f',
        noteBorderColor: '#38bdf8',
        noteTextColor: '#f8fafc',
        activationBkgColor: '#334155',
        activationBorderColor: '#38bdf8',
        sectionBkgColor: '#1e293b',
        altSectionBkgColor: '#131d31',
        gridColor: '#334155',
        taskBkgColor: '#0284c7',
        taskBorderColor: '#38bdf8',
        taskTextColor: '#ffffff',
        taskTextOutsideColor: '#f8fafc',
        activeTaskBkgColor: '#0ea5e9',
        activeTaskBorderColor: '#7dd3fc',
        doneTaskBkgColor: '#059669',
        doneTaskBorderColor: '#34d399',
        critBkgColor: '#dc2626',
        critBorderColor: '#f87171',
        git0: '#38bdf8',
        git1: '#22c55e',
        git2: '#a855f7',
        git3: '#f59e0b',
        git4: '#ec4899',
        gitBranchLabel0: '#f8fafc',
        gitBranchLabel1: '#f8fafc',
        gitBranchLabel2: '#f8fafc',
        commitLabelColor: '#e2e8f0',
        commitLabelBackground: '#1e293b',
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif'
      }
    },
    default: { mermaidTheme: 'default', bg: '#ffffff' },
    dark: { mermaidTheme: 'dark', bg: '#1e293b' },
    forest: { mermaidTheme: 'forest', bg: '#ffffff' },
    neutral: { mermaidTheme: 'neutral', bg: '#ffffff' }
  };

  let mdMermaidLoadPromise = null;
  let mdMermaidRenderQueue = Promise.resolve();
  let mdMermaidRenderCounter = 0;

  function ensureMermaidLoaded() {
    if (window.mermaid && typeof window.mermaid.render === 'function') {
      return Promise.resolve(window.mermaid);
    }
    if (mdMermaidLoadPromise) return mdMermaidLoadPromise;
    mdMermaidLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-ctlabs-mermaid="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.mermaid));
        existing.addEventListener('error', () => {
          mdMermaidLoadPromise = null;
          reject(new Error('Failed to load mermaid.min.js'));
        });
        return;
      }
      const script = document.createElement('script');
      script.src = '/js/mermaid.min.js';
      script.dataset.ctlabsMermaid = '1';
      script.onload = () => {
        if (window.mermaid && typeof window.mermaid.render === 'function') {
          resolve(window.mermaid);
        } else {
          mdMermaidLoadPromise = null;
          reject(new Error('Mermaid loaded but global API was not found'));
        }
      };
      script.onerror = () => {
        mdMermaidLoadPromise = null;
        reject(new Error('Failed to load /js/mermaid.min.js'));
      };
      document.head.appendChild(script);
    });
    return mdMermaidLoadPromise;
  }

  function detectMermaidSourceBg(source, fallbackBg) {
    const m = source.match(/(?:%%\{[^}]*["']?theme["']?\s*:\s*["']?([a-zA-Z]+)["']?|^---\s*[\s\S]*?theme\s*:\s*["']?([a-zA-Z]+)["']?[\s\S]*?---)/m);
    const explicit = m ? (m[1] || m[2] || '').toLowerCase() : '';
    if (explicit === 'default' || explicit === 'forest' || explicit === 'neutral') return '#ffffff';
    if (explicit === 'dark') return '#1e293b';
    return fallbackBg;
  }

  function normalizeMermaidSvg(rawSvg, bgColor) {
    let svg = String(rawSvg || '').trim();
    if (!svg) return svg;

    // Make standalone SVG XML-safe for <img>, WeasyPrint PDF, and librsvg2 DOCX
    svg = svg.replace(/<br\s*>/gi, '<br/>').replace(/&nbsp;/g, '&#160;');

    const vbMatch = svg.match(/<svg\b[^>]*\bviewBox\s*=\s*["']\s*([\d.eE+-]+)[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)\s*["']/i);
    let minX = 0, minY = 0, vbW = 0, vbH = 0;
    if (vbMatch) {
      minX = parseFloat(vbMatch[1]) || 0;
      minY = parseFloat(vbMatch[2]) || 0;
      vbW = parseFloat(vbMatch[3]) || 0;
      vbH = parseFloat(vbMatch[4]) || 0;
    }

    const pad = 16;
    const outX = minX - pad;
    const outY = minY - pad;
    const outW = vbW > 0 ? Math.ceil(vbW + pad * 2) : 0;
    const outH = vbH > 0 ? Math.ceil(vbH + pad * 2) : 0;

    svg = svg.replace(/<svg\b([^>]*)>/i, (full, attrs) => {
      let a = attrs;
      if (!/\bxmlns\s*=/i.test(a)) {
        a += ' xmlns="http://www.w3.org/2000/svg"';
      }
      if (/\bxlink:/i.test(svg) && !/\bxmlns:xlink\s*=/i.test(a)) {
        a += ' xmlns:xlink="http://www.w3.org/1999/xlink"';
      }
      if (outW > 0 && outH > 0) {
        a = a.replace(/\bviewBox\s*=\s*["'][^"']*["']/i, `viewBox="${outX} ${outY} ${outW} ${outH}"`);
        if (/\bwidth\s*=/i.test(a)) {
          a = a.replace(/\bwidth\s*=\s*["'][^"']*["']/i, `width="${outW}"`);
        } else {
          a += ` width="${outW}"`;
        }
        if (/\bheight\s*=/i.test(a)) {
          a = a.replace(/\bheight\s*=\s*["'][^"']*["']/i, `height="${outH}"`);
        } else {
          a += ` height="${outH}"`;
        }
        // Strip max-width style so <img> zoom/pan and exports size cleanly from width/height
        a = a.replace(/\bstyle\s*=\s*["']([^"']*)["']/i, (sm, sVal) => {
          const cleaned = sVal.replace(/max-width\s*:\s*[^;]+;?/gi, '').trim();
          return cleaned ? `style="${cleaned}"` : '';
        });
      }
      const bgRect = (bgColor && outW > 0 && outH > 0)
        ? `<rect x="${outX}" y="${outY}" width="${outW}" height="${outH}" fill="${bgColor}"/>`
        : '';
      return `<svg${a}>${bgRect}`;
    });

    return svg;
  }

  function renderMermaidToSvg(source, opts = {}) {
    const task = async () => {
      const mermaid = await ensureMermaidLoaded();
      const themeKey = opts.theme || (mdMermaidTheme && mdMermaidTheme.value) || 'slate';
      const look = opts.look || (mdMermaidLook && mdMermaidLook.value) || 'classic';
      const preset = MD_MERMAID_THEME_PRESETS[themeKey] || MD_MERMAID_THEME_PRESETS.slate;

      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        htmlLabels: false,
        suppressErrorRendering: true,
        theme: preset.mermaidTheme,
        themeVariables: preset.themeVariables ? Object.assign({}, preset.themeVariables) : {},
        look: look === 'handDrawn' ? 'handDrawn' : 'classic'
      });

      const renderId = `ctlabs_mmd_${Date.now()}_${++mdMermaidRenderCounter}`;
      try {
        const res = await mermaid.render(renderId, source);
        const svgStr = (typeof res === 'string') ? res : (res && res.svg ? res.svg : '');
        if (!svgStr) throw new Error('Mermaid produced empty SVG output');
        const bgColor = detectMermaidSourceBg(source, preset.bg);
        return normalizeMermaidSvg(svgStr, bgColor);
      } finally {
        const stray = document.getElementById(renderId);
        if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
        const strayD = document.getElementById(`d${renderId}`);
        if (strayD && strayD.parentNode) strayD.parentNode.removeChild(strayD);
      }
    };

    const next = mdMermaidRenderQueue.then(task, task);
    mdMermaidRenderQueue = next.catch(() => {});
    return next;
  }

  function setDiagramKind(kind) {
    mdDiagramKind = (kind === 'd2' || kind === 'mermaid') ? kind : 'dot';
    const isDot = (mdDiagramKind === 'dot');
    const isD2 = (mdDiagramKind === 'd2');
    const isMermaid = (mdDiagramKind === 'mermaid');

    const styleKindBtn = (btn, active) => {
      if (!btn) return;
      btn.style.background = active ? '#0284c7' : 'transparent';
      btn.style.color = active ? '#ffffff' : '#94a3b8';
      btn.style.fontWeight = active ? '600' : '500';
    };
    styleKindBtn(mdDiagramKindDot, isDot);
    styleKindBtn(mdDiagramKindD2, isD2);
    styleKindBtn(mdDiagramKindMermaid, isMermaid);

    if (mdGraphvizModalTitleText) {
      mdGraphvizModalTitleText.textContent = isMermaid ? 'Mermaid Diagram' : (isD2 ? 'D2 Diagram' : 'Graphviz Diagram');
    }
    if (mdGraphvizTabSourceLabel) {
      mdGraphvizTabSourceLabel.textContent = isMermaid ? 'Source (Mermaid)' : 'Source (ERB)';
    }
    if (mdGraphvizTabDot) {
      mdGraphvizTabDot.style.display = isMermaid ? 'none' : 'inline-flex';
    }
    if (mdGraphvizTabDotLabel) {
      mdGraphvizTabDotLabel.textContent = isD2 ? 'Generated D2' : 'Generated DOT';
    }
    if (mdGraphvizDotHeaderLabel) {
      mdGraphvizDotHeaderLabel.textContent = isD2 ? 'Compiled D2 output' : 'Compiled Graphviz DOT output';
    }
    if (mdGraphvizDotCopyText) {
      mdGraphvizDotCopyText.textContent = isD2 ? 'Copy D2' : 'Copy DOT';
    }
    if (mdGraphvizBlocksBtn) {
      mdGraphvizBlocksBtn.style.display = isDot ? 'inline-flex' : 'none';
    }
    if (!isDot && mdGraphvizBlocksMenu) {
      mdGraphvizBlocksMenu.style.display = 'none';
    }
    if (mdD2BlocksWrapper) {
      mdD2BlocksWrapper.style.display = isD2 ? 'inline-block' : 'none';
    }
    if (!isD2 && mdD2BlocksMenu) {
      mdD2BlocksMenu.style.display = 'none';
    }
    if (mdMermaidBlocksWrapper) {
      mdMermaidBlocksWrapper.style.display = isMermaid ? 'inline-block' : 'none';
    }
    if (!isMermaid && mdMermaidBlocksMenu) {
      mdMermaidBlocksMenu.style.display = 'none';
    }
    if (mdD2IconsWrapper) {
      mdD2IconsWrapper.style.display = isD2 ? 'inline-block' : 'none';
    }
    if (mdD2AnimateBtn) {
      mdD2AnimateBtn.style.display = isD2 ? 'inline-flex' : 'none';
    }
    if (!isD2 && mdD2IconsMenu) {
      mdD2IconsMenu.style.display = 'none';
    }
    if (mdGraphvizEngineGroup) {
      mdGraphvizEngineGroup.style.display = isDot ? 'block' : 'none';
    }
    if (mdD2SettingsGroup) {
      mdD2SettingsGroup.style.display = isD2 ? 'block' : 'none';
    }
    if (mdMermaidSettingsGroup) {
      mdMermaidSettingsGroup.style.display = isMermaid ? 'block' : 'none';
    }
    if (mdD2TabAscii) {
      mdD2TabAscii.style.display = isD2 ? 'inline-flex' : 'none';
    }
    if ((!isD2 && mdGraphvizActiveTab === 'ascii') || (isMermaid && mdGraphvizActiveTab === 'dot')) {
      setGraphvizActiveTab('source');
    }
  }

  function loadGraphvizSource(base) {
    if (!base) {
      setGraphvizError('');
      mdGraphvizPendingFit = true;
      setGraphvizPreview(null);
      const newName = (mdGraphvizName && mdGraphvizName.value && mdGraphvizName.value !== base) ? mdGraphvizName.value : suggestNewDiagramName();
      if (mdGraphvizName) mdGraphvizName.value = newName;
      setGraphvizEditorMode('new', newName);
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
      setGraphvizEditorValue(makeGraphvizDefaultSource(newName));
      return renderGraphviz({ silent: true });
    }
    if (mdGraphvizStatus) mdGraphvizStatus.textContent = 'Loading…';
    const activeWalkthrough = getActiveWalkthrough();
    return fetch(`/walkthroughs/${encodeURIComponent(activeWalkthrough || '')}/graphviz/sources/${encodeURIComponent(base)}`, {
      credentials: 'same-origin'
    })
    .then(res => res.json())
    .then(data => {
      if (data.ok && typeof data.source === 'string') {
        setDiagramKind(data.kind === 'd2' ? 'd2' : (data.kind === 'mermaid' ? 'mermaid' : 'dot'));
        setGraphvizEditorValue(data.source);
        if (mdGraphvizName) mdGraphvizName.value = base;
        if (mdGraphvizExisting) mdGraphvizExisting.value = base;
        setGraphvizEditorMode('saved', base);

        setGraphvizError('');
        mdGraphvizPendingFit = true;
        setGraphvizPreview(null);
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = `Loaded ${base}`;
        return renderGraphviz({ silent: true });
      } else {
        setGraphvizError(data.error || 'Could not load diagram.');
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
      }
    })
    .catch(err => {
      setGraphvizError('Load failed: ' + (err.message || 'network error'));
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
    });
  }

  function renderGraphviz(options = {}) {
    const silent = !!options.silent;
    const source = getGraphvizEditorValue();
    if (!source.trim()) {
      if (!silent) {
        const label = mdDiagramKind === 'mermaid' ? 'Mermaid' : (mdDiagramKind === 'd2' ? 'D2' : 'DOT');
        setGraphvizError(`Enter some ${label} source first.`);
      }
      return Promise.resolve(false);
    }

    const engine = (mdGraphvizEngine && mdGraphvizEngine.value) || 'dot';
    const seq = ++mdGraphvizRenderSeq;
    setGraphvizError('');
    if (!silent) {
      if (mdGraphvizRenderBtn) mdGraphvizRenderBtn.disabled = true;
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = 'Rendering…';
    }

    if (mdDiagramKind === 'mermaid') {
      return renderMermaidToSvg(source, {
        theme: (mdMermaidTheme && mdMermaidTheme.value) || 'slate',
        look: (mdMermaidLook && mdMermaidLook.value) || 'classic'
      })
      .then(svg => {
        if (seq !== mdGraphvizRenderSeq) return false;
        setGraphvizPreview(svg);
        if (!silent && mdGraphvizStatus) mdGraphvizStatus.textContent = 'Preview ready';
        return true;
      })
      .catch(err => {
        if (seq !== mdGraphvizRenderSeq) return false;
        const msg = (err && (err.str || err.message)) ? String(err.str || err.message) : 'Failed to render Mermaid diagram.';
        setGraphvizError(msg);
        if (!silent) setGraphvizPreview(null);
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        return false;
      })
      .finally(() => {
        if (!silent && mdGraphvizRenderBtn) mdGraphvizRenderBtn.disabled = false;
      });
    }

    const activeWalkthrough = getActiveWalkthrough();
    const isD2 = (mdDiagramKind === 'd2');
    const body = new URLSearchParams();
    body.set('source', source);
    body.set('walkthrough', activeWalkthrough || '');

    let previewUrl = '/recordings/graphviz/preview';
    if (isD2) {
      previewUrl = '/recordings/d2/preview';
      body.set('layout', (mdD2Layout && mdD2Layout.value) || 'tala');
      body.set('theme', (mdD2Theme && mdD2Theme.value) || 'slate');
    } else {
      body.set('engine', engine);
    }

    return fetch(previewUrl, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body
    })
    .then(res => res.json())
    .then(data => {
      if (seq !== mdGraphvizRenderSeq) return false;
      if (data.ok && data.svg) {
        setGraphvizPreview(data.svg);
        const compiled = isD2 ? data.d2 : data.dot;
        if (compiled) {
          mdGraphvizLastDot = compiled;
          updateGraphvizDotDisplay();
        }
        if (isD2 && mdGraphvizActiveTab === 'ascii') {
          renderD2Ascii();
        }
        if (!silent && mdGraphvizStatus) mdGraphvizStatus.textContent = 'Preview ready';
        return true;
      }
      setGraphvizError(data.error || 'Failed to render diagram.');
      if (!silent) setGraphvizPreview(null);
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
      return false;
    })
    .catch(err => {
      if (seq !== mdGraphvizRenderSeq) return false;
      setGraphvizError('Render failed: ' + (err.message || 'network error'));
      if (!silent) setGraphvizPreview(null);
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
      return false;
    })
    .finally(() => {
      if (!silent && mdGraphvizRenderBtn) mdGraphvizRenderBtn.disabled = false;
    });
  }

  const MD_GRAPHVIZ_TEMPLATE_DESCRIPTIONS = {
    __blank__: 'Default starter diagram with 3 basic nodes (Start → Process → Done). Great for starting clean.',
    d2_system_design: 'Modern layered System Design diagram in D2 with hand-drawn Sketch mode and net-icons.',
    d2_mixed_layouts: 'Combines grid map, hierarchical routing, cycle ring, and sequence diagram inside one D2 diagram.',
    d2_sequence: 'Clean API request sequence diagram in D2.',
    d2_blank: 'Minimal D2 starter diagram with net-icons.',
    d2_enterprise: 'Enterprise multi-tier architecture in D2 with WAN, firewall, DMZ, app tier, and PostgreSQL replication.',
    d2_cloud_vpc: 'Multi-AZ cloud VPC in D2 with public, private, and database subnets, ALB, NAT GW, and Aurora.',
    d2_k8s: 'Kubernetes cluster architecture in D2 with Control Plane, Ingress, production pods, and data namespaces.',
    d2_cicd: 'Automated CI/CD delivery pipeline in D2 from Git push through testing, Trivy scan, registry, and canary rollout.',
    d2_network: 'Multi-tier network & DMZ topology in D2 separating management VRF and data plane switches.',
    d2_microservices: 'Event-driven microservices ecosystem in D2 with API Gateway, animated Kafka event streams, and polyglot databases.',
    d2_raft: 'Distributed Raft consensus group in D2 showing Leader election term, AppendEntries heartbeats, ACKs, and WAL.',
    d2_data_pipeline: 'Real-time streaming analytics pipeline in D2 with Kafka, Flink, S3 Data Lake, and ClickHouse OLAP.',
    d2_erd: 'Relational database schema in D2 using native sql_table shapes with primary and foreign keys.',
    d2_c4: 'C4 Container architecture diagram in D2 showing person, software system boundary, containers, and external runtime.',
    d2_dynamic_loop: 'Dynamic worker pool in D2 generated with Ruby ERB loops wired to a load balancer and shared database.',
    d2_flowchart: 'Clean decision flowchart in D2 with ovals, diamond branch checks, and processing steps.',
    d2_pipeline: 'Task processing pipeline in D2 with priority routing into fast and batch worker pools.',
    d2_state_machine: 'Service lifecycle finite state machine in D2 with provisioning, healthy, degraded, and draining transitions.',
    d2_mindmap: 'Hierarchical mindmap in D2 with sketch styling and color-coded topic branches.',
    mmd_flowchart: 'Flowchart with decision branching, subgraph container, and database cylinders in Mermaid.',
    mmd_sequence: 'API gateway authentication & order request sequence diagram with alt/else blocks.',
    mmd_state: 'Lab/service lifecycle state machine (stateDiagram-v2) in Mermaid.',
    mmd_er: 'Relational Entity-Relationship schema diagram in Mermaid.',
    mmd_gantt: 'Project rollout & milestone Gantt timeline in Mermaid.',
    mmd_gitgraph: 'Git branching, feature merge, and release tag diagram in Mermaid.',
    mmd_blank: 'Minimal 3-node Mermaid flowchart starter.',
    mmd_enterprise: 'Enterprise multi-tier architecture in Mermaid with WAN, firewall, DMZ, app tier, and database replication.',
    mmd_cloud_vpc: 'Multi-AZ cloud VPC in Mermaid with public, private, and database subnets, ALB, NAT GW, and Aurora.',
    mmd_k8s: 'Kubernetes cluster architecture in Mermaid with Control Plane, Ingress, production pods, and StatefulSet data tier.',
    mmd_cicd: 'Automated CI/CD delivery pipeline in Mermaid with security gate, registry, canary approval, and rollback path.',
    mmd_network: 'Multi-tier network topology in Mermaid separating management plane VRF and data plane VLAN switches.',
    mmd_microservices: 'Event-driven microservices ecosystem in Mermaid with API Gateway, Kafka bus, and dedicated service databases.',
    mmd_raft: 'Distributed Raft consensus group in Mermaid showing Leader, Followers, AppendEntries replication, and WAL.',
    mmd_data_pipeline: 'Real-time data streaming pipeline in Mermaid from telemetry ingestion through Kafka and Flink to S3 and ClickHouse.',
    mmd_c4: 'C4 Container architecture diagram in Mermaid showing person, software system containers, and external runtime.',
    mmd_class: 'Object-oriented domain class diagram (classDiagram) in Mermaid showing attributes, methods, and multiplicity.',
    mmd_pipeline: 'Task processing pipeline in Mermaid with validation, enrichment, and priority-routed worker pools.',
    mmd_mindmap: 'Native Mermaid mindmap tree organizing platform topics into color-coded hierarchical branches.',
    lab_topo: 'Current live lab data network topology, including routers, switches, and hosts.',
    lab_mgmt_topo: 'Current live lab management network topology map.',
    lab_con: 'Current live lab data network connections and port linkages.',
    lab_mgmt_con: 'Current live lab management network connections map.',
    erb_enterprise: 'Enterprise architecture (DSL/ERB) with WAN, firewall, DMZ, load balancers, and databases.',
    erb_cloud_vpc: 'Multi-tier cloud VPC architecture with public/private/database subnets, ALB, Bastion, and Aurora Multi-AZ.',
    erb_k8s: 'Kubernetes cluster architecture (DSL/ERB) with Ingress, pods, and namespaces.',
    erb_cicd: 'Automated CI/CD delivery pipeline from Git commit through testing, security scans, container builds, and staging/production promotion.',
    erb_network: 'Multi-tier network & DMZ topology diagram (DSL/ERB) with perimeter firewall and core switches.',
    erb_microservices: 'Microservices ecosystem (DSL/ERB) with API Gateway, Kafka event bus, and persistent storage.',
    erb_raft: 'Distributed consensus visualization using Raft protocol with Leader lease, Follower nodes, Heartbeat replication, and WAL storage.',
    erb_data_pipeline: 'High-throughput real-time data streaming pipeline with Kafka, Flink/Spark, S3 data lake, and ClickHouse OLAP warehouse.',
    erb_erd: 'Clean light relational database entity-relationship schema (ERD) with users, orders, products, and typed record tables.',
    erb_c4: 'C4 model container architecture diagram with users, SPA/Mobile apps, API gateway, microservices, and databases.',
    erb_dynamic_loop: 'Dynamic cluster (DSL/ERB) using Ruby loops to generate worker nodes and storage links.',
    erb_flowchart: 'Modern clean decision flowchart (DSL/ERB) with decision diamonds, task steps, and terminal capsules.',
    erb_pipeline: 'Top-to-bottom or left-to-right task processing pipeline (DSL/ERB) with inputs, routing, and workers.',
    erb_state_machine: 'State transition lifecycle & FSM diagram (DSL/ERB) with initial, intermediate, and terminal states.',
    erb_records: 'Data structures & memory record buffers (DSL/ERB) using styled typed table layouts.',
    erb_mindmap_tree: 'Hierarchical left-to-right mindmap (DSL/ERB) with color-coded branches, icons, and nested sub-topics.',
    erb_mindmap_radial: 'Radial center-out mindmap (DSL/ERB + twopi) radiating color-coded branches around a central topic.',
    // Legacy aliases
    flowchart_clean_light: 'Modern clean decision flowchart (DSL/ERB) with decision diamonds, task steps, and terminal capsules.',
    flowchart_lr: 'Left-to-right process flowchart (DSL/ERB) with decision diamonds and step nodes.',
    flowchart_tb: 'Top-to-bottom pipeline flowchart (DSL/ERB) with inputs, routing, and outputs.',
    network: 'Multi-subnet network topology diagram (DSL/ERB) with perimeter firewall and core switches.',
    state_machine: 'State transition diagram (DSL/ERB) with initial, intermediate, and terminal states.',
    records: 'Data structures diagram (DSL/ERB) using table and record port shapes.'
  };

  const MD_GRAPHVIZ_TEMPLATE_ENGINES = {
    erb_mindmap_radial: 'twopi'
  };

  function applyThemeToSource(src, selectedTheme) {
    if (!src || !selectedTheme || selectedTheme === 'auto') return src;
    // If ERB template contains graph_header, adjust or inject theme parameter
    if (src.includes('graph_header(')) {
      if (/graph_header\([^)]*theme:\s*:[a-z_]+/i.test(src)) {
        return src.replace(/(graph_header\([^)]*theme:\s*):[a-z_]+/i, `$1:${selectedTheme}`);
      } else {
        return src.replace(/(graph_header\([^,)]+)/i, `$1, theme: :${selectedTheme}`);
      }
    }
    // If pure DOT diagram, adjust bgcolor
    const bgColors = {
      slate: '#0b1120',
      light: '#ffffff',
      nord: '#242933',
      dracula: '#282a36',
      amber: '#1c1917',
      emerald: '#062017'
    };
    const bg = bgColors[selectedTheme];
    if (bg) {
      if (/bgcolor\s*=\s*"[^"]*"/i.test(src)) {
        return src.replace(/bgcolor\s*=\s*"[^"]*"/i, `bgcolor="${bg}"`);
      } else if (/digraph\s+[^{]+\{/i.test(src)) {
        return src.replace(/(digraph\s+[^{]+\{)/i, `$1\n  bgcolor="${bg}";`);
      }
    }
    return src;
  }

  const mdGraphvizNewTplCache = new Map();
  let mdGraphvizNewTplReqSeq = 0;

  const MD_D2_THEME_MAP = {
    auto: 'slate',
    light: 'light',
    slate: 'slate',
    nord: 'nord',
    dracula: 'dracula',
    amber: 'amber',
    emerald: 'emerald'
  };

  function mapModalThemeToD2Theme(theme) {
    return MD_D2_THEME_MAP[theme] || (mdD2Theme && mdD2Theme.value) || 'slate';
  }

  const MD_NEW_DIAGRAM_TEMPLATES_BY_KIND = {
    dot: [
      { value: '__blank__', label: 'Blank Diagram (Default starter)' },
      {
        group: 'Cloud & Infrastructure',
        options: [
          { value: 'erb_enterprise', label: 'Enterprise Multi-Tier Architecture' },
          { value: 'erb_cloud_vpc', label: 'Cloud VPC & Subnets' },
          { value: 'erb_k8s', label: 'Kubernetes Cluster & Namespaces' },
          { value: 'erb_cicd', label: 'Automated CI/CD Delivery Pipeline' },
          { value: 'erb_network', label: 'Multi-Tier Network & DMZ Topology' }
        ]
      },
      {
        group: 'Systems & Software Architecture',
        options: [
          { value: 'erb_microservices', label: 'Event-Driven Microservices & Kafka' },
          { value: 'erb_raft', label: 'Distributed Consensus / Raft Protocol' },
          { value: 'erb_data_pipeline', label: 'Big Data & Real-Time Analytics Pipeline' },
          { value: 'erb_erd', label: 'Relational Database Schema / ERD' },
          { value: 'erb_c4', label: 'C4 Container Architecture Overview' },
          { value: 'erb_dynamic_loop', label: 'Dynamic Server Farm Loop (Ruby)' }
        ]
      },
      {
        group: 'Processes, Flowcharts & Lifecycle',
        options: [
          { value: 'erb_flowchart', label: 'Decision Flowchart & Routing' },
          { value: 'erb_pipeline', label: 'Data & Task Pipeline' },
          { value: 'erb_state_machine', label: 'State Transition Lifecycle & FSM' },
          { value: 'erb_records', label: 'Memory Records & Data Structures' }
        ]
      },
      {
        group: 'Mindmaps & Brainstorming',
        options: [
          { value: 'erb_mindmap_tree', label: 'Mindmap — Hierarchical Tree (LR)' },
          { value: 'erb_mindmap_radial', label: 'Mindmap — Radial Center (Twopi)' }
        ]
      },
      {
        group: 'Current Lab Maps (CTLABS)',
        options: [
          { value: 'lab_topo', label: 'Topology (Data Network)' },
          { value: 'lab_mgmt_topo', label: 'Topology (Management Network)' },
          { value: 'lab_con', label: 'Connections (Data Network)' },
          { value: 'lab_mgmt_con', label: 'Connections (Management Network)' }
        ]
      }
    ],
    d2: [
      { value: 'd2_blank', label: 'Blank D2 Diagram' },
      {
        group: 'Cloud & Infrastructure',
        options: [
          { value: 'd2_enterprise', label: 'Enterprise Multi-Tier Architecture' },
          { value: 'd2_cloud_vpc', label: 'Cloud VPC & Subnets' },
          { value: 'd2_k8s', label: 'Kubernetes Cluster & Namespaces' },
          { value: 'd2_cicd', label: 'Automated CI/CD Delivery Pipeline' },
          { value: 'd2_network', label: 'Multi-Tier Network & DMZ Topology' }
        ]
      },
      {
        group: 'Systems & Software Architecture',
        options: [
          { value: 'd2_system_design', label: 'System Design Architecture (Sketch)' },
          { value: 'd2_microservices', label: 'Event-Driven Microservices & Kafka' },
          { value: 'd2_raft', label: 'Distributed Consensus / Raft Protocol' },
          { value: 'd2_data_pipeline', label: 'Real-Time Data & Analytics Pipeline' },
          { value: 'd2_erd', label: 'Relational Database Schema / ERD' },
          { value: 'd2_c4', label: 'C4 Container Architecture Overview' },
          { value: 'd2_sequence', label: 'API Request Sequence' },
          { value: 'd2_mixed_layouts', label: 'Mixed Layouts Grid (Tree + Cycle + Sequence)' },
          { value: 'd2_dynamic_loop', label: 'Dynamic Server Farm Loop (Ruby)' }
        ]
      },
      {
        group: 'Processes, Flowcharts & Lifecycle',
        options: [
          { value: 'd2_flowchart', label: 'Decision Flowchart & Routing' },
          { value: 'd2_pipeline', label: 'Data & Task Pipeline' },
          { value: 'd2_state_machine', label: 'State Transition Lifecycle & FSM' }
        ]
      },
      {
        group: 'Mindmaps & Brainstorming',
        options: [
          { value: 'd2_mindmap', label: 'Mindmap — Hierarchical Tree' }
        ]
      }
    ],
    mermaid: [
      { value: 'mmd_blank', label: 'Blank Flowchart' },
      {
        group: 'Cloud & Infrastructure',
        options: [
          { value: 'mmd_enterprise', label: 'Enterprise Multi-Tier Architecture' },
          { value: 'mmd_cloud_vpc', label: 'Cloud VPC & Subnets' },
          { value: 'mmd_k8s', label: 'Kubernetes Cluster & Namespaces' },
          { value: 'mmd_cicd', label: 'Automated CI/CD Delivery Pipeline' },
          { value: 'mmd_network', label: 'Multi-Tier Network & DMZ Topology' }
        ]
      },
      {
        group: 'Systems & Software Architecture',
        options: [
          { value: 'mmd_microservices', label: 'Event-Driven Microservices & Kafka' },
          { value: 'mmd_raft', label: 'Distributed Consensus / Raft Protocol' },
          { value: 'mmd_data_pipeline', label: 'Real-Time Data & Analytics Pipeline' },
          { value: 'mmd_er', label: 'Relational Database Schema / ERD' },
          { value: 'mmd_c4', label: 'C4 Container Architecture Overview' },
          { value: 'mmd_class', label: 'Domain Class Diagram' },
          { value: 'mmd_sequence', label: 'API Request Sequence' }
        ]
      },
      {
        group: 'Processes, Flowcharts & Lifecycle',
        options: [
          { value: 'mmd_flowchart', label: 'Decision Flowchart & Routing' },
          { value: 'mmd_pipeline', label: 'Data & Task Pipeline' },
          { value: 'mmd_state', label: 'State Transition Lifecycle & FSM' },
          { value: 'mmd_gantt', label: 'Release / Project Timeline (Gantt)' },
          { value: 'mmd_gitgraph', label: 'Git Branching Workflow (GitGraph)' }
        ]
      },
      {
        group: 'Mindmaps & Brainstorming',
        options: [
          { value: 'mmd_mindmap', label: 'Mindmap — Hierarchical Tree' }
        ]
      }
    ]
  };

  const MD_NEW_DIAGRAM_THEMES_BY_KIND = {
    dot: [
      { value: 'auto', label: 'Auto (Template)' },
      { value: 'slate', label: '🌌 Cyber Slate' },
      { value: 'light', label: '📄 Clean Paper' },
      { value: 'nord', label: '❄️ Nord Arctic' },
      { value: 'dracula', label: '🧛 Dracula' },
      { value: 'amber', label: '🍯 Amber Gold' },
      { value: 'emerald', label: '🌲 Emerald Forest' }
    ],
    d2: [
      { value: 'auto', label: 'Auto (Template)' },
      { value: 'slate', label: '🌌 Cyber Slate' },
      { value: 'light', label: '📄 Clean Paper' },
      { value: 'nord', label: '❄️ Nord Arctic' },
      { value: 'dracula', label: '🧛 Dracula' },
      { value: 'amber', label: '🍯 Amber Gold' },
      { value: 'emerald', label: '🌲 Emerald Forest' }
    ],
    mermaid: [
      { value: 'slate', label: '🌌 Cyber Slate' },
      { value: 'default', label: '📄 Clean Paper' },
      { value: 'dark', label: '🌙 Mermaid Dark' },
      { value: 'forest', label: '🌲 Forest' },
      { value: 'neutral', label: '⬜ Neutral' }
    ]
  };

  let mdNewDiagramKind = 'dot';

  function setNewDiagramModalKind(kind, opts = {}) {
    mdNewDiagramKind = (kind === 'd2' || kind === 'mermaid') ? kind : 'dot';
    try { localStorage.setItem('ctlabs_new_diagram_kind', mdNewDiagramKind); } catch (e) {}

    const styleBtn = (btn, active) => {
      if (!btn) return;
      btn.style.background = active ? '#0284c7' : 'transparent';
      btn.style.color = active ? '#ffffff' : '#94a3b8';
      btn.style.fontWeight = active ? '600' : '500';
    };
    styleBtn(mdGraphvizNewKindDot, mdNewDiagramKind === 'dot');
    styleBtn(mdGraphvizNewKindD2, mdNewDiagramKind === 'd2');
    styleBtn(mdGraphvizNewKindMermaid, mdNewDiagramKind === 'mermaid');

    if (mdGraphvizNewDotEngineWrap) mdGraphvizNewDotEngineWrap.style.display = mdNewDiagramKind === 'dot' ? 'block' : 'none';
    if (mdGraphvizNewD2LayoutWrap) mdGraphvizNewD2LayoutWrap.style.display = mdNewDiagramKind === 'd2' ? 'block' : 'none';
    if (mdGraphvizNewMermaidLookWrap) mdGraphvizNewMermaidLookWrap.style.display = mdNewDiagramKind === 'mermaid' ? 'block' : 'none';

    if (mdGraphvizNewTemplateSelect) {
      mdGraphvizNewTemplateSelect.innerHTML = '';
      const entries = MD_NEW_DIAGRAM_TEMPLATES_BY_KIND[mdNewDiagramKind] || MD_NEW_DIAGRAM_TEMPLATES_BY_KIND.dot;
      entries.forEach(entry => {
        if (entry.group && Array.isArray(entry.options)) {
          const og = document.createElement('optgroup');
          og.label = entry.group;
          entry.options.forEach(o => {
            const opt = document.createElement('option');
            opt.value = o.value;
            opt.textContent = o.label;
            og.appendChild(opt);
          });
          mdGraphvizNewTemplateSelect.appendChild(og);
        } else {
          const opt = document.createElement('option');
          opt.value = entry.value;
          opt.textContent = entry.label;
          mdGraphvizNewTemplateSelect.appendChild(opt);
        }
      });
      mdGraphvizNewTemplateSelect.selectedIndex = 0;
    }

    if (mdGraphvizNewThemeSelect) {
      const prevTheme = mdGraphvizNewThemeSelect.value;
      mdGraphvizNewThemeSelect.innerHTML = '';
      const themes = MD_NEW_DIAGRAM_THEMES_BY_KIND[mdNewDiagramKind] || MD_NEW_DIAGRAM_THEMES_BY_KIND.dot;
      themes.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.value;
        opt.textContent = t.label;
        mdGraphvizNewThemeSelect.appendChild(opt);
      });
      if (mdNewDiagramKind === 'mermaid') {
        const preferred = (mdMermaidTheme && mdMermaidTheme.value) || 'slate';
        mdGraphvizNewThemeSelect.value = themes.some(t => t.value === preferred) ? preferred : 'slate';
      } else if (themes.some(t => t.value === prevTheme)) {
        mdGraphvizNewThemeSelect.value = prevTheme;
      } else {
        mdGraphvizNewThemeSelect.value = 'auto';
      }
    }

    if (mdGraphvizNewEngineSelect && mdNewDiagramKind === 'dot') {
      mdGraphvizNewEngineSelect.value = MD_GRAPHVIZ_TEMPLATE_ENGINES[mdGraphvizNewTemplateSelect ? mdGraphvizNewTemplateSelect.value : ''] || 'dot';
    }

    if (!opts.skipPreview) {
      updateNewDiagramTemplatePreview();
    }
  }

  function mapModalThemeToMermaidTheme(theme) {
    if (MD_MERMAID_THEME_PRESETS[theme]) return theme;
    if (theme === 'light') return 'default';
    if (theme === 'emerald') return 'forest';
    if (theme === 'dracula' || theme === 'nord' || theme === 'amber') return 'dark';
    if (theme === 'slate') return 'slate';
    return (mdMermaidTheme && mdMermaidTheme.value) || 'slate';
  }

  function updateNewDiagramTemplatePreview() {
    if (!mdGraphvizNewModal || mdGraphvizNewModal.style.display === 'none') return;
    const tplKey = mdGraphvizNewTemplateSelect ? mdGraphvizNewTemplateSelect.value : '__blank__';
    const isD2Tpl = (mdNewDiagramKind === 'd2') || tplKey.startsWith('d2_');
    const isMermaidTpl = (mdNewDiagramKind === 'mermaid') || tplKey.startsWith('mmd_');
    if (mdGraphvizNewDotEngineWrap) mdGraphvizNewDotEngineWrap.style.display = (isD2Tpl || isMermaidTpl) ? 'none' : 'block';
    if (mdGraphvizNewD2LayoutWrap) mdGraphvizNewD2LayoutWrap.style.display = isD2Tpl ? 'block' : 'none';
    if (mdGraphvizNewMermaidLookWrap) mdGraphvizNewMermaidLookWrap.style.display = isMermaidTpl ? 'block' : 'none';

    const engine = isMermaidTpl
      ? ((mdGraphvizNewMermaidLookSelect && mdGraphvizNewMermaidLookSelect.value) || 'classic')
      : (isD2Tpl
        ? ((mdGraphvizNewD2LayoutSelect && mdGraphvizNewD2LayoutSelect.value) || 'tala')
        : ((mdGraphvizNewEngineSelect && mdGraphvizNewEngineSelect.value) || 'dot'));
    const theme = mdGraphvizNewThemeSelect ? mdGraphvizNewThemeSelect.value : 'auto';

    if (mdGraphvizNewTemplateDesc) {
      mdGraphvizNewTemplateDesc.textContent = MD_GRAPHVIZ_TEMPLATE_DESCRIPTIONS[tplKey] || 'Custom starting template.';
    }

    const cacheKey = `${tplKey}:${engine}:${theme}`;
    if (mdGraphvizNewTplCache.has(cacheKey)) {
      renderTemplatePreviewSvg(mdGraphvizNewTplCache.get(cacheKey));
      return;
    }

    if (mdGraphvizNewPreviewLoading) mdGraphvizNewPreviewLoading.style.display = 'flex';
    if (mdGraphvizNewPreviewStatus) mdGraphvizNewPreviewStatus.textContent = 'Rendering...';

    const currentSeq = ++mdGraphvizNewTplReqSeq;

    if (isMermaidTpl && MD_MERMAID_TEMPLATES[tplKey]) {
      const mmdTheme = mapModalThemeToMermaidTheme(theme);
      renderMermaidToSvg(MD_MERMAID_TEMPLATES[tplKey], { theme: mmdTheme, look: engine })
        .then(svg => {
          if (currentSeq !== mdGraphvizNewTplReqSeq) return;
          mdGraphvizNewTplCache.set(cacheKey, svg);
          renderTemplatePreviewSvg(svg);
        })
        .catch(err => {
          if (currentSeq !== mdGraphvizNewTplReqSeq) return;
          showTemplatePreviewError((err && (err.str || err.message)) || 'Preview failed');
        });
      return;
    }

    const requestPreview = (source) => {
      const activeWalkthrough = getActiveWalkthrough();
      const body = new URLSearchParams();
      body.set('source', source);
      body.set('walkthrough', activeWalkthrough || '');
      const isD2Tpl = tplKey.startsWith('d2_');
      if (isD2Tpl) {
        body.set('layout', engine);
        body.set('theme', mapModalThemeToD2Theme(theme));
      } else {
        body.set('engine', engine);
      }

      return fetch(isD2Tpl ? '/recordings/d2/preview' : '/recordings/graphviz/preview', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body
      })
      .then(res => res.json())
      .then(data => {
        if (currentSeq !== mdGraphvizNewTplReqSeq) return;
        if (data.ok && data.svg) {
          mdGraphvizNewTplCache.set(cacheKey, data.svg);
          renderTemplatePreviewSvg(data.svg);
        } else {
          showTemplatePreviewError(data.error || 'Preview failed');
        }
      })
      .catch(err => {
        if (currentSeq !== mdGraphvizNewTplReqSeq) return;
        showTemplatePreviewError(err.message || 'Error rendering preview');
      });
    };

    if (tplKey.startsWith('lab_')) {
      const mapType = tplKey.replace(/^lab_/, '');
      fetch(`/maps/dot/${encodeURIComponent(mapType)}`)
        .then(r => r.json())
        .then(data => {
          if (currentSeq !== mdGraphvizNewTplReqSeq) return;
          const dotSrc = (data.ok && data.dot) ? data.dot : '';
          let source = formatGraphvizDocHeader('diagram') + dotSrc;
          source = applyThemeToSource(source, theme);
          requestPreview(source);
        })
        .catch(err => {
          if (currentSeq !== mdGraphvizNewTplReqSeq) return;
          let source = makeGraphvizDefaultSource('diagram');
          source = applyThemeToSource(source, theme);
          requestPreview(source);
        });
      return;
    }

    if (tplKey.startsWith('d2_') && MD_D2_TEMPLATES[tplKey]) {
      let d2Src = MD_D2_TEMPLATES[tplKey];
      if (theme && theme !== 'auto') {
        d2Src = d2Src.replace(/theme:\s*:\w+/, `theme: :${theme}`);
      }
      requestPreview(d2Src);
      return;
    }

    let source = '';
    if (tplKey && tplKey !== '__blank__' && MD_GRAPHVIZ_TEMPLATES[tplKey]) {
      source = formatGraphvizDocHeader('diagram') + MD_GRAPHVIZ_TEMPLATES[tplKey];
    } else {
      source = makeGraphvizDefaultSource('diagram');
    }
    source = applyThemeToSource(source, theme);
    requestPreview(source);
  }

  function renderTemplatePreviewSvg(svgStr) {
    if (mdGraphvizNewPreviewLoading) mdGraphvizNewPreviewLoading.style.display = 'none';
    if (mdGraphvizNewPreviewStatus) mdGraphvizNewPreviewStatus.textContent = 'Preview';
    if (!mdGraphvizNewPreviewSvg) return;

    let cleanSvg = svgStr;
    cleanSvg = cleanSvg.replace(/<svg\b([^>]*)>/i, (m, attrs) => {
      return `<svg ${attrs} style="max-width: 100%; max-height: 100%; width: 100%; height: 100%; object-fit: contain; display: block; margin: auto;">`;
    });
    mdGraphvizNewPreviewSvg.innerHTML = cleanSvg;
  }

  function showTemplatePreviewError(msg) {
    if (mdGraphvizNewPreviewLoading) mdGraphvizNewPreviewLoading.style.display = 'none';
    if (mdGraphvizNewPreviewStatus) mdGraphvizNewPreviewStatus.textContent = 'Error';
    if (mdGraphvizNewPreviewSvg) {
      mdGraphvizNewPreviewSvg.innerHTML = `<div style="color: #ef4444; font-size: 0.8em; text-align: center; padding: 12px;"><i class="fas fa-exclamation-triangle" style="font-size: 1.5em; display: block; margin-bottom: 6px;"></i>${escapeHtml(msg)}</div>`;
    }
  }

  function openNewDiagramModal() {
    if (!mdGraphvizNewModal) return;
    const defaultName = suggestNewDiagramName();
    if (mdGraphvizNewNameInput) {
      mdGraphvizNewNameInput.value = defaultName;
    }
    if (mdGraphvizNewEngineSelect && mdGraphvizEngine) {
      mdGraphvizNewEngineSelect.value = mdGraphvizEngine.value || 'dot';
    }
    if (mdGraphvizNewD2LayoutSelect && mdD2Layout) {
      mdGraphvizNewD2LayoutSelect.value = mdD2Layout.value || 'tala';
    }
    if (mdGraphvizNewMermaidLookSelect && mdMermaidLook) {
      mdGraphvizNewMermaidLookSelect.value = mdMermaidLook.value || 'classic';
    }
    if (mdGraphvizNewError) {
      mdGraphvizNewError.style.display = 'none';
      mdGraphvizNewError.textContent = '';
    }
    let initialKind = mdDiagramKind;
    try {
      const savedKind = localStorage.getItem('ctlabs_new_diagram_kind');
      if (savedKind === 'dot' || savedKind === 'd2' || savedKind === 'mermaid') {
        initialKind = savedKind;
      }
    } catch (e) {}
    setNewDiagramModalKind(initialKind, { skipPreview: true });
    mdGraphvizNewModal.style.display = 'block';
    updateNewDiagramTemplatePreview();
    setTimeout(() => {
      if (mdGraphvizNewNameInput) {
        mdGraphvizNewNameInput.focus();
        mdGraphvizNewNameInput.select();
      }
    }, 40);
  }

  function createNewDiagramFromModal() {
    const nameInput = mdGraphvizNewNameInput ? mdGraphvizNewNameInput.value.trim() : '';
    let cleanName = nameInput.replace(/[^a-zA-Z0-9_.-]+/g, '_').substring(0, 60);
    if (!cleanName) cleanName = 'diagram';

    if (cachedDiagramBases && cachedDiagramBases.has(cleanName)) {
      if (mdGraphvizNewError) {
        mdGraphvizNewError.textContent = `A diagram named "${cleanName}" already exists. Please choose a different name.`;
        mdGraphvizNewError.style.display = 'block';
      }
      return;
    }

    const tplKey = mdGraphvizNewTemplateSelect ? mdGraphvizNewTemplateSelect.value : '__blank__';
    const chosenEngine = mdGraphvizNewEngineSelect ? mdGraphvizNewEngineSelect.value : 'dot';
    const theme = mdGraphvizNewThemeSelect ? mdGraphvizNewThemeSelect.value : 'auto';
    if (mdGraphvizEngine) {
      mdGraphvizEngine.value = chosenEngine;
    }

    if (mdGraphvizNewModal) mdGraphvizNewModal.style.display = 'none';

    if (tplKey.startsWith('lab_')) {
      const mapType = tplKey.replace(/^lab_/, '');
      fetch(`/maps/dot/${encodeURIComponent(mapType)}`)
        .then(r => r.json())
        .then(data => {
          const dotSrc = (data.ok && data.dot) ? data.dot : '';
          let templateSource = formatGraphvizDocHeader(cleanName) + dotSrc;
          templateSource = applyThemeToSource(templateSource, theme);
          applyCreatedDiagram(cleanName, templateSource);
        })
        .catch(err => {
          let fallback = makeGraphvizDefaultSource(cleanName);
          fallback = applyThemeToSource(fallback, theme);
          applyCreatedDiagram(cleanName, fallback);
        });
      return;
    }

    if (tplKey.startsWith('d2_') && MD_D2_TEMPLATES[tplKey]) {
      setDiagramKind('d2');
      if (mdD2Layout && mdGraphvizNewD2LayoutSelect) {
        mdD2Layout.value = mdGraphvizNewD2LayoutSelect.value || 'tala';
      }
      if (mdD2Theme) {
        mdD2Theme.value = mapModalThemeToD2Theme(theme);
      }
      let d2Src = MD_D2_TEMPLATES[tplKey];
      if (theme && theme !== 'auto') {
        d2Src = d2Src.replace(/theme:\s*:\w+/, `theme: :${theme}`);
      }
      applyCreatedDiagram(cleanName, d2Src);
      return;
    }

    if (tplKey.startsWith('mmd_') && MD_MERMAID_TEMPLATES[tplKey]) {
      setDiagramKind('mermaid');
      if (mdMermaidLook && mdGraphvizNewMermaidLookSelect) {
        mdMermaidLook.value = mdGraphvizNewMermaidLookSelect.value || 'classic';
        try { localStorage.setItem('ctlabs_mermaid_look', mdMermaidLook.value); } catch (e) {}
      }
      if (mdMermaidTheme && theme && theme !== 'auto') {
        mdMermaidTheme.value = mapModalThemeToMermaidTheme(theme);
        try { localStorage.setItem('ctlabs_mermaid_theme', mdMermaidTheme.value); } catch (e) {}
      }
      applyCreatedDiagram(cleanName, MD_MERMAID_TEMPLATES[tplKey]);
      return;
    }

    setDiagramKind('dot');
    let source = '';
    if (tplKey && tplKey !== '__blank__' && MD_GRAPHVIZ_TEMPLATES[tplKey]) {
      source = formatGraphvizDocHeader(cleanName) + MD_GRAPHVIZ_TEMPLATES[tplKey];
    } else {
      source = makeGraphvizDefaultSource(cleanName);
    }
    source = applyThemeToSource(source, theme);
    applyCreatedDiagram(cleanName, source);
  }

  function applyCreatedDiagram(name, source) {
    if (mdGraphvizName) mdGraphvizName.value = name;
    if (mdGraphvizExisting) mdGraphvizExisting.value = '';
    setGraphvizEditorValue(source);
    setGraphvizEditorMode('new', name);
    setGraphvizError('');
    if (mdGraphvizStatus) mdGraphvizStatus.textContent = `New diagram: ${name}`;
    renderGraphviz({ silent: true });
    if (mdGraphvizCodeEditor && typeof mdGraphvizCodeEditor.focus === 'function') {
      mdGraphvizCodeEditor.focus();
    }
  }

  function startNewGraphvizDiagram() {
    openNewDiagramModal();
  }

  function saveCurrentDiagramAsNew() {
    const current = (mdGraphvizExisting && mdGraphvizExisting.value) || (mdGraphvizName && mdGraphvizName.value) || 'diagram';
    const suggested = current.endsWith('-copy') ? `${current}-1` : `${current}-copy`;
    const entered = prompt('Save copy as new diagram:\nEnter new diagram name:', suggested);
    if (entered === null) return;

    let cleanName = entered.trim().replace(/[^a-zA-Z0-9_.-]+/g, '_').substring(0, 60);
    if (!cleanName) cleanName = 'diagram';

    if (cachedDiagramBases && cachedDiagramBases.has(cleanName)) {
      alert(`A diagram named "${cleanName}" already exists. Please choose a different name.`);
      return;
    }

    const curSrc = getGraphvizEditorValue();
    if (GRAPHVIZ_DOC_HEADER_REGEX.test(curSrc)) {
      setGraphvizEditorValue(updateGraphvizDocHeader(curSrc, cleanName));
    }

    saveAndInsertGraphviz({ saveAsNew: true, newName: cleanName });
  }

  async function renameCurrentDiagram() {
    const current = (mdGraphvizExisting && mdGraphvizExisting.value) || (mdGraphvizName && mdGraphvizName.value);
    if (!current) return;
    const isUnsaved = !mdGraphvizExisting || !mdGraphvizExisting.value;

    if (isUnsaved) {
      if (mdGraphvizName) mdGraphvizName.focus();
      return;
    }

    const currentInputVal = mdGraphvizName ? mdGraphvizName.value.trim() : '';
    let targetName = current;
    if (currentInputVal && currentInputVal !== current) {
      targetName = currentInputVal;
    } else {
      const entered = prompt(`Rename diagram "${current}":\nEnter new name:`, current);
      if (entered === null) return;
      targetName = entered;
    }

    let cleanName = targetName.trim().replace(/[^a-zA-Z0-9_.-]+/g, '_').substring(0, 60);
    if (!cleanName || cleanName === current) {
      if (mdGraphvizName) mdGraphvizName.value = current;
      return;
    }

    if (cachedDiagramBases && cachedDiagramBases.has(cleanName)) {
      alert(`A diagram named "${cleanName}" already exists.`);
      if (mdGraphvizName) mdGraphvizName.value = current;
      return;
    }

    const activeWalkthrough = getActiveWalkthrough();
    try {
      const res = await fetch(`/walkthroughs/${encodeURIComponent(activeWalkthrough || '')}/graphviz/sources/${encodeURIComponent(current)}/rename`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ new_base: cleanName })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setGraphvizError(data.error || 'Failed to rename diagram.');
        if (mdGraphvizName) mdGraphvizName.value = current;
        return;
      }

      cachedDiagramBases.delete(current);
      cachedDiagramBases.add(cleanName);
      if (window.CtlabsWalkthrough && window.CtlabsWalkthrough.cachedDiagramBases) {
        window.CtlabsWalkthrough.cachedDiagramBases.delete(current);
        window.CtlabsWalkthrough.cachedDiagramBases.add(cleanName);
      }

      // Update references in active note editor if present
      const cm = getMdEditor();
      if (cm) {
        const val = cm.getValue();
        const updated = val.replaceAll(`${current}.svg`, `${cleanName}.svg`)
                           .replaceAll(`${current}.png`, `${cleanName}.png`)
                           .replaceAll(`${current}.dot`, `${cleanName}.dot`);
        if (updated !== val) {
          cm.setValue(updated);
        }
      }

      if (mdGraphvizName) mdGraphvizName.value = cleanName;
      setGraphvizEditorMode('saved', cleanName);
      await loadGraphvizSources(cleanName);
      setGraphvizStatus(`Renamed to ${cleanName}`);
      renderGraphviz({ silent: true });
    } catch (e) {
      setGraphvizError('Rename error: ' + (e.message || 'network error'));
    }
  }

  async function saveAndInsertGraphviz(options = {}) {
    const saveAsNew = !!options.saveAsNew;
    const newNameParam = options.newName;
    const closeAfter = !!options.closeAfter;
    const source = getGraphvizEditorValue();
    if (!source.trim()) {
      setGraphvizError('Enter some DOT source first.');
      return;
    }

    let name = '';
    let base = '';
    if (saveAsNew && newNameParam) {
      name = newNameParam;
      base = '';
    } else if (saveAsNew) {
      name = (mdGraphvizName && mdGraphvizName.value.trim()) || 'diagram';
      if (mdGraphvizExisting && mdGraphvizExisting.value && name === mdGraphvizExisting.value) {
        name = `${name}-copy`;
      }
      base = '';
    } else {
      base = (mdGraphvizExisting && mdGraphvizExisting.value) || '';
      name = (mdGraphvizName && mdGraphvizName.value.trim()) || base || 'diagram';
    }
    const cleanName = name.trim().replace(/[^a-zA-Z0-9_.-]+/g, '_').substring(0, 60) || base || 'diagram';
    name = cleanName;
    const engine = (mdGraphvizEngine && mdGraphvizEngine.value) || 'dot';

    setGraphvizError('');
    if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = true;
    if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = true;
    if (mdGraphvizStatus) mdGraphvizStatus.textContent = 'Saving…';

    const activeWalkthrough = getActiveWalkthrough();

    // If the user edited the filename of an existing saved diagram, rename it on disk first
    if (!saveAsNew && base && cleanName && cleanName !== base) {
      if (cachedDiagramBases && cachedDiagramBases.has(cleanName)) {
        setGraphvizError(`A diagram named "${cleanName}" already exists.`);
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = false;
        if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = false;
        return;
      }
      try {
        const renRes = await fetch(`/walkthroughs/${encodeURIComponent(activeWalkthrough || '')}/graphviz/sources/${encodeURIComponent(base)}/rename`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: new URLSearchParams({ new_base: cleanName })
        });
        const renData = await renRes.json();
        if (!renRes.ok || !renData.ok) {
          setGraphvizError(renData.error || 'Failed to rename diagram.');
          if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
          if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = false;
          if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = false;
          return;
        }
        cachedDiagramBases.delete(base);
        cachedDiagramBases.add(cleanName);
        if (window.CtlabsWalkthrough && window.CtlabsWalkthrough.cachedDiagramBases) {
          window.CtlabsWalkthrough.cachedDiagramBases.delete(base);
          window.CtlabsWalkthrough.cachedDiagramBases.add(cleanName);
        }
        const cmRen = getMdEditor();
        if (cmRen) {
          const val = cmRen.getValue();
          const updated = val.replaceAll(`${base}.svg`, `${cleanName}.svg`)
                             .replaceAll(`${base}.png`, `${cleanName}.png`)
                             .replaceAll(`${base}.dot`, `${cleanName}.dot`)
                             .replaceAll(`${base}.d2`, `${cleanName}.d2`)
                             .replaceAll(`${base}.mmd`, `${cleanName}.mmd`);
          if (updated !== val) {
            cmRen.setValue(updated);
          }
        }
        base = cleanName;
        if (mdGraphvizExisting) mdGraphvizExisting.value = cleanName;
      } catch (err) {
        setGraphvizError('Rename error: ' + (err.message || 'network error'));
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = false;
        if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = false;
        return;
      }
    }

    const isD2 = (mdDiagramKind === 'd2');
    const isMermaid = (mdDiagramKind === 'mermaid');
    const body = new URLSearchParams();
    body.set('source', source);
    body.set('name', name);
    body.set('format', 'svg');
    body.set('walkthrough', activeWalkthrough || '');
    if (isMermaid) {
      try {
        const renderedSvg = await renderMermaidToSvg(source, {
          theme: (mdMermaidTheme && mdMermaidTheme.value) || 'slate',
          look: (mdMermaidLook && mdMermaidLook.value) || 'classic'
        });
        body.set('svg', renderedSvg);
      } catch (err) {
        const msg = (err && (err.str || err.message)) ? String(err.str || err.message) : 'Failed to render Mermaid diagram.';
        setGraphvizError(msg);
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = false;
        if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = false;
        return;
      }
    } else if (isD2) {
      body.set('layout', (mdD2Layout && mdD2Layout.value) || 'tala');
      body.set('theme', (mdD2Theme && mdD2Theme.value) || 'slate');
    } else {
      body.set('engine', engine);
    }
    if (base) body.set('base', base);

    const saveEndpoint = isMermaid ? '/recordings/mermaid' : (isD2 ? '/recordings/d2' : '/recordings/graphviz');
    fetch(saveEndpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body
    })
    .then(res => res.json())
    .then(data => {
      if (!data.ok || !data.url) {
        setGraphvizError(data.error || 'Failed to save diagram.');
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
        return;
      }

      cachedDiagramBases.add(data.base);
      if (window.CtlabsWalkthrough && window.CtlabsWalkthrough.cachedDiagramBases) {
        window.CtlabsWalkthrough.cachedDiagramBases.add(data.base);
      }

      const cm = getMdEditor();
      const noteText = cm ? cm.getValue() : (mdTextarea ? mdTextarea.value : '');
      const alreadyReferenced = !saveAsNew && (
        noteText.includes(data.filename) ||
        (base && (noteText.includes(`${base}.svg`) || noteText.includes(`${base}.png`)))
      );

      const nowTs = Date.now();
      if (data.filename) {
        diagramCacheBusters[data.filename] = nowTs;
        diagramCacheBusters[`images/${data.filename}`] = nowTs;
        diagramCacheBusters[`/recordings/images/${data.filename}`] = nowTs;
      }
      if (data.base) {
        diagramCacheBusters[data.base] = nowTs;
        diagramCacheBusters[`${data.base}.svg`] = nowTs;
        diagramCacheBusters[`${data.base}.png`] = nowTs;
        diagramCacheBusters[`images/${data.base}.svg`] = nowTs;
        diagramCacheBusters[`images/${data.base}.png`] = nowTs;
        diagramCacheBusters[`/recordings/images/${data.base}.svg`] = nowTs;
        diagramCacheBusters[`/recordings/images/${data.base}.png`] = nowTs;
      }
      if (base) {
        diagramCacheBusters[base] = nowTs;
        diagramCacheBusters[`${base}.svg`] = nowTs;
        diagramCacheBusters[`${base}.png`] = nowTs;
        diagramCacheBusters[`images/${base}.svg`] = nowTs;
        diagramCacheBusters[`images/${base}.png`] = nowTs;
        diagramCacheBusters[`/recordings/images/${base}.svg`] = nowTs;
        diagramCacheBusters[`/recordings/images/${base}.png`] = nowTs;
      }

      if (window.activeDataType === 'flashcards' && window.flashcardsApp && typeof window.flashcardsApp.insertTextAtCursor === 'function') {
        const imgTarget = data.filename ? `images/${data.filename}` : (data.url || `images/${name}.svg`);
        window.flashcardsApp.insertTextAtCursor(`![${name}](${imgTarget})`);
      } else if (alreadyReferenced) {
        if (mdPreviewPane) {
          const previewImgs = mdPreviewPane.querySelectorAll('img');
          const wk = getActiveWalkthrough();
          previewImgs.forEach(img => {
            if (img.src && (img.src.includes(data.filename) || (base && img.src.includes(base)) || (data.base && img.src.includes(data.base)))) {
              const baseSrc = img.src.split('?')[0];
              const q = [];
              if (wk) q.push(`walkthrough=${encodeURIComponent(wk)}`);
              q.push(`t=${nowTs}`);
              img.src = `${baseSrc}?${q.join('&')}`;
            }
          });
        }
      } else {
        const imgTarget = data.filename ? `images/${data.filename}` : (data.url || `images/${name}.svg`);
        insertMarkdownBlock(`![${name}](${imgTarget})`, cm ? cm.getCursor() : null);
      }

      if (data.base) {
        if (mdGraphvizExisting) mdGraphvizExisting.value = data.base;
        if (mdGraphvizName) mdGraphvizName.value = data.base;
        setGraphvizEditorMode('saved', data.base);
        loadGraphvizSources(data.base);
      }

      if (data.dot) {
        mdGraphvizLastDot = data.dot;
        updateGraphvizDotDisplay();
      }

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (mdGraphvizStatus) {
        mdGraphvizStatus.textContent = saveAsNew ? `Saved as new (${timeStr})` : `Saved (${timeStr})`;
        mdGraphvizStatus.style.color = '#38bdf8';
      }

      renderGraphviz({ silent: true });

      if (closeAfter && mdGraphvizModal) {
        mdGraphvizModal.style.display = 'none';
        if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
      } else {
        if (mdGraphvizCodeEditor && typeof mdGraphvizCodeEditor.focus === 'function') {
          mdGraphvizCodeEditor.focus();
        } else if (mdGraphvizSource && typeof mdGraphvizSource.focus === 'function') {
          mdGraphvizSource.focus();
        }
      }
    })
    .catch(err => {
      setGraphvizError('Save failed: ' + (err.message || 'network error'));
      if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
    })
    .finally(() => {
      if (mdGraphvizInsertBtn) mdGraphvizInsertBtn.disabled = false;
      if (mdGraphvizSaveAsNewBtn) mdGraphvizSaveAsNewBtn.disabled = false;
    });
  }

  function downloadGraphvizSvg() {
    if (!mdGraphvizCurrentSvg) {
      setGraphvizError('No diagram to download. Render your DOT source first.');
      return;
    }
    const name = (mdGraphvizName && mdGraphvizName.value.trim()) || 'diagram';
    const blob = new Blob([mdGraphvizCurrentSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openGraphvizModal(initialBase = '') {
    if (!mdGraphvizModal) return;
    if (currentMdMode === 'preview') setMdMode(mdSplitMode ? 'split' : 'edit');
    clearTimeout(mdGraphvizDebounceTimer);
    mdGraphvizRenderSeq += 1;
    setGraphvizError('');
    mdGraphvizPendingFit = true;
    mdGraphvizScale = 1;
    mdGraphvizPanX = 0;
    mdGraphvizPanY = 0;
    setGraphvizPreview(null);
    setGraphvizActiveTab('source');
    if (mdGraphvizOpenMenu) mdGraphvizOpenMenu.style.display = 'none';
    if (mdGraphvizBlocksMenu) mdGraphvizBlocksMenu.style.display = 'none';
    if (mdD2BlocksMenu) mdD2BlocksMenu.style.display = 'none';
    if (mdMermaidBlocksMenu) mdMermaidBlocksMenu.style.display = 'none';
    if (mdGraphvizSettingsMenu) mdGraphvizSettingsMenu.style.display = 'none';
    fetchGlobalCustomBlocks();

    if (initialBase) {
      if (mdGraphvizName) mdGraphvizName.value = initialBase;
      if (mdGraphvizExisting) mdGraphvizExisting.value = initialBase;
      setGraphvizEditorMode('saved', initialBase);
    } else {
      setGraphvizEditorValue('');
      if (mdGraphvizName) mdGraphvizName.value = '';
      if (mdGraphvizExisting) mdGraphvizExisting.value = '';
      setGraphvizEditorMode('new', '');
    }

    if (mdGraphvizStatus) mdGraphvizStatus.textContent = '';
    mdGraphvizModal.style.display = 'block';
    setGraphvizLayout(mdGraphvizLayout);
    setGraphvizPreviewBg(mdGraphvizBg);
    setGraphvizLineWrap(mdGraphvizLineWrap);
    setGraphvizVimMode(mdGraphvizVimMode);
    applyGraphvizTransform();

    initGraphvizCodeEditor();
    applyGraphvizEditorFont();

    if (!initialBase) {
      openNewDiagramModal();
    }

    setTimeout(() => {
      if (mdGraphvizCodeEditor) {
        mdGraphvizCodeEditor.refresh();
        if (initialBase) mdGraphvizCodeEditor.focus();
      } else if (mdGraphvizSource) {
        if (initialBase) mdGraphvizSource.focus();
      }
    }, 40);

    loadGraphvizSources(initialBase).then(() => {
      if (initialBase) {
        loadGraphvizSource(initialBase);
      }
    });
  }

  function handleGraphvizSourceKeydown(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = mdGraphvizSource;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const val = ta.value;

      if (e.shiftKey) {
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const lineEnd = val.indexOf('\n', end);
        const selLines = val.substring(lineStart, lineEnd === -1 ? val.length : lineEnd);
        const unindented = selLines.replace(/^(  | )/gm, '');
        ta.setRangeText(unindented, lineStart, lineEnd === -1 ? val.length : lineEnd, 'select');
      } else {
        if (start !== end) {
          const lineStart = val.lastIndexOf('\n', start - 1) + 1;
          const lineEnd = val.indexOf('\n', end);
          const selLines = val.substring(lineStart, lineEnd === -1 ? val.length : lineEnd);
          const indented = selLines.replace(/^/gm, '  ');
          ta.setRangeText(indented, lineStart, lineEnd === -1 ? val.length : lineEnd, 'select');
        } else {
          ta.setRangeText('  ', start, end, 'end');
        }
      }
      scheduleGraphvizPreview();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      toggleGraphvizSnippetsMenu();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveAndInsertGraphviz({ saveAsNew: false, closeAfter: false });
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      renderGraphviz();
      return;
    }
  }

  let activeGvSnippetIndex = -1;

  function setGvSnippetActiveIndex(idx, shouldFocus = true) {
    if (!mdGraphvizBlocksMenu) return;
    const items = Array.from(mdGraphvizBlocksMenu.querySelectorAll('.md-gv-snippet-item'));
    if (!items.length) {
      activeGvSnippetIndex = -1;
      return;
    }
    if (idx < 0) {
      activeGvSnippetIndex = -1;
      items.forEach(item => {
        item.classList.remove('active');
        item.style.background = 'transparent';
      });
      return;
    }
    if (idx >= items.length) idx = items.length - 1;
    activeGvSnippetIndex = idx;

    items.forEach((item, i) => {
      if (i === idx) {
        item.classList.add('active');
        item.style.background = '#334155';
        if (shouldFocus) {
          try {
            item.focus({ preventScroll: true });
          } catch (err) {
            item.focus();
          }
        }
        if (typeof item.scrollIntoView === 'function') {
          item.scrollIntoView({ block: 'nearest' });
        }
      } else {
        item.classList.remove('active');
        item.style.background = 'transparent';
      }
    });
  }

  function toggleGraphvizSnippetsMenu(force) {
    if (mdDiagramKind === 'd2') {
      if (!mdD2BlocksMenu) return;
      if (mdGraphvizSettingsMenu) mdGraphvizSettingsMenu.style.display = 'none';
      const isOpen = mdD2BlocksMenu.style.display === 'block';
      const shouldOpen = (force !== undefined) ? force : !isOpen;
      mdD2BlocksMenu.style.display = shouldOpen ? 'block' : 'none';
      return;
    }
    if (mdDiagramKind === 'mermaid') {
      if (!mdMermaidBlocksMenu) return;
      if (mdGraphvizSettingsMenu) mdGraphvizSettingsMenu.style.display = 'none';
      const isOpen = mdMermaidBlocksMenu.style.display === 'block';
      const shouldOpen = (force !== undefined) ? force : !isOpen;
      mdMermaidBlocksMenu.style.display = shouldOpen ? 'block' : 'none';
      return;
    }
    if (!mdGraphvizBlocksMenu) return;
    if (mdGraphvizSettingsMenu) mdGraphvizSettingsMenu.style.display = 'none';
    const isOpen = mdGraphvizBlocksMenu.style.display === 'block';
    const shouldOpen = (force !== undefined) ? force : !isOpen;
    if (shouldOpen) {
      renderGraphvizBlocksMenu();
      mdGraphvizBlocksMenu.style.display = 'block';
      setGvSnippetActiveIndex(0, true);
      setTimeout(() => {
        if (mdGraphvizBlocksMenu && mdGraphvizBlocksMenu.style.display === 'block') {
          setGvSnippetActiveIndex(activeGvSnippetIndex >= 0 ? activeGvSnippetIndex : 0, true);
        }
      }, 30);
    } else {
      mdGraphvizBlocksMenu.style.display = 'none';
      setGvSnippetActiveIndex(-1, false);
      if (mdGraphvizCodeEditor) mdGraphvizCodeEditor.focus();
      else if (mdGraphvizSource) mdGraphvizSource.focus();
    }
  }

  function setupGraphvizEditor() {
    if (mdGraphvizBtn) {
      mdGraphvizBtn.addEventListener('click', () => openGraphvizModal());
    }
    if (mdGraphvizTabSource) {
      mdGraphvizTabSource.addEventListener('click', () => setGraphvizActiveTab('source'));
    }
    if (mdGraphvizTabDot) {
      mdGraphvizTabDot.addEventListener('click', () => setGraphvizActiveTab('dot'));
    }
    if (mdD2TabAscii) {
      mdD2TabAscii.addEventListener('click', () => setGraphvizActiveTab('ascii'));
    }
    if (mdD2AsciiMode) {
      mdD2AsciiMode.addEventListener('change', () => {
        if (mdDiagramKind === 'd2' && mdGraphvizActiveTab === 'ascii') renderD2Ascii();
      });
    }
    if (mdD2AsciiCopyBtn) {
      mdD2AsciiCopyBtn.addEventListener('click', async () => {
        const txt = mdD2AsciiOutput ? mdD2AsciiOutput.textContent : '';
        if (!txt) return;
        try {
          await navigator.clipboard.writeText(txt);
          if (mdD2AsciiCopyText) {
            mdD2AsciiCopyText.textContent = 'Copied!';
            setTimeout(() => { mdD2AsciiCopyText.textContent = 'Copy ASCII'; }, 1500);
          }
        } catch (e) {}
      });
    }
    if (mdD2AsciiInsertBtn) {
      mdD2AsciiInsertBtn.addEventListener('click', () => {
        const txt = mdD2AsciiOutput ? mdD2AsciiOutput.textContent : '';
        if (!txt || txt.startsWith('// ')) return;
        const cleanTxt = txt.replace(/\s+$/, '');
        insertMarkdownBlock(`\`\`\`text\n${cleanTxt}\n\`\`\``);
        if (mdGraphvizModal) mdGraphvizModal.style.display = 'none';
      });
    }
    if (mdGraphvizBlocksBtn && mdGraphvizBlocksMenu) {
      mdGraphvizBlocksBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleGraphvizSnippetsMenu();
      });

      document.addEventListener('click', (e) => {
        if (mdGraphvizBlocksMenu && !mdGraphvizBlocksMenu.contains(e.target) && e.target !== mdGraphvizBlocksBtn && !mdGraphvizBlocksBtn.contains(e.target)) {
          mdGraphvizBlocksMenu.style.display = 'none';
          setGvSnippetActiveIndex(-1, false);
        }
      });

      mdGraphvizBlocksMenu.addEventListener('mouseover', (e) => {
        const item = e.target.closest('.md-gv-snippet-item');
        if (!item) return;
        const items = Array.from(mdGraphvizBlocksMenu.querySelectorAll('.md-gv-snippet-item'));
        const idx = items.indexOf(item);
        if (idx >= 0) setGvSnippetActiveIndex(idx, false);
      });

      mdGraphvizBlocksMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.md-gv-snippet-item');
        if (item && item.dataset.snippet) {
          e.preventDefault();
          e.stopPropagation();
          insertGraphvizSnippet(item.dataset.snippet);
          setGvSnippetActiveIndex(-1, false);
        }
      });

      window.addEventListener('keydown', (e) => {
        if (!mdGraphvizBlocksMenu || mdGraphvizBlocksMenu.style.display !== 'block') return;
        const items = Array.from(mdGraphvizBlocksMenu.querySelectorAll('.md-gv-snippet-item'));
        if (!items.length) return;

        const key = e.key;
        if (key === 'ArrowDown' || key === 'Down') {
          e.preventDefault();
          e.stopPropagation();
          setGvSnippetActiveIndex((activeGvSnippetIndex + 1) % items.length, true);
        } else if (key === 'ArrowUp' || key === 'Up') {
          e.preventDefault();
          e.stopPropagation();
          setGvSnippetActiveIndex((activeGvSnippetIndex - 1 + items.length) % items.length, true);
        } else if (key === 'Home') {
          e.preventDefault();
          e.stopPropagation();
          setGvSnippetActiveIndex(0, true);
        } else if (key === 'End') {
          e.preventDefault();
          e.stopPropagation();
          setGvSnippetActiveIndex(items.length - 1, true);
        } else if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
          e.preventDefault();
          e.stopPropagation();
          const targetIdx = (activeGvSnippetIndex >= 0 && activeGvSnippetIndex < items.length) ? activeGvSnippetIndex : 0;
          items[targetIdx].click();
        } else if (key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          toggleGraphvizSnippetsMenu(false);
        } else if (key === 'Tab') {
          e.preventDefault();
          e.stopPropagation();
          const step = e.shiftKey ? -1 : 1;
          setGvSnippetActiveIndex((activeGvSnippetIndex + step + items.length) % items.length, true);
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 's' || key === 'S')) {
          e.preventDefault();
          e.stopPropagation();
          toggleGraphvizSnippetsMenu(false);
        }
      }, true);
    }

    if (mdGraphvizSettingsBtn && mdGraphvizSettingsMenu) {
      mdGraphvizSettingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleGraphvizSettingsMenu();
      });

      document.addEventListener('click', (e) => {
        if (mdGraphvizSettingsMenu && mdGraphvizSettingsMenu.style.display !== 'none') {
          if (!mdGraphvizSettingsMenu.contains(e.target) && e.target !== mdGraphvizSettingsBtn && !mdGraphvizSettingsBtn.contains(e.target)) {
            toggleGraphvizSettingsMenu(false);
          }
        }
      });
    }

    if (mdGraphvizSettingWrapCheckbox) {
      mdGraphvizSettingWrapCheckbox.addEventListener('change', (e) => {
        setGraphvizLineWrap(e.target.checked);
      });
    }

    if (mdGraphvizSettingVimCheckbox) {
      mdGraphvizSettingVimCheckbox.addEventListener('change', (e) => {
        setGraphvizVimMode(e.target.checked);
      });
    }

    if (mdGraphvizBlockModalClose) {
      mdGraphvizBlockModalClose.addEventListener('click', closeCustomBlockModal);
    }
    if (mdGraphvizBlockCancelBtn) {
      mdGraphvizBlockCancelBtn.addEventListener('click', closeCustomBlockModal);
    }
    if (mdGraphvizBlockSaveBtn) {
      mdGraphvizBlockSaveBtn.addEventListener('click', saveCustomBlockGlobally);
    }
    if (mdGraphvizBlockModal) {
      mdGraphvizBlockModal.addEventListener('click', (e) => {
        if (e.target === mdGraphvizBlockModal) closeCustomBlockModal();
      });
    }

    if (mdGraphvizDotUseBtn) {
      mdGraphvizDotUseBtn.addEventListener('click', () => {
        const text = mdGraphvizLastDot || (mdGraphvizDotEditor ? mdGraphvizDotEditor.getValue() : (mdGraphvizDotOutput ? (mdGraphvizDotOutput.value || mdGraphvizDotOutput.textContent) : ''));
        if (!text || !text.trim() || text.trim().startsWith('//')) {
          setGraphvizError('No compiled DOT code available yet. Click Render first.');
          return;
        }

        const currentSource = getGraphvizEditorValue();
        if (currentSource.includes('<%')) {
          if (!confirm('Replace your ERB template with the compiled DOT code? You will be editing static DOT from now on.')) {
            return;
          }
        }

        setGraphvizEditorValue(text);
        setGraphvizActiveTab('source');
        if (mdGraphvizStatus) {
          mdGraphvizStatus.textContent = 'Switched to editable DOT';
          mdGraphvizStatus.style.color = '#38bdf8';
        }
        renderGraphviz({ silent: true });
        if (mdGraphvizCodeEditor) {
          mdGraphvizCodeEditor.focus();
        } else if (mdGraphvizSource) {
          mdGraphvizSource.focus();
        }
      });
    }
    if (mdGraphvizDotCopyBtn) {
      mdGraphvizDotCopyBtn.addEventListener('click', () => {
        const text = mdGraphvizLastDot || (mdGraphvizDotEditor ? mdGraphvizDotEditor.getValue() : (mdGraphvizDotOutput ? (mdGraphvizDotOutput.value || mdGraphvizDotOutput.textContent) : ''));
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => {
            if (mdGraphvizDotCopyText) {
              const old = mdGraphvizDotCopyText.textContent;
              mdGraphvizDotCopyText.textContent = 'Copied!';
              setTimeout(() => { mdGraphvizDotCopyText.textContent = old; }, 1500);
            }
          }).catch(() => {});
        }
      });
    }
    if (mdGraphvizExisting) {
      mdGraphvizExisting.addEventListener('change', () => {
        loadGraphvizSource(mdGraphvizExisting.value);
      });
    }
    if (mdGraphvizEngine) {
      mdGraphvizEngine.addEventListener('change', () => {
        const currentVal = getGraphvizEditorValue();
        if (currentVal.trim()) {
          renderGraphviz();
        }
      });
    }
    const isDefaultStarterForOtherKind = (src) => {
      const t = (src || '').trim();
      if (!t) return true;
      if (t === MD_D2_TEMPLATES.d2_blank.trim() || t === MD_MERMAID_TEMPLATES.mmd_blank.trim()) return true;
      const curName = (mdGraphvizName && mdGraphvizName.value.trim()) || 'diagram';
      if (t === makeGraphvizDefaultSource(curName).trim()) return true;
      return false;
    };
    if (mdDiagramKindDot) {
      mdDiagramKindDot.addEventListener('click', () => {
        setDiagramKind('dot');
        if (mdGraphvizCurrentMode === 'new' && isDefaultStarterForOtherKind(getGraphvizEditorValue())) {
          const curName = (mdGraphvizName && mdGraphvizName.value.trim()) || 'diagram';
          setGraphvizEditorValue(makeGraphvizDefaultSource(curName));
        }
        if (getGraphvizEditorValue().trim()) renderGraphviz();
      });
    }
    if (mdDiagramKindD2) {
      mdDiagramKindD2.addEventListener('click', () => {
        setDiagramKind('d2');
        if (mdGraphvizCurrentMode === 'new' && isDefaultStarterForOtherKind(getGraphvizEditorValue())) {
          setGraphvizEditorValue(MD_D2_TEMPLATES.d2_blank);
        }
        renderGraphviz();
      });
    }
    if (mdDiagramKindMermaid) {
      mdDiagramKindMermaid.addEventListener('click', () => {
        setDiagramKind('mermaid');
        if (mdGraphvizCurrentMode === 'new' && isDefaultStarterForOtherKind(getGraphvizEditorValue())) {
          setGraphvizEditorValue(MD_MERMAID_TEMPLATES.mmd_blank);
        }
        renderGraphviz();
      });
    }
    try {
      const savedMmdTheme = localStorage.getItem('ctlabs_mermaid_theme');
      if (savedMmdTheme && mdMermaidTheme && MD_MERMAID_THEME_PRESETS[savedMmdTheme]) {
        mdMermaidTheme.value = savedMmdTheme;
      }
      const savedMmdLook = localStorage.getItem('ctlabs_mermaid_look');
      if (savedMmdLook && mdMermaidLook && (savedMmdLook === 'classic' || savedMmdLook === 'handDrawn')) {
        mdMermaidLook.value = savedMmdLook;
      }
    } catch (e) {}
    if (mdMermaidTheme) {
      mdMermaidTheme.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_mermaid_theme', mdMermaidTheme.value); } catch (e) {}
        if (mdDiagramKind === 'mermaid' && getGraphvizEditorValue().trim()) renderGraphviz();
      });
    }
    if (mdMermaidLook) {
      mdMermaidLook.addEventListener('change', () => {
        try { localStorage.setItem('ctlabs_mermaid_look', mdMermaidLook.value); } catch (e) {}
        if (mdDiagramKind === 'mermaid' && getGraphvizEditorValue().trim()) renderGraphviz();
      });
    }
    if (mdMermaidBlocksBtn && mdMermaidBlocksMenu) {
      mdMermaidBlocksBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = mdMermaidBlocksMenu.style.display === 'block';
        mdMermaidBlocksMenu.style.display = isOpen ? 'none' : 'block';
      });
      document.addEventListener('click', (e) => {
        if (mdMermaidBlocksMenu && !mdMermaidBlocksMenu.contains(e.target) && e.target !== mdMermaidBlocksBtn && !mdMermaidBlocksBtn.contains(e.target)) {
          mdMermaidBlocksMenu.style.display = 'none';
        }
      });
      mdMermaidBlocksMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.md-mmd-snippet-item');
        if (!item) return;
        e.stopPropagation();
        const key = item.dataset.snippet;
        const snip = MD_MERMAID_SNIPPETS[key];
        if (snip) insertGraphvizSnippet(snip);
        mdMermaidBlocksMenu.style.display = 'none';
      });
    }
    if (mdD2Layout) {
      mdD2Layout.addEventListener('change', () => {
        if (mdDiagramKind === 'd2' && getGraphvizEditorValue().trim()) renderGraphviz();
      });
    }
    if (mdD2Theme) {
      mdD2Theme.addEventListener('change', () => {
        if (mdDiagramKind === 'd2' && getGraphvizEditorValue().trim()) renderGraphviz();
      });
    }
    if (mdD2BlocksBtn && mdD2BlocksMenu) {
      mdD2BlocksBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = mdD2BlocksMenu.style.display === 'block';
        mdD2BlocksMenu.style.display = isOpen ? 'none' : 'block';
      });
      document.addEventListener('click', (e) => {
        if (mdD2BlocksMenu && !mdD2BlocksMenu.contains(e.target) && e.target !== mdD2BlocksBtn && !mdD2BlocksBtn.contains(e.target)) {
          mdD2BlocksMenu.style.display = 'none';
        }
      });
      mdD2BlocksMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.md-d2-snippet-item');
        if (!item) return;
        e.stopPropagation();
        const key = item.dataset.snippet;
        const snip = MD_D2_SNIPPETS[key];
        if (snip) insertGraphvizSnippet(snip);
        mdD2BlocksMenu.style.display = 'none';
      });
    }

    if (mdD2IconsBtn && mdD2IconsMenu) {
      let d2IconsList = null;
      let d2IconsCategory = 'all';

      const renderD2IconsGrid = () => {
        if (!mdD2IconsGrid) return;
        if (!d2IconsList) {
          mdD2IconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 18px; text-align: center; color: #94a3b8; font-size: 0.8em;">Loading icons...</div>';
          return;
        }
        const q = (mdD2IconsSearch ? mdD2IconsSearch.value.trim().toLowerCase() : '');
        const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
        const filtered = d2IconsList.filter(ic => {
          if (d2IconsCategory !== 'all' && ic.category !== d2IconsCategory) return false;
          if (tokens.length === 0) return true;
          const hay = `${ic.name} ${ic.subcategory} ${ic.category}`.toLowerCase();
          return tokens.every(t => hay.includes(t));
        });
        if (filtered.length === 0) {
          mdD2IconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 18px; text-align: center; color: #94a3b8; font-size: 0.8em;">No matching D2 icons</div>';
          return;
        }
        const slice = filtered.slice(0, 150);
        mdD2IconsGrid.innerHTML = slice.map((ic, idx) => {
          const url = `https://icons.d2lang.com/${ic.path}`;
          const title = `${ic.subcategory} — ${ic.name}`;
          return `<button type="button" class="md-d2-icon-cell" data-idx="${idx}" data-url="${escapeHtmlAttr(url)}" data-name="${escapeHtmlAttr(ic.name)}" data-sub="${escapeHtmlAttr(ic.subcategory)}" title="${escapeHtmlAttr(title)}" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 5px 3px; background: rgba(255,255,255,0.92); border: 1px solid #475569; border-radius: 5px; cursor: pointer; min-width: 0; transition: border-color 0.12s, transform 0.1s;"><img loading="lazy" src="${escapeHtmlAttr(url)}" alt="${escapeHtmlAttr(ic.name)}" style="width: 26px; height: 26px; object-fit: contain; pointer-events: none;" /><span style="font-size: 0.65em; color: #0f172a; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; pointer-events: none;">${escapeHtml(ic.name)}</span></button>`;
        }).join('') + (filtered.length > slice.length ? `<div style="grid-column: 1 / -1; text-align: center; font-size: 0.72em; color: #94a3b8; padding: 4px;">Showing ${slice.length} of ${filtered.length} icons — refine search</div>` : '');
      };

      const ensureD2IconsLoaded = async () => {
        if (d2IconsList) return;
        try {
          const res = await fetch('/recordings/d2/icons', { credentials: 'same-origin' });
          const data = await res.json();
          if (Array.isArray(data)) {
            d2IconsList = data;
            renderD2IconsGrid();
          }
        } catch (err) {
          if (mdD2IconsGrid) {
            mdD2IconsGrid.innerHTML = '<div style="grid-column: 1 / -1; padding: 16px; text-align: center; color: #fca5a5; font-size: 0.8em;">Failed to load icon catalog</div>';
          }
        }
      };

      mdD2IconsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (mdD2BlocksMenu) mdD2BlocksMenu.style.display = 'none';
        const isOpen = mdD2IconsMenu.style.display === 'block';
        mdD2IconsMenu.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) {
          renderD2IconsGrid();
          ensureD2IconsLoaded();
          setTimeout(() => { if (mdD2IconsSearch) mdD2IconsSearch.focus(); }, 20);
        }
      });

      document.addEventListener('click', (e) => {
        if (mdD2IconsMenu && !mdD2IconsMenu.contains(e.target) && e.target !== mdD2IconsBtn && !mdD2IconsBtn.contains(e.target)) {
          mdD2IconsMenu.style.display = 'none';
        }
      });

      if (mdD2IconsSearch) {
        mdD2IconsSearch.addEventListener('input', renderD2IconsGrid);
      }

      if (mdD2IconsCats) {
        mdD2IconsCats.addEventListener('click', (e) => {
          const btn = e.target.closest('.md-d2-icon-cat-btn');
          if (!btn) return;
          e.stopPropagation();
          d2IconsCategory = btn.dataset.cat || 'all';
          mdD2IconsCats.querySelectorAll('.md-d2-icon-cat-btn').forEach(b => {
            const active = (b === btn);
            b.style.background = active ? '#0284c7' : '#0f172a';
            b.style.borderColor = active ? '#38bdf8' : '#475569';
            b.style.color = active ? '#ffffff' : '#cbd5e1';
            b.style.fontWeight = active ? '600' : '400';
          });
          renderD2IconsGrid();
        });
      }

      const insertD2Icon = (cell, urlOnly) => {
        const url = cell.dataset.url || '';
        if (!url) return;
        if (mdGraphvizActiveTab !== 'source') setGraphvizActiveTab('source');

        let snippet = `icon: "${url}"`;
        if (urlOnly) {
          snippet = `"${url}"`;
        } else if (mdGraphvizCodeEditor) {
          const doc = mdGraphvizCodeEditor.getDoc();
          const cur = doc.getCursor();
          const before = (doc.getLine(cur.line) || '').slice(0, cur.ch);
          if (/\bicon\s*:\s*["']?$/i.test(before)) {
            snippet = before.endsWith('"') || before.endsWith("'") ? url : `"${url}"`;
          }
        }

        if (mdGraphvizCodeEditor) {
          mdGraphvizCodeEditor.replaceSelection(snippet, 'end');
          mdGraphvizCodeEditor.focus();
        } else if (mdGraphvizSource) {
          const s = mdGraphvizSource.selectionStart || 0;
          const e = mdGraphvizSource.selectionEnd || 0;
          const v = mdGraphvizSource.value;
          mdGraphvizSource.value = v.slice(0, s) + snippet + v.slice(e);
          mdGraphvizSource.selectionStart = mdGraphvizSource.selectionEnd = s + snippet.length;
          mdGraphvizSource.focus();
        }
        mdD2IconsMenu.style.display = 'none';
      };

      if (mdD2IconsGrid) {
        mdD2IconsGrid.addEventListener('mouseover', (e) => {
          const cell = e.target.closest('.md-d2-icon-cell');
          if (cell && mdD2IconsFooterPreview) {
            mdD2IconsFooterPreview.textContent = `${cell.dataset.sub || ''} — ${cell.dataset.name || ''}`;
          }
        });
        mdD2IconsGrid.addEventListener('click', (e) => {
          const cell = e.target.closest('.md-d2-icon-cell');
          if (!cell) return;
          e.stopPropagation();
          insertD2Icon(cell, false);
        });
        mdD2IconsGrid.addEventListener('contextmenu', (e) => {
          const cell = e.target.closest('.md-d2-icon-cell');
          if (!cell) return;
          e.preventDefault();
          e.stopPropagation();
          insertD2Icon(cell, true);
        });
      }
    }

    if (mdD2AnimateBtn) {
      mdD2AnimateBtn.addEventListener('click', () => {
        const src = (typeof getGraphvizEditorValue === 'function')
          ? getGraphvizEditorValue()
          : (mdGraphvizSource ? mdGraphvizSource.value : '');
        const title = (mdGraphvizName && mdGraphvizName.value.trim()) || 'Whiteboard Explainer';
        const layout = (mdD2Layout && mdD2Layout.value) || 'tala';
        if (window.WhiteboardAnimator && typeof window.WhiteboardAnimator.open === 'function') {
          window.WhiteboardAnimator.open({ title, source: src, config: { layout } });
        }
      });
    }

    if (mdGvEmojiBtn && mdGvEmojiMenu) {
      let gvEmojiCat = 'all';

      const renderGvEmojiGrid = () => {
        if (!mdGvEmojiGrid) return;
        const rawQuery = (mdGvEmojiSearch ? mdGvEmojiSearch.value : '').trim().toLowerCase();
        const cleanQuery = rawQuery.replace(/^[:&]+|[:;]+$/g, '');
        const list = getEmojiList();

        let items = [];
        if (gvEmojiCat === 'recent') {
          items = getRecentEmojis().filter(it => matchesEmojiFilter(it, rawQuery, cleanQuery));
        } else if (gvEmojiCat === 'all') {
          items = list.filter(it => matchesEmojiFilter(it, rawQuery, cleanQuery));
          if (!cleanQuery) items = items.slice(0, 320);
        } else {
          items = list.filter(it => it.cat === gvEmojiCat && matchesEmojiFilter(it, rawQuery, cleanQuery));
        }

        if (items.length === 0) {
          const emptyMsg = (gvEmojiCat === 'recent' && !cleanQuery)
            ? 'No recently used emojis yet.'
            : 'No matching emojis or symbols';
          mdGvEmojiGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 20px; text-align: center; color: #94a3b8; font-size: 0.8em;">${emptyMsg}</div>`;
          return;
        }
        mdGvEmojiGrid.innerHTML = items.map(item => buildEmojiCellHtml(item, 'md-gv-emoji-cell')).join('');
      };

      const selectGvEmojiCat = (cat) => {
        gvEmojiCat = cat || 'all';
        try { localStorage.setItem(LAST_GV_EMOJI_CAT_KEY, gvEmojiCat); } catch (e) {}
        if (mdGvEmojiCats) {
          mdGvEmojiCats.querySelectorAll('.md-gv-emoji-cat-btn').forEach(b => {
            const active = b.dataset.cat === gvEmojiCat;
            b.style.background = active ? '#0284c7' : 'transparent';
            b.style.color = active ? '#ffffff' : '#94a3b8';
            b.style.fontWeight = active ? '600' : '400';
            if (active && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          });
        }
        renderGvEmojiGrid();
      };

      mdGvEmojiBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (mdGraphvizBlocksMenu) mdGraphvizBlocksMenu.style.display = 'none';
        if (mdD2BlocksMenu) mdD2BlocksMenu.style.display = 'none';
        if (mdD2IconsMenu) mdD2IconsMenu.style.display = 'none';
        const isOpen = mdGvEmojiMenu.style.display === 'flex';
        mdGvEmojiMenu.style.display = isOpen ? 'none' : 'flex';
        if (!isOpen) {
          if (ctlabsEmojiList.length === 0) await loadCtlabsEmojis();
          let savedCat = 'all';
          try {
            savedCat = localStorage.getItem(LAST_GV_EMOJI_CAT_KEY) || (getRecentEmojis().length > 0 ? 'recent' : 'all');
          } catch (err) {}
          if (savedCat === 'recent' && getRecentEmojis().length === 0) savedCat = 'all';
          selectGvEmojiCat(savedCat);
          setTimeout(() => { if (mdGvEmojiSearch) mdGvEmojiSearch.focus(); }, 20);
        }
      });

      document.addEventListener('click', (e) => {
        if (mdGvEmojiMenu && !mdGvEmojiMenu.contains(e.target) && e.target !== mdGvEmojiBtn && !mdGvEmojiBtn.contains(e.target)) {
          mdGvEmojiMenu.style.display = 'none';
        }
      });

      if (mdGvEmojiSearch) {
        mdGvEmojiSearch.addEventListener('input', renderGvEmojiGrid);
      }
      if (mdGvEmojiCats) {
        mdGvEmojiCats.addEventListener('click', (e) => {
          const btn = e.target.closest('.md-gv-emoji-cat-btn');
          if (!btn) return;
          e.stopPropagation();
          selectGvEmojiCat(btn.dataset.cat);
        });
      }
      if (mdGvEmojiGrid) {
        mdGvEmojiGrid.addEventListener('mouseover', (e) => {
          const cell = e.target.closest('.md-gv-emoji-cell');
          if (cell && mdGvEmojiFooterPreview) {
            const code = cell.getAttribute('data-code');
            const name = cell.getAttribute('data-name');
            mdGvEmojiFooterPreview.textContent = code ? `:${code}: — ${name}` : name;
          }
        });
        const insertGvEmoji = (cell, forceCode) => {
          const code = cell.getAttribute('data-code') || '';
          const ch = cell.getAttribute('data-char') || '';
          const svg = cell.getAttribute('data-svg') || '';
          const gv = cell.getAttribute('data-gv') || '';
          const entity = cell.getAttribute('data-entity') || '';
          const name = cell.getAttribute('data-name') || '';

          addRecentEmoji({ code, char: ch, svg, gv, entity, name });
          let snippet = gv || ch;
          if (forceCode) {
            snippet = code ? `:${code}:` : (entity || ch);
          }

          if (mdGraphvizActiveTab !== 'source') setGraphvizActiveTab('source');
          if (mdGraphvizCodeEditor) {
            mdGraphvizCodeEditor.replaceSelection(snippet, 'end');
            mdGraphvizCodeEditor.focus();
          } else if (mdGraphvizSource) {
            const s = mdGraphvizSource.selectionStart || 0;
            const en = mdGraphvizSource.selectionEnd || 0;
            const v = mdGraphvizSource.value;
            mdGraphvizSource.value = v.slice(0, s) + snippet + v.slice(en);
            mdGraphvizSource.selectionStart = mdGraphvizSource.selectionEnd = s + snippet.length;
            mdGraphvizSource.focus();
          }
          mdGvEmojiMenu.style.display = 'none';
        };
        mdGvEmojiGrid.addEventListener('click', (e) => {
          const cell = e.target.closest('.md-gv-emoji-cell');
          if (!cell) return;
          e.stopPropagation();
          insertGvEmoji(cell, false);
        });
        mdGvEmojiGrid.addEventListener('contextmenu', (e) => {
          const cell = e.target.closest('.md-gv-emoji-cell');
          if (!cell) return;
          e.preventDefault();
          e.stopPropagation();
          insertGvEmoji(cell, true);
        });
      }
    }
    if (mdGraphvizTemplate) {
      mdGraphvizTemplate.addEventListener('change', () => {
        const key = mdGraphvizTemplate.value;
        if (!key) return;

        if (key.startsWith('lab_')) {
          const mapType = key.replace(/^lab_/, '');
          const currentVal = getGraphvizEditorValue();
          if (currentVal.trim() && !isDefaultGraphvizSource(currentVal)) {
            if (!confirm('Replace current DOT source with live lab map?')) {
              mdGraphvizTemplate.value = '';
              return;
            }
          }
          fetch(`/maps/dot/${encodeURIComponent(mapType)}`)
            .then(r => r.json())
            .then(data => {
              if (data.ok && data.dot) {
                const mapName = data.name || key;
                if (mdGraphvizName && (!mdGraphvizName.value.trim() || mdGraphvizName.value.startsWith('diagram'))) {
                  mdGraphvizName.value = mapName;
                }
                const currentName = (mdGraphvizName && mdGraphvizName.value.trim()) || mapName;
                const templateSource = formatGraphvizDocHeader(currentName) + data.dot;

                setGraphvizEditorValue(templateSource);
                if (!mdGraphvizExisting || !mdGraphvizExisting.value) {
                  setGraphvizEditorMode('new', currentName);
                } else {
                  setGraphvizEditorMode('modified', mdGraphvizName ? mdGraphvizName.value : '');
                }
                mdGraphvizTemplate.value = '';
                renderGraphviz();
              } else {
                alert(data.error || 'Failed to load lab map DOT source.');
                mdGraphvizTemplate.value = '';
              }
            })
            .catch(err => {
              console.error(err);
              alert('Error loading lab map: ' + err.message);
              mdGraphvizTemplate.value = '';
            });
          return;
        }

        if (!MD_GRAPHVIZ_TEMPLATES[key]) return;

        const currentVal = getGraphvizEditorValue();
        if (currentVal.trim() && !isDefaultGraphvizSource(currentVal)) {
          if (!confirm('Replace current DOT source with this template?')) {
            mdGraphvizTemplate.value = '';
            return;
          }
        }

        if (mdGraphvizName && (!mdGraphvizName.value.trim() || mdGraphvizName.value.startsWith('diagram'))) {
          mdGraphvizName.value = key;
        }
        const currentName = (mdGraphvizName && mdGraphvizName.value.trim()) || key;
        const templateSource = formatGraphvizDocHeader(currentName) + MD_GRAPHVIZ_TEMPLATES[key];

        setGraphvizEditorValue(templateSource);
        if (!mdGraphvizExisting || !mdGraphvizExisting.value) {
          setGraphvizEditorMode('new', currentName);
        } else {
          setGraphvizEditorMode('modified', mdGraphvizName ? mdGraphvizName.value : '');
        }
        mdGraphvizTemplate.value = '';
        renderGraphviz();
      });
    }
    if (mdGraphvizName) {
      mdGraphvizName.addEventListener('input', () => {
        let clean = mdGraphvizName.value.replace(/[^a-zA-Z0-9_.-]+/g, '_').substring(0, 60);
        if (clean !== mdGraphvizName.value) {
          const curPos = mdGraphvizName.selectionStart;
          mdGraphvizName.value = clean;
          mdGraphvizName.setSelectionRange(curPos, curPos);
        }
      });
      mdGraphvizName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (mdGraphvizCurrentMode === 'saved') {
            saveAndInsertGraphviz({ saveAsNew: false });
          } else {
            if (mdGraphvizCodeEditor) {
              mdGraphvizCodeEditor.focus();
            } else if (mdGraphvizSource) {
              mdGraphvizSource.focus();
            }
          }
        }
      });
    }
    if (mdGraphvizOpenBtn) {
      mdGraphvizOpenBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (mdGraphvizSettingsMenu) mdGraphvizSettingsMenu.style.display = 'none';
        if (mdGraphvizOpenMenu) {
          const isOpen = mdGraphvizOpenMenu.style.display === 'block';
          mdGraphvizOpenMenu.style.display = isOpen ? 'none' : 'block';
          if (!isOpen) {
            updateGraphvizOpenList();
          }
        }
      });
    }
    document.addEventListener('click', (e) => {
      if (mdGraphvizOpenMenu && mdGraphvizOpenMenu.style.display === 'block') {
        if (!mdGraphvizOpenMenu.contains(e.target) && e.target !== mdGraphvizOpenBtn && !mdGraphvizOpenBtn.contains(e.target)) {
          mdGraphvizOpenMenu.style.display = 'none';
        }
      }
    });
    if (mdGraphvizNewBtn) {
      mdGraphvizNewBtn.addEventListener('click', startNewGraphvizDiagram);
    }
    if (mdGraphvizNewModalCreate) {
      mdGraphvizNewModalCreate.addEventListener('click', createNewDiagramFromModal);
    }
    const dismissNewDiagramModal = () => {
      if (mdGraphvizNewModal) mdGraphvizNewModal.style.display = 'none';
      if (!getGraphvizEditorValue().trim() && (!mdGraphvizExisting || !mdGraphvizExisting.value)) {
        if (mdGraphvizModal) mdGraphvizModal.style.display = 'none';
      }
    };
    if (mdGraphvizNewModalCancel) {
      mdGraphvizNewModalCancel.addEventListener('click', dismissNewDiagramModal);
    }
    if (mdGraphvizNewModalClose) {
      mdGraphvizNewModalClose.addEventListener('click', dismissNewDiagramModal);
    }
    if (mdGraphvizNewNameInput) {
      mdGraphvizNewNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          createNewDiagramFromModal();
        } else if (e.key === 'Escape') {
          dismissNewDiagramModal();
        }
      });
    }
    if (mdGraphvizNewKindDot) {
      mdGraphvizNewKindDot.addEventListener('click', () => setNewDiagramModalKind('dot'));
    }
    if (mdGraphvizNewKindD2) {
      mdGraphvizNewKindD2.addEventListener('click', () => setNewDiagramModalKind('d2'));
    }
    if (mdGraphvizNewKindMermaid) {
      mdGraphvizNewKindMermaid.addEventListener('click', () => setNewDiagramModalKind('mermaid'));
    }
    if (mdGraphvizNewTemplateSelect) {
      mdGraphvizNewTemplateSelect.addEventListener('change', () => {
        if (mdGraphvizNewEngineSelect) {
          mdGraphvizNewEngineSelect.value = MD_GRAPHVIZ_TEMPLATE_ENGINES[mdGraphvizNewTemplateSelect.value] || 'dot';
        }
        updateNewDiagramTemplatePreview();
      });
    }
    if (mdGraphvizNewThemeSelect) {
      mdGraphvizNewThemeSelect.addEventListener('change', updateNewDiagramTemplatePreview);
    }
    if (mdGraphvizNewEngineSelect) {
      mdGraphvizNewEngineSelect.addEventListener('change', updateNewDiagramTemplatePreview);
    }
    if (mdGraphvizNewD2LayoutSelect) {
      mdGraphvizNewD2LayoutSelect.addEventListener('change', updateNewDiagramTemplatePreview);
    }
    if (mdGraphvizNewMermaidLookSelect) {
      mdGraphvizNewMermaidLookSelect.addEventListener('change', updateNewDiagramTemplatePreview);
    }
    if (mdGraphvizEngine) {
      mdGraphvizEngine.addEventListener('change', () => {
        renderGraphviz({ silent: false });
      });
    }
    if (mdGraphvizSaveAsNewBtn) {
      mdGraphvizSaveAsNewBtn.addEventListener('click', saveCurrentDiagramAsNew);
    }
    if (mdGraphvizRenderBtn) {
      mdGraphvizRenderBtn.addEventListener('click', () => renderGraphviz());
    }
    if (mdGraphvizDownloadBtn) {
      mdGraphvizDownloadBtn.addEventListener('click', downloadGraphvizSvg);
    }
    if (mdGraphvizSaveNewBtn) {
      mdGraphvizSaveNewBtn.addEventListener('click', saveCurrentDiagramAsNew);
    }
    if (mdGraphvizInsertBtn) {
      mdGraphvizInsertBtn.addEventListener('click', () => saveAndInsertGraphviz({ saveAsNew: false }));
    }
    if (mdGraphvizModal) {
      mdGraphvizModal.addEventListener('keydown', (e) => {
        if (e.defaultPrevented) return;
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      toggleGraphvizSnippetsMenu();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
          e.preventDefault();
          saveAndInsertGraphviz({ saveAsNew: false, closeAfter: false });
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          renderGraphviz();
        }
      });
    }
    if (mdGraphvizCloseBtn) {
      mdGraphvizCloseBtn.addEventListener('click', () => {
        clearTimeout(mdGraphvizDebounceTimer);
        if (mdGraphvizModal) mdGraphvizModal.style.display = 'none';
      });
    }
    if (mdGraphvizSource) {
      mdGraphvizSource.addEventListener('input', scheduleGraphvizPreview);
      mdGraphvizSource.addEventListener('keydown', handleGraphvizSourceKeydown);
    }

    if (mdGraphvizFontDec) {
      mdGraphvizFontDec.addEventListener('click', () => {
        if (mdGraphvizFontSize > 10) {
          mdGraphvizFontSize -= 1;
          try { localStorage.setItem('ctlabs_graphviz_font_size', mdGraphvizFontSize); } catch (e) {}
          applyGraphvizEditorFont();
        }
      });
    }
    if (mdGraphvizFontInc) {
      mdGraphvizFontInc.addEventListener('click', () => {
        if (mdGraphvizFontSize < 26) {
          mdGraphvizFontSize += 1;
          try { localStorage.setItem('ctlabs_graphviz_font_size', mdGraphvizFontSize); } catch (e) {}
          applyGraphvizEditorFont();
        }
      });
    }
    if (mdGraphvizFontFamily) {
      mdGraphvizFontFamily.addEventListener('change', () => {
        mdGraphvizFont = mdGraphvizFontFamily.value || 'courier';
        try { localStorage.setItem('ctlabs_graphviz_font_family', mdGraphvizFont); } catch (e) {}
        applyGraphvizEditorFont();
      });
    }

    if (mdGraphvizWrapBtn) {
      mdGraphvizWrapBtn.addEventListener('click', () => {
        setGraphvizLineWrap(!mdGraphvizLineWrap);
      });
    }
    if (mdGraphvizVimBtn) {
      mdGraphvizVimBtn.addEventListener('click', () => {
        setGraphvizVimMode(!mdGraphvizVimMode);
      });
    }

    if (mdGraphvizBgWhite) {
      mdGraphvizBgWhite.addEventListener('click', () => setGraphvizPreviewBg('white'));
    }
    if (mdGraphvizBgSlate) {
      mdGraphvizBgSlate.addEventListener('click', () => setGraphvizPreviewBg('slate'));
    }
    if (mdGraphvizBgChecker) {
      mdGraphvizBgChecker.addEventListener('click', () => setGraphvizPreviewBg('checker'));
    }
    if (mdGraphvizBgPicker) {
      mdGraphvizBgPicker.addEventListener('input', (e) => setGraphvizPreviewBg(e.target.value));
    }

    if (mdGraphvizZoomIn) {
      mdGraphvizZoomIn.addEventListener('click', () => zoomGraphvizBy(1.2));
    }
    if (mdGraphvizZoomOut) {
      mdGraphvizZoomOut.addEventListener('click', () => zoomGraphvizBy(1 / 1.2));
    }
    if (mdGraphvizZoomReset) {
      mdGraphvizZoomReset.addEventListener('click', resetGraphvizView);
    }
    if (mdGraphvizZoomFit) {
      mdGraphvizZoomFit.addEventListener('click', fitGraphvizToView);
    }
    if (mdGraphvizLayoutSide) {
      mdGraphvizLayoutSide.addEventListener('click', () => setGraphvizLayout('side'));
    }
    if (mdGraphvizLayoutStack) {
      mdGraphvizLayoutStack.addEventListener('click', () => setGraphvizLayout('stacked'));
    }

    if (mdGraphvizSplitter) {
      let isResizingGraphvizSplit = false;
      let graphvizSplitRaf = null;

      mdGraphvizSplitter.addEventListener('mouseenter', () => {
        if (!isResizingGraphvizSplit) {
          mdGraphvizSplitter.style.background = '#334155';
          if (mdGraphvizSplitterGrip) mdGraphvizSplitterGrip.style.color = '#38bdf8';
        }
      });

      mdGraphvizSplitter.addEventListener('mouseleave', () => {
        if (!isResizingGraphvizSplit) {
          mdGraphvizSplitter.style.background = '#1e293b';
          if (mdGraphvizSplitterGrip) mdGraphvizSplitterGrip.style.color = '#64748b';
        }
      });

      mdGraphvizSplitter.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        isResizingGraphvizSplit = true;
        mdGraphvizSplitter.style.background = '#0284c7';
        if (mdGraphvizSplitterGrip) mdGraphvizSplitterGrip.style.color = '#ffffff';
        document.body.style.userSelect = 'none';
        document.body.style.cursor = mdGraphvizLayout === 'stacked' ? 'row-resize' : 'col-resize';
        if (mdGraphvizSplitter.setPointerCapture) {
          try { mdGraphvizSplitter.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
      });

      mdGraphvizSplitter.addEventListener('pointermove', (e) => {
        if (!isResizingGraphvizSplit || !mdGraphvizSplitContainer) return;
        const rect = mdGraphvizSplitContainer.getBoundingClientRect();
        if (mdGraphvizLayout === 'stacked') {
          if (rect.height <= 0) return;
          const offsetY = e.clientY - rect.top;
          let pct = (offsetY / rect.height) * 100;
          const minPx = 120;
          const minPct = (minPx / rect.height) * 100;
          const clampedMin = Math.max(15, minPct);
          const clampedMax = Math.min(85, 100 - minPct);
          pct = Math.max(clampedMin, Math.min(clampedMax, pct));
          mdGraphvizSplitRow = Math.round(pct * 10) / 10;
          applyGraphvizPaneSizes();
        } else {
          if (rect.width <= 0) return;
          const offsetX = e.clientX - rect.left;
          let pct = (offsetX / rect.width) * 100;
          const minPx = 150;
          const minPct = (minPx / rect.width) * 100;
          const clampedMin = Math.max(15, minPct);
          const clampedMax = Math.min(85, 100 - minPct);
          pct = Math.max(clampedMin, Math.min(clampedMax, pct));
          mdGraphvizSplitCol = Math.round(pct * 10) / 10;
          applyGraphvizPaneSizes();
        }

        if (!graphvizSplitRaf) {
          graphvizSplitRaf = requestAnimationFrame(() => {
            graphvizSplitRaf = null;
            if (mdGraphvizPreviewImg && mdGraphvizPreviewImg.style.display !== 'none') {
              fitGraphvizToView();
            }
          });
        }
      });

      const stopGraphvizSplitResize = (e) => {
        if (!isResizingGraphvizSplit) return;
        isResizingGraphvizSplit = false;
        mdGraphvizSplitter.style.background = '#1e293b';
        if (mdGraphvizSplitterGrip) mdGraphvizSplitterGrip.style.color = '#64748b';
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        if (e && mdGraphvizSplitter.releasePointerCapture && e.pointerId !== undefined) {
          try { mdGraphvizSplitter.releasePointerCapture(e.pointerId); } catch (err) {}
        }
        try {
          if (mdGraphvizLayout === 'stacked') {
            localStorage.setItem('ctlabs_graphviz_split_row', mdGraphvizSplitRow);
          } else {
            localStorage.setItem('ctlabs_graphviz_split_col', mdGraphvizSplitCol);
          }
        } catch (err) {}
        if (mdGraphvizCodeEditor) {
          mdGraphvizCodeEditor.refresh();
        }
        if (mdGraphvizPreviewImg && mdGraphvizPreviewImg.style.display !== 'none') {
          fitGraphvizToView();
        }
      };

      mdGraphvizSplitter.addEventListener('pointerup', stopGraphvizSplitResize);
      mdGraphvizSplitter.addEventListener('pointercancel', stopGraphvizSplitResize);

      mdGraphvizSplitter.addEventListener('dblclick', () => {
        if (mdGraphvizLayout === 'stacked') {
          mdGraphvizSplitRow = 50;
          try { localStorage.setItem('ctlabs_graphviz_split_row', 50); } catch (err) {}
        } else {
          mdGraphvizSplitCol = 50;
          try { localStorage.setItem('ctlabs_graphviz_split_col', 50); } catch (err) {}
        }
        applyGraphvizPaneSizes();
        if (mdGraphvizCodeEditor) {
          mdGraphvizCodeEditor.refresh();
        }
        if (mdGraphvizPreviewImg && mdGraphvizPreviewImg.style.display !== 'none') {
          fitGraphvizToView();
        }
      });
    }

    if (mdGraphvizPreview) {
      mdGraphvizPreview.addEventListener('wheel', (e) => {
        if (!mdGraphvizPreviewImg || mdGraphvizPreviewImg.style.display === 'none') return;
        e.preventDefault();
        zoomGraphvizAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : (1 / 1.12));
      }, { passive: false });

      mdGraphvizPreview.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('button')) return;
        if (!mdGraphvizPreviewImg || mdGraphvizPreviewImg.style.display === 'none') return;
        mdGraphvizDragging = true;
        mdGraphvizDragStart = { x: e.clientX, y: e.clientY, panX: mdGraphvizPanX, panY: mdGraphvizPanY };
        mdGraphvizPreview.style.cursor = 'grabbing';
        if (mdGraphvizPreview.setPointerCapture) {
          try { mdGraphvizPreview.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
      });

      mdGraphvizPreview.addEventListener('pointermove', (e) => {
        if (!mdGraphvizDragging || !mdGraphvizDragStart) return;
        mdGraphvizPanX = mdGraphvizDragStart.panX + (e.clientX - mdGraphvizDragStart.x);
        mdGraphvizPanY = mdGraphvizDragStart.panY + (e.clientY - mdGraphvizDragStart.y);
        applyGraphvizTransform();
      });

      const endGraphvizDrag = (e) => {
        if (!mdGraphvizDragging) return;
        mdGraphvizDragging = false;
        mdGraphvizDragStart = null;
        mdGraphvizPreview.style.cursor = 'grab';
        if (e && mdGraphvizPreview.releasePointerCapture && e.pointerId !== undefined) {
          try { mdGraphvizPreview.releasePointerCapture(e.pointerId); } catch (err) {}
        }
      };
      mdGraphvizPreview.addEventListener('pointerup', endGraphvizDrag);
      mdGraphvizPreview.addEventListener('pointercancel', endGraphvizDrag);
      mdGraphvizPreview.addEventListener('dblclick', (e) => {
        if (e.target.closest('button')) return;
        fitGraphvizToView();
      });
    }
  }

  // --- Git Version History Management ---
  let gitHistoryCurrentScope = { slug: null, path: null };
  let gitHistoryCommits = [];
  let gitHistorySelectedHash = null;
  let gitWorkingTreeChanges = [];

  function openGitHistoryModal(slug, path, focusCommit = false) {
    gitHistoryCurrentScope = {
      slug: (slug && slug.trim()) ? slug.trim() : null,
      path: (path && path.trim()) ? path.trim() : null
    };

    if (gitHistoryScopeBadge) {
      if (gitHistoryCurrentScope.path) {
        gitHistoryScopeBadge.textContent = 'Note: ' + gitHistoryCurrentScope.path.split('/').pop();
      } else if (gitHistoryCurrentScope.slug) {
        gitHistoryScopeBadge.textContent = 'Set: ' + gitHistoryCurrentScope.slug;
      } else {
        gitHistoryScopeBadge.textContent = 'Scope: All';
      }
    }

    if (gitHistoryModal) {
      gitHistoryModal.style.display = 'block';
    }
    if (gitSnapshotMsg) {
      if (focusCommit) {
        const title = getActiveNoteTitle();
        gitSnapshotMsg.value = title ? `Update note '${title}'` : '';
        setTimeout(() => gitSnapshotMsg.focus(), 100);
      } else {
        gitSnapshotMsg.value = '';
      }
    }
    loadGitHistory();
  }

  function promptAndCommitNote() {
    const activeId = getActiveId();
    const activeDataType = getActiveDataType();
    const wk = getActiveWalkthrough();
    if (!activeId || activeDataType !== 'markdown') return;

    // Save content to disk first if dirty
    if (mdIsDirty) {
      saveMarkdownContent(false);
    }

    const fileName = activeId + '.md';
    const filePath = (wk && wk !== 'default') ? (wk + '/' + fileName) : fileName;
    openGitHistoryModal(wk, filePath, true);
  }

  async function loadGitHistory() {
    const listEl = gitHistoryList || document.getElementById('git-history-list');
    const diffEl = gitDiffBody || document.getElementById('git-diff-body');
    const titleEl = gitDiffTitle || document.getElementById('git-diff-title');
    const metaEl = gitDiffMeta || document.getElementById('git-diff-meta');
    const actionsEl = gitDiffActions || document.getElementById('git-diff-actions');
    const workingBadge = gitWorkingTreeBadge || document.getElementById('git-working-tree-badge');

    if (listEl) listEl.innerHTML = '<div style="color: #64748b; font-size: 0.85em; text-align: center; padding: 20px;"><i class="fas fa-spinner fa-spin"></i> Loading revisions...</div>';
    gitHistorySelectedHash = null;
    if (titleEl) titleEl.textContent = 'Select a revision to view diff';
    if (metaEl) metaEl.textContent = '';
    if (actionsEl) actionsEl.style.display = 'none';
    if (workingBadge) workingBadge.style.display = 'none';
    if (diffEl) diffEl.innerHTML = '<span style="color: #64748b;">Select a commit from the list on the left to inspect file changes and unified diffs.</span>';

    try {
      // 1. Check Git Status for uncommitted changes
      let statusData = { clean: true, items: [] };
      try {
        const statusParams = new URLSearchParams();
        if (gitHistoryCurrentScope.slug) statusParams.set('slug', gitHistoryCurrentScope.slug);
        const stRes = await fetch('/recordings/git/status?' + statusParams.toString(), { credentials: 'same-origin' });
        statusData = await stRes.json();
      } catch (e) {}

      const remoteBadge = document.getElementById('git-history-remote-badge');
      if (remoteBadge) {
        if (statusData && statusData.branch) {
          let label = statusData.branch;
          if (statusData.remote_linked && statusData.remote_url) {
            const ahead = statusData.ahead || 0;
            const behind = statusData.behind || 0;
            label += (ahead || behind) ? ` · origin (${ahead}↑ ${behind}↓)` : ' · origin';
          } else {
            label += ' · local';
          }
          remoteBadge.innerHTML = `<i class="fas fa-code-branch"></i> ${escapeHtml(label)}`;
          remoteBadge.style.display = 'inline-flex';
        } else {
          remoteBadge.style.display = 'none';
        }
      }

      gitWorkingTreeChanges = [];
      if (statusData && Array.isArray(statusData.items)) {
        gitWorkingTreeChanges = statusData.items.filter(item => {
          if (!item || !item.file) return false;
          if (gitHistoryCurrentScope.path) {
            return item.file === gitHistoryCurrentScope.path ||
                   item.file.endsWith('/' + gitHistoryCurrentScope.path) ||
                   gitHistoryCurrentScope.path.endsWith('/' + item.file);
          }
          if (gitHistoryCurrentScope.slug && gitHistoryCurrentScope.slug !== 'default') {
            return !item.file.includes('/') || item.file.startsWith(gitHistoryCurrentScope.slug + '/');
          }
          return true;
        });
      }

      if (workingBadge) {
        workingBadge.style.display = (gitWorkingTreeChanges.length > 0) ? 'inline-flex' : 'none';
      }

      // 2. Fetch commits log
      const params = new URLSearchParams();
      if (gitHistoryCurrentScope.slug) params.set('slug', gitHistoryCurrentScope.slug);
      if (gitHistoryCurrentScope.path) params.set('path', gitHistoryCurrentScope.path);
      params.set('limit', '50');

      const res = await fetch('/recordings/git/history?' + params.toString(), { credentials: 'same-origin' });
      const data = await res.json();
      gitHistoryCommits = (data && data.commits) ? data.commits : [];

      renderGitHistoryList();

      // If working tree has uncommitted changes, select it; otherwise select newest commit
      if (gitWorkingTreeChanges.length > 0) {
        await showGitDiff('working');
      } else if (gitHistoryCommits.length > 0) {
        await showGitDiff(gitHistoryCommits[0].hash);
      } else {
        if (listEl) listEl.innerHTML = '<div style="color: #94a3b8; font-size: 0.85em; text-align: center; padding: 20px;">No revisions found yet.</div>';
      }
    } catch (err) {
      console.error('Failed to load git history:', err);
      const msg = (err && err.message) ? err.message : String(err);
      if (listEl) listEl.innerHTML = `<div style="color: #ef4444; font-size: 0.85em; text-align: center; padding: 20px;">Error loading history: ${escapeHtml(msg)}</div>`;
    }
  }

  function formatGitFileDisplay(rawPath) {
    const p = String(rawPath || '').trim();
    const slug = gitHistoryCurrentScope && gitHistoryCurrentScope.slug;
    if (slug && slug !== 'default' && p.startsWith(slug + '/')) {
      return p.slice(slug.length + 1);
    }
    return p;
  }

  function gitStatusBadgeInfo(rawCode) {
    const code = String(rawCode || '').trim();
    if (code === '??') return { label: '??', color: '#38bdf8', title: 'Untracked' };
    if (code.includes('D')) return { label: 'D', color: '#f87171', title: 'Deleted' };
    if (code.includes('A')) return { label: 'A', color: '#10b981', title: 'Added' };
    if (code.includes('R')) return { label: 'R', color: '#a78bfa', title: 'Renamed' };
    if (code.includes('M')) return { label: 'M', color: '#fbbf24', title: 'Modified' };
    return { label: code || '•', color: '#94a3b8', title: code || 'Changed' };
  }

  function buildGitFilesSummaryHtml(entries, maxVisible = 6) {
    const list = Array.isArray(entries) ? entries : [];
    if (list.length === 0) return '';
    const shown = (maxVisible > 0) ? list.slice(0, maxVisible) : list;
    const rows = shown.map((entry) => {
      const fullPath = String(entry.file || entry.path || '').trim();
      const shortPath = formatGitFileDisplay(fullPath);
      const badge = gitStatusBadgeInfo(entry.code || entry.status);
      return `<div title="${escapeHtml(fullPath)}" style="display: flex; align-items: center; gap: 6px; font-family: ui-monospace, monospace; font-size: 0.72em; line-height: 1.35; min-width: 0;">
        <span style="color: ${badge.color}; font-weight: 700; width: 16px; flex-shrink: 0;" title="${escapeHtml(badge.title)}">${escapeHtml(badge.label)}</span>
        <span style="color: #cbd5e1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(shortPath)}</span>
      </div>`;
    }).join('');
    const extra = (maxVisible > 0 && list.length > maxVisible)
      ? `<div style="font-size: 0.7em; color: #64748b; margin-top: 2px;">+ ${list.length - maxVisible} more</div>`
      : '';
    return `<div style="display: flex; flex-direction: column; gap: 2px; margin-top: 5px; padding-top: 5px; border-top: 1px solid rgba(51, 65, 85, 0.55);">${rows}${extra}</div>`;
  }

  function renderGitHistoryList() {
    const listEl = gitHistoryList || document.getElementById('git-history-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    // If there are uncommitted changes, render Working Tree item at top
    if (gitWorkingTreeChanges.length > 0) {
      const isSelected = (gitHistorySelectedHash === 'working');
      const item = document.createElement('div');
      item.className = 'git-commit-card';
      item.dataset.hash = 'working';
      item.style.cssText = `padding: 10px 12px; border-radius: 6px; background: ${isSelected ? '#1e293b' : '#131d31'}; border: 1px solid ${isSelected ? '#f59e0b' : '#78350f'}; cursor: pointer; transition: all 0.15s ease;`;

      item.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <span style="font-size: 0.78em; color: #f59e0b; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">
            <i class="fas fa-pencil-alt"></i> Working Tree
          </span>
          <span style="font-size: 0.72em; color: #fde68a; background: #78350f; padding: 1px 6px; border-radius: 3px;">Uncommitted</span>
        </div>
        <div style="font-size: 0.84em; color: #f8fafc; font-weight: 500; margin-bottom: 2px;">
          Uncommitted changes (${gitWorkingTreeChanges.length} file${gitWorkingTreeChanges.length === 1 ? '' : 's'})
        </div>
        ${buildGitFilesSummaryHtml(gitWorkingTreeChanges, 6)}
      `;

      item.addEventListener('click', () => showGitDiff('working'));
      listEl.appendChild(item);
    }

    gitHistoryCommits.forEach((commit) => {
      const item = document.createElement('div');
      item.className = 'git-commit-card';
      item.dataset.hash = commit.hash;
      const isSelected = (commit.hash === gitHistorySelectedHash);
      item.style.cssText = `padding: 10px 12px; border-radius: 6px; background: ${isSelected ? '#1e293b' : '#131d31'}; border: 1px solid ${isSelected ? '#0284c7' : '#334155'}; cursor: pointer; transition: all 0.15s ease;`;

      const headerRow = document.createElement('div');
      headerRow.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;';

      const hashSpan = document.createElement('span');
      hashSpan.style.cssText = 'font-family: ui-monospace, monospace; font-size: 0.78em; color: #38bdf8; font-weight: 700;';
      hashSpan.textContent = commit.short_hash || commit.hash.substring(0, 7);

      const dateSpan = document.createElement('span');
      dateSpan.style.cssText = 'font-size: 0.72em; color: #94a3b8;';
      dateSpan.textContent = (commit.date || '').substring(0, 19);

      headerRow.appendChild(hashSpan);
      headerRow.appendChild(dateSpan);

      const msgDiv = document.createElement('div');
      msgDiv.style.cssText = 'font-size: 0.84em; color: #f8fafc; font-weight: 500; margin-bottom: 6px; word-break: break-word; line-height: 1.35;';
      msgDiv.textContent = commit.message || 'Commit ' + (commit.short_hash || '');

      const footerRow = document.createElement('div');
      footerRow.style.cssText = 'display: flex; justify-content: space-between; align-items: center; font-size: 0.72em; color: #64748b;';

      const authorSpan = document.createElement('span');
      authorSpan.textContent = commit.author || 'ctlabs';

      const countSpan = document.createElement('span');
      const fileCount = Array.isArray(commit.files) ? commit.files.length : 0;
      countSpan.textContent = fileCount + ' file' + (fileCount === 1 ? '' : 's');

      footerRow.appendChild(authorSpan);
      footerRow.appendChild(countSpan);

      item.appendChild(headerRow);
      item.appendChild(msgDiv);
      item.appendChild(footerRow);
      if (fileCount > 0) {
        const filesWrap = document.createElement('div');
        filesWrap.innerHTML = buildGitFilesSummaryHtml(commit.files, 6);
        if (filesWrap.firstElementChild) item.appendChild(filesWrap.firstElementChild);
      }

      item.addEventListener('click', () => {
        showGitDiff(commit.hash);
      });

      listEl.appendChild(item);
    });
  }

  async function showGitDiff(hash) {
    gitHistorySelectedHash = hash;
    const listEl = gitHistoryList || document.getElementById('git-history-list');
    const diffEl = gitDiffBody || document.getElementById('git-diff-body');
    const titleEl = gitDiffTitle || document.getElementById('git-diff-title');
    const metaEl = gitDiffMeta || document.getElementById('git-diff-meta');
    const actionsEl = gitDiffActions || document.getElementById('git-diff-actions');
    const restoreBtn = gitRestoreBtn || document.getElementById('git-restore-btn');
    const discardBtn = gitDiscardBtn || document.getElementById('git-discard-btn');

    if (listEl) {
      listEl.querySelectorAll('.git-commit-card').forEach(c => {
        const isSel = (c.dataset.hash === hash);
        if (c.dataset.hash === 'working') {
          c.style.background = isSel ? '#1e293b' : '#131d31';
          c.style.borderColor = isSel ? '#f59e0b' : '#78350f';
        } else {
          c.style.background = isSel ? '#1e293b' : '#131d31';
          c.style.borderColor = isSel ? '#0284c7' : '#334155';
        }
      });
    }

    if (diffEl) diffEl.innerHTML = '<span style="color: #64748b;"><i class="fas fa-spinner fa-spin"></i> Loading diff...</span>';
    if (actionsEl) actionsEl.style.display = 'inline-flex';

    if (hash === 'working') {
      if (titleEl) titleEl.textContent = 'Uncommitted Changes (Working Tree vs HEAD)';
      if (metaEl) metaEl.textContent = `${gitWorkingTreeChanges.length} modified file${gitWorkingTreeChanges.length === 1 ? '' : 's'}`;
      if (restoreBtn) restoreBtn.style.display = 'none';
      if (discardBtn) discardBtn.style.display = 'inline-flex';

      try {
        const params = new URLSearchParams();
        if (gitHistoryCurrentScope.slug) params.set('slug', gitHistoryCurrentScope.slug);
        if (gitHistoryCurrentScope.path) params.set('path', gitHistoryCurrentScope.path);

        const res = await fetch('/recordings/git/diff/working?' + params.toString(), { credentials: 'same-origin' });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || 'Failed to inspect working tree diff');

        const diffText = (data.diff && data.diff.trim()) ? data.diff : (data.stat && data.stat.trim() ? data.stat : '');
        const filesSummary = gitWorkingTreeChanges.length > 0
          ? `<div style="margin-bottom: 10px; padding: 8px 10px; background: #131d31; border: 1px solid #334155; border-radius: 6px;"><div style="font-size: 0.75em; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em;">Changed Files (${gitWorkingTreeChanges.length})</div>${buildGitFilesSummaryHtml(gitWorkingTreeChanges, 0)}</div>`
          : '';
        if (!diffText) {
          if (diffEl) diffEl.innerHTML = filesSummary || '<span style="color: #10b981;"><i class="fas fa-check-circle"></i> Working tree is clean. No uncommitted modifications.</span>';
        } else {
          if (diffEl) diffEl.innerHTML = filesSummary + formatGitDiff(diffText);
        }
      } catch (err) {
        console.error('Failed to load working tree diff:', err);
        const msg = (err && err.message) ? err.message : String(err);
        if (diffEl) diffEl.innerHTML = `<span style="color: #ef4444;">Error loading working tree diff: ${escapeHtml(msg)}</span>`;
      }
      return;
    }

    const commit = gitHistoryCommits.find(c => c.hash === hash || (c.short_hash && c.short_hash === hash));
    if (titleEl) titleEl.textContent = commit ? (commit.message || ('Revision ' + hash.substring(0, 7))) : ('Revision ' + hash.substring(0, 7));
    if (metaEl) {
      metaEl.textContent = commit
        ? `Commit ${commit.short_hash || commit.hash.substring(0, 7)} by ${commit.author || 'ctlabs'} on ${commit.date || ''}`
        : '';
    }
    if (restoreBtn) restoreBtn.style.display = 'inline-flex';
    if (discardBtn) discardBtn.style.display = 'none';

    try {
      const diffParams = new URLSearchParams();
      if (gitHistoryCurrentScope.slug) diffParams.set('slug', gitHistoryCurrentScope.slug);
      if (gitHistoryCurrentScope.path) diffParams.set('path', gitHistoryCurrentScope.path);
      const qs = diffParams.toString();
      const res = await fetch('/recordings/git/diff/' + encodeURIComponent(hash) + (qs ? '?' + qs : ''), { credentials: 'same-origin' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to load diff');

      const diffText = (data.diff && data.diff.trim()) ? data.diff : (data.stat && data.stat.trim() ? data.stat : '');
      const commitFiles = (commit && Array.isArray(commit.files)) ? commit.files : [];
      const filesSummary = commitFiles.length > 0
        ? `<div style="margin-bottom: 10px; padding: 8px 10px; background: #131d31; border: 1px solid #334155; border-radius: 6px;"><div style="font-size: 0.75em; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em;">Changed Files (${commitFiles.length})</div>${buildGitFilesSummaryHtml(commitFiles, 0)}</div>`
        : '';
      if (!diffText) {
        if (diffEl) diffEl.innerHTML = filesSummary || '<span style="color: #64748b;">(No text changes in this commit)</span>';
      } else {
        if (diffEl) diffEl.innerHTML = filesSummary + formatGitDiff(diffText);
      }
    } catch (err) {
      console.error('Failed to load diff:', err);
      const msg = (err && err.message) ? err.message : String(err);
      if (diffEl) diffEl.innerHTML = `<span style="color: #ef4444;">Error loading diff: ${escapeHtml(msg)}</span>`;
    }
  }

  function formatGitDiff(diffText) {
    if (!diffText) return '';
    const lines = diffText.split('\n');
    return lines.map(line => {
      let bg = 'transparent';
      let fg = '#cbd5e1';
      let weight = '400';

      if (line.startsWith('+++') || line.startsWith('---')) {
        fg = '#94a3b8';
        weight = '600';
      } else if (line.startsWith('+')) {
        bg = 'rgba(16, 185, 129, 0.2)';
        fg = '#86efac';
      } else if (line.startsWith('-')) {
        bg = 'rgba(239, 68, 68, 0.2)';
        fg = '#fca5a5';
      } else if (line.startsWith('@@')) {
        bg = 'rgba(56, 189, 248, 0.12)';
        fg = '#38bdf8';
        weight = '600';
      } else if (line.startsWith('diff --git') || line.startsWith('index ')) {
        fg = '#64748b';
        weight = '600';
      } else if (line.startsWith('commit ')) {
        fg = '#38bdf8';
        weight = '600';
      } else if (line.startsWith('Author:') || line.startsWith('Date:')) {
        fg = '#94a3b8';
      }

      const escaped = escapeHtml(line);
      const text = escaped.length > 0 ? escaped : '&nbsp;';
      return `<div style="background: ${bg}; color: ${fg}; font-weight: ${weight}; padding: 0 4px; border-radius: 2px; min-height: 1.45em; margin: 0; box-sizing: border-box;">${text}</div>`;
    }).join('');
  }

  async function createGitSnapshot() {
    let msg = (gitSnapshotMsg && gitSnapshotMsg.value.trim()) || '';
    if (!msg) {
      const title = getActiveNoteTitle();
      msg = title ? `Update note '${title}'` : `Update note (${new Date().toLocaleString()})`;
    }

    // Save note to disk first if dirty
    if (mdIsDirty) {
      saveMarkdownContent(false);
    }

    if (gitSnapshotBtn) {
      gitSnapshotBtn.disabled = true;
      gitSnapshotBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Committing...';
    }

    try {
      const fd = new FormData();
      fd.append('message', msg);
      if (gitHistoryCurrentScope.slug) fd.append('slug', gitHistoryCurrentScope.slug);
      if (gitHistoryCurrentScope.path) fd.append('path', gitHistoryCurrentScope.path);

      const res = await fetch('/recordings/git/commit', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to commit changes');

      if (gitSnapshotMsg) gitSnapshotMsg.value = '';
      loadGitHistory();
    } catch (err) {
      alert('Git Commit failed: ' + err.message);
    } finally {
      if (gitSnapshotBtn) {
        gitSnapshotBtn.disabled = false;
        gitSnapshotBtn.innerHTML = '<i class="fas fa-code-branch"></i> Commit Changes';
      }
    }
  }

  async function discardWorkingTreeChanges() {
    if (!gitHistoryCurrentScope.path && !gitHistoryCurrentScope.slug) {
      alert('Select a walkthrough set or specific note to discard uncommitted changes.');
      return;
    }
    const targetDesc = gitHistoryCurrentScope.path
      ? `file "${gitHistoryCurrentScope.path}"`
      : `all modified files in walkthrough set "${gitHistoryCurrentScope.slug}"`;
    if (!confirm(`Discard uncommitted changes to ${targetDesc}?\n\nThis will revert to the last committed version.`)) {
      return;
    }

    try {
      const fd = new FormData();
      if (gitHistoryCurrentScope.path) fd.append('path', gitHistoryCurrentScope.path);
      if (gitHistoryCurrentScope.slug) fd.append('slug', gitHistoryCurrentScope.slug);

      const res = await fetch('/recordings/git/discard', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to discard changes');

      const activeId = getActiveId();
      if (activeId) {
        delete mdCache[activeId];
        loadMarkdownContent(activeId);
      }
      loadGitHistory();
    } catch (err) {
      alert('Failed to discard changes: ' + err.message);
    }
  }

  async function restoreGitVersion(hashToRestore) {
    const hash = hashToRestore || gitHistorySelectedHash;
    if (!hash || hash === 'working') {
      alert('Select a committed revision from the list to restore.');
      return;
    }

    const short = hash.substring(0, 7);
    const targetLabel = gitHistoryCurrentScope.path ? `file "${gitHistoryCurrentScope.path}"` : (gitHistoryCurrentScope.slug ? `set "${gitHistoryCurrentScope.slug}"` : 'repository');

    if (!confirm(`Restore ${targetLabel} to revision ${short}?\n\nThis will check out the contents from ${short} and commit the restoration.`)) {
      return;
    }

    try {
      const fd = new FormData();
      fd.append('hash', hash);
      if (gitHistoryCurrentScope.path) fd.append('path', gitHistoryCurrentScope.path);
      if (gitHistoryCurrentScope.slug) fd.append('slug', gitHistoryCurrentScope.slug);

      const res = await fetch('/recordings/git/restore', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin'
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to restore version');

      alert(`Restored successfully from ${short}!`);
      const activeId = getActiveId();
      if (activeId) {
        delete mdCache[activeId];
        loadMarkdownContent(activeId);
      }
      loadGitHistory();
    } catch (err) {
      alert('Restore failed: ' + err.message);
    }
  }

  function setupGitHistory() {
    if (gitHistoryBtn) {
      gitHistoryBtn.addEventListener('click', () => {
        openGitHistoryModal(getActiveWalkthrough());
      });
    }

    if (mdGitHistoryBtn) {
      mdGitHistoryBtn.addEventListener('click', () => {
        const wk = getActiveWalkthrough();
        const activeId = getActiveId();
        const fileName = (getActiveDataType() === 'markdown' && activeId) ? (activeId + '.md') : null;
        const filePath = (fileName && wk && wk !== 'default') ? (wk + '/' + fileName) : fileName;
        openGitHistoryModal(wk, filePath);
      });
    }

    if (mdSaveBtn) {
      mdSaveBtn.addEventListener('click', () => {
        saveMarkdownContent(false);
      });
    }

    if (mdGitCommitBtn) {
      mdGitCommitBtn.addEventListener('click', () => {
        promptAndCommitNote();
      });
    }

    if (gitSnapshotBtn) {
      gitSnapshotBtn.onclick = createGitSnapshot;
    }
  }

  // --- Git Dropdown Menu (Commit & History) ---
  function setupGitMenu() {
    if (mdGitBtn && mdGitMenu) {
      mdGitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = mdGitMenu.style.display !== 'none';
        mdGitMenu.style.display = isOpen ? 'none' : 'block';
        mdGitBtn.style.background = isOpen ? '#1e293b' : '#334155';
        mdGitBtn.style.borderColor = isOpen ? '#475569' : '#10b981';
        if (!isOpen && mdSnippetsMenu && mdSnippetsMenu.style.display !== 'none') {
          toggleMdSnippetsMenu(false);
        }
      });

      document.addEventListener('click', (e) => {
        if (mdGitMenu.style.display !== 'none') {
          if (!mdGitMenu.contains(e.target) && e.target !== mdGitBtn && !mdGitBtn.contains(e.target)) {
            mdGitMenu.style.display = 'none';
            mdGitBtn.style.background = '#1e293b';
            mdGitBtn.style.borderColor = '#475569';
          }
        }
      });
    }

    if (mdGitCommitBtn) {
      mdGitCommitBtn.addEventListener('click', () => {
        if (mdGitMenu) mdGitMenu.style.display = 'none';
        if (mdGitBtn) {
          mdGitBtn.style.background = '#1e293b';
          mdGitBtn.style.borderColor = '#475569';
        }
      });
    }

    if (mdGitHistoryBtn) {
      mdGitHistoryBtn.addEventListener('click', () => {
        if (mdGitMenu) mdGitMenu.style.display = 'none';
        if (mdGitBtn) {
          mdGitBtn.style.background = '#1e293b';
          mdGitBtn.style.borderColor = '#475569';
        }
      });
    }
  }

  // --- Settings Menu & Auto-save Interval ---
  function setupSettingsMenu() {
    if (mdSettingsBtn && mdSettingsMenu) {
      mdSettingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = mdSettingsMenu.style.display !== 'none';
        mdSettingsMenu.style.display = isOpen ? 'none' : 'block';
        mdSettingsBtn.style.background = isOpen ? '#1e293b' : '#334155';
        mdSettingsBtn.style.borderColor = isOpen ? '#475569' : '#38bdf8';
        if (!isOpen && mdSnippetsMenu && mdSnippetsMenu.style.display !== 'none') {
          toggleMdSnippetsMenu(false);
        }
      });

      document.addEventListener('click', (e) => {
        if (mdSettingsMenu.style.display !== 'none') {
          if (!mdSettingsMenu.contains(e.target) && e.target !== mdSettingsBtn && !mdSettingsBtn.contains(e.target)) {
            mdSettingsMenu.style.display = 'none';
            mdSettingsBtn.style.background = '#1e293b';
            mdSettingsBtn.style.borderColor = '#475569';
          }
        }
      });
    }

    if (mdSettingSplitCheckbox) {
      mdSettingSplitCheckbox.addEventListener('change', () => {
        mdSplitMode = mdSettingSplitCheckbox.checked;
        try {
          localStorage.setItem('ctlabs_md_split_mode', mdSplitMode ? 'true' : 'false');
        } catch (e) {}
        updateMdSplitModeUI();
        if (currentMdMode === 'edit' || currentMdMode === 'split') {
          setMdMode(mdSplitMode ? 'split' : 'edit');
        }
      });
    }

    if (mdSettingWrapCheckbox) {
      mdSettingWrapCheckbox.addEventListener('change', () => {
        mdWrapCode = mdSettingWrapCheckbox.checked;
        try {
          localStorage.setItem('ctlabs_md_wrap_code', mdWrapCode ? 'true' : 'false');
        } catch (e) {}
        updateMdWrapCodeUI();
      });
    }

    if (mdSettingVimCheckbox) {
      mdSettingVimCheckbox.addEventListener('change', () => {
        mdVimMode = mdSettingVimCheckbox.checked;
        try {
          localStorage.setItem('ctlabs_md_vim_mode', mdVimMode ? 'true' : 'false');
        } catch (e) {}
        updateMdVimModeUI();
      });
    }

    if (mdSettingAutosaveSelect) {
      mdSettingAutosaveSelect.addEventListener('change', () => {
        const val = parseInt(mdSettingAutosaveSelect.value, 10);
        mdAutoSaveInterval = isNaN(val) ? 5000 : Math.max(0, val);
        try {
          localStorage.setItem('ctlabs_md_autosave_interval', String(mdAutoSaveInterval));
        } catch (e) {}
        updateMdAutosaveUI();

        // If autosave was turned off, clear any active timer
        if (mdAutoSaveInterval === 0) {
          clearTimeout(mdAutoSaveTimer);
        }
      });
    }

    updateMdSettingsUI();
  }

  function setupSnippetsMenu() {
    if (mdSnippetsBtn) {
      mdSnippetsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMdSnippetsMenu();
      });
    }

    if (mdSnippetsMenu) {
      const items = Array.from(mdSnippetsMenu.querySelectorAll('.md-snippet-item'));
      items.forEach((item, index) => {
        item.addEventListener('mouseenter', () => {
          setSnippetActiveIndex(index, false);
        });

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const snippetKey = item.getAttribute('data-snippet');
          insertMarkdownSnippet(snippetKey);
        });
      });
    }

    // Capture-phase keydown listener for snippets menu keyboard navigation
    window.addEventListener('keydown', (e) => {
      if (!mdSnippetsMenu || mdSnippetsMenu.style.display === 'none') return;

      const items = Array.from(mdSnippetsMenu.querySelectorAll('.md-snippet-item'));
      if (!items.length) return;

      const key = e.key;

      if (key === 'ArrowDown' || key === 'Down') {
        e.preventDefault();
        e.stopPropagation();
        const nextIdx = (activeSnippetIndex + 1) % items.length;
        setSnippetActiveIndex(nextIdx, true);
      } else if (key === 'ArrowUp' || key === 'Up') {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = (activeSnippetIndex - 1 + items.length) % items.length;
        setSnippetActiveIndex(prevIdx, true);
      } else if (key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        setSnippetActiveIndex(0, true);
      } else if (key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        setSnippetActiveIndex(items.length - 1, true);
      } else if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
        e.preventDefault();
        e.stopPropagation();
        const targetIdx = (activeSnippetIndex >= 0 && activeSnippetIndex < items.length) ? activeSnippetIndex : 0;
        items[targetIdx].click();
      } else if (key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        toggleMdSnippetsMenu(false);
      } else if (key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        const step = e.shiftKey ? -1 : 1;
        const nextIdx = (activeSnippetIndex + step + items.length) % items.length;
        setSnippetActiveIndex(nextIdx, true);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 's' || key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        toggleMdSnippetsMenu(false);
      }
    }, true);

    document.addEventListener('click', (e) => {
      if (mdSnippetsMenu && mdSnippetsMenu.style.display !== 'none') {
        if (!mdSnippetsMenu.contains(e.target) && e.target !== mdSnippetsBtn && !mdSnippetsBtn.contains(e.target)) {
          toggleMdSnippetsMenu(false);
        }
      }
    });
  }

  // --- Initial Setup on DOMContentLoaded ---
  let mdInitialized = false;
  function initMarkdownEditor() {
    if (mdInitialized) return;
    mdInitialized = true;
    setupSettingsMenu();
    setupGitMenu();
    setupEmojiPicker();
    setupSnippetsMenu();
    setupGraphvizEditor();
    setupGitHistory();

    if (mdTabPreview) mdTabPreview.addEventListener('click', () => setMdMode('preview'));
    if (mdTabEdit) mdTabEdit.addEventListener('click', () => setMdMode(mdSplitMode ? 'split' : 'edit'));
    if (mdTabSplit) mdTabSplit.addEventListener('click', () => setMdMode('split'));

    if (mdInsertImgBtn && mdImgFileInput) {
      mdInsertImgBtn.addEventListener('click', () => {
        if (window.activeDataType === 'flashcards' && window.flashcardsApp && typeof window.flashcardsApp.triggerFileImport === 'function') {
          window.flashcardsApp.triggerFileImport();
          return;
        }
        mdImgFileInput.click();
      });

      mdImgFileInput.addEventListener('change', () => {
        const files = Array.from(mdImgFileInput.files || []);
        if (files.length === 0) return;

        if (files.length === 1 && (
          (files[0].type && files[0].type.startsWith('image/')) ||
          (/\.(png|jpe?g|gif|svg|webp)$/i.test(files[0].name || ''))
        )) {
          const cm = getMdEditor();
          uploadAndInsertImage(files[0], cm ? cm.getCursor() : null);
        } else if (typeof window.uploadImportFiles === 'function') {
          window.uploadImportFiles(files);
        }
        mdImgFileInput.value = '';
      });
    }

    // Textarea Tab Indentation & Shortcuts Fallback
    if (mdTextarea) {
      mdTextarea.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const start = mdTextarea.selectionStart;
          const end = mdTextarea.selectionEnd;
          mdTextarea.value = mdTextarea.value.substring(0, start) + '  ' + mdTextarea.value.substring(end);
          mdTextarea.selectionStart = mdTextarea.selectionEnd = start + 2;
          onMarkdownContentChanged();
        } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          saveMarkdownContent(false);
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          toggleMdSnippetsMenu();
        } else if ((e.ctrlKey || e.metaKey) && (e.key === 'e' || e.key === 'E')) {
          e.preventDefault();
          toggleMdEmojiMenu();
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'G' || e.key === 'g')) {
          e.preventDefault();
          openGraphvizModal();
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
          e.preventDefault();
          promptAndCommitNote();
        }
      });

      mdTextarea.addEventListener('input', () => {
        onMarkdownContentChanged();
      });

      function syncTextareaCursor() {
        const text = mdTextarea.value.substring(0, mdTextarea.selectionStart);
        const lines = text.split('\n');
        const line = lines.length - 1;
        const ch = lines[line].length;
        updateCursorPos(line, ch);
      }
      mdTextarea.addEventListener('keyup', syncTextareaCursor);
      mdTextarea.addEventListener('click', syncTextareaCursor);

      mdTextarea.addEventListener('paste', (e) => {
        const clipboard = e.clipboardData || window.clipboardData;
        if (!clipboard) return;

        if (clipboard.items) {
          for (let i = 0; i < clipboard.items.length; i++) {
            const item = clipboard.items[i];
            if (item.kind === 'file' && item.type.startsWith('image/')) {
              e.preventDefault();
              const file = item.getAsFile();
              if (file) uploadAndInsertImage(file, { index: mdTextarea.selectionStart });
              return;
            }
          }
        }

        const text = clipboard.getData('text/plain');
        if (text) {
          const trimmed = text.trim();
          const start = mdTextarea.selectionStart;
          const end = mdTextarea.selectionEnd;
          const hasSelection = (typeof start === 'number' && typeof end === 'number' && start !== end);
          const isUrl = /^https?:\/\/\S+$/i.test(trimmed) || /^images\/\S+$/i.test(trimmed) || /^#\S+$/i.test(trimmed);
          const isLinkOrImg = /^!?\[.*\]\(.*\)$/.test(trimmed);

          if (hasSelection && isUrl) {
            e.preventDefault();
            const selectedText = mdTextarea.value.substring(start, end);
            const replacement = `[${selectedText}](${trimmed})`;
            mdTextarea.value = mdTextarea.value.substring(0, start) + replacement + mdTextarea.value.substring(end);
            mdTextarea.selectionStart = mdTextarea.selectionEnd = start + replacement.length;
            onMarkdownContentChanged();
            saveMarkdownContent(false);
            return;
          }

          if ((isUrl || isLinkOrImg) && !trimmed.includes('\n') && (text.startsWith('\n') || text.endsWith('\n') || text.startsWith('\r') || text.endsWith('\r') || text !== trimmed)) {
            e.preventDefault();
            const replaceStart = (typeof start === 'number') ? start : mdTextarea.value.length;
            const replaceEnd = (typeof end === 'number') ? end : replaceStart;
            mdTextarea.value = mdTextarea.value.substring(0, replaceStart) + trimmed + mdTextarea.value.substring(replaceEnd);
            mdTextarea.selectionStart = mdTextarea.selectionEnd = replaceStart + trimmed.length;
            onMarkdownContentChanged();
            saveMarkdownContent(false);
            return;
          }
        }
      });
    }

    // Drag & Drop onto Markdown Container
    if (mdContainer) {
      mdContainer.addEventListener('dragover', (e) => {
        if (window.draggedItem) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      });

      mdContainer.addEventListener('drop', (e) => {
        if (window.draggedItem || e._ctlabsHandled) return;
        e.preventDefault();
        const files = getDroppedFiles(e.dataTransfer);
        if (files.length === 0) return;

        const isSingleImg = files.length === 1 && (
          (files[0].type && files[0].type.startsWith('image/')) ||
          (/\.(png|jpe?g|gif|svg|webp)$/i.test(files[0].name || ''))
        );

        if (isSingleImg) {
          const cm = getMdEditor();
          uploadAndInsertImage(files[0], cm ? cm.getCursor() : null);
        } else if (typeof window.uploadImportFiles === 'function') {
          window.uploadImportFiles(files);
        }
      });
    }

    // Step link click delegation in preview pane
    if (mdPreviewPane) {
      mdPreviewPane.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!link) return;
        const id = stepIdFromHref(link.getAttribute('href'));
        if (!id) return;
        const target = document.querySelector(`.rec-item[data-id="${CSS.escape(id)}"]`);
        if (!target) return;
        e.preventDefault();
        if (typeof window.selectRecording === 'function') {
          window.selectRecording(target, true);
        } else {
          target.click();
        }
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    }
    // Global Ctrl+S shortcut handler when editing markdown
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
        const activeDataType = getActiveDataType();
        if (activeDataType === 'markdown' && (currentMdMode === 'edit' || currentMdMode === 'split')) {
          e.preventDefault();
          toggleMdSnippetsMenu();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        const activeDataType = getActiveDataType();
        if (activeDataType === 'markdown' && (currentMdMode === 'edit' || currentMdMode === 'split')) {
          e.preventDefault();
          saveMarkdownContent(false);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMarkdownEditor);
  } else {
    initMarkdownEditor();
  }

  // --- Expose Public Interface ---
  window.MarkdownEditor = {
    init: initMarkdownEditor,
    getEditor: getMdEditor,
    setMode: setMdMode,
    getMode: () => currentMdMode,
    enterEditMode: () => {
      setMdMode(mdSplitMode ? 'split' : 'edit');
    },
    getSplitMode: () => mdSplitMode,
    setSplitMode: (val) => {
      mdSplitMode = !!val;
      try {
        localStorage.setItem('ctlabs_md_split_mode', mdSplitMode ? 'true' : 'false');
      } catch (e) {}
      updateMdSplitModeUI();
      if (currentMdMode === 'edit' || currentMdMode === 'split') {
        setMdMode(mdSplitMode ? 'split' : 'edit');
      }
    },
    loadContent: loadMarkdownContent,
    saveContent: saveMarkdownContent,
    commitNote: promptAndCommitNote,
    isDirty: () => mdIsDirty,
    renderPreview: renderMarkdownPreview,
    insertBlock: insertMarkdownBlock,
    insertInline: insertMarkdownInline,
    uploadImage: uploadAndInsertImage,
    openGraphviz: openGraphvizModal,
    initGraphvizEditor: initGraphvizCodeEditor,
    saveGraphviz: saveAndInsertGraphviz,
    openGitHistory: openGitHistoryModal,
    loadGitHistory: loadGitHistory,
    showGitDiff: showGitDiff,
    createSnapshot: createGitSnapshot,
    restoreVersion: restoreGitVersion,
    discardChanges: discardWorkingTreeChanges,
    getAutoSaveInterval: () => mdAutoSaveInterval,
    setAutoSaveInterval: (ms) => {
      mdAutoSaveInterval = ms;
      updateMdAutosaveUI();
    },
    toggleEmoji: toggleMdEmojiMenu,
    toggleSnippets: toggleMdSnippetsMenu,
    insertSnippet: insertMarkdownSnippet,
    setActiveSnippet: setSnippetActiveIndex,
    focusEditor: focusMdEditor,
    snippets: MD_SNIPPETS,
    get emojis() { return getEmojiList(); },
    replaceEmojiShortcodes: replaceEmojiShortcodes,
    renameNote: renameNote
  };

  window.addEventListener('beforeunload', () => {
    const activeId = getActiveId();
    const activeDataType = getActiveDataType();
    if (mdIsDirty && activeId && activeDataType === 'markdown') {
      try {
        const content = mdCodeEditor ? mdCodeEditor.getValue() : (mdTextarea ? mdTextarea.value : '');
        const blob = new Blob([JSON.stringify({ content: content })], { type: 'application/json' });
        navigator.sendBeacon('/recordings/' + encodeURIComponent(activeId) + '/content', blob);
      } catch (e) {}
    }
  });

  // Global helpers for legacy and external calls
  window.getMdEditor = getMdEditor;
  window.setMdMode = setMdMode;
  window.loadMarkdownContent = loadMarkdownContent;
  window.saveMarkdownContent = saveMarkdownContent;
  window.insertMarkdownBlock = insertMarkdownBlock;
  window.insertMarkdownInline = insertMarkdownInline;
  window.uploadAndInsertImage = uploadAndInsertImage;
  window.openGraphvizModal = openGraphvizModal;
  window.downloadGraphvizSvg = downloadGraphvizSvg;
  window.saveAndInsertGraphviz = saveAndInsertGraphviz;
  window.openGitHistoryModal = openGitHistoryModal;
  window.loadGitHistory = loadGitHistory;
  window.showGitDiff = showGitDiff;
  window.createGitSnapshot = createGitSnapshot;
  window.restoreGitVersion = restoreGitVersion;
  window.discardWorkingTreeChanges = discardWorkingTreeChanges;
  window.promptAndCommitNote = promptAndCommitNote;
  window.onMarkdownContentChanged = onMarkdownContentChanged;
  window.toggleMdEmojiMenu = toggleMdEmojiMenu;
  window.toggleMdSnippetsMenu = toggleMdSnippetsMenu;
  window.insertMarkdownSnippet = insertMarkdownSnippet;
  window.MD_SNIPPETS = MD_SNIPPETS;
  window.getEmojiList = getEmojiList;
  window.getEmojiMap = getEmojiMap;
  window.MARKDOWN_EMOJI_LIST = ctlabsEmojiList;
  window.replaceEmojiShortcodes = replaceEmojiShortcodes;
  window.replaceGitHubEmojis = replaceEmojiShortcodes;
  window.renameNote = renameNote;

  try {
    Object.defineProperty(window, 'mdIsDirty', {
      get: () => mdIsDirty,
      set: (v) => { mdIsDirty = !!v; },
      configurable: true
    });
    Object.defineProperty(window, 'currentMdMode', {
      get: () => currentMdMode,
      set: (m) => { setMdMode(m); },
      configurable: true
    });
  } catch (e) {}

})();
