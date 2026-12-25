/* HR Legal Full-text Ingestion
 * PDF/TXT extraction runs in the browser. Original files are stored in the
 * existing private hr-docs bucket. No external AI, OCR, or employee data.
 */
(function () {
  'use strict';

  const PDFJS_VERSION = '6.5.438';
  const PDFJS_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@' + PDFJS_VERSION + '/build/';
  const MAX_FILE_BYTES = 25 * 1024 * 1024;
  const MAX_PAGES = 800;
  const MAX_TEXT_CHARS = 2000000;
  const BATCH_SIZE = 100;
  const ROOT_ID = 'hxh';
  const PANEL_ID = 'hr-law-ingestion-panel';
  let pdfjsPromise = null;
  let observer = null;
  let scheduled = false;

  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);

  function supabaseClient() {
    try { if (typeof sb !== 'undefined' && sb) return sb; } catch (_) {}
    return window.sb || null;
  }

  function hxd() {
    try { if (typeof HXD !== 'undefined' && HXD) return HXD; } catch (_) {}
    return window.HXD || null;
  }

  function isHr() {
    try { if (typeof hr === 'function') return !!hr(); } catch (_) {}
    try {
      const me = typeof ME !== 'undefined' ? ME : window.ME;
      return !!me && ['hr', 'admin'].includes(String(me.role || '').toLowerCase());
    } catch (_) { return false; }
  }

  function libraryRows() {
    const data = hxd();
    if (!data || typeof data.rows !== 'function') return [];
    return (data.rows('law_docs') || []).filter(row =>
      row && row.id != null && row.title && row.group_key !== 'hr_code_catalog'
    );
  }

  function activeDocsTab(root) {
    return Array.from(root.querySelectorAll('button')).some(button =>
      /lawGo\(\s*['"]docs['"]/.test(button.getAttribute('onclick') || '') &&
      button.classList.contains('p')
    );
  }

  function status(message, type) {
    const box = document.getElementById('hr-law-ingest-status');
    if (!box) return;
    box.className = 'hr-law-ingest-status ' + (type || 'info');
    box.textContent = String(message || '');
    box.hidden = !message;
  }

  function progress(percent, message) {
    const wrap = document.getElementById('hr-law-ingest-progress');
    const bar = document.getElementById('hr-law-ingest-progress-bar');
    const label = document.getElementById('hr-law-ingest-progress-text');
    if (!wrap || !bar || !label) return;
    wrap.hidden = false;
    bar.style.width = Math.max(0, Math.min(100, Number(percent) || 0)) + '%';
    label.textContent = message || '';
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, (byte, index) =>
      ([4, 6, 8, 10].includes(index) ? '-' : '') + byte.toString(16).padStart(2, '0')
    ).join('');
  }

  async function sha256(buffer) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Trình duyệt cần HTTPS và hỗ trợ SHA-256 để xác minh file gốc.');
    }
    const digest = await window.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function safeFileName(name) {
    return String(name || 'legal-document.pdf')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9._-]+/g, '_')
      .replace(/_+/g, '_')
      .slice(-100) || 'legal-document.pdf';
  }

  async function loadPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_BASE + 'pdf.mjs').then(module => {
        module.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.mjs';
        return module;
      }).catch(error => {
        pdfjsPromise = null;
        throw new Error('Không tải được PDF.js: ' + (error && error.message || error));
      });
    }
    return pdfjsPromise;
  }

  function pageLines(items) {
    const groups = [];
    (items || []).forEach(item => {
      const value = String(item && item.str || '').replace(/\s+/g, ' ').trim();
      if (!value) return;
      const transform = item.transform || [];
      const x = Number(transform[4]) || 0;
      const y = Number(transform[5]) || 0;
      let group = groups.find(row => Math.abs(row.y - y) <= 2.2);
      if (!group) {
        group = { y: y, items: [] };
        groups.push(group);
      }
      group.items.push({ x: x, value: value });
    });
    return groups.sort((a, b) => b.y - a.y).map(row =>
      row.items.sort((a, b) => a.x - b.x).map(item => item.value).join(' ')
        .replace(/[ \t]+([,.;:!?%)\]])/g, '$1')
        .replace(/([(])\s+/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim()
    ).filter(Boolean);
  }

  async function extractPdf(file, onProgress) {
    const pdfjs = await loadPdfJs();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({
      data: bytes,
      isEvalSupported: false,
      useWorkerFetch: false,
      disableAutoFetch: true,
      disableStream: true,
      useSystemFonts: true
    });
    const pdf = await task.promise;
    if (!pdf.numPages || pdf.numPages > MAX_PAGES) {
      await task.destroy();
      throw new Error('PDF có ' + (pdf.numPages || 0) + ' trang. Giới hạn mỗi lần nhập là ' + MAX_PAGES + ' trang.');
    }
    const pages = [];
    let charCount = 0;
    try {
      for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
        const page = await pdf.getPage(pageNo);
        const textContent = await page.getTextContent({ includeMarkedContent: false });
        const lines = pageLines(textContent.items);
        charCount += lines.join('\n').length;
        if (charCount > MAX_TEXT_CHARS) {
          throw new Error('Văn bản vượt giới hạn 2.000.000 ký tự. Hãy chia file thành các phần nhỏ hơn.');
        }
        if (lines.length) pages.push({ pageNumber: pageNo, lines: lines });
        page.cleanup();
        if (typeof onProgress === 'function') {
          onProgress(10 + Math.round(pageNo / pdf.numPages * 55), 'Đang đọc trang ' + pageNo + '/' + pdf.numPages + '…');
        }
      }
    } finally {
      await task.destroy();
    }
    if (!pages.length || charCount < 100) {
      throw new Error('PDF không có lớp văn bản đủ đọc. Có thể đây là PDF scan ảnh; hệ thống chưa OCR hoặc suy đoán nội dung. Hãy dùng bản PDF có lớp chữ hoặc TXT đã kiểm tra.');
    }
    return { pages: pages, fullText: pages.map(page => page.lines.join('\n')).join('\n\n') };
  }

  async function extractText(file) {
    const text = await file.text();
    if (text.length > MAX_TEXT_CHARS) throw new Error('Văn bản vượt giới hạn 2.000.000 ký tự.');
    if (text.trim().length < 100) throw new Error('File văn bản trống hoặc quá ngắn.');
    const pages = text.split(/\f/).map((value, index) => ({
      pageNumber: index + 1,
      text: value
    }));
    return { pages: pages, fullText: text };
  }

  function selectedDocument() {
    const select = document.getElementById('hr-law-ingest-document');
    return libraryRows().find(row => String(row.id) === String(select && select.value));
  }

  function renderSelects() {
    const rows = libraryRows();
    ['hr-law-ingest-document', 'hr-law-relation-source', 'hr-law-relation-target'].forEach(id => {
      const select = document.getElementById(id);
      if (!select) return;
      const oldValue = select.value;
      select.innerHTML = '<option value="">Chọn văn bản…</option>' + rows.map(row =>
        '<option value="' + escapeHtml(row.id) + '">' +
        escapeHtml((row.doc_no ? row.doc_no + ' · ' : '') + row.title) +
        '</option>'
      ).join('');
      if (rows.some(row => String(row.id) === oldValue)) select.value = oldValue;
    });
    renderDocumentSummary();
  }

  function renderDocumentSummary() {
    const box = document.getElementById('hr-law-ingest-source');
    const doc = selectedDocument();
    if (!box) return;
    if (!doc) {
      box.textContent = 'Chọn một văn bản có sẵn trong thư viện.';
      return;
    }
    const extracted = doc.content_extracted_at
      ? 'Đã nhập toàn văn · ' + Number(doc.content_char_count || 0).toLocaleString('vi-VN') + ' ký tự'
      : 'Chưa nhập toàn văn';
    box.innerHTML = '<b>' + escapeHtml(doc.doc_no || 'Chưa có số hiệu') + '</b> · ' +
      escapeHtml(doc.title) + '<div class="mu" style="font-size:11px;margin-top:3px">' +
      escapeHtml(extracted) + (doc.source_file_name ? ' · ' + escapeHtml(doc.source_file_name) : '') +
      '</div>' + (doc.url ? '<a href="' + escapeHtml(doc.url) +
        '" target="_blank" rel="noopener noreferrer">Mở nguồn pháp luật chính thức</a>' : '');
  }

  function renderPreview(parsed, fileName, hash) {
    const box = document.getElementById('hr-law-ingest-preview');
    if (!box) return;
    const stats = parsed.stats;
    const examples = parsed.sections.slice(0, 5).map(section => {
      const citation = [
        section.chapter_no ? 'Chương ' + section.chapter_no : '',
        section.article_no ? 'Điều ' + section.article_no : '',
        section.clause_no ? 'khoản ' + section.clause_no : '',
        section.point_ref ? 'điểm ' + section.point_ref : '',
        section.page_start ? 'tr. ' + section.page_start : ''
      ].filter(Boolean).join(' · ');
      return '<div class="hr-law-ingest-preview-item"><b>' +
        escapeHtml(citation || section.section_type) + '</b><span>' +
        escapeHtml((section.heading || section.content || '').slice(0, 220)) + '</span></div>';
    }).join('');
    box.innerHTML = '<div class="hr-law-ingest-stats">' +
      [['Trang', stats.page_count], ['Điều', stats.article_count], ['Khoản', stats.clause_count],
       ['Điểm', stats.point_count], ['Đoạn chỉ mục', stats.section_count]].map(item =>
        '<span><b>' + item[1] + '</b><small>' + item[0] + '</small></span>'
      ).join('') + '</div><div class="mu" style="font-size:11px;margin:7px 0">File: ' +
      escapeHtml(fileName) + ' · ' + Number(stats.character_count).toLocaleString('vi-VN') +
      ' ký tự · SHA-256 ' + escapeHtml(hash.slice(0, 20)) + '…</div>' +
      (stats.has_article_structure ? '' :
        '<div class="hr-law-ingest-warning">Chưa nhận diện được cấu trúc Điều/Khoản. Chỉ có thể lập chỉ mục toàn văn; không tạo trích dẫn Điều/Khoản suy đoán.</div>') +
      examples;
    box.hidden = false;
  }

  function injectStyles() {
    if (document.getElementById('hr-law-ingestion-css')) return;
    const style = document.createElement('style');
    style.id = 'hr-law-ingestion-css';
    style.textContent = [
      '.hr-law-ingestion-panel{padding:18px;margin:0 0 14px;border:1px solid var(--bd);border-radius:18px}',
      '.hr-law-ingestion-head{display:flex;justify-content:space-between;gap:16px;align-items:center;margin-bottom:14px}',
      '.hr-law-ingestion-head h3{font-size:16px;margin:4px 0 5px}',
      '.hr-law-ingestion-head p{font-size:12px;color:var(--mu);margin:0;max-width:760px}',
      '.hr-law-ingestion-kicker{font-size:10px;letter-spacing:.12em;font-weight:800;color:var(--ac)}',
      '.hr-law-ingestion-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}',
      '.hr-law-ingestion-form{min-width:0;display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid var(--bd);border-radius:14px;background:var(--bg-elev,var(--cd-solid))}',
      '.hr-law-ingestion-form h4{font-size:14px;margin:0}',
      '.hr-law-ingestion-form label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:650}',
      '.hr-law-field{width:100%;min-width:0;border:1px solid var(--bd);border-radius:9px;background:var(--cd-solid);color:var(--tx);padding:9px 10px;font:inherit;font-size:12px}',
      '.hr-law-ingest-source{padding:9px 10px;border-radius:10px;background:var(--ac-soft);font-size:12px;line-height:1.5}',
      '.hr-law-ingest-source a{display:inline-block;margin-top:4px;color:var(--ac)}',
      '.hr-law-ingest-progress{display:grid;gap:5px;font-size:11px;color:var(--mu)}',
      '.hr-law-ingest-progress-track{height:7px;background:var(--bd);border-radius:99px;overflow:hidden}',
      '.hr-law-ingest-progress-track div{width:0;height:100%;background:var(--ac);transition:width .2s}',
      '.hr-law-ingest-status{padding:9px 11px;border-radius:10px;background:var(--ac-soft);font-size:12px;white-space:pre-wrap}',
      '.hr-law-ingest-status.error{background:color-mix(in srgb,var(--no,#d33) 11%,var(--cd-solid));color:var(--no,#c33)}',
      '.hr-law-ingest-status.warning{background:color-mix(in srgb,var(--warn,#b88719) 13%,var(--cd-solid));color:var(--tx)}',
      '.hr-law-ingest-status.success{background:color-mix(in srgb,var(--ok,#168b50) 11%,var(--cd-solid));color:var(--ok,#168b50)}',
      '.hr-law-ingest-preview{border-top:1px solid var(--bd);padding-top:10px;font-size:11px}',
      '.hr-law-ingest-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}',
      '.hr-law-ingest-stats span{background:var(--bg-elev,var(--cd-solid));border:1px solid var(--bd);border-radius:9px;padding:7px;text-align:center}',
      '.hr-law-ingest-stats b{display:block;font-size:17px}',
      '.hr-law-ingest-stats small{font-size:10px;color:var(--mu)}',
      '.hr-law-ingest-preview-item{padding:6px 0;border-bottom:1px solid var(--bd);display:grid;gap:3px}',
      '.hr-law-ingest-preview-item span{color:var(--mu);line-height:1.45}',
      '.hr-law-ingest-warning{padding:8px;background:color-mix(in srgb,var(--warn,#b88719) 13%,var(--cd-solid));border-radius:9px;margin:7px 0}',
      '.hr-law-relation-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.hr-law-verify{flex-direction:row!important;align-items:center}',
      '.hr-law-verify input{width:auto}',
      '.hr-law-relation-item{display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-top:1px solid var(--bd);font-size:11px}',
      '.hr-law-relation-item>span{flex:1;min-width:0}',
      '.hr-law-relation-item button{padding:3px 7px;min-height:25px}',
      '@media(max-width:860px){.hr-law-ingestion-grid{grid-template-columns:1fr}}',
      '@media(max-width:500px){.hr-law-ingestion-head{align-items:flex-start}.hr-law-ingest-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.hr-law-relation-row{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function makePanel() {
    const panel = document.createElement('section');
    panel.id = PANEL_ID;
    panel.className = 'cd hr-law-ingestion-panel';
    panel.innerHTML = [
      '<div class="hr-law-ingestion-head"><div>',
      '<div class="hr-law-ingestion-kicker">LEGAL KNOWLEDGE PIPELINE · HR ONLY</div>',
      '<h3><i class="ti ti-file-scan"></i> Nhập toàn văn & lập chỉ mục Điều/Khoản</h3>',
      '<p>Đọc PDF/TXT tại trình duyệt, giữ bản gốc trong bucket riêng tư và lập chỉ mục để Super Agent trích dẫn Điều, Khoản, Điểm và trang.</p>',
      '</div><div class="hr-law-ingestion-kicker">PRIVATE SOURCE</div></div>',
      '<div class="hr-law-ingestion-grid"><div class="hr-law-ingestion-form">',
      '<label>Văn bản trong thư viện<select id="hr-law-ingest-document" class="hr-law-field"><option value="">Đang tải danh mục…</option></select></label>',
      '<div id="hr-law-ingest-source" class="hr-law-ingest-source">Chọn một văn bản có sẵn trong thư viện.</div>',
      '<label>Toàn văn PDF hoặc TXT<input id="hr-law-ingest-file" class="hr-law-field" type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"></label>',
      '<div class="mu" style="font-size:11px">Giới hạn 25 MB / 800 trang / 2 triệu ký tự. PDF được đọc tại trình duyệt; file gốc lưu trong bucket riêng tư hr-docs. PDF scan chưa có lớp chữ sẽ được từ chối, không tự OCR.</div>',
      '<button id="hr-law-ingest-run" class="p" disabled><i class="ti ti-file-upload"></i> Đọc, kiểm tra & nhập</button>',
      '<div id="hr-law-ingest-progress" class="hr-law-ingest-progress" hidden><div class="hr-law-ingest-progress-track"><div id="hr-law-ingest-progress-bar"></div></div><span id="hr-law-ingest-progress-text"></span></div>',
      '<div id="hr-law-ingest-status" class="hr-law-ingest-status" hidden></div>',
      '<div id="hr-law-ingest-preview" class="hr-law-ingest-preview" hidden></div>',
      '</div><div class="hr-law-ingestion-form">',
      '<h4><i class="ti ti-git-branch"></i> Liên kết sửa đổi / thay thế</h4>',
      '<label>Văn bản nguồn<select id="hr-law-relation-source" class="hr-law-field"><option value="">Chọn văn bản…</option></select></label>',
      '<label>Quan hệ<select id="hr-law-relation-type" class="hr-law-field">',
      '<option value="amends">Sửa đổi / bổ sung</option><option value="replaces">Thay thế</option>',
      '<option value="implements">Quy định chi tiết / hướng dẫn</option><option value="consolidates">Hợp nhất</option>',
      '<option value="suspends">Tạm ngưng / bãi bỏ một phần</option><option value="guides">Hướng dẫn áp dụng</option>',
      '<option value="related">Có liên quan</option></select></label>',
      '<label>Văn bản đích<select id="hr-law-relation-target" class="hr-law-field"><option value="">Chọn văn bản…</option></select></label>',
      '<div class="hr-law-relation-row"><label>Điều nguồn<input id="hr-law-relation-source-article" class="hr-law-field" placeholder="Điều 3"></label>',
      '<label>Điều đích<input id="hr-law-relation-target-article" class="hr-law-field" placeholder="Điều 10"></label></div>',
      '<label>Ghi chú căn cứ<textarea id="hr-law-relation-notes" class="hr-law-field" rows="2"></textarea></label>',
      '<label class="hr-law-verify"><input id="hr-law-relation-verified" type="checkbox"> Đã đối chiếu văn bản gốc và đúng điều khoản</label>',
      '<button id="hr-law-relation-save" class="p" disabled><i class="ti ti-link"></i> Lưu quan hệ văn bản</button>',
      '<div id="hr-law-relations" class="hr-law-relations"></div>',
      '</div></div>'
    ].join('');
    return panel;
  }

  function injectPanel() {
    const root = document.getElementById(ROOT_ID);
    if (!root || document.getElementById(PANEL_ID)) return false;
    const panel = makePanel();
    root.prepend(panel);
    renderSelects();
    panel.querySelector('#hr-law-ingest-document').addEventListener('change', renderDocumentSummary);
    panel.querySelector('#hr-law-ingest-run').addEventListener('click', runImport);
    panel.querySelector('#hr-law-relation-source').addEventListener('change', loadRelations);
    panel.querySelector('#hr-law-relation-save').addEventListener('click', saveRelation);
    loadDocs().then(renderSelects).catch(error => status(error.message, 'error'));
    return true;
  }

  async function loadDocs() {
    const data = hxd();
    if (!data || typeof data.load !== 'function') throw new Error('Thư viện Pháp luật HR chưa sẵn sàng.');
    await data.load('law_docs');
    const client = supabaseClient();
    const importButton = document.getElementById('hr-law-ingest-run');
    const relationButton = document.getElementById('hr-law-relation-save');
    const sections = client
      ? await client.from('law_doc_sections').select('id', { count: 'exact', head: true }).limit(1)
      : { error: new Error('Supabase client unavailable') };
    const relations = client
      ? await client.from('law_doc_relations').select('id', { count: 'exact', head: true }).limit(1)
      : { error: new Error('Supabase client unavailable') };
    const ready = !sections.error && !relations.error;
    if (importButton) importButton.disabled = !ready;
    if (relationButton) relationButton.disabled = !ready;
    if (!ready) {
      status('Chưa bật nhập toàn văn: cơ sở dữ liệu cần được áp dụng migration 26_law_document_fulltext_ingestion.sql trên môi trường staging trước. Hiện chưa có file nào được tải lên.', 'warning');
    } else {
      status('Kho chỉ mục toàn văn và quan hệ văn bản đã sẵn sàng.', 'success');
    }
    return libraryRows();
  }

  async function runImport() {
    const button = document.getElementById('hr-law-ingest-run');
    const doc = selectedDocument();
    const input = document.getElementById('hr-law-ingest-file');
    const file = input && input.files && input.files[0];
    if (!isHr()) { status('Chỉ HR mới được nhập toàn văn pháp luật.', 'error'); return; }
    if (!doc) { status('Hãy chọn văn bản trong thư viện hiện có.', 'error'); return; }
    if (!file) { status('Hãy chọn PDF, TXT hoặc Markdown.', 'error'); return; }
    if (file.size > MAX_FILE_BYTES) { status('File vượt giới hạn 25 MB.', 'error'); return; }
    if (!/\.(pdf|txt|md)$/i.test(file.name)) { status('Chỉ nhận PDF, TXT hoặc MD.', 'error'); return; }

    const client = supabaseClient();
    const parser = window.HRLegalParser;
    if (!client || !parser) { status('Thiếu Supabase client hoặc bộ phân đoạn pháp lý.', 'error'); return; }
    button.disabled = true;
    button.innerHTML = '<i class="ti ti-loader-2"></i> Đang xử lý…';
    status('', '');
    let uploadedPath = null;
    let activationAttempted = false;
    const ingestId = uuid();
    try {
      progress(5, 'Đang đọc file tại trình duyệt…');
      const isPdf = /\.pdf$/i.test(file.name);
      const extracted = isPdf
        ? await extractPdf(file, progress)
        : await extractText(file);
      if (extracted.fullText.length > MAX_TEXT_CHARS) throw new Error('File vượt giới hạn 2.000.000 ký tự.');

      progress(68, 'Đang tách chương, điều, khoản và điểm…');
      const parsed = parser.parsePages(extracted.pages);
      if (!parsed.sections.length) throw new Error('Không tạo được đoạn nội dung hợp lệ.');
      if (!parsed.stats.has_article_structure &&
          !window.confirm('Không nhận diện được số Điều. Hệ thống chỉ lưu toàn văn, không tạo trích dẫn Điều/Khoản suy đoán. Bạn có muốn tiếp tục?')) {
        throw new Error('Đã hủy nhập vì chưa xác định được cấu trúc Điều/Khoản.');
      }

      const fileBuffer = await file.arrayBuffer();
      const hash = await sha256(fileBuffer);
      const rows = parser.toDatabaseRows(doc.id, ingestId, parsed);
      if (!rows.length || rows.length > 10000) throw new Error('Số đoạn chỉ mục không hợp lệ hoặc vượt 10.000 đoạn.');

      progress(72, 'Đang lưu bản gốc trong bucket riêng tư…');
      uploadedPath = 'legal-library/' + doc.id + '/' + ingestId + '_' + safeFileName(file.name);
      const uploaded = await client.storage.from('hr-docs').upload(uploadedPath, file, {
        upsert: false,
        contentType: file.type || (isPdf ? 'application/pdf' : 'text/plain'),
        cacheControl: '3600'
      });
      if (uploaded.error) throw new Error('Không lưu được file gốc vào hr-docs: ' + uploaded.error.message);

      let insertedCount = 0;
      for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
        const batch = rows.slice(offset, offset + BATCH_SIZE);
        const inserted = await client.from('law_doc_sections').insert(batch);
        if (inserted.error) throw new Error('Không tạo được chỉ mục Điều/Khoản: ' + inserted.error.message);
        insertedCount += batch.length;
        progress(72 + Math.round(insertedCount / rows.length * 22),
          'Đã lập chỉ mục ' + insertedCount + '/' + rows.length + ' đoạn…');
      }

      progress(96, 'Đang kích hoạt phiên bản và ghi dấu vết nguồn…');
      activationAttempted = true;
      const activated = await client.rpc('hr_activate_law_doc_ingest', {
        p_law_doc_id: doc.id,
        p_ingest_id: ingestId,
        p_source_file_path: uploadedPath,
        p_source_file_name: file.name,
        p_source_sha256: hash,
        p_content_preview: extracted.fullText.slice(0, 20000),
        p_content_char_count: extracted.fullText.length,
        p_content_extractor: isPdf ? 'pdfjs-dist@' + PDFJS_VERSION : 'plain-text-v1'
      });
      if (activated.error) throw new Error('Chưa kích hoạt được phiên bản toàn văn: ' + activated.error.message +
        '. Hãy áp dụng file 26 trên môi trường staging trước.');

      const data = hxd();
      if (data && typeof data.load === 'function') await data.load('law_docs', true);
      renderSelects();
      progress(100, 'Hoàn tất.');
      renderPreview(parsed, file.name, hash);
      status('Đã nhập ' + (doc.doc_no || doc.title) + ': ' +
        parsed.stats.article_count + ' Điều, ' + parsed.stats.clause_count + ' khoản, ' +
        parsed.stats.point_count + ' điểm, ' + parsed.stats.page_count + ' trang. ' +
        'File gốc được giữ trong kho riêng tư. Phiên bản trước được lưu nhưng chuyển sang không hoạt động.',
        'success');
      input.value = '';
    } catch (error) {
      if (!activationAttempted) {
        try {
          await client.from('law_doc_sections').delete()
            .eq('law_doc_id', doc.id).eq('ingest_id', ingestId);
        } catch (_) {}
        if (uploadedPath) {
          try { await client.storage.from('hr-docs').remove([uploadedPath]); } catch (_) {}
        }
        progress(0, 'Chưa hoàn tất; phiên bản đang hoạt động trước đó không bị thay đổi.');
      } else {
        progress(0, 'Trạng thái yêu cầu kích hoạt chưa xác định. Giữ nguyên lô nhập để đối chiếu active_ingest_id trước khi thử lại.');
      }
      status(error && error.message || String(error), 'error');
    } finally {
      button.disabled = false;
      button.innerHTML = '<i class="ti ti-file-upload"></i> Đọc, kiểm tra & nhập';
    }
  }

  function relationLabel(value) {
    return ({
      amends: 'Sửa đổi / bổ sung', replaces: 'Thay thế',
      implements: 'Quy định chi tiết / hướng dẫn', consolidates: 'Hợp nhất',
      suspends: 'Tạm ngưng / bãi bỏ một phần', guides: 'Hướng dẫn áp dụng',
      related: 'Có liên quan'
    })[value] || value;
  }

  async function loadRelations() {
    const box = document.getElementById('hr-law-relations');
    const select = document.getElementById('hr-law-relation-source');
    const id = select && select.value;
    if (!box) return;
    if (!id) { box.textContent = 'Chọn văn bản nguồn để xem quan hệ.'; return; }
    const result = await supabaseClient().from('law_doc_relations')
      .select('id,source_document_id,target_document_id,relation_type,source_article,target_article,notes,verification_status')
      .or('source_document_id.eq.' + Number(id) + ',target_document_id.eq.' + Number(id))
      .order('relation_type').limit(80);
    if (result.error) {
      box.textContent = 'Chưa đọc được danh sách quan hệ. Kiểm tra file 26: ' + result.error.message;
      return;
    }
    const rows = libraryRows();
    box.innerHTML = (result.data || []).map(rel => {
      const outgoing = String(rel.source_document_id) === String(id);
      const otherId = outgoing ? rel.target_document_id : rel.source_document_id;
      const other = rows.find(row => String(row.id) === String(otherId));
      const label = outgoing ? relationLabel(rel.relation_type) : 'Được liên kết bởi: ' + relationLabel(rel.relation_type);
      const cite = [rel.source_article, rel.target_article].filter(Boolean).join(' ↔ ');
      return '<div class="hr-law-relation-item"><span><b>' + escapeHtml(label) + '</b> · ' +
        escapeHtml(other ? (other.doc_no || '') + ' ' + other.title : 'Văn bản ' + otherId) +
        (cite ? '<div class="mu">' + escapeHtml(cite) + '</div>' : '') +
        '<div class="mu">' + escapeHtml(rel.verification_status || 'unverified') + '</div>' +
        (rel.notes ? '<div>' + escapeHtml(rel.notes) + '</div>' : '') +
        '</span><button type="button" data-law-relation-delete="' + escapeHtml(rel.id) +
        '" title="Xóa quan hệ"><i class="ti ti-trash"></i></button></div>';
    }).join('') || '<div class="mu" style="font-size:11px">Chưa có quan hệ văn bản.</div>';

    box.querySelectorAll('[data-law-relation-delete]').forEach(button => {
      button.addEventListener('click', async () => {
        if (!isHr() || !window.confirm('Xóa liên kết văn bản này?')) return;
        const deleted = await supabaseClient().from('law_doc_relations')
          .delete().eq('id', button.getAttribute('data-law-relation-delete'));
        if (deleted.error) { status(deleted.error.message, 'error'); return; }
        loadRelations();
      });
    });
  }

  async function saveRelation() {
    if (!isHr()) { status('Chỉ HR mới được quản lý quan hệ văn bản.', 'error'); return; }
    const source = document.getElementById('hr-law-relation-source').value;
    const target = document.getElementById('hr-law-relation-target').value;
    const type = document.getElementById('hr-law-relation-type').value;
    const verified = document.getElementById('hr-law-relation-verified').checked;
    if (!source || !target || String(source) === String(target)) {
      status('Chọn hai văn bản khác nhau để liên kết.', 'error');
      return;
    }
    if (verified && !window.confirm('Xác nhận đã đối chiếu văn bản gốc và đúng điều khoản liên quan?')) return;
    const payload = {
      source_document_id: Number(source),
      target_document_id: Number(target),
      relation_type: type,
      source_article: document.getElementById('hr-law-relation-source-article').value.trim() || null,
      target_article: document.getElementById('hr-law-relation-target-article').value.trim() || null,
      notes: document.getElementById('hr-law-relation-notes').value.trim() || null,
      verification_status: verified ? 'verified' : 'unverified',
      verified_at: verified ? new Date().toISOString() : null,
      verified_by: verified && window.ME ? window.ME.id : null
    };
    const saved = await supabaseClient().from('law_doc_relations').upsert(payload, {
      onConflict: 'source_document_id,target_document_id,relation_type,source_article,target_article'
    });
    if (saved.error) {
      status('Không lưu được quan hệ. Kiểm tra file 26: ' + saved.error.message, 'error');
      return;
    }
    document.getElementById('hr-law-relation-notes').value = '';
    document.getElementById('hr-law-relation-verified').checked = false;
    await loadRelations();
    status('Đã lưu quan hệ. Trạng thái: ' + (verified ? 'đã xác minh' : 'chưa xác minh') + '.', 'success');
  }

  function inject() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const active = activeDocsTab(root);
    const existing = document.getElementById(PANEL_ID);
    if (!isHr() || !active) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    injectStyles();
    const panel = makePanel();
    root.prepend(panel);
    renderSelects();
    panel.querySelector('#hr-law-ingest-document').addEventListener('change', renderDocumentSummary);
    panel.querySelector('#hr-law-ingest-run').addEventListener('click', runImport);
    panel.querySelector('#hr-law-relation-source').addEventListener('change', loadRelations);
    panel.querySelector('#hr-law-relation-save').addEventListener('click', saveRelation);
    loadDocs().then(renderSelects).catch(error => status(error.message, 'error'));
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      inject();
    });
  }

  function start() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    if (!observer) {
      observer = new MutationObserver(schedule);
      observer.observe(root, { childList: true, subtree: true });
    }
    schedule();
  }

  window.HRLegalIngestion = Object.freeze({
    version: '1.0.0',
    pdfjsVersion: PDFJS_VERSION,
    extractPdf: extractPdf,
    reconstructPageLines: pageLines,
    runImport: runImport,
    loadRelations: loadRelations
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
