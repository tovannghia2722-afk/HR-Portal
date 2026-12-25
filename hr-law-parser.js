/* HR Legal document parser — pure JS, no network or employee-data access.
 * Input pages: [{pageNumber: 1, text: "..." }] or [{pageNumber: 1, lines: [...]}].
 * Output sections preserve chapter/article/clause/point and source page references.
 * Licensed as part of the HR Portal project.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HRLegalParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_SECTION_CHARS = 6000;
  const RE = {
    part: /^(?:PHẦN|Phần)\s+([IVXLCDM0-9]+)\s*(?:[.:–—-]\s*)?(.*)$/iu,
    chapter: /^(?:CHƯƠNG|Chương)\s+([IVXLCDM0-9]+)\s*(?:[.:–—-]\s*)?(.*)$/iu,
    annex: /^(?:PHỤ LỤC|Phụ lục|PHỤ BIỂU|Phụ biểu)(?:\s+([IVXLCDM0-9]+|\d+[A-Z]?))?\s*(?:[.:–—-]\s*)?(.*)$/iu,
    article: /^(?:ĐIỀU|Điều)\s+(\d{1,4}[A-Za-z]?)\s*(?:[.:–—-]\s*)?(.*)$/iu,
    clause: /^(\d{1,2})[.)]\s+(.+)$/u,
    point: /^([a-zđ])\)\s*(.+)$/iu
  };

  function cleanLine(value) {
    return String(value == null ? '' : value)
      .replace(/\u0000/g, '')
      .replace(/[ \t\u00a0]+/g, ' ')
      .replace(/\s+$/g, '')
      .trim();
  }

  function normalizePages(input) {
    if (!Array.isArray(input)) throw new TypeError('pages must be an array');
    return input.map((page, index) => {
      const pageNumber = Number(page && (page.pageNumber || page.page || index + 1)) || index + 1;
      const sourceLines = Array.isArray(page && page.lines)
        ? page.lines
        : String(page && page.text || '').split(/\r?\n/);
      return {
        pageNumber,
        lines: sourceLines.map(cleanLine).filter(Boolean)
      };
    }).filter(page => page.lines.length);
  }

  function splitLongSection(section, maxChars) {
    const limit = Math.max(800, Number(maxChars) || MAX_SECTION_CHARS);
    const text = section.content || '';
    const pageMap = Array.isArray(section._pageMap) ? section._pageMap : [];
    const pageAt = offset => {
      let page = section.page_start;
      for (const marker of pageMap) {
        if (marker.offset > offset) break;
        page = marker.page;
      }
      return page;
    };
    const { _pageMap, ...base } = section;
    if (text.length <= limit) {
      return [{
        ...base,
        page_start: pageMap.length ? pageAt(0) : section.page_start,
        page_end: pageMap.length ? pageAt(Math.max(0, text.length - 1)) : section.page_end
      }];
    }

    const out = [];
    let offset = 0;
    while (offset < text.length) {
      let end = Math.min(text.length, offset + limit);
      if (end < text.length) {
        const newline = text.lastIndexOf('\n', end);
        const space = text.lastIndexOf(' ', end);
        const preferred = Math.max(newline, space);
        if (preferred > offset + Math.floor(limit * 0.65)) end = preferred;
      }
      const content = text.slice(offset, end).trim();
      if (content) {
        const first = offset + text.slice(offset, end).search(/\S/);
        const last = offset + Math.max(0, text.slice(offset, end).trimEnd().length - 1);
        out.push({
          ...base,
          content,
          page_start: pageMap.length ? pageAt(first) : section.page_start,
          page_end: pageMap.length ? pageAt(last) : section.page_end,
          chunk_index: out.length + 1
        });
      }
      offset = end;
      while (offset < text.length && /\s/.test(text[offset])) offset++;
    }
    return out;
  }

  function parsePages(input, options) {
    const pages = normalizePages(input);
    const maxChars = options && options.maxSectionChars || MAX_SECTION_CHARS;
    const sections = [];
    let state = {
      part_no: null, part_title: null,
      chapter_no: null, chapter_title: null,
      article_no: null, article_title: null,
      annex_ref: null
    };
    let current = null;
    let ordinal = 0;
    let detectedArticles = 0;
    let detectedClauses = 0;
    let detectedPoints = 0;

    function makeSection(type, heading, pageNumber, extra) {
      return {
        ordinal: ordinal++,
        section_type: type,
        part_no: state.part_no,
        part_title: state.part_title,
        chapter_no: state.chapter_no,
        chapter_title: state.chapter_title,
        annex_ref: state.annex_ref,
        article_no: state.article_no,
        article_title: state.article_title,
        clause_no: null,
        point_ref: null,
        heading: cleanLine(heading || ''),
        content: '',
        page_start: pageNumber,
        page_end: pageNumber,
        _pageMap: extra && extra.content ? [{ offset: 0, page: pageNumber }] : [],
        ...(extra || {})
      };
    }

    function flush() {
      if (!current) return;
      current.content = cleanLine(current.content);
      if (current.content || current.heading) {
        splitLongSection(current, maxChars).forEach(piece => {
          piece.ordinal = sections.length;
          sections.push(piece);
        });
      }
      current = null;
    }

    function append(line, pageNumber) {
      if (!current) current = makeSection('body', 'Nội dung văn bản', pageNumber);
      const offset = current.content ? current.content.length + 1 : 0;
      current._pageMap = Array.isArray(current._pageMap) ? current._pageMap : [];
      current._pageMap.push({ offset, page: pageNumber });
      current.content = current.content ? current.content + '\n' + line : line;
      current.page_end = pageNumber;
    }

    for (const page of pages) {
      for (const line of page.lines) {
        let match;

        if ((match = RE.part.exec(line))) {
          flush();
          state.part_no = match[1].toUpperCase();
          state.part_title = cleanLine(match[2]);
          current = makeSection('part', line, page.pageNumber, { content: line });
          continue;
        }

        if ((match = RE.chapter.exec(line))) {
          flush();
          state.chapter_no = match[1].toUpperCase();
          state.chapter_title = cleanLine(match[2]);
          state.article_no = null;
          state.article_title = null;
          current = makeSection('chapter', line, page.pageNumber, { content: line });
          continue;
        }

        if ((match = RE.annex.exec(line))) {
          flush();
          state.annex_ref = cleanLine(match[1] || 'Phụ lục');
          state.article_no = null;
          state.article_title = null;
          current = makeSection('annex', line, page.pageNumber, { content: line });
          continue;
        }

        if ((match = RE.article.exec(line))) {
          flush();
          state.article_no = match[1];
          state.article_title = cleanLine(match[2]);
          detectedArticles++;
          current = makeSection(
            'article',
            'Điều ' + state.article_no + (state.article_title ? '. ' + state.article_title : ''),
            page.pageNumber,
            { content: match[2] || '' }
          );
          continue;
        }

        if ((match = RE.clause.exec(line)) && state.article_no) {
          flush();
          detectedClauses++;
          current = makeSection(
            'clause',
            'Điều ' + state.article_no + ' khoản ' + match[1],
            page.pageNumber,
            { clause_no: match[1], content: match[2] }
          );
          continue;
        }

        if ((match = RE.point.exec(line)) && state.article_no && current && current.clause_no) {
          const clauseNo = current.clause_no;
          flush();
          detectedPoints++;
          current = makeSection(
            'point',
            'Điều ' + state.article_no + ' khoản ' + clauseNo + ' điểm ' + match[1].toLowerCase(),
            page.pageNumber,
            { clause_no: clauseNo, point_ref: match[1].toLowerCase(), content: match[2] }
          );
          continue;
        }

        append(line, page.pageNumber);
      }
    }
    flush();

    const withContent = sections.filter(section => section.content || section.heading);
    const articleNumbers = Array.from(new Set(withContent.map(x => x.article_no).filter(Boolean)));
    return {
      sections: withContent.map((section, index) => ({ ...section, ordinal: index })),
      stats: {
        page_count: pages.length,
        section_count: withContent.length,
        article_count: articleNumbers.length,
        clause_count: detectedClauses,
        point_count: detectedPoints,
        character_count: pages.reduce((sum, page) => sum + page.lines.join('\n').length, 0),
        has_article_structure: articleNumbers.length > 0,
        first_page: pages.length ? pages[0].pageNumber : null,
        last_page: pages.length ? pages[pages.length - 1].pageNumber : null
      }
    };
  }

  function toDatabaseRows(lawDocId, ingestId, parsed) {
    const docId = Number(lawDocId);
    if (!Number.isSafeInteger(docId) || docId <= 0) throw new TypeError('Invalid law document id');
    if (!/^[0-9a-f-]{36}$/i.test(String(ingestId || ''))) throw new TypeError('Invalid ingest id');
    if (!parsed || !Array.isArray(parsed.sections)) throw new TypeError('Invalid parser result');

    return parsed.sections.map((section, index) => ({
      law_doc_id: docId,
      ingest_id: String(ingestId),
      ordinal: index,
      section_type: section.section_type,
      part_no: section.part_no,
      part_title: section.part_title,
      chapter_no: section.chapter_no,
      chapter_title: section.chapter_title,
      annex_ref: section.annex_ref,
      article_no: section.article_no,
      article_title: section.article_title,
      clause_no: section.clause_no,
      point_ref: section.point_ref,
      heading: section.heading,
      content: section.content,
      page_start: section.page_start,
      page_end: section.page_end,
      is_active: false
    }));
  }

  return Object.freeze({
    MAX_SECTION_CHARS,
    normalizePages,
    parsePages,
    toDatabaseRows
  });
});
