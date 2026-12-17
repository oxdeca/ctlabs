/*
 -----------------------------------------------------------------------------
 File        : ctlabs/public/js/flashcards.js
 License     : MIT License
 -----------------------------------------------------------------------------
*/

const VERSION_DATE    = "2026-02-15";
const VERSION_COUNTER = "121";
const VERSION         = `v${VERSION_DATE}-${VERSION_COUNTER}`;

function getISOString(d = new Date()) {
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function convertTo24h(str) {
  if (!str) return getISOString();
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  return getISOString(d);
}

class Answer {
  constructor(id, txt, type = "false") {
    this.id = id;
    this.txt = txt;
    this.type = type;
  }
}
class Card {
  constructor(id, question, answers = [], info = "") {
    this.id = id || Date.now();
    this.question = question;
    this.info = info;
    this.isDraft = false;
    const hasIds = answers.some(a => a.id !== undefined && a.id !== null);
    if (!hasIds) {
      this.answers = answers.map((a, i) => new Answer(i + 1, a.txt, a.type));
    } else {
      const existingIds = answers.map(a => a.id).filter(x => x !== undefined && x !== null);
      let maxId = existingIds.length > 0 ? Math.max(...existingIds) : 0;
      this.answers = answers.map(a => {
        let aid = a.id;
        if (aid === undefined || aid === null) aid = ++maxId;
        return new Answer(aid, a.txt, a.type);
      });
    }
  }
}

class CardSet {
  constructor(name = "New Set", filename = "Direct Entry") {
    this.meta = {
      name: name,
      created: getISOString(),
      modified: getISOString(),
      filename: filename,
      loadedAt: getISOString()
    };
    this.cards = [];
    this.index = 0;
  }
}

class FlashCardsView {
  constructor() {
    const fcEl = document.getElementById('flashcards-container');
    this.stepMode = fcEl ? (fcEl.dataset.stepMode === 'true') : false;
    const markedOpts = {
      gfm: true,
      breaks: true,
      headerIds: false,
      mangle: false,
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
        image: (arg0, arg1, arg2) => {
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
            if (/^image\/[a-z0-9.+-]+;base64,/i.test(href)) {
              href = 'data:' + href;
            } else if (this.stepMode && window.activeWalkthrough && /^(?:\.\/)?images\//i.test(href)) {
              const wk = encodeURIComponent(window.activeWalkthrough);
              href = `/recordings/${wk}/images/${href.replace(/^(?:\.\/)?images\//i, '')}`;
            }
          }

          let width = '';
          let height = '';
          let cleanAlt = text;
          let dimCandidate = '';
          const pipeMatch = text.match(/^(.*?)(?:\|(.*))$/);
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

          const style = [];
          if (width) {
            style.push(`width: ${/^\d+$/.test(width) ? `${width}px` : width}`);
          }
          if (height) {
            style.push(`height: ${/^\d+$/.test(height) ? `${height}px` : height}`);
          }
          style.push('max-width: 100%');

          const styleAttr = ` style="${style.join('; ')};"`;
          const widthAttr = width && /^\d+$/.test(width) ? ` width="${width}"` : '';
          const heightAttr = height && /^\d+$/.test(height) ? ` height="${height}"` : '';
          const titleAttr = title ? ` title="${title}"` : '';

          return `<img src="${href}" alt="${cleanAlt}"${titleAttr}${widthAttr}${heightAttr}${styleAttr} />`;
        }
      }
    };
    this.marked = (typeof marked !== 'undefined' && typeof marked.Marked === 'function')
      ? new marked.Marked(markedOpts)
      : (marked.use(markedOpts), marked);
    this.previewStates = { q: false, ans: false, info: false };
  }
  renderMarkdown(text) {
    let html = this.marked.parse(text || '');
    // Normalize legacy base64 image URIs missing the `data:` prefix (e.g. src="image/svg+xml;base64,...")
    html = html.replace(/src=(["'])(image\/[a-z0-9.+-]+;base64,)/gi, 'src=$1data:$2');
    // Rewrite relative images/<file> paths to set-scoped /recordings/<walkthrough>/images/<file>
    if (this.stepMode && window.activeWalkthrough) {
      const wk = encodeURIComponent(window.activeWalkthrough);
      html = html.replace(/src=(["'])(?:\.\/)?images\/([^"']+)\1/gi, (m, q, fname) => `src=${q}/recordings/${wk}/images/${fname}${q}`);
    }
    return html;
  }

  autoExpand(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = (el.scrollHeight) + 'px';
  }
  highlightCode(container) {
    if (!container || !window.hljs) return;
    container.querySelectorAll('pre code').forEach(block => {
      hljs.highlightElement(block);
    });
  }
  updateStatus(index, total, isQuiz, isEdit) {
    document.getElementById('progress-bar').style.width = total > 0 ? ((index + 1) / total * 100) + "%" : "0%";
    document.getElementById('counter').innerText = total > 0 ? `${index + 1} / ${total}` : "0 / 0";
    const btnMain = document.getElementById('btn-main');
    if(!isEdit) btnMain.className = "w3-button w3-blue";
    
    document.querySelectorAll('.admin-tool').forEach(btn => {
      const alwaysActive = ['btn-add', 'btn-import', 'btn-newset', 'btn-raw'];
      if (alwaysActive.includes(btn.id)) {
        btn.disabled = isQuiz;
      } else {
        btn.disabled = (total === 0) || isQuiz || isEdit;
      }
    });
    const prevBtn = document.getElementById('btn-prev');
    const nextBtn = document.getElementById('btn-next');
    if (prevBtn) {
      prevBtn.disabled = (total === 0 || isEdit || isQuiz);
      if (this.stepMode) prevBtn.style.display = (isEdit || isQuiz || total === 0) ? 'none' : 'inline-flex';
    }
    if (nextBtn && this.stepMode) {
      nextBtn.style.display = (isEdit || total === 0) ? 'none' : 'inline-flex';
      if (isQuiz && total > 0 && index === total - 1) {
        nextBtn.innerHTML = 'Finish Quiz<i class="fa fa-flag-checkered" style="color: #10b981; margin-left: 6px;"></i>';
      } else {
        nextBtn.innerHTML = 'Next Card<i class="fa fa-chevron-right" style="color: #38bdf8; margin-left: 5px;"></i>';
      }
    }
    const quizBtn = document.getElementById('btn-quiz');
    if (quizBtn) {
      quizBtn.disabled = (total === 0 || isEdit);
      quizBtn.classList.toggle('quiz-active', isQuiz);
      quizBtn.title = isQuiz ? 'Stop Quiz Mode' : 'Quiz Mode';
      quizBtn.style.background = isQuiz ? 'rgba(245, 158, 11, 0.2)' : '#1e293b';
      quizBtn.style.borderColor = isQuiz ? '#f59e0b' : '#475569';
    }
    const quizTimer = document.getElementById('quiz-timer');
    if (quizTimer) quizTimer.style.display = isQuiz ? 'inline-flex' : 'none';
    const statsBtn = document.getElementById('btn-stats');
    if (statsBtn) statsBtn.style.display = isQuiz ? 'block' : 'none';
    const fcContainer = document.getElementById('flashcards-container');
    if (fcContainer && this.stepMode) {
      fcContainer.setAttribute('data-editing', isEdit ? 'true' : 'false');
    }
    const wsBody = document.getElementById('fc-workspace-body');
    if (wsBody && this.stepMode) {
      wsBody.style.padding = isEdit ? '0' : '14px 18px';
    }
    const statsPanel = document.getElementById('fc-quiz-stats-panel');
    if (statsPanel) statsPanel.style.display = (isQuiz && !isEdit) ? 'flex' : 'none';
  }
  renderStudy(card, isQuiz, isAnswered) {
    const displayArea = document.getElementById('display-area');
    displayArea.style.display = this.stepMode ? 'flex' : 'block';
    displayArea.style.overflowY = this.stepMode ? 'hidden' : 'auto';
    const splitWrap = document.getElementById('fc-edit-split-wrap');
    if (splitWrap) splitWrap.style.display = 'none';
    const qHeader = document.getElementById('qheader');
    const pAnswers = document.getElementById('panswers');
    if (qHeader) qHeader.style.display = 'flex';
    if (pAnswers) pAnswers.style.display = 'block';
    document.getElementById('qfooter').style.display = 'flex';
    document.querySelectorAll('.results-screen').forEach(r => r.remove());
    const oldCancel = document.getElementById('btn-cancel'); if(oldCancel) oldCancel.remove();
    const header = document.getElementById('qheader');
    const container = document.getElementById('panswers');
    const infoBox = document.getElementById('cinfo');
    infoBox.style.display = 'none';
    if (!card) {
      header.innerHTML = "<div class='w3-center' style='width:100%'>No cardset loaded.</div>";
      container.innerHTML = "";
      if (this.stepMode) {
        document.getElementById('qfooter').style.display = 'none';
      }
      return;
    }
    header.innerHTML = `<div class="w3-container">${this.renderMarkdown(card.question)}</div>`;
    this.highlightCode(header);
    container.innerHTML = "";
    const displayAnswers = (
      this.controller?.shuffledAnswersCache?.cardId === card.id
      ? this.controller.shuffledAnswersCache.answers
      : card.answers
    );
    displayAnswers.forEach((ans, displayIndex) => {
      if (!ans.txt) return;
      const div = document.createElement('div');
      div.className = "ans-row-container w3-cell-row";
      div.innerHTML = `
      <div class="w3-cell ans-id-badge" title="Position: ${displayIndex + 1} | Answer ID: ${ans.id}">
      ${displayIndex + 1}
      </div>
      <div class="w3-cell" style="width:20px">
      <input type="checkbox" id="ans-chk-${displayIndex}" class="w3-check" data-real-id="${ans.id}" ${isAnswered ? 'disabled' : ''}>
      </div>
      <div class="w3-cell ans-text-cell">
      ${this.renderMarkdown(ans.txt).replace(/<p>/g,'').replace(/<\/p>/g,'')}
      </div>`;
      div.onclick = (e) => {
        const cb = div.querySelector('input');
        if(cb.disabled) return;
        if(e.target.tagName !== 'A' && e.target !== cb && e.target.tagName !== 'CODE' && e.target.tagName !== 'PRE') {
          cb.checked = !cb.checked;
        }
      };
      container.appendChild(div);
    });
    this.highlightCode(container);
    const btnMain = document.getElementById('btn-main');
    btnMain.innerText = this.stepMode ? "Check Answer" : "Check";
    btnMain.disabled = isAnswered;
    document.getElementById('btn-next').disabled = (isQuiz && !isAnswered);
  }
  showFeedback(card, results, infoText) {
    results.forEach(res => {
      const row = document.querySelector(`#ans-chk-${res.index}`).closest('.ans-row-container');
      if (res.checked && res.type === "true") row.classList.add("w3-green");
      else if (res.checked && res.type === "false") row.classList.add("w3-red");
      else if (!res.checked && res.type === "true") row.classList.add("w3-red");
    });
    if (infoText) {
      const infoBox = document.getElementById('cinfo');
      infoBox.innerHTML = `<div class="w3-container">${this.renderMarkdown(infoText)}</div>`;
      this.highlightCode(infoBox);
      infoBox.style.display = 'block';
      infoBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    document.getElementById('btn-main').disabled = true;
  }
  renderEdit(card) {
    this._renderingEdit = true;
    const displayArea = document.getElementById('display-area');
    displayArea.style.display = 'block';
    displayArea.style.overflowY = 'auto';
    const infoBox = document.getElementById('cinfo');
    infoBox.style.display = 'none';
    infoBox.innerHTML = '';
    if (this.stepMode) {
      displayArea.style.display = 'flex';
      displayArea.style.overflowY = 'hidden';
      const qHeader = document.getElementById('qheader');
      const pAnswers = document.getElementById('panswers');
      if (qHeader) qHeader.style.display = 'none';
      if (pAnswers) pAnswers.style.display = 'none';
      const splitWrap = document.getElementById('fc-edit-split-wrap');
      const editPane = document.getElementById('fc-edit-pane');
      const previewPane = document.getElementById('fc-preview-pane');
      const splitter = document.getElementById('fc-splitter');
      if (splitWrap) splitWrap.style.display = 'flex';
      if (previewPane) previewPane.style.display = (this.splitMode !== false) ? 'flex' : 'none';
      if (splitter) splitter.style.display = (this.splitMode !== false) ? 'flex' : 'none';

      document.getElementById('qfooter').style.display = 'none';
      const oldCancel = document.getElementById('btn-cancel');
      if (oldCancel) oldCancel.remove();

      if (editPane) {
        const savedQH = parseInt(localStorage.getItem('ctlabs_fc_q_height'), 10);
        const qH = (!isNaN(savedQH) && savedQH >= 70) ? savedQH : 130;
        const savedAnsH = parseInt(localStorage.getItem('ctlabs_fc_ans_height'), 10);
        const ansStyle = (!isNaN(savedAnsH) && savedAnsH >= 80)
          ? `flex: 0 0 ${savedAnsH}px; min-height: 80px; overflow-y: auto;`
          : `flex: 0 1 auto; min-height: 80px; max-height: 45%; overflow-y: auto;`;

        editPane.style.overflowY = 'hidden';
        editPane.innerHTML = `
          <div id="fc-sec-q" style="flex: 0 0 ${qH}px; min-height: 70px; background: rgba(59, 130, 246, 0.05); padding: 12px 18px; display: flex; flex-direction: column; overflow: hidden; box-sizing: border-box;">
            <div style="font-size: 0.72em; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; font-weight: 700; margin-bottom: 6px; flex-shrink: 0;">Question</div>
            <div class="fc-cm-wrap fc-cm-wrap-q">
              <textarea id="edit-q" class="w3-input" rows="2" placeholder="Question (Markdown supported)" style="width: 100%; box-sizing: border-box;">${card.question}</textarea>
            </div>
          </div>
          <div id="fc-hsplit-1" title="Drag up/down to resize Question / Answers" style="height: 8px; cursor: row-resize; background: #0f172a; border-top: 1px solid #334155; border-bottom: 1px solid #334155; display: flex; align-items: center; justify-content: center; flex-shrink: 0; user-select: none;">
            <div style="width: 36px; height: 2px; background: #64748b; border-radius: 2px; pointer-events: none;"></div>
          </div>
          <div id="fc-sec-ans" style="${ansStyle} padding: 12px 18px; box-sizing: border-box;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
              <span style="font-size: 0.72em; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; font-weight: 700;">Answers (check correct)</span>
              <button type="button" class="w3-button w3-round" onclick="app.addAnswerRow()" style="background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.35); color: #38bdf8; padding: 3px 10px; font-size: 0.78em; font-weight: 600;">
                <i class="fa fa-plus" style="margin-right: 4px;"></i>Add Choice
              </button>
            </div>
            <div id="edit-rows-container"></div>
          </div>
          <div id="fc-hsplit-2" title="Drag up/down to resize Answers / Explanation" style="height: 8px; cursor: row-resize; background: #0f172a; border-top: 1px solid #334155; border-bottom: 1px solid #334155; display: flex; align-items: center; justify-content: center; flex-shrink: 0; user-select: none;">
            <div style="width: 36px; height: 2px; background: #64748b; border-radius: 2px; pointer-events: none;"></div>
          </div>
          <div id="fc-sec-info" style="padding: 12px 18px 14px 18px; flex: 1; min-height: 90px; display: flex; flex-direction: column; overflow: hidden; box-sizing: border-box;">
            <div style="font-size: 0.72em; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; font-weight: 700; margin-bottom: 6px; flex-shrink: 0;">Explanation / Info</div>
            <div class="fc-cm-wrap fc-cm-wrap-info">
              <textarea id="edit-info" class="w3-input" rows="3" placeholder="Info/Hint (Use \${answer1} for dynamic text)" style="width: 100%; box-sizing: border-box; flex: 1;">${card.info}</textarea>
            </div>
          </div>
        `;
      }
      const rowContainer = document.getElementById('edit-rows-container');
      card.answers.forEach((ans, i) => {
        rowContainer.insertAdjacentHTML('beforeend', `
        <div class="ans-row-container w3-cell-row edit-row" style="align-items: center;">
        <div class="w3-cell ans-id-badge" title="ID: ${ans.id}" style="flex-shrink: 0;">${ans.id}</div>
        <div class="w3-cell" style="width: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; margin-left: 8px;">
        <input type="checkbox" id="edit-type-${i}" class="w3-check" style="top: 0; margin: 0; cursor: pointer;" ${ans.type === "true" ? "checked" : ""}>
        </div>
        <div class="w3-cell ans-text-cell fc-cm-wrap" style="padding-left: 8px; min-width: 0;">
        <textarea class="w3-input" id="edit-txt-${i}" data-id="${ans.id}" rows="1" placeholder="Choice">${ans.txt}</textarea>
        </div>
        <div class="w3-cell" style="width: 34px; flex-shrink: 0; display: flex; align-items: center; justify-content: flex-end;">
        <button class="w3-button" style="padding: 4px 8px;" onclick="app.removeRow(${ans.id})"><i class="fa fa-trash btn-red"></i></button>
        </div>
        </div>`);
      });
      this.cmInstances = [];
      this.sharedVimMode = this.sharedVimMode || 'normal';
      this._syncingVimMode = false;
      const attachCm = (ta, isInfo = false) => {
        if (!ta) return;
        if (typeof CodeMirror !== 'undefined') {
          const cm = CodeMirror.fromTextArea(ta, {
            mode: 'markdown',
            theme: 'material-ocean',
            keyMap: this.vimMode ? 'vim' : 'default',
            lineWrapping: true,
            tabSize: 2,
            viewportMargin: Infinity,
            extraKeys: {
              'Ctrl-S': () => { if (window.flashcardsApp) window.flashcardsApp.saveFromToolbar(); },
              'Cmd-S': () => { if (window.flashcardsApp) window.flashcardsApp.saveFromToolbar(); }
            }
          });
          cm.on('focus', () => {
            const prevCm = this.lastFocusedCm;
            this.lastFocusedCm = cm;
            if (this.vimMode && typeof CodeMirror !== 'undefined' && CodeMirror.Vim && cm.state && cm.state.vim) {
              if (prevCm && prevCm !== cm && this.sharedVimMode === 'visual') {
                this.sharedVimMode = 'normal';
              }
              const vimState = cm.state.vim;
              this._syncingVimMode = true;
              try {
                if (this.sharedVimMode === 'insert' && !vimState.insertMode) {
                  CodeMirror.Vim.handleKey(cm, 'i');
                } else if (this.sharedVimMode === 'normal') {
                  if (vimState.insertMode && typeof CodeMirror.Vim.exitInsertMode === 'function') {
                    CodeMirror.Vim.exitInsertMode(cm);
                  } else if (vimState.visualMode) {
                    CodeMirror.Vim.handleKey(cm, '<Esc>');
                  }
                }
              } catch (e) {}
              this._syncingVimMode = false;
              const modeEl = document.getElementById('fc-vim-status-mode');
              if (modeEl) {
                modeEl.textContent = `-- ${String(this.sharedVimMode).toUpperCase()} --`;
              }
            }
          });
          cm.on('change', () => {
            cm.save();
            this.updatePreviews();
          });
          if (isInfo || ta.id === 'edit-q') {
            const uploadImageIntoCm = (file, targetPos = null) => {
              if (!file || !file.type || !file.type.startsWith('image/')) return;
              const formData = new FormData();
              formData.append('image', file);
              formData.append('walkthrough', window.activeWalkthrough || '');
              fetch('/recordings/upload-image', {
                method: 'POST',
                body: formData,
                credentials: 'same-origin'
              })
              .then(res => res.json())
              .then(data => {
                if (data && data.ok && (data.filename || data.url)) {
                  const rawName = (file.name || 'Picture').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, ' ').trim();
                  const altText = rawName || 'Picture';
                  const imgTarget = data.filename ? `images/${data.filename}` : data.url;
                  const doc = cm.getDoc();
                  const pos = targetPos || doc.getCursor();
                  doc.replaceRange(`![${altText}](${imgTarget})`, pos);
                  cm.save();
                  cm.focus();
                  this.updatePreviews();
                } else {
                  alert('Failed to upload picture: ' + ((data && data.error) || 'Unknown error'));
                }
              })
              .catch(err => {
                alert('Failed to upload picture: ' + (err.message || 'Network error'));
              });
            };

            cm.on('paste', (_cmInst, e) => {
              const items = e && e.clipboardData ? Array.from(e.clipboardData.items || []) : [];
              const imgItem = items.find(it => it.type && it.type.startsWith('image/'));
              if (!imgItem) return;
              const file = imgItem.getAsFile();
              if (!file) return;
              e.preventDefault();
              uploadImageIntoCm(file);
            });

            cm.on('drop', (_cmInst, e) => {
              const files = e && e.dataTransfer ? Array.from(e.dataTransfer.files || []) : [];
              const imgFile = files.find(f => f.type && f.type.startsWith('image/'));
              if (!imgFile) return;
              e.preventDefault();
              const dropPos = cm.coordsChar({ left: e.clientX, top: e.clientY });
              uploadImageIntoCm(imgFile, dropPos);
            });
          }
          cm.on('vim-mode-change', (ev) => {
            if (this._syncingVimMode) return;
            const mode = (ev && ev.mode) ? String(ev.mode).toLowerCase() : 'normal';
            this.sharedVimMode = mode;
            const modeEl = document.getElementById('fc-vim-status-mode');
            if (modeEl) {
              modeEl.textContent = `-- ${mode.toUpperCase()} --`;
            }
          });
          cm.on('vim-keypress', (key) => {
            const keyEl = document.getElementById('fc-vim-status-key');
            if (keyEl) keyEl.textContent = key || '';
          });
          if (isInfo || ta.id === 'edit-q') {
            cm.setSize('100%', '100%');
          } else {
            cm.setSize('100%', 'auto');
          }
          this.cmInstances.push(cm);
          setTimeout(() => cm.refresh(), 0);
        } else {
          ta.oninput = () => { this.autoExpand(ta); this.updatePreviews(); };
          this.autoExpand(ta);
        }
      };
      attachCm(document.getElementById('edit-q'));
      attachCm(document.getElementById('edit-info'), true);
      document.querySelectorAll('textarea[id^="edit-txt-"]').forEach(el => attachCm(el));
      document.querySelectorAll('input[id^="edit-type-"]').forEach(el => { el.addEventListener('change', () => this.updatePreviews()); });
      const vimBar = document.getElementById('fc-vim-status-bar');
      if (vimBar) vimBar.style.display = this.vimMode ? 'flex' : 'none';

      const secQ = document.getElementById('fc-sec-q');
      const secAns = document.getElementById('fc-sec-ans');
      const hSplit1 = document.getElementById('fc-hsplit-1');
      const hSplit2 = document.getElementById('fc-hsplit-2');
      const refreshCms = () => {
        if (Array.isArray(this.cmInstances)) {
          this.cmInstances.forEach(cm => { try { cm.refresh(); } catch (e) {} });
        }
      };
      if (hSplit1 && secQ && editPane) {
        hSplit1.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const startY = e.clientY;
          const startH = secQ.getBoundingClientRect().height;
          document.body.style.cursor = 'row-resize';
          const onMove = (ev) => {
            const maxH = Math.max(120, editPane.getBoundingClientRect().height - 200);
            const nextH = Math.min(maxH, Math.max(70, startH + (ev.clientY - startY)));
            secQ.style.flex = `0 0 ${nextH}px`;
            localStorage.setItem('ctlabs_fc_q_height', String(Math.round(nextH)));
            refreshCms();
          };
          const onUp = () => {
            document.body.style.cursor = '';
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
          };
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        });
      }
      if (hSplit2 && secAns && editPane) {
        hSplit2.addEventListener('mousedown', (e) => {
          e.preventDefault();
          const startY = e.clientY;
          const startH = secAns.getBoundingClientRect().height;
          document.body.style.cursor = 'row-resize';
          const onMove = (ev) => {
            const maxH = Math.max(140, editPane.getBoundingClientRect().height - 180);
            const nextH = Math.min(maxH, Math.max(80, startH + (ev.clientY - startY)));
            secAns.style.maxHeight = 'none';
            secAns.style.flex = `0 0 ${nextH}px`;
            localStorage.setItem('ctlabs_fc_ans_height', String(Math.round(nextH)));
            refreshCms();
          };
          const onUp = () => {
            document.body.style.cursor = '';
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
          };
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        });
      }

      this.updatePreviews();
      this._renderingEdit = false;
      return;
    }

    displayArea.style.display = 'block';
    displayArea.style.overflowY = 'auto';
    if (false) {
      document.getElementById('qfooter').style.display = 'none';
      const oldCancel = document.getElementById('btn-cancel');
      if (oldCancel) oldCancel.remove();
    } else {
      const splitWrap = document.getElementById('fc-edit-split-wrap');
    if (splitWrap) splitWrap.style.display = 'none';
    const qHeader = document.getElementById('qheader');
    const pAnswers = document.getElementById('panswers');
    if (qHeader) qHeader.style.display = 'flex';
    if (pAnswers) pAnswers.style.display = 'block';
    document.getElementById('qfooter').style.display = 'flex';
      document.getElementById('btn-next').disabled = true;
      document.getElementById('btn-prev').disabled = true;
      const btnMain = document.getElementById('btn-main');
      btnMain.innerText = "Save";
      btnMain.disabled = false;
      btnMain.className = "w3-button w3-green";
      const footer = document.getElementById('ccard');
      if(!document.getElementById('btn-cancel')) {
        const cancel = document.createElement('button'); cancel.id = "btn-cancel"; cancel.innerText = "Cancel Edit";
        cancel.onclick = () => app.cancelEdit();
        footer.appendChild(cancel);
      }
    }
    document.getElementById('qheader').innerHTML = `<textarea id="edit-q" class="w3-input" rows="1" placeholder="Question">${card.question}</textarea>`;
    const qClass = this.previewStates.q ? '' : 'collapsed';
    const ansClass = this.previewStates.ans ? '' : 'collapsed';
    const infoClass = this.previewStates.info ? '' : 'collapsed';
    const container = document.getElementById('panswers');
    container.innerHTML = `
    <div id="panel-q" class="preview-panel ${qClass}"><div class="preview-header" onclick="app.togglePreview('q')"><span class="preview-label">Preview Question</span><i class="fa fa-chevron-down preview-toggle-icon"></i></div><div id="preview-q-box" class="preview-box"></div></div>
    <div id="edit-rows-container"></div>
    <div class="w3-center w3-padding"><button class="w3-button" onclick="app.addAnswerRow()"><i class="fa fa-plus-circle btn-blue w3-xlarge"></i></button></div>
    <div id="panel-ans" class="preview-panel ${ansClass}"><div class="preview-header" onclick="app.togglePreview('ans')"><span class="preview-label">Preview Answers</span><i class="fa fa-chevron-down preview-toggle-icon"></i></div><div id="preview-ans-box" class="preview-box"></div></div>
    <div style="margin-top:25px;"><textarea id="edit-info" class="w3-input" rows="1" placeholder="Info/Hint (Use \${answer1} for dynamic text)" >${card.info}</textarea></div>
    <div id="panel-info" class="preview-panel ${infoClass}"><div class="preview-header" onclick="app.togglePreview('info')"><span class="preview-label">Preview Info</span><i class="fa fa-chevron-down preview-toggle-icon"></i></div><div id="preview-i-box" class="preview-box"></div></div>`;
    const rowContainer = document.getElementById('edit-rows-container');
    card.answers.forEach((ans, i) => {
      rowContainer.insertAdjacentHTML('beforeend', `
      <div class="ans-row-container w3-cell-row edit-row">
      <div class="w3-cell ans-id-badge" title="ID: ${ans.id}">${ans.id}</div>
      <div class="w3-cell" style="width:20px">
      <input type="checkbox" id="edit-type-${i}" class="w3-check" ${ans.type === "true" ? "checked" : ""}>
      </div>
      <div class="w3-cell ans-text-cell">
      <textarea class="w3-input" id="edit-txt-${i}" data-id="${ans.id}" rows="1" placeholder="Choice">${ans.txt}</textarea>
      </div>
      <div class="w3-cell" style="width:40px; text-align:right;">
      <button class="w3-button" onclick="app.removeRow(${ans.id})"><i class="fa fa-trash btn-red"></i></button>
      </div>
      </div>`);
    });
    setTimeout(() => { document.querySelectorAll('textarea.w3-input').forEach(tx => {
      tx.oninput = () => this.autoExpand(tx);
      this.autoExpand(tx);
    }); }, 0);
    document.getElementById('edit-q').addEventListener('input', () => this.updatePreviews());
    document.getElementById('edit-info').addEventListener('input', () => this.updatePreviews());
    document.querySelectorAll('textarea[id^="edit-txt-"]').forEach(el => { el.addEventListener('input', () => this.updatePreviews()); });
    this.updatePreviews();
    this._renderingEdit = false;
  }
  updatePreviews() {
    const qText = document.getElementById('edit-q').value;
    const qBox = document.getElementById('preview-q-box');
    qBox.innerHTML = this.renderMarkdown(qText || "_No question_");
    this.highlightCode(qBox);
    let iText = document.getElementById('edit-info').value || "_No info_";
    const answerMetaById = new Map();
    document.querySelectorAll('.edit-row').forEach((row, idx) => {
      const ta = row.querySelector('textarea');
      if (!ta) return;
      const id = parseInt(ta.dataset.id, 10);
      if (!isNaN(id)) {
        answerMetaById.set(id, { pos: idx + 1, txt: ta.value });
      }
    });
    iText = iText.replace(/\$\{\s*answer[:]?\s*(\d+)(?:\s*\|\s*(\d+))?\s*\}/gi, (match, idStr, lenStr) => {
      const meta = answerMetaById.get(parseInt(idStr, 10));
      if (!meta) return match;
      let text = meta.txt;
      if (lenStr) {
        const maxLength = parseInt(lenStr, 10);
        if (text.length > maxLength) {
          text = text.substring(0, maxLength) + '...';
        }
      }
      return text;
    });
    iText = iText.replace(/\$\{\s*idx[:]?\s*(\d+)\s*\}/gi, (match, idStr) => {
      const meta = answerMetaById.get(parseInt(idStr, 10));
      return meta ? `<span class="ans-id-badge">${meta.pos}</span>` : match;
    });
    const iBox = document.getElementById('preview-i-box');
    iBox.innerHTML = this.renderMarkdown(iText);
    this.highlightCode(iBox);
    const ansBox = document.getElementById('preview-ans-box');
    ansBox.innerHTML = "";
    document.querySelectorAll('.edit-row').forEach((row, idx) => {
      const txt = row.querySelector('textarea').value;
      const chk = row.querySelector('input[type="checkbox"]');
      const isCorrect = !!(chk && chk.checked);
      if (txt.trim()) {
        if (this.stepMode) {
          const badgeStyle = isCorrect ? 'border-color: #10b981; background: rgba(16, 185, 129, 0.12);' : '';
          ansBox.insertAdjacentHTML('beforeend', `
            <div class="ans-row-container w3-cell-row" style="cursor: default; ${badgeStyle}">
              <div class="w3-cell ans-id-badge">${idx + 1}</div>
              <div class="w3-cell ans-text-cell">${this.renderMarkdown(txt).replace(/<p>/g,'').replace(/<\/p>/g,'')}</div>
            </div>
          `);
        } else {
          ansBox.insertAdjacentHTML('beforeend', `<div class="preview-answer-item w3-container">${this.renderMarkdown(txt)}</div>`);
        }
      }
    });
    this.highlightCode(ansBox);
    if (!this._renderingEdit && window.flashcardsApp && typeof window.flashcardsApp.scheduleEditAutoSave === 'function') {
      window.flashcardsApp.scheduleEditAutoSave();
    }
  }
  togglePreviewClass(key) {
    this.previewStates[key] = !this.previewStates[key];
    const panel = document.getElementById(`panel-${key}`);
    panel.classList.toggle('collapsed');
    this.updatePreviews();
    this._renderingEdit = false;
  }
  renderResults(correct, total, chartHTML, title = "Results", subtext = "", elapsedLabel = "", extraHTML = "", missedCount = 0) {
    document.querySelectorAll('.results-screen').forEach(r => r.remove());
    document.getElementById('display-area').style.display = 'none';
    document.getElementById('qfooter').style.display = 'none';
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const wrong = Math.max(0, total - correct);
    const scoreColor = pct >= 80 ? '#10b981' : (pct >= 50 ? '#38bdf8' : '#ef4444');
    const isPartial = /partial/i.test(title);
    const iconCls = isPartial ? 'fa-flag-checkered' : 'fa-trophy';
    const iconColor = isPartial ? '#38bdf8' : '#f59e0b';
    const timePill = elapsedLabel
      ? `<span class="results-stat-pill"><i class="fas fa-clock" style="color: #38bdf8;"></i> ${elapsedLabel}</span>`
      : '';
    const studyMissedBtn = missedCount > 0
      ? `<button type="button" onclick="app.startMissedQuiz()" style="padding: 8px 16px; border-radius: 6px; border: 1px solid rgba(239, 68, 68, 0.55); background: rgba(239, 68, 68, 0.16); color: #fca5a5; font-size: 0.9em; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 7px;" onmouseover="this.style.background='rgba(239, 68, 68, 0.28)'" onmouseout="this.style.background='rgba(239, 68, 68, 0.16)'">
           <i class="fas fa-bullseye" style="font-size: 0.9em;"></i> Study Missed (${missedCount})
         </button>`
      : '';
    document.getElementById('ccard').insertAdjacentHTML('afterbegin', `
    <div class="results-screen">
      <div class="results-card" style="max-width: 560px; width: 100%;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="width: 36px; height: 36px; border-radius: 10px; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.28); display: inline-flex; align-items: center; justify-content: center;">
            <i class="fas ${iconCls}" style="color: ${iconColor}; font-size: 1.05em;"></i>
          </span>
          <h2 style="margin: 0; font-size: 1.35em; font-weight: 700; color: #f8fafc;">${title}</h2>
        </div>
        <div style="font-size: 3.4em; font-weight: 800; line-height: 1.05; color: ${scoreColor};">${pct}%</div>
        <div class="results-stats-row">
          <span class="results-stat-pill" style="border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.12); color: #34d399;"><i class="fas fa-check-circle"></i> ${correct} Correct</span>
          <span class="results-stat-pill" style="border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.12); color: #f87171;"><i class="fas fa-times-circle"></i> ${wrong} Wrong</span>
          ${timePill}
        </div>
        ${chartHTML}
        <div style="color: #94a3b8; font-size: 0.88em; font-weight: 500;">${subtext}</div>
        ${extraHTML}
        <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; margin-top: 4px; width: 100%;">
          ${studyMissedBtn}
          <button type="button" onclick="app.restartQuiz()" style="padding: 8px 16px; border-radius: 6px; border: 1px solid #38bdf8; background: #0284c7; color: #ffffff; font-size: 0.9em; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 7px;" onmouseover="this.style.background='#0369a1'" onmouseout="this.style.background='#0284c7'">
            <i class="fas fa-redo" style="font-size: 0.9em;"></i> Restart
          </button>
          <button type="button" onclick="app.exitQuiz()" style="padding: 8px 16px; border-radius: 6px; border: 1px solid #475569; background: #1e293b; color: #e2e8f0; font-size: 0.9em; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 7px;" onmouseover="this.style.background='#334155'" onmouseout="this.style.background='#1e293b'">
            <i class="fas fa-times" style="font-size: 0.9em; color: #94a3b8;"></i> Exit
          </button>
        </div>
      </div>
    </div>`);
  }
  showModal(title, bodyHTML, footerHTML = null) {
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-body').innerHTML = bodyHTML;
    const footer = document.getElementById('modal-footer');
    if(footerHTML) { footer.innerHTML = footerHTML; footer.style.display = 'block'; }
    else { footer.style.display = 'none'; }
    document.getElementById('modal-container').style.display = 'flex';
    this.highlightCode(document.getElementById('modal-body'));
  }
  closeModal() { document.getElementById('modal-container').style.display = 'none'; }
}

class FlashCardsController {
  constructor(view) {
    this.view                 = view;
    this.cardset              = new CardSet();
    this.isEditing            = false;
    this.isQuiz               = false;
    this.quizScores           = [];
    this.fullDeckCards        = null;
    this.quizSubsetMode       = false;
    this.timer                = { seconds: 0, interval: null };
    const container           = document.getElementById('flashcards-container');
    this.stepMode             = container ? (container.dataset.stepMode === "true") : false;
    this.stepId               = null;
    this.readOnly             = this.stepMode ? false : (container ? container.dataset.readOnly === "true" : false);
    this.editBuffer           = null;
    this.autoSaveTimer        = null;
    this.editAutoSaveTimer    = null;
    this.isAutoSaving         = false;
    this.autoSaveInterval     = 0;
    try {
      const savedInterval = localStorage.getItem('ctlabs_fc_autosave_interval');
      if (savedInterval !== null) {
        const parsed = parseInt(savedInterval, 10);
        if (!isNaN(parsed) && parsed >= 0) {
          this.autoSaveInterval = parsed;
        }
      }
    } catch (e) {}
    this.serverDataLoaded     = false;
    this.shuffledAnswersCache = [];
    this.init();
  }

  init() {
    this.setupKeyboardShortcuts();
    const fileInput = document.getElementById('file-input');
    if (fileInput) fileInput.onchange = (e) => this.handleFileImport(e);
    if (this.stepMode) {
      this.setupStepToolbar();
      this.setupAutoSave();
      return;
    }
    this.loadFromServer().then((serverLoaded) => {
      this.serverDataLoaded = serverLoaded;
      if(!serverLoaded) {
        this.loadSession();
      }
      this.update();
      this.setupAutoSave();
     });
  }

  setupKeyboardShortcuts() {
    if (this._keyboardShortcutsBound) return;
    this._keyboardShortcutsBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.isEditing) return;
      const container = document.getElementById('flashcards-container');
      if (!container || container.offsetParent === null) return;
      if (container.querySelector('.results-screen')) return;

      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) {
        // Allow Space/number keys when focus is on an answer checkbox itself, otherwise skip text inputs
        if (t.tagName !== 'INPUT' || t.type !== 'checkbox') return;
      }

      const imageModal = document.getElementById('image-modal');
      if (imageModal && imageModal.style.display === 'flex') return;
      const modalContainer = document.getElementById('modal-container');
      if (modalContainer && modalContainer.style.display === 'flex') return;
      if (document.querySelector('.w3-modal[style*="display: block"], .w3-modal[style*="display: flex"]')) return;

      if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        const cb = document.getElementById(`ans-chk-${idx}`);
        if (cb && !cb.disabled) {
          e.preventDefault();
          cb.checked = !cb.checked;
        }
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        const btnMain = document.getElementById('btn-main');
        if (btnMain && !btnMain.disabled && btnMain.offsetParent !== null) {
          this.check();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const btnPrev = document.getElementById('btn-prev');
        if (btnPrev && !btnPrev.disabled && btnPrev.offsetParent !== null) {
          this.prev();
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const btnNext = document.getElementById('btn-next');
        if (btnNext && !btnNext.disabled && btnNext.offsetParent !== null) {
          this.next();
        }
      }
    });
  }

  async loadStep(stepId, editOrOpts = false) {
    if (!stepId) return;
    const opts = (typeof editOrOpts === 'object' && editOrOpts !== null)
      ? editOrOpts
      : { edit: !!editOrOpts };
    clearTimeout(this.autoSaveTimer);
    clearTimeout(this.editAutoSaveTimer);
    this.stepId = stepId;
    this.readOnly = false;
    this.isEditing = false;
    this.isQuiz = false;
    this.fullDeckCards = null;
    this.quizSubsetMode = false;
    this.editBuffer = null;
    this.shuffledAnswersCache = [];
    if (this.timer && this.timer.interval) {
      clearInterval(this.timer.interval);
      this.timer.interval = null;
    }
    try {
      const res = await fetch('/recordings/' + encodeURIComponent(stepId) + '/content?t=' + Date.now(), {
        credentials: 'same-origin'
      });
      if (res.ok) {
        const rawText = await res.text();
        const rawData = JSON.parse(rawText);
        const data = rawData.set ? rawData : { set: rawData };
        if (data.set) {
          const meta = data.set.meta || {};
          this.cardset        = new CardSet(meta.name || 'Flashcards', meta.filename || (stepId + '.json'));
          this.cardset.meta   = meta;
          this.cardset.cards  = Array.isArray(data.set.cards)
            ? data.set.cards.map(c => new Card(c.id, c.question, c.answers, c.info))
            : [];
          if (typeof opts.cardIndex === 'number' && opts.cardIndex >= 0 && opts.cardIndex < this.cardset.cards.length) {
            this.cardset.index = opts.cardIndex;
          } else {
            this.cardset.index = data.set.index || 0;
          }
          this.serverDataLoaded = true;
          if (opts.addCard) {
            this.addCard();
          } else if (opts.edit) {
            this.enterEditMode();
          } else {
            this.update();
          }
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load flashcard step:', e);
    }
    this.cardset = new CardSet('Flashcards', stepId + '.json');
    if (opts.addCard) {
      this.addCard();
    } else if (opts.edit) {
      this.enterEditMode();
    } else {
      this.update();
    }
  }

  async loadFromServer() {
    try {
      const res = await fetch('/flashcards.json?t=' + new Date().getTime());
      if (this.readOnly) {
          document.getElementById('flashcards-container').classList.add('readonly-mode');
      }
      
      if (res.ok) {
        const rawData = await res.json();
        const data = rawData.set ? rawData : { set: rawData };
        if (data.set && data.set.cards && data.set.cards.length > 0) {
          this.cardset        = new CardSet(data.set.meta.name, data.set.meta.filename);
          this.cardset.meta   = data.set.meta;
          this.cardset.cards  = data.set.cards.map(c => new Card(c.id, c.question, c.answers, c.info));
          this.cardset.index  = data.set.index || 0;
          return true;
        }
      }
    } catch(e) {
      console.warn('Server load failed (File might be empty):', e);
    }
    return false;
  }

  setupStepToolbar() {
    const gitBtn = document.getElementById('fc-git-btn');
    const gitMenu = document.getElementById('fc-git-menu');
    const gitCommitBtn = document.getElementById('fc-git-commit-btn');
    const gitHistoryBtn = document.getElementById('fc-git-history-btn');
    const settingsBtn = document.getElementById('fc-settings-btn');
    const settingsMenu = document.getElementById('fc-settings-menu');
    const shuffleCb = document.getElementById('fc-setting-shuffle-checkbox');
    const splitCb = document.getElementById('fc-setting-split-checkbox');
    const vimCb = document.getElementById('fc-setting-vim-checkbox');
    const autosaveSelect = document.getElementById('fc-setting-autosave-select');
    const splitter = document.getElementById('fc-splitter');
    const editPane = document.getElementById('fc-edit-col') || document.getElementById('fc-edit-pane');
    const previewPane = document.getElementById('fc-preview-pane');
    const splitWrap = document.getElementById('fc-edit-split-wrap');

    if (vimCb) {
      const savedVim = localStorage.getItem('ctlabs_fc_vim_mode');
      const fallbackMdVim = localStorage.getItem('ctlabs_md_vim_mode');
      this.view.vimMode = (savedVim !== null) ? (savedVim === 'true') : (fallbackMdVim === 'true');
      vimCb.checked = this.view.vimMode;
    }

    if (splitter && editPane && previewPane && splitWrap) {
      let dragging = false;
      splitter.addEventListener('mousedown', (e) => {
        e.preventDefault();
        dragging = true;
        document.body.style.cursor = 'col-resize';
      });
      document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const rect = splitWrap.getBoundingClientRect();
        const pct = Math.min(75, Math.max(25, ((e.clientX - rect.left) / rect.width) * 100));
        editPane.style.flex = `0 0 ${pct}%`;
        previewPane.style.flex = '1 1 0';
      });
      document.addEventListener('mouseup', () => {
        if (dragging) {
          dragging = false;
          document.body.style.cursor = '';
        }
      });
      splitter.addEventListener('dblclick', () => {
        editPane.style.flex = '1';
        previewPane.style.flex = '1';
      });
    }

    if (splitCb) {
      const savedSplit = localStorage.getItem('ctlabs_fc_split_mode');
      this.view.splitMode = (savedSplit === null) ? true : (savedSplit === 'true');
      splitCb.checked = this.view.splitMode;
    } else {
      this.view.splitMode = true;
    }

    if (shuffleCb) {
      const savedShuffle = localStorage.getItem('ctlabs_fc_shuffle');
      this.shuffleAnswers = (savedShuffle === null) ? true : (savedShuffle === 'true');
      shuffleCb.checked = this.shuffleAnswers;
      shuffleCb.addEventListener('change', () => {
        this.shuffleAnswers = shuffleCb.checked;
        localStorage.setItem('ctlabs_fc_shuffle', this.shuffleAnswers ? 'true' : 'false');
        this.shuffledAnswersCache = null;
        this.updateSettingsBtnUI();
        this.update();
      });
    } else {
      this.shuffleAnswers = true;
    }

    if (autosaveSelect) {
      autosaveSelect.value = String(this.autoSaveInterval);
      autosaveSelect.addEventListener('change', () => {
        const val = parseInt(autosaveSelect.value, 10);
        this.autoSaveInterval = isNaN(val) ? 0 : Math.max(0, val);
        try {
          localStorage.setItem('ctlabs_fc_autosave_interval', String(this.autoSaveInterval));
        } catch (e) {}
        this.updateSettingsBtnUI();
        if (this.autoSaveInterval === 0) {
          clearTimeout(this.editAutoSaveTimer);
        }
      });
    }
    this.updateSettingsBtnUI();

    if (gitBtn && gitMenu) {
      gitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (settingsMenu) settingsMenu.style.display = 'none';
        gitMenu.style.display = (gitMenu.style.display === 'block') ? 'none' : 'block';
      });
    }
    if (settingsBtn && settingsMenu) {
      settingsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (gitMenu) gitMenu.style.display = 'none';
        settingsMenu.style.display = (settingsMenu.style.display === 'block') ? 'none' : 'block';
      });
    }
    if (settingsMenu) {
      settingsMenu.addEventListener('click', (e) => e.stopPropagation());
    }
    if (gitMenu) {
      gitMenu.addEventListener('click', (e) => e.stopPropagation());
    }
    document.addEventListener('click', () => {
      if (gitMenu) gitMenu.style.display = 'none';
      if (settingsMenu) settingsMenu.style.display = 'none';
    });

    if (gitCommitBtn) {
      gitCommitBtn.addEventListener('click', async () => {
        if (gitMenu) gitMenu.style.display = 'none';
        if (!this.stepId) return;
        const msg = prompt('Git commit message:', `Update flashcards '${this.cardset && this.cardset.meta ? this.cardset.meta.name : this.stepId}'`);
        if (msg === null) return;
        if (this.isEditing && this.editBuffer) {
          this.syncBufferFromDOM();
          this.editBuffer.isDraft = false;
          this.cardset.cards[this.cardset.index] = this.editBuffer;
        }
        const data = { set: this.cardset, version: VERSION };
        try {
          const res = await fetch('/recordings/' + encodeURIComponent(this.stepId) + '/content', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ content: JSON.stringify(data, null, 2), commit: true, message: msg })
          });
          if (res.ok) this.flashSaveBtn('Committed');
        } catch (err) {
          console.warn('Commit failed:', err);
        }
      });
    }

    if (gitHistoryBtn) {
      gitHistoryBtn.addEventListener('click', () => {
        if (gitMenu) gitMenu.style.display = 'none';
        if (typeof window.openGitHistoryModal === 'function') {
          const wk = window.activeWalkthrough || '';
          const fileName = this.stepId ? (this.stepId + '.fc.json') : '';
          const filePath = (fileName && wk && wk !== 'default') ? (wk + '/' + fileName) : fileName;
          window.openGitHistoryModal(wk, filePath);
        }
      });
    }

    const fcContainerEl = document.getElementById('flashcards-container');
    if (fcContainerEl) {
      fcContainerEl.addEventListener('click', (e) => {
        const img = e.target.closest('#qheader img, #panswers img, #cinfo img, #fc-preview-pane img');
        if (!img || !img.src) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.openImageModal === 'function') {
          window.openImageModal(img.src, img.alt || '', img.title || img.alt || '');
        }
      });
    }
  }

  toggleSplitMode(enabled) {
    this.view.splitMode = !!enabled;
    localStorage.setItem('ctlabs_fc_split_mode', this.view.splitMode ? 'true' : 'false');
    const previewPaneEl = document.getElementById('fc-preview-pane');
    const splitterEl = document.getElementById('fc-splitter');
    const editPaneEl = document.getElementById('fc-edit-col') || document.getElementById('fc-edit-pane');
    if (previewPaneEl) previewPaneEl.style.display = this.view.splitMode ? 'flex' : 'none';
    if (splitterEl) splitterEl.style.display = this.view.splitMode ? 'flex' : 'none';
    if (editPaneEl && !this.view.splitMode) editPaneEl.style.flex = '1';
    if (Array.isArray(this.view.cmInstances)) {
      setTimeout(() => this.view.cmInstances.forEach(cm => { try { cm.refresh(); } catch (e) {} }), 0);
    }
    this.updateSettingsBtnUI();
  }

  toggleVimMode(enabled) {
    this.view.vimMode = !!enabled;
    localStorage.setItem('ctlabs_fc_vim_mode', this.view.vimMode ? 'true' : 'false');
    const vimBar = document.getElementById('fc-vim-status-bar');
    if (vimBar) vimBar.style.display = this.view.vimMode ? 'flex' : 'none';
    if (Array.isArray(this.view.cmInstances)) {
      this.view.cmInstances.forEach(cm => {
        try {
          cm.setOption('keyMap', this.view.vimMode ? 'vim' : 'default');
          cm.refresh();
        } catch (e) {}
      });
    }
    this.updateSettingsBtnUI();
  }

  updateSettingsBtnUI() {
    const settingsBtn = document.getElementById('fc-settings-btn');
    if (!settingsBtn) return;
    const icon = settingsBtn.querySelector('i');
    const isCustom = !this.view.splitMode || this.view.vimMode || !this.shuffleAnswers || (this.autoSaveInterval > 0);
    if (icon) {
      icon.style.color = isCustom ? '#38bdf8' : '#94a3b8';
    }
    const hints = [];
    if (this.view.splitMode) hints.push('Split mode');
    if (this.view.vimMode) hints.push('Vi mode');
    if (this.shuffleAnswers) hints.push('Shuffle');
    if (this.autoSaveInterval === 0) hints.push('Autosave: Off');
    else hints.push(`Autosave: ${this.autoSaveInterval / 1000}s`);
    settingsBtn.title = `Flashcard settings (${hints.join(', ')})`;
  }

  scheduleEditAutoSave() {
    clearTimeout(this.editAutoSaveTimer);
    if (!this.stepMode || !this.isEditing || !this.editBuffer || !this.stepId || this.readOnly) return;
    if (!this.autoSaveInterval || this.autoSaveInterval <= 0) return;
    this.editAutoSaveTimer = setTimeout(() => {
      this.autoSaveFromEdit();
    }, this.autoSaveInterval);
  }

  async autoSaveFromEdit() {
    if (!this.stepMode || !this.isEditing || !this.editBuffer || !this.stepId || this.readOnly) return;
    if (this.isAutoSaving) return;
    this.isAutoSaving = true;
    try {
      this.syncBufferFromDOM();
      this.editBuffer.isDraft = false;
      this.cardset.cards[this.cardset.index] = this.editBuffer;
      if (!this.cardset.meta) this.cardset.meta = {};
      this.cardset.meta.modified = getISOString();
      await this.saveToServer();
      this.flashSaveBtn('Auto-saved');
    } finally {
      this.isAutoSaving = false;
    }
  }

  flashSaveBtn(labelText) {
    const saveBtn = document.getElementById('fc-save-btn');
    const saveText = document.getElementById('fc-save-btn-text');
    if (!saveBtn || !saveText) return;
    const prevBg = saveBtn.style.background;
    const prevBorder = saveBtn.style.borderColor;
    saveBtn.style.background = '#065f46';
    saveBtn.style.borderColor = '#10b981';
    saveText.textContent = labelText || 'Saved';
    setTimeout(() => {
      saveBtn.style.background = prevBg || '#1e293b';
      saveBtn.style.borderColor = prevBorder || '#475569';
      saveText.textContent = 'Save';
    }, 1200);
  }

  insertTextAtCursor(snippet) {
    const view = this.view;
    const cm = view && (view.lastFocusedCm || (Array.isArray(view.cmInstances) && view.cmInstances[1]) || (Array.isArray(view.cmInstances) && view.cmInstances[0]));
    if (!cm) return false;
    const doc = cm.getDoc();
    const cur = doc.getCursor();
    doc.replaceRange(snippet, cur);
    cm.save();
    cm.focus();
    view.updatePreviews();
    return true;
  }

  async saveFromToolbar() {
    if (!this.stepMode || !this.stepId) return;
    clearTimeout(this.editAutoSaveTimer);
    if (this.isEditing && this.editBuffer) {
      this.syncBufferFromDOM();
      this.editBuffer.isDraft = false;
      this.cardset.cards[this.cardset.index] = this.editBuffer;
      if (!this.cardset.meta) this.cardset.meta = {};
      this.cardset.meta.modified = getISOString();
    }
    await this.saveToServer();
    this.flashSaveBtn('Saved');
  }

  async saveToServer() {
    if (this.readOnly) return;
    if (!this.cardset) return;
    if (!this.stepMode && this.cardset.cards.length === 0) return;

    try {
      const data = { set: this.cardset, version: VERSION };
      if (this.stepMode) {
        if (!this.stepId) return;
        const res = await fetch('/recordings/' + encodeURIComponent(this.stepId) + '/content', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ content: JSON.stringify(data, null, 2) })
        });
        if (res.ok) {
          if (typeof window.syncFlashcardsSidebar === 'function') {
            window.syncFlashcardsSidebar(this.stepId, this.cardset.cards, this.cardset.index);
          }
        }
        return;
      }

      const res = await fetch('/flashcards/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (res.status === 403) {
        this.readOnly = true;
        location.reload(); 
        return;
      }
    } catch(e) {
      console.warn('Server save failed:', e);
    }
  }

  setupAutoSave() {
    if (this.cardset.cards.length > 0 && !this.readOnly && !this.stepMode) {
      this.saveToServer();
    }
    this.originalSaveSession = this.saveSession.bind(this);
    this.saveSession = () => {
      this.originalSaveSession();
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = setTimeout(() => {
        this.saveToServer();
      }, this.stepMode ? 100 : 2000);
    };
  }

  saveSession() {
    if (this.stepMode) return;
    localStorage.setItem('flashcards_mvc_session', JSON.stringify({ set: this.cardset }));
  }
  
  loadSession() {
    const stored = localStorage.getItem('flashcards_mvc_session');
    if (stored) {
      try {
        const data = JSON.parse(stored);
        this.cardset = new CardSet(data.set.meta.name, data.set.meta.filename);
        this.cardset.meta = data.set.meta;
        this.cardset.meta.loadedAt = getISOString();
        this.cardset.cards = data.set.cards.map(c => new Card(c.id, c.question, c.answers, c.info));
        this.cardset.index = data.set.index || 0;
      } catch(e) { console.error(e); }
    }
  }

  clearCache() {
    if(this.readOnly) {
      alert('Cannot clear cache in read-only mode');
      return;
    }
    if(confirm("Clear local cache? Server data preserved.")) {
      localStorage.removeItem('flashcards_mvc_session');
      this.loadFromServer().then(() => {
        this.update();
      });
    }
  }

  update() {
    const total = this.cardset.cards.length;
    if (this.cardset.index >= total && total > 0) this.cardset.index = 0;
    const card = total > 0 ? this.cardset.cards[this.cardset.index] : null;
    this.view.updateStatus(this.cardset.index, total, this.isQuiz, this.isEditing);
    if (this.stepMode) {
      const fcTabEdit = document.getElementById('fc-tab-edit');
      const fcEditorToolbar = document.getElementById('fc-editor-toolbar');
      const fcQuizBtn = document.getElementById('btn-quiz');
      const fcQuizHistBtn = document.getElementById('btn-quiz-history');
      if (fcTabEdit) fcTabEdit.style.display = this.isEditing ? 'none' : 'inline-flex';
      if (fcQuizBtn) fcQuizBtn.style.display = this.isEditing ? 'none' : 'inline-flex';
      if (fcQuizHistBtn) fcQuizHistBtn.style.display = this.isEditing ? 'none' : 'inline-flex';
      if (fcEditorToolbar) fcEditorToolbar.style.display = this.isEditing ? 'flex' : 'none';
      if (typeof window.syncFlashcardsSidebar === 'function' && this.stepId) {
        window.syncFlashcardsSidebar(this.stepId, this.cardset.cards, this.cardset.index);
      }
      this.updateMissedBadge();
      this.updateLiveStatsPanel();
    }
    if (this.isEditing && this.editBuffer) {
      this.view.renderEdit(this.editBuffer);
    } else if (card) {
      const isAnswered = this.isQuiz ? (this.quizScores[this.cardset.index] !== undefined) : false;
      if (!this.shuffledAnswersCache || this.shuffledAnswersCache.cardId !== card.id) {
        const answersCopy = [...card.answers];
        const shouldShuffle = (this.shuffleAnswers !== false);
        const arranged = shouldShuffle ? answersCopy.sort(() => Math.random() - 0.5) : answersCopy.sort((a, b) => a.id - b.id);
        this.shuffledAnswersCache = { cardId: card.id, answers: arranged };
      }
      const renderCard = new Card(card.id, card.question, this.shuffledAnswersCache.answers, card.info);
      this.view.renderStudy(renderCard, this.isQuiz, isAnswered);
      if(isAnswered) this.check(true);
    } else {
      this.view.renderStudy(null, false, false);
    }
  }

  handleAction() { if (this.isEditing) this.saveCard(); else this.check(); }
  
  check(isReplay = false) {
    const card = this.cardset.cards[this.cardset.index];
    const visualAnswers = this.shuffledAnswersCache.answers;
    let perfect = true;
    const resultStates = [];
    visualAnswers.forEach((ans, i) => {
      const cb = document.getElementById(`ans-chk-${i}`);
      if(!cb) return;
      cb.disabled = true;
      const checked = cb.checked;
      if (checked && ans.type === "false") perfect = false;
      if (!checked && ans.type === "true") perfect = false;
      resultStates.push({ index: i, checked: checked, type: ans.type });
    });
    if (this.isQuiz && !isReplay) {
      this.quizScores[this.cardset.index] = perfect;
      this.recordCardOutcome(card.id, perfect);
      if(this.cardset.index < this.cardset.cards.length) document.getElementById('btn-next').disabled = false;
      if (this.stepMode) this.updateLiveStatsPanel();
    }
    let expandedInfo = card.info || "";
    if (expandedInfo) {
      const positionMap = new Map();
      this.shuffledAnswersCache.answers.forEach((ans, idx) => {
        positionMap.set(ans.id, idx);
      });
      expandedInfo = expandedInfo.replace(/\$\{\s*answer[:]?\s*(\d+)(?:\s*\|\s*(\d+))?\s*\}/gi, (match, idStr, lenStr) => {
        const id = parseInt(idStr, 10);
        const targetAnswer = card.answers.find(a => a.id === id);
        if (!targetAnswer) return match;
        let text = targetAnswer.txt;
        if (lenStr) {
          const maxLength = parseInt(lenStr, 10);
          if (text.length > maxLength) {
            text = text.substring(0, maxLength) + '...';
          }
        }
        return text;
      });
      expandedInfo = expandedInfo.replace(/\$\{\s*idx[:]?\s*(\d+)\s*\}/gi, (match, idStr) => {
        const id = parseInt(idStr, 10);
        const shuffledIndex = positionMap.get(id);
        if (shuffledIndex !== undefined) {
          const displayNumber = shuffledIndex + 1;
          return `<span class="ans-id-badge">${displayNumber}</span>`;
        }
        return match;
      });
    }
    this.view.showFeedback(card, resultStates, expandedInfo);
  }

  next() {
    if (this.isQuiz && this.cardset.index === this.cardset.cards.length - 1) {
      this.showQuizResults();
    } else {
      this.cardset.index = (this.cardset.index + 1) % this.cardset.cards.length;
      this.shuffledAnswersCache = null;
      this.update();
    }
  }

  prev() {
    this.cardset.index = (this.cardset.index === 0) ? this.cardset.cards.length - 1 : this.cardset.index - 1;
    this.shuffledAnswersCache = null;
    this.update();
  }

  toggleEditMode() {
    if(this.readOnly) {
      alert('Cannot edit lab-associated flashcards in read-only mode');
      return;
    }
    if (this.isQuiz) {
      this.exitQuiz();
    }
    if(this.cardset.cards.length === 0) {
      this.addCard();
      return;
    }
    const card = this.cardset.cards[this.cardset.index];
    this.editBuffer = new Card(card.id, card.question, [...card.answers].sort((a,b)=>a.id-b.id), card.info);
    this.editBuffer.isDraft = card.isDraft;
    this.isEditing = true;
    this.update();
  }

  enterEditMode() {
    if (!this.isEditing) {
      this.toggleEditMode();
    }
  }

  exitEditMode() {
    if (this.isEditing) {
      this.cancelEdit();
    }
  }

  goToCard(index, edit = false) {
    if (index < 0 || index >= this.cardset.cards.length) return;
    clearTimeout(this.editAutoSaveTimer);
    if (this.isEditing) {
      const originalCard = this.cardset.cards[this.cardset.index];
      if (originalCard && originalCard.isDraft) {
        this.cardset.cards.splice(this.cardset.index, 1);
        if (index > this.cardset.index) index--;
      }
      this.isEditing = false;
      this.editBuffer = null;
    }
    this.cardset.index = Math.max(0, Math.min(index, this.cardset.cards.length - 1));
    this.shuffledAnswersCache = null;
    if (edit) {
      this.enterEditMode();
    } else {
      this.update();
    }
  }

  deleteCardAt(index) {
    if (this.readOnly) return;
    if (index < 0 || index >= this.cardset.cards.length) return;
    if (!confirm('Delete this card?')) return;
    this.cardset.cards.splice(index, 1);
    if (this.cardset.index >= this.cardset.cards.length) {
      this.cardset.index = Math.max(0, this.cardset.cards.length - 1);
    }
    this.isEditing = false;
    this.editBuffer = null;
    this.shuffledAnswersCache = null;
    this.saveSession();
    if (this.stepMode) this.saveToServer();
    this.update();
  }

  moveCard(fromIndex, toIndex) {
    if (this.readOnly) return;
    const len = this.cardset.cards.length;
    if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len || fromIndex === toIndex) return;
    const [moved] = this.cardset.cards.splice(fromIndex, 1);
    this.cardset.cards.splice(toIndex, 0, moved);
    this.cardset.index = toIndex;
    this.shuffledAnswersCache = null;
    this.saveSession();
    if (this.stepMode) this.saveToServer();
    this.update();
  }

  syncBufferFromDOM() {
    if(!this.editBuffer) return;
    if (Array.isArray(this.view.cmInstances)) {
      this.view.cmInstances.forEach(cm => { try { cm.save(); } catch (e) {} });
    }
    this.editBuffer.question = document.getElementById('edit-q').value;
    this.editBuffer.info = document.getElementById('edit-info').value;
    const domRows = document.querySelectorAll('.edit-row');
    this.editBuffer.answers = [];
    domRows.forEach((row, i) => {
      const txtArea = row.querySelector('textarea');
      this.editBuffer.answers.push(new Answer(parseInt(txtArea.dataset.id), txtArea.value, document.getElementById(`edit-type-${i}`).checked ? "true" : "false"));
    });
  }

  addAnswerRow() {
    this.syncBufferFromDOM();
    const ids = this.editBuffer.answers.map(a => a.id);
    let nextId = 1; while(ids.includes(nextId)) nextId++;
    this.editBuffer.answers.push(new Answer(nextId, "", "false"));
    this.update();
    this.scheduleEditAutoSave();
  }

  removeRow(id) {
    this.syncBufferFromDOM();
    this.editBuffer.answers = this.editBuffer.answers.filter(a => a.id !== id);
    this.update();
    this.scheduleEditAutoSave();
  }

  saveCard() {
    clearTimeout(this.editAutoSaveTimer);
    this.syncBufferFromDOM();
    this.editBuffer.isDraft = false;
    this.cardset.cards[this.cardset.index] = this.editBuffer;
    this.cardset.meta.modified = getISOString();
    this.saveSession();
    if (this.stepMode) this.saveToServer();
    this.isEditing = false;
    this.editBuffer = null;
    this.shuffledAnswersCache = null;
    this.update();
  }

  cancelEdit() {
    clearTimeout(this.editAutoSaveTimer);
    const originalCard = this.cardset.cards[this.cardset.index];
    if(originalCard.isDraft) {
      this.cardset.cards.splice(this.cardset.index, 1);
      this.cardset.index = Math.max(0, this.cardset.index - 1);
    }
    this.isEditing = false;
    this.editBuffer = null;
    this.update();
  }

  addCard() {
    if(this.readOnly) {
      alert('Cannot add cards in read-only mode');
      return;
    }
    if (this.isEditing && this.editBuffer) {
      this.syncBufferFromDOM();
      this.editBuffer.isDraft = false;
      this.cardset.cards[this.cardset.index] = this.editBuffer;
      if (this.stepMode) this.saveToServer();
    }
    const newCard = new Card(Date.now(), "", [
      new Answer(1, "", "false"), new Answer(2, "", "false"), new Answer(3, "", "false"), new Answer(4, "", "false")
    ]);
    newCard.isDraft = true;
    this.cardset.cards.push(newCard);
    this.cardset.index = this.cardset.cards.length - 1;
    this.toggleEditMode();
  }

  deleteCard() {
    if(this.readOnly) {
      alert('Cannot delete cards in read-only mode');
      return;
    }
    if(confirm("Delete this card?")) {
      this.cardset.cards.splice(this.cardset.index, 1);
      this.cardset.index = Math.max(0, this.cardset.index - 1);
      this.saveSession();
      this.update();
    }
  }
  
  togglePreview(key) { this.view.togglePreviewClass(key); }
  
  quizStatsKey() {
    const base = this.stepId || (this.cardset && this.cardset.meta ? this.cardset.meta.name : '') || 'default';
    return `ctlabs_fc_quiz_stats_${base}`;
  }

  loadQuizStats() {
    try {
      const raw = localStorage.getItem(this.quizStatsKey());
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          history: Array.isArray(parsed.history) ? parsed.history : [],
          missedIds: Array.isArray(parsed.missedIds) ? parsed.missedIds.map(String) : [],
          wrongCounts: (parsed.wrongCounts && typeof parsed.wrongCounts === 'object') ? parsed.wrongCounts : {}
        };
      }
    } catch (e) {}
    return { history: [], missedIds: [], wrongCounts: {} };
  }

  saveQuizStats(stats) {
    try {
      localStorage.setItem(this.quizStatsKey(), JSON.stringify(stats));
    } catch (e) {}
    this.updateMissedBadge(stats);
  }

  recordCardOutcome(cardId, isCorrect) {
    if (cardId === undefined || cardId === null) return;
    const idStr = String(cardId);
    const stats = this.loadQuizStats();
    if (isCorrect) {
      stats.missedIds = stats.missedIds.filter(id => id !== idStr);
    } else {
      if (!stats.missedIds.includes(idStr)) stats.missedIds.push(idStr);
      stats.wrongCounts[idStr] = (stats.wrongCounts[idStr] || 0) + 1;
    }
    this.saveQuizStats(stats);
  }

  updateMissedBadge(statsOverride = null) {
    const badge = document.getElementById('fc-missed-badge');
    if (!badge) return;
    const stats = statsOverride || this.loadQuizStats();
    const deck = this.fullDeckCards || (this.cardset ? this.cardset.cards : []);
    const validIds = new Set(deck.map(c => String(c.id)));
    const count = stats.missedIds.filter(id => validIds.has(id)).length;
    badge.textContent = String(count);
    badge.style.display = count > 0 ? 'inline-block' : 'none';
  }

  getMissedCardsFromDeck() {
    const stats = this.loadQuizStats();
    const deck = this.fullDeckCards || (this.cardset ? this.cardset.cards : []);
    const missedSet = new Set(stats.missedIds);
    return deck.filter(c => missedSet.has(String(c.id)));
  }

  toggleQuiz() {
    const quizBtn = document.getElementById('btn-quiz');
    if (quizBtn) quizBtn.blur();
    if (this.isQuiz) {
      this.exitQuiz();
    } else {
      this.startQuiz(null);
    }
  }

  startQuiz(cardsSubset = null) {
    if (!this.fullDeckCards) {
      this.fullDeckCards = [...this.cardset.cards];
    }
    const source = Array.isArray(cardsSubset) && cardsSubset.length > 0 ? [...cardsSubset] : [...this.fullDeckCards];
    if (source.length === 0) return;

    for (let i = source.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [source[i], source[j]] = [source[j], source[i]];
    }

    this.isQuiz = true;
    this.quizSubsetMode = !!(Array.isArray(cardsSubset) && cardsSubset.length > 0);
    this.cardset.cards = source;
    this.cardset.index = 0;
    this.quizScores = [];
    clearInterval(this.timer.interval);
    this.timer.seconds = 0;
    document.getElementById('timer-display').innerText = '00:00';
    this.timer.interval = setInterval(() => {
      this.timer.seconds++;
      const min = Math.floor(this.timer.seconds/60).toString().padStart(2,'0');
      const sec = (this.timer.seconds%60).toString().padStart(2,'0');
      document.getElementById('timer-display').innerText = `${min}:${sec}`;
    }, 1000);
    this.shuffledAnswersCache = null;
    this.update();
  }

  startMissedQuiz() {
    this.closeModal();
    const missed = this.getMissedCardsFromDeck();
    if (missed.length === 0) {
      alert('No missed cards to study!');
      return;
    }
    this.startQuiz(missed);
  }

  removeMissedCard(cardId) {
    const idStr = String(cardId);
    const stats = this.loadQuizStats();
    stats.missedIds = stats.missedIds.filter(id => id !== idStr);
    this.saveQuizStats(stats);
    this.showQuizHistoryModal();
  }

  clearMissedCards() {
    const stats = this.loadQuizStats();
    stats.missedIds = [];
    this.saveQuizStats(stats);
    this.showQuizHistoryModal();
  }

  clearQuizHistory() {
    const stats = this.loadQuizStats();
    stats.history = [];
    this.saveQuizStats(stats);
    this.showQuizHistoryModal();
  }

  formatQuizTimestamp(ts) {
    try {
      const d = new Date(ts);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' +
             d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  showQuizHistoryModal() {
    const stats = this.loadQuizStats();
    const missedCards = this.getMissedCardsFromDeck();
    const esc = (s) => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

    const missedHtml = missedCards.length === 0
      ? `<div style="color: #64748b; font-size: 0.85em; font-style: italic; padding: 8px 0;">No missed cards right now — nice work!</div>`
      : `<div style="display: flex; flex-direction: column; gap: 6px; max-height: 180px; overflow-y: auto;">
          ${missedCards.map(c => {
            const q = String(c.question || '').replace(/\s+/g, ' ').trim();
            const preview = q.length > 90 ? q.slice(0, 90) + '...' : (q || `Card #${c.id}`);
            const cnt = stats.wrongCounts[String(c.id)] || 1;
            return `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; background: #0f172a; border: 1px solid #334155; border-radius: 6px;">
              <span style="font-size: 0.84em; color: #e2e8f0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(preview)}</span>
              <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                <span style="font-size: 0.72em; color: #fca5a5; background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.3); padding: 1px 6px; border-radius: 999px;">${cnt}x</span>
                <button type="button" onclick="app.removeMissedCard('${esc(c.id)}')" title="Remove from missed list" style="background: transparent; border: none; color: #94a3b8; cursor: pointer; font-size: 0.9em; padding: 0 3px;">&times;</button>
              </div>
            </div>`;
          }).join('')}
        </div>`;

    const historyHtml = stats.history.length === 0
      ? `<div style="color: #64748b; font-size: 0.85em; font-style: italic; padding: 8px 0;">No quiz attempts recorded yet.</div>`
      : `<div style="display: flex; flex-direction: column; gap: 5px; max-height: 200px; overflow-y: auto;">
          ${stats.history.map(h => {
            const c = h.pct >= 80 ? '#34d399' : (h.pct >= 50 ? '#38bdf8' : '#f87171');
            const m = String(Math.floor((h.elapsedSec || 0) / 60)).padStart(2, '0');
            const s = String((h.elapsedSec || 0) % 60).padStart(2, '0');
            const tag = h.subset ? `<span style="font-size:0.7em; color:#fca5a5; background:rgba(239,68,68,0.14); padding:1px 5px; border-radius:4px;">Missed</span>` : '';
            return `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; font-size: 0.82em;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-weight: 700; color: ${c}; min-width: 38px;">${h.pct}%</span>
                <span style="color: #cbd5e1;">${h.correct}/${h.total}</span>
                ${tag}
              </div>
              <div style="display: flex; align-items: center; gap: 10px; color: #94a3b8; font-size: 0.9em;">
                <span><i class="fas fa-clock"></i> ${m}:${s}</span>
                <span>${esc(this.formatQuizTimestamp(h.ts))}</span>
              </div>
            </div>`;
          }).join('')}
        </div>`;

    const body = `
      <div style="display: flex; flex-direction: column; gap: 14px;">
        <div>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
            <span style="font-weight: 600; font-size: 0.85em; color: #fca5a5; text-transform: uppercase; letter-spacing: 0.04em;"><i class="fas fa-bullseye"></i> Missed Cards (${missedCards.length})</span>
            ${missedCards.length > 0 ? `<button type="button" onclick="app.clearMissedCards()" style="background: transparent; border: none; color: #94a3b8; font-size: 0.76em; cursor: pointer; text-decoration: underline;">Clear missed</button>` : ''}
          </div>
          ${missedHtml}
        </div>
        <div>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
            <span style="font-weight: 600; font-size: 0.85em; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.04em;"><i class="fas fa-history"></i> Quiz History (${stats.history.length})</span>
            ${stats.history.length > 0 ? `<button type="button" onclick="app.clearQuizHistory()" style="background: transparent; border: none; color: #94a3b8; font-size: 0.76em; cursor: pointer; text-decoration: underline;">Clear history</button>` : ''}
          </div>
          ${historyHtml}
        </div>
      </div>`;

    const studyBtn = missedCards.length > 0
      ? `<button type="button" class="w3-button w3-round" style="background: #b91c1c; color: #ffffff; font-weight: 600; margin-right: 6px;" onclick="app.startMissedQuiz()"><i class="fas fa-bullseye"></i> Study Missed (${missedCards.length})</button>`
      : '';
    const footer = `${studyBtn}<button type="button" class="w3-button w3-round" style="background: #334155; color: #f8fafc;" onclick="app.closeModal()">Close</button>`;
    this.view.showModal('Quiz History & Missed Cards', body, footer);
  }

  showQuizResults(earlyExit = false) {
    clearInterval(this.timer.interval);
    const answered = this.quizScores.filter(s => s !== undefined).length;
    const correct = this.quizScores.filter(s => s === true).length;
    const totalCards = this.cardset.cards.length;
    const base = answered;
    const pct = base > 0 ? Math.round((correct / base) * 100) : 0;

    const stats = this.loadQuizStats();
    if (answered > 0) {
      stats.history.unshift({
        ts: Date.now(),
        pct: pct,
        correct: correct,
        wrong: base - correct,
        total: base,
        elapsedSec: this.timer.seconds,
        subset: this.quizSubsetMode
      });
      stats.history = stats.history.slice(0, 20);
      this.saveQuizStats(stats);
    }

    const missedThisRun = [];
    this.cardset.cards.forEach((c, idx) => {
      if (this.quizScores[idx] === false) missedThisRun.push(c);
    });
    const savedMissedCount = this.getMissedCardsFromDeck().length;

    const esc = (s) => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    let extraHTML = '';
    if (missedThisRun.length > 0) {
      extraHTML += `<div style="width: 100%; text-align: left; background: #0f172a; border: 1px solid rgba(239,68,68,0.35); border-radius: 6px; padding: 8px 10px;">
        <div style="font-size: 0.74em; font-weight: 700; color: #fca5a5; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 5px;">Answered Wrong (${missedThisRun.length})</div>
        <div style="max-height: 110px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; font-size: 0.8em; color: #e2e8f0;">
          ${missedThisRun.map(c => {
            const q = String(c.question || '').replace(/\s+/g, ' ').trim();
            return `<div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">&bull; ${esc(q || `Card #${c.id}`)}</div>`;
          }).join('')}
        </div>
      </div>`;
    }
    if (stats.history.length > 0) {
      extraHTML += `<div style="width: 100%; text-align: left; background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 8px 10px;">
        <div style="font-size: 0.74em; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 5px;">Recent History</div>
        <div style="display: flex; flex-direction: column; gap: 3px; font-size: 0.78em;">
          ${stats.history.slice(0, 4).map(h => {
            const col = h.pct >= 80 ? '#34d399' : (h.pct >= 50 ? '#38bdf8' : '#f87171');
            return `<div style="display:flex; justify-content:space-between; color:#cbd5e1;">
              <span><strong style="color:${col};">${h.pct}%</strong> (${h.correct}/${h.total})${h.subset ? ' &middot; Missed' : ''}</span>
              <span style="color:#64748b;">${esc(this.formatQuizTimestamp(h.ts))}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }

    const chart = this.getChartHTML(correct, base - correct, base);
    const title = this.quizSubsetMode ? "Missed Cards Quiz" : (earlyExit ? "Partial Results" : "Final Results");
    const subtext = `Answered: ${answered} / ${totalCards}`;
    const min = String(Math.floor(this.timer.seconds / 60)).padStart(2, '0');
    const sec = String(this.timer.seconds % 60).padStart(2, '0');
    this.view.renderResults(correct, base, chart, title, subtext, `${min}:${sec}`, extraHTML, savedMissedCount);
  }

  restartQuiz() {
    const wasSubset = this.quizSubsetMode;
    this.exitQuiz();
    setTimeout(() => {
      if (wasSubset) this.startMissedQuiz();
      else this.toggleQuiz();
    }, 100);
  }

  exitQuiz() {
    this.isQuiz = false;
    this.fullDeckCards = null;
    this.quizSubsetMode = false;
    clearInterval(this.timer.interval);
    if (this.fullDeckCards) {
      this.cardset.cards = this.fullDeckCards;
      this.fullDeckCards = null;
    }
    this.quizSubsetMode = false;
    this.quizScores = [];
    this.timer.seconds = 0;
    document.getElementById('timer-display').innerText = "00:00";
    this.shuffledAnswersCache = null;
    this.update();
  }

  getChartHTML(correct, wrong, total) {
    const cPct = total > 0 ? (correct / total) * 100 : 0;
    const wPct = total > 0 ? (wrong / total) * 100 : 0;
    return `<div class="chart-container"><div class="chart-bar-wrapper"><div style="width: 56px; font-size: 0.82em; font-weight: 600; color: #34d399;">Correct</div><div class="chart-track"><div class="chart-fill chart-fill-correct" style="width:${cPct}%"></div></div><div style="width: 24px; text-align: right; font-size: 0.84em; font-weight: 600; color: #e2e8f0;">${correct}</div></div><div class="chart-bar-wrapper"><div style="width: 56px; font-size: 0.82em; font-weight: 600; color: #f87171;">Wrong</div><div class="chart-track"><div class="chart-fill chart-fill-wrong" style="width:${wPct}%"></div></div><div style="width: 24px; text-align: right; font-size: 0.84em; font-weight: 600; color: #e2e8f0;">${wrong}</div></div></div>`;
  }

  newSet() { const n = prompt("Set Name:"); if(n) { this.cardset = new CardSet(n); this.saveSession(); this.update(); } }
  triggerFileImport() { document.getElementById('file-input').click(); }
  handleFileImport(e) {
    const f = e.target.files[0]; if(!f) return;
    const r = new FileReader();
    r.onload = (evt) => {
      try {
        const data = JSON.parse(evt.target.result);
        let sourceMeta = null;
        let sourceCards = [];
        let setName = f.name.replace('.json','');
        if (data.set) {
          sourceMeta = data.set.meta;
          sourceCards = data.set.cards;
        } else if (data.card && data.card.set) {
          sourceMeta = data.card.set.meta;
          sourceCards = data.card.set.cards;
        } else if (data.cards) {
          sourceMeta = data.meta;
          sourceCards = data.cards;
        } else if (Array.isArray(data)) {
          sourceCards = data;
        }
        if (!sourceCards) throw new Error("No cards found");
        this.cardset = new CardSet(setName, f.name);
        this.cardset.cards = sourceCards.map(c => new Card(c.id, c.question, c.answers, c.info));
        if (sourceMeta) {
          if (sourceMeta.name) this.cardset.meta.name = sourceMeta.name;
          if (sourceMeta.created) this.cardset.meta.created = convertTo24h(sourceMeta.created);
          if (sourceMeta.modified) this.cardset.meta.modified = convertTo24h(sourceMeta.modified);
        }
        this.saveSession();
        if (this.stepMode) {
          this.saveToServer().then(() => {
            const importedName = this.cardset && this.cardset.meta ? String(this.cardset.meta.name || '').trim() : '';
            if (importedName && this.stepId && typeof window.renameStepTitle === 'function') {
              window.renameStepTitle(this.stepId, importedName);
            }
          });
        }
        this.update();
      } catch(err) { alert("Invalid JSON: " + err.message); console.error(err); }
    };
    r.readAsText(f);
  }

  exportSet() {
    const defaultName = this.cardset.meta.name.replace(/ /g, '_');
    const filename = prompt("Export Filename:", defaultName);
    if (filename) {
      const data = { set: this.cardset, version: VERSION };
      const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
      const a = document.createElement('a');
      a.download = filename.endsWith('.json') ? filename : filename + ".json";
      a.href = URL.createObjectURL(blob);
      a.click();
    }
  }

  openRawImport() {
    this.view.showModal("Import via Paste",
      `<div class="import-hint-box w3-text-blue"><strong>Format:</strong> Question text, then options on new lines starting with <strong>a)</strong>, <strong>1.</strong>, etc.</div><textarea id="raw-import-area" class="w3-input" style="height:200px;" placeholder="e.g.\nWhat is 2+2?\na) 3\nb) 4" oninput="app.view.autoExpand(this)"></textarea>`,
      `<button class="w3-button w3-blue w3-round" onclick="app.processRawImport()">Import Card</button>`
    );
  }

  processRawImport() {
    const text = document.getElementById('raw-import-area').value;
    if(!text.trim()) return;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l !== "");
    let q = ""; let ansObjects = [];
    let nextId = 1;
    lines.forEach(line => {
      if (/^[a-zA-Z0-9][\.\)]/.test(line)) {
        const txt = line.replace(/^[a-zA-Z0-9][\.\)]\s*/, "");
        ansObjects.push(new Answer(nextId++, txt, "false"));
      } else if (ansObjects.length > 0) { ansObjects[ansObjects.length - 1].txt += " " + line;
      } else { q += (q ? "\n" : "") + line; }
    });
    if (q && ansObjects.length > 0) {
      const newCard = new Card(Date.now(), q, ansObjects);
      newCard.isDraft = true;
      this.cardset.cards.push(newCard);
      this.cardset.index = this.cardset.cards.length - 1;
      this.view.closeModal();
      this.toggleEditMode();
    }
  }

  showSetInfo() {
    const m = this.cardset.meta;
    const h = `
    <table class="info-table">
    <tr><td class="info-key">Name</td><td>${m.name}</td></tr>
    <tr><td class="info-key">File</td><td>${m.filename}</td></tr>
    <tr><td class="info-key">Cards</td><td>${this.cardset.cards.length}</td></tr>
    <tr><td class="info-key">Created</td><td>${m.created}</td></tr>
    <tr><td class="info-key">Modified</td><td>${m.modified}</td></tr>
    <tr><td class="info-key">Loaded</td><td>${m.loadedAt || 'N/A'}</td></tr>
    <tr><td class="info-key">App Version</td><td>${VERSION}</td></tr>
    </table>`;
    this.view.showModal("Set Info", h, `<button class="w3-button w3-blue w3-round" onclick="app.closeModal()">Close</button>`);
  }

  updateLiveStatsPanel() {
    const panel = document.getElementById('fc-quiz-stats-panel');
    if (!panel || !this.isQuiz || this.isEditing) return;
    const total = this.cardset.cards.length;
    const answered = this.quizScores.filter(s => s !== undefined).length;
    const correct = this.quizScores.filter(s => s === true).length;
    const wrong = answered - correct;
    const pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;

    const pctEl = document.getElementById('fc-live-pct');
    const ansEl = document.getElementById('fc-live-answered');
    const barsEl = document.getElementById('fc-live-bars');
    const dotsEl = document.getElementById('fc-live-dots');
    const modeBadge = document.getElementById('fc-quiz-mode-badge');
    const histSec = document.getElementById('fc-live-history-section');
    const histEl = document.getElementById('fc-live-history');
    if (modeBadge) modeBadge.style.display = this.quizSubsetMode ? 'block' : 'none';
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (ansEl) ansEl.textContent = `${answered} / ${total}`;
    if (barsEl) barsEl.innerHTML = this.getChartHTML(correct, wrong, answered);
    if (histSec && histEl) {
      const stats = this.loadQuizStats();
      if (stats.history.length > 0) {
        histSec.style.display = 'block';
        histEl.innerHTML = stats.history.slice(0, 3).map(h => {
          const col = h.pct >= 80 ? '#34d399' : (h.pct >= 50 ? '#38bdf8' : '#f87171');
          return `<div style="display:flex; justify-content:space-between; color:#cbd5e1;">
            <span><strong style="color:${col};">${h.pct}%</strong> (${h.correct}/${h.total})</span>
            <span style="color:#64748b;">${this.formatQuizTimestamp(h.ts)}</span>
          </div>`;
        }).join('');
      } else {
        histSec.style.display = 'none';
      }
    }
    if (dotsEl) {
      dotsEl.innerHTML = this.cardset.cards.map((_, idx) => {
        const score = this.quizScores[idx];
        const isCurrent = (idx === this.cardset.index);
        let bg = '#0f172a';
        let border = '#475569';
        let color = '#94a3b8';
        if (score === true) {
          bg = 'rgba(16, 185, 129, 0.2)';
          border = '#10b981';
          color = '#34d399';
        } else if (score === false) {
          bg = 'rgba(239, 68, 68, 0.2)';
          border = '#ef4444';
          color = '#f87171';
        }
        if (isCurrent) {
          border = '#f59e0b';
          if (score === undefined) color = '#fbbf24';
        }
        return `<span style="width: 24px; height: 24px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.76em; font-weight: 700; background: ${bg}; border: 1.5px solid ${border}; color: ${color};">${idx + 1}</span>`;
      }).join('');
    }
  }

  showLiveStats() {
    const correct = this.quizScores.filter(s => s === true).length;
    const answered = this.quizScores.filter(s => s !== undefined).length;
    const chart = this.getChartHTML(correct, answered - correct, answered);
    this.view.showModal("Quiz Progress", `<div style="text-align:center; margin-bottom:10px; font-size:2em; font-weight:bold; color:var(--primary)">${answered > 0 ? Math.round(correct/answered*100) : 0}%</div>${chart}`, `<button class="w3-button w3-blue w3-round" onclick="app.closeModal()">Close</button>`);
  }

  closeModal() {
    this.view.closeModal();
  }

}

let app;
function initFlashcardsApp() {
  if (document.getElementById('card-app') && typeof FlashCardsController !== 'undefined') {
    if (!window.flashcardsApp) {
      window.flashcardsApp = new FlashCardsController(new FlashCardsView());
      app = window.flashcardsApp;
    }
  }
}
initFlashcardsApp();
document.addEventListener('DOMContentLoaded', initFlashcardsApp);
