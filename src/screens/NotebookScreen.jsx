import React, { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import javascript from 'highlight.js/lib/languages/javascript';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import 'highlight.js/styles/atom-one-dark.css';

import {
    FaFileDownload, FaBookOpen, FaPlus,
    FaHashtag, FaChevronLeft, FaChevronRight, FaChevronDown, FaPaperclip,
    FaTimes, FaPaperPlane, FaBook, FaFolder, FaFolderOpen, FaFolderPlus,
    FaEdit, FaTrash, FaCog, FaSpinner, FaSearch, FaFont,
    FaAlignLeft, FaAlignRight, FaArrowDown, FaExpand, FaCompress, FaLink,
    FaBuilding, FaUser, FaRegFileAlt, FaCheck, FaAngleDoubleDown,
    FaAngleDoubleUp, FaExclamationTriangle, FaLayerGroup,
    FaCloudUploadAlt, FaFileImage, FaFileVideo, FaFileAudio, FaFileAlt,
    FaPenNib
} from 'react-icons/fa';
import NoteSketchModal from '../components/notebook/NoteSketchModal';

import {
    fetchNotebooks, fetchNoteEntries, createNoteEntry, createNotebook,
    editNoteEntry, deleteNoteEntry, updateNotebook, deleteNotebook
} from '../features/notebook/notebookSlice';
import VoiceInputButton from '../components/common/VoiceInputButton';

hljs.registerLanguage('python', python);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('json', json);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('plain', plaintext);

if (typeof window !== 'undefined' && !window.hljs) {
    window.hljs = hljs;
}

const SUPPORTED_CODE_LANGUAGES = ['python', 'javascript', 'bash', 'sql', 'json'];
const INDENT_SPACES = '    ';

const NOTEBOOK_COLORS = [
    { value: '#3B82F6', label: 'آبی' },
    { value: '#10B981', label: 'زمردی' },
    { value: '#F59E0B', label: 'کهربایی' },
    { value: '#EF4444', label: 'قرمز' },
    { value: '#8B5CF6', label: 'بنفش' },
    { value: '#06B6D4', label: 'فیروزه‌ای' }
];

const resolveNotebookColor = (color, notebookType) => {
    const normalized = (color || '').trim().toLowerCase();
    if (!normalized || normalized === '#ffffff' || normalized === '#fff') {
        return notebookType === 'COMPANY' ? '#F59E0B' : '#3B82F6';
    }
    return color;
};

const stopAllVoiceInputs = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('custom-voice-mic-start', { detail: '__stop_all_voice__' }));
    }
};

const getErrorMessage = (payload) => {
    if (!payload) return 'مسیر یافت نشد.';
    if (typeof payload === 'string') return payload;
    if (typeof payload.detail === 'string') return payload.detail;
    return 'خطا در برقراری ارتباط با سرور.';
};

const hasDraggedFiles = (e) => {
    const types = Array.from(e.dataTransfer?.types || []);
    return types.includes('Files');
};

const formatFileSize = (bytes) => {
    if (typeof bytes !== 'number' || isNaN(bytes) || bytes < 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const renderSelectedFileIcon = (file) => {
    const mime = (file?.type || '').toLowerCase();
    if (mime.startsWith('image/')) return <FaFileImage className="text-blue-500 shrink-0 text-xs" />;
    if (mime.startsWith('video/')) return <FaFileVideo className="text-purple-500 shrink-0 text-xs" />;
    if (mime.startsWith('audio/')) return <FaFileAudio className="text-emerald-500 shrink-0 text-xs" />;
    return <FaFileAlt className="text-amber-500 shrink-0 text-xs" />;
};

const buildNotebookTree = (notebooks) => {
    const map = new Map();
    notebooks.forEach((nb) => {
        map.set(nb.id, { ...nb, children: [], totalDescendants: 0 });
    });

    const roots = [];
    map.forEach((node) => {
        if (node.parent && node.parent !== node.id && map.has(node.parent)) {
            map.get(node.parent).children.push(node);
        } else {
            roots.push(node);
        }
    });

    const computeCounts = (node, visited) => {
        if (visited.has(node.id)) return 0;
        visited.add(node.id);
        let total = 0;
        node.children.forEach((child) => {
            total += 1 + computeCounts(child, visited);
        });
        node.totalDescendants = total;
        return total;
    };

    const visited = new Set();
    roots.forEach((root) => computeCounts(root, visited));

    return { roots, map };
};

const filterNotebookTree = (nodes, rawQuery) => {
    const query = rawQuery.trim().toLowerCase();
    if (!query) {
        return { nodes, matchedExpandIds: new Set() };
    }

    const matchedExpandIds = new Set();

    const walk = (list) => {
        const result = [];
        list.forEach((node) => {
            const selfMatches = (node.title || '').toLowerCase().includes(query);
            const filteredChildren = walk(node.children || []);
            if (selfMatches || filteredChildren.length > 0) {
                if (filteredChildren.length > 0) {
                    matchedExpandIds.add(String(node.id));
                }
                result.push({
                    ...node,
                    children: filteredChildren.length > 0 ? filteredChildren : (selfMatches ? node.children : [])
                });
            }
        });
        return result;
    };

    return { nodes: walk(nodes), matchedExpandIds };
};

const collectExpandableIds = (notebooks) => {
    const parentIds = new Set();
    notebooks.forEach((nb) => {
        if (nb.parent !== null && nb.parent !== undefined) {
            parentIds.add(String(nb.parent));
        }
    });
    return parentIds;
};

const getAncestorIds = (notebooks, notebookId) => {
    const byId = new Map(notebooks.map((nb) => [nb.id, nb]));
    const ancestors = [];
    const visited = new Set([notebookId]);
    let current = byId.get(notebookId);

    while (current && current.parent && !visited.has(current.parent)) {
        const parentNb = byId.get(current.parent);
        if (!parentNb) break;
        ancestors.push(parentNb.id);
        visited.add(parentNb.id);
        current = parentNb;
    }

    return ancestors;
};

const getBreadcrumbPath = (notebooks, notebookId) => {
    const byId = new Map(notebooks.map((nb) => [nb.id, nb]));
    const path = [];
    const visited = new Set();
    let current = byId.get(notebookId);

    while (current && !visited.has(current.id)) {
        path.unshift(current);
        visited.add(current.id);
        current = current.parent ? byId.get(current.parent) : null;
    }

    return path;
};

const getDescendantIds = (notebooks, notebookId) => {
    const childrenMap = new Map();
    notebooks.forEach((nb) => {
        if (nb.parent) {
            if (!childrenMap.has(nb.parent)) {
                childrenMap.set(nb.parent, []);
            }
            childrenMap.get(nb.parent).push(nb.id);
        }
    });

    const result = new Set([notebookId]);
    const queue = [notebookId];

    while (queue.length > 0) {
        const currentId = queue.shift();
        const children = childrenMap.get(currentId) || [];
        children.forEach((childId) => {
            if (!result.has(childId)) {
                result.add(childId);
                queue.push(childId);
            }
        });
    }

    return result;
};

const getFlattenedTreeOptions = (notebooks, excludeIds = new Set()) => {
    const { roots } = buildNotebookTree(notebooks);
    const result = [];
    const visited = new Set();

    const walk = (nodes, depth, parentTitles) => {
        nodes.forEach((node) => {
            if (visited.has(node.id) || excludeIds.has(node.id)) return;
            visited.add(node.id);
            const fullTitles = [...parentTitles, node.title];
            result.push({
                notebook: node,
                depth,
                pathLabel: fullTitles.join(' / ')
            });
            if (node.children.length > 0) {
                walk(node.children, depth + 1, fullTitles);
            }
        });
    };

    walk(roots, 0, []);
    return result;
};

const renderHighlightedText = (text, query, isDark) => {
    const cleanQuery = (query || '').trim();
    if (!cleanQuery || !text) return text;

    const lowerText = text.toLowerCase();
    const lowerQuery = cleanQuery.toLowerCase();
    const parts = [];
    let start = 0;
    let idx = lowerText.indexOf(lowerQuery, start);
    let key = 0;

    while (idx !== -1) {
        if (idx > start) {
            parts.push(text.slice(start, idx));
        }
        parts.push(
            <mark
                key={key++}
                className={`rounded px-0.5 ${isDark ? 'bg-amber-400/25 text-amber-200' : 'bg-amber-200 text-amber-900'}`}
            >
                {text.slice(idx, idx + cleanQuery.length)}
            </mark>
        );
        start = idx + cleanQuery.length;
        idx = lowerText.indexOf(lowerQuery, start);
    }

    if (start < text.length) {
        parts.push(text.slice(start));
    }

    return parts;
};

const detectCodeLanguage = (code) => {
    if (!code || !code.trim()) return 'plain';
    const trimmed = code.trim();

    if (
        (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
        (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
        try {
            const parsed = JSON.parse(trimmed);
            if (typeof parsed === 'object' && parsed !== null) {
                return 'json';
            }
        } catch (_) {}
    }

    const sqlScore =
        (/\bSELECT\b[\s\S]*?\bFROM\b/i.test(trimmed) ? 5 : 0) +
        (/\b(?:INSERT\s+INTO|UPDATE\s+[\w."`]+\s+SET|DELETE\s+FROM|CREATE\s+(?:TABLE|INDEX|VIEW|DATABASE|OR\s+REPLACE)|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|DATABASE))\b/i.test(trimmed) ? 5 : 0) +
        (/\b(?:INNER\s+JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|FULL\s+JOIN|GROUP\s+BY|ORDER\s+BY|PRIMARY\s+KEY|FOREIGN\s+KEY|VALUES\s*\()\b/i.test(trimmed) ? 3 : 0) +
        (/\b(?:WHERE|HAVING|LIMIT|OFFSET|DISTINCT|UNION\s+ALL)\b/i.test(trimmed) ? 1 : 0);

    const bashScore =
        (/^#!\/(?:usr\/bin\/env\s+)?(?:ba|z|da)?sh\b/m.test(trimmed) ? 6 : 0) +
        (/(?:^|\n)\s*(?:sudo|apt|apt-get|systemctl|journalctl|docker|docker-compose|nginx|certbot|chmod|chown|mkdir|rm\s+-|cp\s+|mv\s+|ls\s|cd\s+|grep\s|awk\s|sed\s|curl\s|wget\s|ssh\s|scp\s|ufw\s|npm\s|npx\s|yarn\s|pip3?\s|python3?\s|git\s|export\s+\w+=|echo\s+|cat\s+|tail\s+|psql\s|gunicorn\s|daphne\s)\b/m.test(trimmed) ? 4 : 0) +
        (/(?:\$\{\w+\}|\$\(\s*\w+|&&|\|\s*(?:grep|awk|sed|xargs|head|tail|wc|sort|jq)\b|(?:^|\n)\s*(?:fi|done|esac)\s*$)/m.test(trimmed) ? 3 : 0);

    const pyScore =
        (/(?:^|\n)\s*(?:def|class)\s+\w+.*:\s*(?:#.*)?$/m.test(trimmed) ? 4 : 0) +
        (/(?:^|\n)\s*from\s+[\w.]+\s+import\s+/m.test(trimmed) ? 4 : 0) +
        (/(?:^|\n)\s*import\s+[\w.]+(?:\s+as\s+\w+)?\s*$/m.test(trimmed) ? 3 : 0) +
        (/(?:^|\n)\s*(?:elif|except|finally)\b.*:/m.test(trimmed) ? 3 : 0) +
        (/\b(?:None|True|False|self|__init__|__name__)\b/.test(trimmed) ? 2 : 0) +
        (/(?:^|\n)\s*@\w+/.test(trimmed) ? 2 : 0) +
        (/\bprint\s*\(/.test(trimmed) ? 1 : 0);

    const jsScore =
        (/\b(?:const|let|var)\s+[\w{[\s,]+\s*=/.test(trimmed) ? 3 : 0) +
        (/=>\s*[{(]/.test(trimmed) ? 3 : 0) +
        (/\b(?:function\s+\w*\s*\(|export\s+(?:default\s+)?|import\s+.*\s+from\s+['"])/.test(trimmed) ? 4 : 0) +
        (/\b(?:console\.log|document\.|window\.|useState|useEffect|async\s+function|Promise|JSON\.|===|!==)\b/.test(trimmed) ? 3 : 0) +
        (/;\s*$/m.test(trimmed) ? 1 : 0) +
        (/{\s*$/m.test(trimmed) && /^\s*}/m.test(trimmed) ? 2 : 0);

    const scores = [
        { lang: 'sql', score: sqlScore },
        { lang: 'bash', score: bashScore },
        { lang: 'python', score: pyScore },
        { lang: 'javascript', score: jsScore }
    ].sort((a, b) => b.score - a.score);

    if (scores[0].score >= 2 && scores[0].score > scores[1].score) {
        return scores[0].lang;
    }

    try {
        const auto = hljs.highlightAuto(trimmed, SUPPORTED_CODE_LANGUAGES);
        if (auto.language && auto.relevance >= 4) {
            return auto.language;
        }
    } catch {
        return 'plain';
    }
    return 'plain';
};

const getCustomScrollbarStyle = (isDark) => `
  .notebook-scrollbar::-webkit-scrollbar {
      width: 4px;
      height: 4px;
  }
  .notebook-scrollbar::-webkit-scrollbar-track {
      background-color: transparent;
  }
  .notebook-scrollbar::-webkit-scrollbar-thumb {
      background-color: ${isDark ? '#374151' : '#D1D5DB'};
      border-radius: 10px;
  }
  .notebook-scrollbar::-webkit-scrollbar-thumb:hover {
      background-color: ${isDark ? '#4B5563' : '#9CA3AF'};
  }

  .tree-collapse {
      display: grid;
      grid-template-rows: 0fr;
      visibility: hidden;
      transition: grid-template-rows 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94), visibility 0.2s ease;
  }
  .tree-collapse.is-open {
      grid-template-rows: 1fr;
      visibility: visible;
  }
  .tree-collapse-inner {
      overflow: hidden;
      min-height: 0;
  }
  
  .quill-dark .ql-toolbar {
      background-color: #1F2937;
      border-color: #374151;
  }
  .quill-dark .ql-toolbar .ql-stroke { stroke: #9CA3AF; }
  .quill-dark .ql-toolbar .ql-fill { fill: #9CA3AF; }
  .quill-dark .ql-toolbar .ql-picker { color: #D1D5DB; }
  .quill-dark .ql-picker-options { 
      background-color: #111827 !important; 
      border-color: #374151 !important; 
      z-index: 50 !important;
  }
  .quill-dark .ql-picker-item { color: #E5E7EB !important; }
  .quill-dark .ql-container {
      border-color: #374151;
      color: #F3F4F6;
  }
  .quill-dark .ql-editor.ql-blank::before { color: #6B7280; }

  .custom-quill-container {
      display: flex;
      flex-direction: column;
      min-height: 0;
      position: relative;
  }
  .custom-quill-container.is-fixed-height {
      height: 100%;
  }
  .custom-quill-container .ql-container {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-height: 0;
      border: none !important;
      position: relative;
      overflow: hidden !important;
  }
  .custom-quill-container .ql-editor {
      flex: 1 1 auto;
      overflow-y: auto;
      overscroll-behavior-y: contain;
      font-size: 0.84rem;
      line-height: 1.55;
      padding: 6px 10px;
      -webkit-overflow-scrolling: touch;
      word-break: normal !important;
      overflow-wrap: break-word !important;
      word-wrap: break-word !important;
      hyphens: none !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
  }
  .custom-quill-container:not(.is-fixed-height) .ql-editor {
      min-height: 34px;
      max-height: 20dvh;
  }
  @media (min-width: 768px) {
      .custom-quill-container .ql-editor {
          font-size: 0.95rem;
          line-height: 1.8;
          padding: 12px 16px;
      }
      .custom-quill-container:not(.is-fixed-height) .ql-editor {
          min-height: 54px;
          max-height: 38dvh;
      }
  }
  
  .custom-quill-container .ql-editor.ql-blank::before {
      max-height: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      pointer-events: none;
      right: 10px;
      left: 10px;
      font-style: normal;
      font-size: 0.76rem;
  }
  @media (min-width: 768px) {
      .custom-quill-container .ql-editor.ql-blank::before {
          right: 16px;
          left: 16px;
          font-size: 0.82rem;
      }
  }

  .custom-quill-container .ql-toolbar {
      border-top: none !important;
      border-left: none !important;
      border-right: none !important;
      border-bottom: 1px solid ${isDark ? '#374151' : '#E5E7EB'} !important;
      flex-shrink: 0;
      z-index: 30;
  }

  .note-rendered-content.ql-editor {
      word-break: normal !important;
      overflow-wrap: break-word !important;
      word-wrap: break-word !important;
      hyphens: none !important;
      -webkit-hyphens: none !important;
      white-space: pre-wrap !important;
      line-height: 1.8 !important;
      font-size: 0.83rem !important;
      letter-spacing: 0 !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
  }
  @media (min-width: 640px) {
      .note-rendered-content.ql-editor {
          font-size: 0.92rem !important;
          line-height: 1.9 !important;
      }
  }
  .note-rendered-content.ql-editor p,
  .note-rendered-content.ql-editor li,
  .note-rendered-content.ql-editor blockquote,
  .note-rendered-content.ql-editor h1,
  .note-rendered-content.ql-editor h2,
  .note-rendered-content.ql-editor h3 {
      margin-bottom: 0.4rem;
      word-break: normal !important;
      overflow-wrap: break-word !important;
  }
  .note-rendered-content.ql-editor p:last-child,
  .note-rendered-content.ql-editor li:last-child,
  .note-rendered-content.ql-editor blockquote:last-child {
      margin-bottom: 0;
  }
  .note-rendered-content.ql-editor a {
      word-break: break-all !important;
      overflow-wrap: anywhere !important;
      color: #3B82F6;
      text-decoration: underline;
  }
  .ql-editor a[href*="#notebook-"],
  .note-rendered-content.ql-editor a[href*="#notebook-"] {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      padding: 0.05rem 0.5rem;
      margin: 0 0.1rem;
      border-radius: 0.5rem;
      background-color: ${isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(59, 130, 246, 0.1)'};
      border: 1px solid ${isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(59, 130, 246, 0.28)'};
      color: ${isDark ? '#60A5FA' : '#2563EB'} !important;
      text-decoration: none !important;
      font-weight: 700;
      font-size: 0.88em;
      line-height: 1.5;
      word-break: normal !important;
      overflow-wrap: break-word !important;
      cursor: pointer;
      transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .note-rendered-content.ql-editor a[href*="#notebook-"]:hover {
      background-color: ${isDark ? 'rgba(59, 130, 246, 0.28)' : 'rgba(59, 130, 246, 0.18)'};
      border-color: ${isDark ? 'rgba(96, 165, 250, 0.55)' : 'rgba(37, 99, 235, 0.45)'};
  }

  .ql-editor p,
  .ql-editor h1,
  .ql-editor h2,
  .ql-editor h3,
  .ql-editor li,
  .ql-editor blockquote {
      unicode-bidi: plaintext !important;
      text-align: start !important;
  }

  .ql-editor .ql-align-left,
  .force-ltr .ql-editor,
  .force-ltr .ql-editor p,
  .force-ltr .ql-editor h1,
  .force-ltr .ql-editor h2,
  .force-ltr .ql-editor h3,
  .force-ltr .ql-editor li,
  .force-ltr .ql-editor blockquote {
      direction: ltr !important;
      text-align: left !important;
  }
  .ql-editor .ql-align-right,
  .force-rtl .ql-editor p,
  .force-rtl .ql-editor h1,
  .force-rtl .ql-editor h2,
  .force-rtl .ql-editor h3,
  .force-rtl .ql-editor li,
  .force-rtl .ql-editor blockquote {
      direction: rtl !important;
      text-align: right !important;
  }
  .ql-editor .ql-align-center {
      text-align: center !important;
  }
  .ql-editor .ql-align-justify {
      text-align: justify !important;
  }

  .ql-code-block-container,
  .ql-editor .ql-code-block-container {
      position: relative !important;
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
      background-color: ${isDark ? '#0F172A' : '#1E293B'} !important;
      color: #E2E8F0 !important;
      border: 1px solid #334155 !important;
      border-radius: 10px !important;
      padding: 32px 10px 8px 10px !important;
      margin: 5px 0 !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      font-size: 0.74rem !important;
      line-height: 1.55 !important;
      overflow-x: auto !important;
      max-width: 100% !important;
      white-space: pre !important;
      word-break: normal !important;
      overflow-wrap: normal !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
  }
  @media (min-width: 768px) {
      .ql-code-block-container,
      .ql-editor .ql-code-block-container {
          padding: 34px 12px 10px 12px !important;
          margin: 6px 0 !important;
          font-size: 0.8rem !important;
          line-height: 1.6 !important;
      }
  }

  .ql-editor .ql-code-block-container .ql-ui {
      position: absolute !important;
      top: 5px !important;
      right: 8px !important;
      left: auto !important;
      background-color: #1E293B !important;
      color: #E2E8F0 !important;
      border: 1px solid #475569 !important;
      border-radius: 6px !important;
      font-size: 11px !important;
      font-family: ui-sans-serif, system-ui, sans-serif !important;
      padding: 2px 6px !important;
      cursor: pointer !important;
      outline: none !important;
      z-index: 5 !important;
      direction: ltr !important;
  }

  .note-rendered-content.ql-editor .ql-code-block-container {
      position: relative !important;
      padding: 10px 11px !important;
      overflow: hidden !important;
  }
  @media (min-width: 768px) {
      .note-rendered-content.ql-editor .ql-code-block-container {
          padding: 12px 14px !important;
      }
  }

  .note-rendered-content.ql-editor .ql-code-block-container[data-language]:not([data-language=""]):not([data-language="plain"]) {
      padding-top: 28px !important;
  }
  @media (min-width: 768px) {
      .note-rendered-content.ql-editor .ql-code-block-container[data-language]:not([data-language=""]):not([data-language="plain"]) {
          padding-top: 32px !important;
      }
  }

  .note-rendered-content.ql-editor .ql-code-block-container[data-language]:not([data-language=""]):not([data-language="plain"])::before {
      content: attr(data-language);
      position: absolute;
      top: 6px;
      right: 8px;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #94A3B8;
      background-color: rgba(148, 163, 184, 0.12);
      border: 1px solid rgba(148, 163, 184, 0.22);
      padding: 1px 6px;
      border-radius: 5px;
      pointer-events: none;
      user-select: none;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  .note-rendered-content.ql-editor .ql-ui {
      display: none !important;
  }

  .ql-code-block,
  .ql-editor .ql-code-block,
  .ql-editor .ql-code-block.ql-direction-rtl,
  .ql-editor .ql-code-block.ql-align-right,
  .ql-editor .ql-code-block.ql-align-center,
  .ql-editor .ql-code-block.ql-align-justify {
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
      white-space: pre !important;
      word-break: normal !important;
      overflow-wrap: normal !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      color: #E2E8F0 !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
      min-height: 1.35em;
  }

  .note-rendered-content.ql-editor .hljs-code-display {
      display: block !important;
      background: transparent !important;
      padding: 0 !important;
      margin: 0 !important;
      color: #E2E8F0 !important;
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
      white-space: pre !important;
      overflow-x: auto !important;
      word-break: normal !important;
      overflow-wrap: normal !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      font-size: inherit !important;
      line-height: inherit !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
  }

  .ql-editor pre.ql-syntax,
  .ql-editor pre,
  .note-rendered-content.ql-editor pre.ql-syntax,
  .note-rendered-content.ql-editor pre,
  .ql-editor pre.ql-direction-rtl,
  .ql-editor pre.ql-align-right,
  .note-rendered-content.ql-editor pre.ql-direction-rtl,
  .note-rendered-content.ql-editor pre.ql-align-right {
      position: relative !important;
      direction: ltr !important;
      text-align: left !important;
      unicode-bidi: isolate !important;
      background-color: ${isDark ? '#0F172A' : '#1E293B'} !important;
      color: #E2E8F0 !important;
      border: 1px solid #334155 !important;
      border-radius: 10px !important;
      padding: 10px 11px !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      font-size: 0.74rem !important;
      line-height: 1.55 !important;
      overflow-x: auto !important;
      max-width: 100% !important;
      white-space: pre !important;
      word-break: normal !important;
      overflow-wrap: normal !important;
      tab-size: 4 !important;
      -moz-tab-size: 4 !important;
  }
  @media (min-width: 768px) {
      .ql-editor pre.ql-syntax,
      .ql-editor pre,
      .note-rendered-content.ql-editor pre.ql-syntax,
      .note-rendered-content.ql-editor pre {
          padding: 12px 14px !important;
          font-size: 0.8rem !important;
          line-height: 1.6 !important;
      }
  }

  .ql-editor code:not(.hljs-code-display),
  .note-rendered-content.ql-editor code:not(.hljs-code-display) {
      direction: ltr !important;
      unicode-bidi: isolate !important;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
      white-space: pre-wrap !important;
  }

  @media (max-width: 768px) {
      .custom-quill-container .ql-toolbar,
      .bubble-quill-editor .ql-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          padding: 3px 5px !important;
          gap: 1px;
      }
      .custom-quill-container .ql-toolbar .ql-formats,
      .bubble-quill-editor .ql-toolbar .ql-formats {
          margin-right: 2px !important;
          margin-bottom: 1px !important;
          display: inline-flex !important;
          align-items: center;
      }
      .custom-quill-container .ql-toolbar button,
      .bubble-quill-editor .ql-toolbar button {
          width: 24px !important;
          height: 24px !important;
          padding: 2px !important;
      }
      .custom-quill-container .ql-toolbar .ql-picker-label {
          padding-left: 3px !important;
          padding-right: 2px !important;
          font-size: 10px !important;
      }
  }

  .hide-quill-toolbar .ql-toolbar {
      display: none !important;
  }
`;

const quillModules = {
    syntax: {
        hljs,
        languages: [
            { key: 'plain', label: 'Plain' },
            { key: 'python', label: 'Python' },
            { key: 'javascript', label: 'JavaScript' },
            { key: 'bash', label: 'Bash' },
            { key: 'sql', label: 'SQL' },
            { key: 'json', label: 'JSON' }
        ]
    },
    toolbar: {
        container: [
            [{ 'header': [1, 2, 3, false] }],
            [{ 'size': ['small', false, 'large'] }],
            ['bold', 'italic', 'underline', 'strike'],
            [{ 'color': [] }, { 'background': [] }],
            [{ 'align': ['', 'center', 'right', 'justify'] }],
            [{ 'direction': 'rtl' }],
            [{ 'list': 'ordered' }, { 'list': 'bullet' }],
            ['link', 'blockquote', 'code-block'],
            ['clean']
        ],
        handlers: {
            'code-block': function (value) {
                const range = this.quill.getSelection(true);
                if (!range) return;
                if (value) {
                    this.quill.formatLine(range.index, range.length, 'direction', false, 'user');
                    this.quill.formatLine(range.index, range.length, 'align', false, 'user');
                    const selectedText = range.length > 0 ? this.quill.getText(range.index, range.length) : '';
                    const lang = selectedText.trim() ? detectCodeLanguage(selectedText) : 'plain';
                    this.quill.formatLine(range.index, range.length, 'code-block', lang, 'user');
                } else {
                    this.quill.formatLine(range.index, range.length, 'code-block', false, 'user');
                }
            }
        }
    },
    clipboard: {
        matchers: [
            ['.ql-ui', (node, delta) => {
                const Delta = delta.constructor;
                return new Delta();
            }],
            ['.ql-code-block', (node, delta) => {
                const Delta = delta.constructor;
                const text = (node.textContent || '').replace(/\u00A0/g, ' ');
                const lang = node.getAttribute('data-language') || 'plain';
                return new Delta().insert(text).insert('\n', { 'code-block': lang });
            }],
            ['PRE', (node, delta) => {
                const Delta = delta.constructor;
                const raw = (node.textContent || '').replace(/\r\n?/g, '\n').replace(/\u00A0/g, ' ');
                const lines = raw.split('\n');
                if (lines.length > 1 && lines[lines.length - 1] === '') {
                    lines.pop();
                }
                const lang = detectCodeLanguage(raw);
                const result = new Delta();
                lines.forEach((line) => {
                    result.insert(line).insert('\n', { 'code-block': lang });
                });
                return result;
            }]
        ]
    }
};

const isBlockCodeHtml = (html) => {
    if (!html || typeof DOMParser === 'undefined') return false;
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const getMeaningfulNodes = (parent) =>
            Array.from(parent.childNodes).filter(
                (n) => !(n.nodeType === Node.TEXT_NODE && !n.textContent.trim())
            );

        let nodes = getMeaningfulNodes(doc.body);
        while (
            nodes.length === 1 &&
            nodes[0].nodeType === Node.ELEMENT_NODE &&
            nodes[0].tagName.toUpperCase() === 'DIV' &&
            !nodes[0].classList.contains('ql-code-block-container') &&
            !nodes[0].classList.contains('ql-code-block')
        ) {
            const inner = getMeaningfulNodes(nodes[0]);
            if (inner.length === 0) break;
            nodes = inner;
        }

        if (nodes.length === 0) return false;
        return nodes.every((n) => {
            if (n.nodeType !== Node.ELEMENT_NODE) return false;
            const tag = n.tagName.toUpperCase();
            return (
                tag === 'PRE' ||
                n.classList.contains('ql-code-block-container') ||
                n.classList.contains('ql-code-block')
            );
        });
    } catch {
        return false;
    }
};

const attachQuillCodeHandlers = (quill) => {
    if (!quill || !quill.root) return () => {};

    const handlePaste = (e) => {
        const clipboardData = e.clipboardData || window.clipboardData;
        if (!clipboardData) return;

        const plainText = clipboardData.getData('text/plain');
        if (!plainText) return;

        const htmlText = clipboardData.getData('text/html');
        const types = Array.from(clipboardData.types || []);
        const isFromVSCode = types.includes('vscode-editor-data');

        const range = quill.getSelection(true);
        const currentFormat = range ? quill.getFormat(range.index, range.length) : {};
        const inCodeBlock = Boolean(currentFormat['code-block']);

        const normalized = plainText.replace(/\r\n?/g, '\n').replace(/\u00A0/g, ' ');
        const isMultiLineOrIndented = normalized.includes('\n') || /^[ \t]{2,}/m.test(normalized);

        const shouldInsertAsCodeBlock =
            inCodeBlock ||
            (isFromVSCode && isMultiLineOrIndented) ||
            isBlockCodeHtml(htmlText);

        const shouldInsertAsPlainPreservingSpaces =
            !shouldInsertAsCodeBlock &&
            ((!htmlText && isMultiLineOrIndented) || (isFromVSCode && !isMultiLineOrIndented));

        if (!shouldInsertAsCodeBlock && !shouldInsertAsPlainPreservingSpaces) {
            return;
        }

        e.preventDefault();
        e.stopImmediatePropagation();

        const insertIndex = range ? range.index : Math.max(0, quill.getLength() - 1);
        if (range && range.length > 0) {
            quill.deleteText(insertIndex, range.length, 'user');
        }

        if (shouldInsertAsCodeBlock) {
            const existingLang =
                typeof currentFormat['code-block'] === 'string'
                    ? currentFormat['code-block']
                    : null;
            const codeBlockValue =
                existingLang && SUPPORTED_CODE_LANGUAGES.includes(existingLang)
                    ? existingLang
                    : detectCodeLanguage(normalized);

            let prefixNewline = false;
            if (!inCodeBlock && insertIndex > 0) {
                const prevChar = quill.getText(insertIndex - 1, 1);
                if (prevChar && prevChar !== '\n') {
                    prefixNewline = true;
                }
            }

            const textToInsert = prefixNewline ? `\n${normalized}` : normalized;
            quill.insertText(insertIndex, textToInsert, 'user');

            const codeStart = prefixNewline ? insertIndex + 1 : insertIndex;
            const codeLen = normalized.endsWith('\n')
                ? Math.max(0, normalized.length - 1)
                : normalized.length;

            quill.formatLine(codeStart, codeLen, 'direction', false, 'user');
            quill.formatLine(codeStart, codeLen, 'align', false, 'user');
            quill.formatLine(codeStart, codeLen, 'code-block', codeBlockValue, 'user');
            quill.setSelection(insertIndex + textToInsert.length, 0, 'silent');
        } else {
            quill.insertText(insertIndex, normalized, 'user');
            quill.setSelection(insertIndex + normalized.length, 0, 'silent');
        }
    };

    const handleKeyDown = (e) => {
        if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;

        const range = quill.getSelection();
        if (!range) return;

        const effectiveLength =
            range.length > 0 && quill.getText(range.index + range.length - 1, 1) === '\n'
                ? range.length - 1
                : range.length;

        const lines = quill.getLines(range.index, effectiveLength);
        if (!lines || lines.length === 0) return;

        const hasCodeBlock = lines.some((line) => {
            const lineIdx = quill.getIndex(line);
            const fmt = quill.getFormat(lineIdx, 0);
            return Boolean(fmt['code-block']);
        });

        if (!hasCodeBlock) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const firstLineStart = quill.getIndex(lines[0]);

        if (!e.shiftKey) {
            if (range.length === 0) {
                quill.insertText(range.index, INDENT_SPACES, 'user');
                quill.setSelection(range.index + INDENT_SPACES.length, 0, 'silent');
                return;
            }

            if (lines.length === 1) {
                const lineContentLen = Math.max(0, lines[0].length() - 1);
                if (range.index > firstLineStart || range.length < lineContentLen) {
                    quill.deleteText(range.index, range.length, 'user');
                    quill.insertText(range.index, INDENT_SPACES, 'user');
                    quill.setSelection(range.index + INDENT_SPACES.length, 0, 'silent');
                    return;
                }
            }

            for (let i = lines.length - 1; i >= 0; i -= 1) {
                const lineStart = quill.getIndex(lines[i]);
                quill.insertText(lineStart, INDENT_SPACES, 'user');
            }

            if (range.index === firstLineStart) {
                quill.setSelection(
                    firstLineStart,
                    range.length + INDENT_SPACES.length * lines.length,
                    'silent'
                );
            } else {
                quill.setSelection(
                    range.index + INDENT_SPACES.length,
                    range.length + INDENT_SPACES.length * (lines.length - 1),
                    'silent'
                );
            }
            return;
        }

        let firstRemoved = 0;
        let totalRemoved = 0;

        for (let i = lines.length - 1; i >= 0; i -= 1) {
            const lineStart = quill.getIndex(lines[i]);
            const lineContentLen = Math.max(0, lines[i].length() - 1);
            const prefix = quill.getText(lineStart, Math.min(4, lineContentLen));

            let removeCount = 0;
            if (prefix.startsWith('\t')) {
                removeCount = 1;
            } else {
                const spaceMatch = prefix.match(/^ {1,4}/);
                if (spaceMatch) {
                    removeCount = spaceMatch[0].length;
                }
            }

            if (removeCount > 0) {
                quill.deleteText(lineStart, removeCount, 'user');
                totalRemoved += removeCount;
                if (i === 0) {
                    firstRemoved = removeCount;
                }
            }
        }

        if (range.length === 0) {
            const newIndex = Math.max(firstLineStart, range.index - firstRemoved);
            quill.setSelection(newIndex, 0, 'silent');
        } else {
            const startOffset = range.index - firstLineStart;
            const removedBeforeStart = Math.min(firstRemoved, startOffset);
            const newStart = range.index - removedBeforeStart;
            const removedInside = totalRemoved - removedBeforeStart;
            const newLength = Math.max(0, range.length - removedInside);
            quill.setSelection(newStart, newLength, 'silent');
        }
    };

    quill.root.addEventListener('paste', handlePaste, true);
    quill.root.addEventListener('keydown', handleKeyDown, true);
    return () => {
        quill.root.removeEventListener('paste', handlePaste, true);
        quill.root.removeEventListener('keydown', handleKeyDown, true);
    };
};

const highlightCodeToElement = (doc, rawCode, lang) => {
    const codeEl = doc.createElement('code');
    codeEl.setAttribute('dir', 'ltr');

    if (SUPPORTED_CODE_LANGUAGES.includes(lang)) {
        codeEl.className = `hljs hljs-code-display language-${lang}`;
        try {
            const highlighted = hljs.highlight(rawCode, { language: lang, ignoreIllegals: true }).value;
            codeEl.innerHTML = highlighted;
        } catch {
            codeEl.textContent = rawCode;
        }
    } else {
        codeEl.className = 'hljs hljs-code-display';
        codeEl.textContent = rawCode;
    }

    return codeEl;
};

const sanitizeAndNormalizeHtml = (html, { forDisplay = false } = {}) => {
    if (!html) return '';
    const cleaned = forDisplay
        ? DOMPurify.sanitize(html, { ADD_ATTR: ['data-language', 'dir'] })
        : html;

    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
        return cleaned;
    }

    const doc = new DOMParser().parseFromString(cleaned, 'text/html');

    doc.body.querySelectorAll('.ql-ui').forEach((el) => el.remove());

    const codeSelectors = '.ql-code-block-container, .ql-code-block, pre, pre.ql-syntax';
    doc.body.querySelectorAll(codeSelectors).forEach((el) => {
        el.setAttribute('dir', 'ltr');
        el.classList.remove('ql-direction-rtl', 'ql-align-right', 'ql-align-center', 'ql-align-justify');
        if (el.style) {
            el.style.removeProperty('direction');
            el.style.removeProperty('text-align');
        }
    });

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.includes('\u00A0')) {
            node.nodeValue = node.nodeValue.replace(/\u00A0/g, ' ');
        }
    }

    if (forDisplay) {
        doc.body.querySelectorAll('a[href*="#notebook-"]').forEach((a) => {
            a.removeAttribute('target');
            a.removeAttribute('rel');
        });

        doc.body.querySelectorAll('.ql-code-block-container').forEach((container) => {
            const blocks = Array.from(container.querySelectorAll('.ql-code-block'));
            if (blocks.length === 0) return;

            const rawLines = blocks.map((b) => (b.textContent || '').replace(/\u00A0/g, ' '));
            const fullCode = rawLines.join('\n');
            const declaredLang = blocks[0].getAttribute('data-language') || '';
            const lang = SUPPORTED_CODE_LANGUAGES.includes(declaredLang)
                ? declaredLang
                : declaredLang === 'plain'
                    ? 'plain'
                    : detectCodeLanguage(fullCode);

            if (SUPPORTED_CODE_LANGUAGES.includes(lang)) {
                container.setAttribute('data-language', lang);
            } else {
                container.removeAttribute('data-language');
            }

            container.innerHTML = '';
            container.appendChild(highlightCodeToElement(doc, fullCode, lang));
        });

        doc.body.querySelectorAll('pre').forEach((preEl) => {
            if (preEl.closest('.ql-code-block-container')) return;
            const fullCode = (preEl.textContent || '').replace(/\u00A0/g, ' ');
            const lang = detectCodeLanguage(fullCode);
            preEl.innerHTML = '';
            preEl.appendChild(highlightCodeToElement(doc, fullCode, lang));
        });
    }

    return doc.body.innerHTML;
};

const QuillVoiceButton = ({ quillRef, size = 'sm', className = '' }) => {
    const isPendingStartRef = useRef(false);
    const sessionRef = useRef(null);

    useEffect(() => {
        const handleMicStart = () => {
            if (!isPendingStartRef.current) {
                sessionRef.current = null;
                return;
            }
            isPendingStartRef.current = false;

            const editor = quillRef.current?.getEditor();
            if (!editor) {
                sessionRef.current = null;
                return;
            }

            const sel = editor.getSelection();
            const maxIdx = Math.max(0, editor.getLength() - 1);
            const startIndex = sel ? Math.min(sel.index, maxIdx) : maxIdx;
            const replaceLength = sel ? Math.min(sel.length, maxIdx - startIndex) : 0;

            let needsSpace = false;
            if (startIndex > 0) {
                const prevChar = editor.getText(startIndex - 1, 1);
                needsSpace = Boolean(prevChar && !/[\s\n]/.test(prevChar));
            }

            sessionRef.current = {
                startIndex,
                replaceLength,
                insertedLength: 0,
                needsSpace
            };
        };

        window.addEventListener('custom-voice-mic-start', handleMicStart);
        return () => {
            window.removeEventListener('custom-voice-mic-start', handleMicStart);
        };
    }, [quillRef]);

    const handleVoiceChange = (spokenText) => {
        const editor = quillRef.current?.getEditor();
        if (!editor) return;

        const cleanText = spokenText || '';
        const maxIdx = Math.max(0, editor.getLength() - 1);

        if (!sessionRef.current) {
            const sel = editor.getSelection();
            const startIndex = sel ? Math.min(sel.index, maxIdx) : maxIdx;
            let needsSpace = false;
            if (startIndex > 0) {
                const prevChar = editor.getText(startIndex - 1, 1);
                needsSpace = Boolean(prevChar && !/[\s\n]/.test(prevChar));
            }
            sessionRef.current = {
                startIndex,
                replaceLength: 0,
                insertedLength: 0,
                needsSpace
            };
        }

        const session = sessionRef.current;
        const safeStart = Math.min(session.startIndex, maxIdx);

        if (session.replaceLength > 0) {
            const safeReplace = Math.min(session.replaceLength, Math.max(0, editor.getLength() - 1 - safeStart));
            if (safeReplace > 0) {
                editor.deleteText(safeStart, safeReplace, 'user');
            }
            session.replaceLength = 0;
        }

        if (session.insertedLength > 0) {
            const safeDelete = Math.min(session.insertedLength, Math.max(0, editor.getLength() - 1 - safeStart));
            if (safeDelete > 0) {
                editor.deleteText(safeStart, safeDelete, 'user');
            }
        }

        const textToInsert = cleanText ? `${session.needsSpace ? ' ' : ''}${cleanText}` : '';
        if (textToInsert.length > 0) {
            editor.insertText(safeStart, textToInsert, 'user');
        }

        session.startIndex = safeStart;
        session.insertedLength = textToInsert.length;
        editor.setSelection(safeStart + textToInsert.length, 0, 'silent');
    };

    return (
        <div
            onMouseDown={(e) => e.preventDefault()}
            onClickCapture={() => {
                isPendingStartRef.current = true;
                setTimeout(() => {
                    isPendingStartRef.current = false;
                }, 0);
            }}
            className="inline-flex items-center scale-[0.88] md:scale-100 origin-center"
        >
            <VoiceInputButton
                value=""
                onChange={handleVoiceChange}
                size={size}
                className={className}
            />
        </div>
    );
};

const NotebookLinkButton = ({ quillRef, notebooks, currentNotebookId, isDark, compact = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const selectionRef = useRef(null);

    const linkOptions = useMemo(() => {
        const excluded = currentNotebookId ? new Set([currentNotebookId]) : new Set();
        return getFlattenedTreeOptions(notebooks, excluded);
    }, [notebooks, currentNotebookId]);

    const filteredOptions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return linkOptions;
        return linkOptions.filter(
            ({ notebook, pathLabel }) =>
                notebook.title.toLowerCase().includes(q) || pathLabel.toLowerCase().includes(q)
        );
    }, [linkOptions, query]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setIsOpen(false);
                setQuery('');
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [isOpen]);

    const handleOpen = () => {
        const editor = quillRef.current?.getEditor();
        selectionRef.current = editor ? editor.getSelection() : null;
        setQuery('');
        setIsOpen(true);
    };

    const handlePickNotebook = (targetNb) => {
        setIsOpen(false);
        setQuery('');
        const editor = quillRef.current?.getEditor();
        if (!editor) return;

        const maxIdx = Math.max(0, editor.getLength() - 1);
        const saved = selectionRef.current;
        const startIdx = saved ? Math.min(saved.index, maxIdx) : maxIdx;
        const selLen = saved ? Math.min(saved.length, maxIdx - startIdx) : 0;
        const href = `#notebook-${targetNb.id}`;

        if (selLen > 0) {
            editor.formatText(startIdx, selLen, 'link', href, 'user');
            editor.setSelection(startIdx + selLen, 0, 'silent');
        } else {
            const label = `↗ ${targetNb.title}`;
            let needsLeadingSpace = false;
            if (startIdx > 0) {
                const prevChar = editor.getText(startIdx - 1, 1);
                needsLeadingSpace = Boolean(prevChar && !/[\s\n]/.test(prevChar));
            }
            const insertAt = needsLeadingSpace ? startIdx + 1 : startIdx;
            if (needsLeadingSpace) {
                editor.insertText(startIdx, ' ', { link: false }, 'user');
            }
            editor.insertText(insertAt, label, 'link', href, 'user');
            editor.insertText(insertAt + label.length, ' ', { link: false }, 'user');
            editor.setSelection(insertAt + label.length + 1, 0, 'silent');
        }
    };

    const modal = isOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
                dir="rtl"
                className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm"
                onClick={() => {
                    setIsOpen(false);
                    setQuery('');
                }}
            >
                <div
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[70dvh] ${
                        isDark ? 'bg-gray-900 border-gray-700 text-gray-100' : 'bg-white border-gray-200 text-gray-900'
                    }`}
                >
                    <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                        isDark ? 'border-gray-800' : 'border-gray-100'
                    }`}>
                        <div className="flex items-center gap-2 font-black text-xs sm:text-sm">
                            <FaLink className="text-blue-500 text-xs" />
                            <span>درج لینک به دفترچه دیگر</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setIsOpen(false);
                                setQuery('');
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${
                                isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                            }`}
                        >
                            <FaTimes className="text-xs" />
                        </button>
                    </div>

                    <div className={`p-3 border-b ${isDark ? 'border-gray-800' : 'border-gray-100'}`}>
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${
                            isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'
                        }`}>
                            <FaSearch className="text-gray-400 text-xs shrink-0" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                autoFocus
                                placeholder="جستجوی دفترچه یا زیرشاخه..."
                                className={`bg-transparent border-none focus:outline-none text-xs flex-1 min-w-0 ${
                                    isDark ? 'text-white placeholder-gray-500' : 'text-gray-900 placeholder-gray-400'
                                }`}
                            />
                        </div>
                    </div>

                    <div className="overflow-y-auto p-2 space-y-1 notebook-scrollbar flex-1 min-h-0">
                        {filteredOptions.length === 0 ? (
                            <p className={`text-center py-6 text-xs font-bold ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                دفترچه‌ای یافت نشد.
                            </p>
                        ) : (
                            filteredOptions.map(({ notebook, depth, pathLabel }) => {
                                const nbColor = resolveNotebookColor(notebook.color, notebook.notebook_type);
                                return (
                                    <button
                                        key={notebook.id}
                                        type="button"
                                        onClick={() => handlePickNotebook(notebook)}
                                        style={{ paddingRight: `${12 + Math.min(depth, 5) * 14}px` }}
                                        className={`w-full text-right py-2.5 pl-3 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors ${
                                            isDark ? 'hover:bg-gray-800 text-gray-200' : 'hover:bg-blue-50 text-gray-800'
                                        }`}
                                    >
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <span className="font-bold truncate flex items-center gap-1.5">
                                                {notebook.children?.length > 0 ? (
                                                    <FaFolder className="text-[11px] shrink-0" style={{ color: nbColor }} />
                                                ) : (
                                                    <FaRegFileAlt className="text-[11px] shrink-0" style={{ color: nbColor }} />
                                                )}
                                                <span className="truncate">{notebook.title}</span>
                                            </span>
                                            {depth > 0 && (
                                                <span className={`text-[10px] truncate mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {pathLabel}
                                                </span>
                                            )}
                                        </div>
                                        <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                                            notebook.notebook_type === 'COMPANY'
                                                ? 'bg-amber-500/15 text-amber-500'
                                                : 'bg-blue-500/10 text-blue-500'
                                        }`}>
                                            {notebook.notebook_type === 'COMPANY' ? 'شرکتی' : 'شخصی'}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>,
            document.body
        )
        : null;

    return (
        <>
            <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleOpen}
                className={`${compact ? 'p-1.5 px-2 text-[10px]' : 'p-1.5 md:p-2 rounded-lg md:rounded-xl text-[10px] sm:text-xs'} rounded-lg transition-colors flex items-center gap-1 font-bold active:scale-95 ${
                    isDark
                        ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                }`}
                title="لینک به دفترچه دیگر"
            >
                <FaLink className="text-[11px] sm:text-xs" />
                {!compact && <span className="hidden sm:inline">لینک</span>}
            </button>
            {modal}
        </>
    );
};

const NotebookFormModal = ({
    mode,
    isOpen,
    onClose,
    onSubmit,
    notebooks,
    targetNotebook,
    initialParentId,
    initialType,
    isAdmin,
    isDark,
    isSubmitting
}) => {
    const [title, setTitle] = useState('');
    const [notebookType, setNotebookType] = useState('PERSONAL');
    const [parentId, setParentId] = useState('');
    const [color, setColor] = useState('#3B82F6');

    useEffect(() => {
        if (!isOpen) return;
        if (mode === 'edit' && targetNotebook) {
            setTitle(targetNotebook.title || '');
            const type = targetNotebook.notebook_type || 'PERSONAL';
            setNotebookType(type);
            setParentId(targetNotebook.parent ? String(targetNotebook.parent) : '');
            setColor(resolveNotebookColor(targetNotebook.color, type));
        } else {
            const type = initialType || 'PERSONAL';
            setTitle('');
            setNotebookType(type);
            setParentId(initialParentId ? String(initialParentId) : '');
            setColor(type === 'COMPANY' ? '#F59E0B' : '#3B82F6');
        }
    }, [isOpen, mode, targetNotebook, initialParentId, initialType]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [isOpen, onClose]);

    const hasChildren = useMemo(() => {
        if (mode !== 'edit' || !targetNotebook) return false;
        return notebooks.some((nb) => nb.parent === targetNotebook.id);
    }, [mode, targetNotebook, notebooks]);

    const parentOptions = useMemo(() => {
        const sameTypeList = notebooks.filter((nb) => nb.notebook_type === notebookType);
        const exclude = mode === 'edit' && targetNotebook
            ? getDescendantIds(sameTypeList, targetNotebook.id)
            : new Set();
        return getFlattenedTreeOptions(sameTypeList, exclude);
    }, [notebooks, notebookType, mode, targetNotebook]);

    useEffect(() => {
        if (!parentId) return;
        const valid = parentOptions.some(({ notebook }) => String(notebook.id) === parentId);
        if (!valid) {
            setParentId('');
        }
    }, [notebookType, parentOptions, parentId]);

    if (!isOpen || typeof document === 'undefined') return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!title.trim() || isSubmitting) return;
        onSubmit({
            title: title.trim(),
            notebook_type: notebookType,
            parent: parentId === '' ? null : Number(parentId),
            color
        });
    };

    return createPortal(
        <div
            dir="rtl"
            className="fixed inset-0 z-[1110] flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-sm"
            onClick={onClose}
        >
            <form
                onSubmit={handleFormSubmit}
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
                    isDark ? 'bg-gray-900 border-gray-700 text-gray-100' : 'bg-white border-gray-200 text-gray-900'
                }`}
            >
                <div className={`px-4 py-3.5 border-b flex items-center justify-between ${
                    isDark ? 'border-gray-800' : 'border-gray-100'
                }`}>
                    <div className="flex items-center gap-2 font-black text-sm">
                        <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                        />
                        <span>{mode === 'edit' ? 'تنظیمات و جابه‌جایی دفترچه' : 'ایجاد دفترچه جدید'}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className={`p-1.5 rounded-lg transition-colors ${
                            isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                        }`}
                    >
                        <FaTimes className="text-xs" />
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    <div className="space-y-1.5">
                        <label className={`block text-[11px] font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                            عنوان دفترچه
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            autoFocus
                            placeholder="مثلاً: دانش‌بنیان، فصل ۱، مستندات..."
                            className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
                                isDark ? 'bg-gray-800 text-white border-gray-700 placeholder-gray-500' : 'bg-gray-50 text-gray-900 border-gray-200 placeholder-gray-400'
                            }`}
                        />
                    </div>

                    {isAdmin && (
                        <div className="space-y-1.5">
                            <label className={`block text-[11px] font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                نوع دفترچه
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    disabled={hasChildren && notebookType !== 'PERSONAL'}
                                    onClick={() => setNotebookType('PERSONAL')}
                                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                        notebookType === 'PERSONAL'
                                            ? 'bg-blue-600/15 border-blue-500 text-blue-500'
                                            : isDark
                                                ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'
                                                : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                                >
                                    <FaUser className="text-[11px]" />
                                    <span>شخصی</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={hasChildren && notebookType !== 'COMPANY'}
                                    onClick={() => setNotebookType('COMPANY')}
                                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                        notebookType === 'COMPANY'
                                            ? 'bg-amber-500/15 border-amber-500 text-amber-500'
                                            : isDark
                                                ? 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'
                                                : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                                >
                                    <FaBuilding className="text-[11px]" />
                                    <span>بایگانی شرکتی</span>
                                </button>
                            </div>
                            {hasChildren && (
                                <p className={`text-[10px] ${isDark ? 'text-amber-400/80' : 'text-amber-600'}`}>
                                    برای تغییر نوع، ابتدا زیرشاخه‌های این دفترچه را جابه‌جا یا حذف کنید.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className={`block text-[11px] font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                            محل قرارگیری (دفترچه والد)
                        </label>
                        <select
                            value={parentId}
                            onChange={(e) => setParentId(e.target.value)}
                            className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
                                isDark ? 'bg-gray-800 text-gray-100 border-gray-700' : 'bg-gray-50 text-gray-800 border-gray-200'
                            }`}
                        >
                            <option value="" className={isDark ? 'bg-gray-800 text-gray-100' : 'bg-white text-gray-900'}>
                                سطح اصلی (بدون والد)
                            </option>
                            {parentOptions.map(({ notebook, depth }) => (
                                <option
                                    key={notebook.id}
                                    value={notebook.id}
                                    className={isDark ? 'bg-gray-800 text-gray-100' : 'bg-white text-gray-900'}
                                >
                                    {`${'\u00A0\u00A0'.repeat(Math.min(depth, 5))}${depth > 0 ? '└ ' : ''}${notebook.title}`}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <label className={`block text-[11px] font-bold ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                            رنگ نشانگر
                        </label>
                        <div className="flex items-center gap-2.5">
                            {NOTEBOOK_COLORS.map((item) => {
                                const selected = color.toLowerCase() === item.value.toLowerCase();
                                return (
                                    <button
                                        key={item.value}
                                        type="button"
                                        onClick={() => setColor(item.value)}
                                        title={item.label}
                                        style={{ backgroundColor: item.value }}
                                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                                            selected ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'opacity-80 hover:opacity-100'
                                        } ${isDark ? 'ring-offset-gray-900' : 'ring-offset-white'}`}
                                    >
                                        {selected && <FaCheck className="text-white text-[10px]" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className={`px-4 py-3 border-t flex items-center justify-end gap-2 ${
                    isDark ? 'border-gray-800 bg-gray-900/60' : 'border-gray-100 bg-gray-50'
                }`}>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                            isDark ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        }`}
                    >
                        انصراف
                    </button>
                    <button
                        type="submit"
                        disabled={!title.trim() || isSubmitting}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 min-w-[90px] transition-colors shadow-sm"
                    >
                        {isSubmitting ? <FaSpinner className="animate-spin text-xs" /> : (mode === 'edit' ? 'ذخیره تغییرات' : 'ایجاد دفترچه')}
                    </button>
                </div>
            </form>
        </div>,
        document.body
    );
};

const ConfirmModal = ({ isOpen, title, message, confirmLabel = 'حذف', onConfirm, onCancel, isDark }) => {
    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onCancel();
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [isOpen, onCancel]);

    if (!isOpen || typeof document === 'undefined') return null;

    return createPortal(
        <div
            dir="rtl"
            className="fixed inset-0 z-[1120] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={onCancel}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-sm rounded-2xl border shadow-2xl overflow-hidden ${
                    isDark ? 'bg-gray-900 border-gray-700 text-gray-100' : 'bg-white border-gray-200 text-gray-900'
                }`}
            >
                <div className="p-4 flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-red-500/15 text-red-500 shrink-0">
                        <FaExclamationTriangle className="text-sm" />
                    </div>
                    <div className="space-y-1 min-w-0">
                        <h3 className="font-black text-sm">{title}</h3>
                        <p className={`text-xs leading-6 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{message}</p>
                    </div>
                </div>
                <div className={`px-4 py-3 border-t flex items-center justify-end gap-2 ${
                    isDark ? 'border-gray-800 bg-gray-900/60' : 'border-gray-100 bg-gray-50'
                }`}>
                    <button
                        type="button"
                        onClick={onCancel}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            isDark ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        }`}
                    >
                        انصراف
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

const InlineCreateRow = ({
    parentNode,
    placeholder,
    accentColor,
    isDark,
    isLast,
    hasConnector,
    onSubmit,
    onCancel,
    isSubmitting
}) => {
    const [title, setTitle] = useState('');
    const inputRef = useRef(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!title.trim() || isSubmitting) return;
        onSubmit(title.trim(), parentNode);
    };

    return (
        <div className="relative pt-1">
            {hasConnector && (
                <>
                    <span
                        className={`pointer-events-none absolute -right-[12px] top-0 w-[10px] h-[21px] border-r border-b rounded-br-[6px] ${
                            isDark ? 'border-gray-700/80' : 'border-gray-300'
                        }`}
                    />
                    {!isLast && (
                        <span
                            className={`pointer-events-none absolute -right-[12px] top-[12px] bottom-0 border-r ${
                                isDark ? 'border-gray-700/80' : 'border-gray-300'
                            }`}
                        />
                    )}
                </>
            )}
            <form
                onSubmit={handleSubmit}
                className={`flex items-center gap-1 px-2 py-1 rounded-xl border ${
                    isDark ? 'bg-gray-800/90 border-blue-500/60' : 'bg-blue-50/50 border-blue-400'
                }`}
            >
                <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: accentColor }}
                />
                <input
                    ref={inputRef}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className={`bg-transparent border-none focus:outline-none text-xs font-bold flex-1 min-w-0 py-0.5 ${
                        isDark ? 'text-white placeholder-gray-500' : 'text-gray-900 placeholder-gray-400'
                    }`}
                />
                <button
                    type="submit"
                    disabled={!title.trim() || isSubmitting}
                    className="p-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white shrink-0"
                    title="ثبت"
                >
                    {isSubmitting ? <FaSpinner className="animate-spin text-[10px]" /> : <FaCheck className="text-[10px]" />}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    className={`p-1 rounded-lg shrink-0 ${
                        isDark ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200'
                    }`}
                    title="لغو"
                >
                    <FaTimes className="text-[10px]" />
                </button>
            </form>
        </div>
    );
};

const NotebookTreeNode = memo(({
    node,
    depth,
    isLast,
    activeNotebookId,
    expandedIds,
    treeSearch,
    isDark,
    canManage,
    userId,
    isAdmin,
    inlineCreateParentId,
    isCreatingInline,
    draggedId,
    dropTargetId,
    dropInvalid,
    onSelect,
    onToggleExpand,
    onStartInlineCreate,
    onCancelInlineCreate,
    onSubmitInlineCreate,
    onEditNode,
    onDragStartNode,
    onDragOverNode,
    onDragLeaveNode,
    onDropOnNode,
    onDragEndNode
}) => {
    const hasChildren = node.children && node.children.length > 0;
    const isInlineHere = inlineCreateParentId === node.id;
    const isExpanded = expandedIds.has(String(node.id)) || isInlineHere;
    const isActive = activeNotebookId === node.id;
    const isBeingDragged = draggedId === node.id;
    const isDropHere = dropTargetId === node.id;
    const accentColor = resolveNotebookColor(node.color, node.notebook_type);
    const allowNodeManage = canManage && (isAdmin || node.user === userId);
    const allowDrag = !treeSearch && !isInlineHere && allowNodeManage;
    const connectorColor = isDark ? 'border-gray-700/80' : 'border-gray-300';

    return (
        <div className="relative pt-[3px]">
            {depth > 0 && (
                <>
                    <span
                        className={`pointer-events-none absolute -right-[12px] top-0 w-[10px] h-[20px] border-r border-b rounded-br-[6px] ${connectorColor}`}
                    />
                    {!isLast && (
                        <span
                            className={`pointer-events-none absolute -right-[12px] top-[12px] bottom-0 border-r ${connectorColor}`}
                        />
                    )}
                </>
            )}

            <div
                draggable={allowDrag}
                onDragStart={(e) => allowDrag && onDragStartNode(e, node)}
                onDragOver={(e) => onDragOverNode(e, node)}
                onDragLeave={(e) => onDragLeaveNode(e, node)}
                onDrop={(e) => onDropOnNode(e, node)}
                onDragEnd={onDragEndNode}
                onClick={() => onSelect(node)}
                style={isActive ? { borderColor: `${accentColor}66`, backgroundColor: `${accentColor}${isDark ? '1f' : '14'}` } : undefined}
                className={`group relative w-full text-right py-1.5 pl-1.5 pr-1.5 rounded-xl text-xs transition-all flex items-center justify-between gap-1 border cursor-pointer select-none active:scale-[0.99] ${
                    isDropHere
                        ? dropInvalid
                            ? 'ring-2 ring-red-500/70 bg-red-500/10 border-red-500/50'
                            : 'ring-2 ring-blue-500 bg-blue-500/15 border-blue-500/60'
                        : isActive
                            ? 'font-black shadow-sm'
                            : isDark
                                ? 'font-bold border-transparent text-gray-300 hover:bg-gray-800/80 hover:border-gray-700/70'
                                : 'font-bold border-transparent text-gray-700 hover:bg-gray-100/90 hover:border-gray-200/80'
                } ${isBeingDragged ? 'opacity-40' : 'opacity-100'}`}
            >
                {isActive && (
                    <span
                        className="absolute right-0 top-1.5 bottom-1.5 w-[3px] rounded-l-full"
                        style={{ backgroundColor: accentColor }}
                    />
                )}

                <div className="flex items-center gap-1 min-w-0 flex-1 pr-0.5">
                    {hasChildren ? (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleExpand(node.id);
                            }}
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                isDark ? 'text-gray-400 hover:bg-gray-700 hover:text-white' : 'text-gray-500 hover:bg-gray-200 hover:text-gray-900'
                            }`}
                            title={isExpanded ? 'بستن زیرشاخه‌ها' : 'باز کردن زیرشاخه‌ها'}
                        >
                            {isExpanded ? (
                                <FaChevronDown className="text-[9px]" />
                            ) : (
                                <FaChevronLeft className="text-[9px]" />
                            )}
                        </button>
                    ) : (
                        <span className="w-5 h-5 flex items-center justify-center shrink-0">
                            <span
                                className="w-1.5 h-1.5 rounded-full opacity-75"
                                style={{ backgroundColor: accentColor }}
                            />
                        </span>
                    )}

                    {hasChildren ? (
                        isExpanded ? (
                            <FaFolderOpen className="shrink-0 text-[13px]" style={{ color: accentColor }} />
                        ) : (
                            <FaFolder className="shrink-0 text-[13px]" style={{ color: accentColor }} />
                        )
                    ) : (
                        <FaRegFileAlt
                            className={`shrink-0 text-[11px] ${isActive ? '' : isDark ? 'text-gray-500' : 'text-gray-400'}`}
                            style={isActive ? { color: accentColor } : undefined}
                        />
                    )}

                    <span
                        className={`truncate mr-0.5 ${isActive ? (isDark ? 'text-white' : 'text-gray-900') : ''}`}
                        title={node.title}
                    >
                        {renderHighlightedText(node.title, treeSearch, isDark)}
                    </span>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                    {hasChildren && (
                        <span
                            className={`text-[9px] min-w-[16px] h-[16px] px-1 rounded-md flex items-center justify-center font-bold group-hover:hidden ${
                                isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-200/80 text-gray-600'
                            }`}
                            title={`${node.totalDescendants} زیرشاخه`}
                        >
                            {node.totalDescendants}
                        </span>
                    )}

                    {allowNodeManage && (
                        <div className="flex items-center gap-0.5 opacity-90 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onStartInlineCreate(node);
                                }}
                                className={`p-1 rounded-md transition-colors ${
                                    isDark ? 'text-gray-400 hover:text-emerald-400 hover:bg-gray-700' : 'text-gray-500 hover:text-emerald-600 hover:bg-gray-200'
                                }`}
                                title="افزودن زیرشاخه"
                            >
                                <FaPlus className="text-[9px]" />
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEditNode(node);
                                }}
                                className={`p-1 rounded-md transition-colors ${
                                    isDark ? 'text-gray-400 hover:text-blue-400 hover:bg-gray-700' : 'text-gray-500 hover:text-blue-600 hover:bg-gray-200'
                                }`}
                                title="تنظیمات و جابه‌جایی"
                            >
                                <FaCog className="text-[10px]" />
                            </button>
                        </div>
                    )}

                    <FaChevronLeft className={`text-[9px] md:hidden mr-0.5 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                </div>
            </div>

            {(hasChildren || isInlineHere) && (
                <div className={`tree-collapse ${isExpanded ? 'is-open' : ''}`}>
                    <div className="tree-collapse-inner">
                        <div className="mr-[15px] pr-[12px]">
                            {isInlineHere && (
                                <InlineCreateRow
                                    parentNode={node}
                                    placeholder={`زیرشاخه جدید در «${node.title}»...`}
                                    accentColor={accentColor}
                                    isDark={isDark}
                                    hasConnector
                                    isLast={!hasChildren}
                                    onSubmit={onSubmitInlineCreate}
                                    onCancel={onCancelInlineCreate}
                                    isSubmitting={isCreatingInline}
                                />
                            )}
                            {hasChildren && node.children.map((child, idx) => (
                                <NotebookTreeNode
                                    key={child.id}
                                    node={child}
                                    depth={depth + 1}
                                    isLast={idx === node.children.length - 1}
                                    activeNotebookId={activeNotebookId}
                                    expandedIds={expandedIds}
                                    treeSearch={treeSearch}
                                    isDark={isDark}
                                    canManage={canManage}
                                    userId={userId}
                                    isAdmin={isAdmin}
                                    inlineCreateParentId={inlineCreateParentId}
                                    isCreatingInline={isCreatingInline}
                                    draggedId={draggedId}
                                    dropTargetId={dropTargetId}
                                    dropInvalid={dropInvalid}
                                    onSelect={onSelect}
                                    onToggleExpand={onToggleExpand}
                                    onStartInlineCreate={onStartInlineCreate}
                                    onCancelInlineCreate={onCancelInlineCreate}
                                    onSubmitInlineCreate={onSubmitInlineCreate}
                                    onEditNode={onEditNode}
                                    onDragStartNode={onDragStartNode}
                                    onDragOverNode={onDragOverNode}
                                    onDragLeaveNode={onDragLeaveNode}
                                    onDropOnNode={onDropOnNode}
                                    onDragEndNode={onDragEndNode}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
});

const TreeSection = ({
    sectionKey,
    title,
    icon: Icon,
    badgeColorClass,
    headerAccentClass,
    nodes,
    totalCount,
    isSectionOpen,
    onToggleSection,
    canCreate,
    isAddingRootHere,
    onStartAddRoot,
    onCancelAddRoot,
    onSubmitAddRoot,
    isCreatingInline,
    isDraggingNested,
    isRootDropActive,
    isRootDropInvalid,
    onRootDragOver,
    onRootDragLeave,
    onRootDrop,
    isDark,
    nodeProps
}) => (
    <div className="space-y-1">
        <div className="flex items-center justify-between gap-1 px-1.5 py-1">
            <button
                type="button"
                onClick={() => onToggleSection(sectionKey)}
                className={`flex items-center gap-1.5 text-[11px] font-black transition-colors min-w-0 ${headerAccentClass}`}
            >
                {isSectionOpen ? (
                    <FaChevronDown className="text-[8px] opacity-70 shrink-0" />
                ) : (
                    <FaChevronLeft className="text-[8px] opacity-70 shrink-0" />
                )}
                <Icon className="text-[11px] shrink-0" />
                <span className="truncate">{title}</span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${badgeColorClass}`}>
                    {totalCount}
                </span>
            </button>

            {canCreate && (
                <button
                    type="button"
                    onClick={() => onStartAddRoot(sectionKey)}
                    className={`p-1 rounded-lg transition-colors shrink-0 ${
                        isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200'
                    }`}
                    title={`ساخت دفترچه جدید در ${title}`}
                >
                    <FaPlus className="text-[10px]" />
                </button>
            )}
        </div>

        <div className={`tree-collapse ${isSectionOpen ? 'is-open' : ''}`}>
            <div className="tree-collapse-inner">
                <div className="space-y-0.5 pb-1">
                    {isDraggingNested && (
                        <div
                            onDragOver={onRootDragOver}
                            onDragLeave={onRootDragLeave}
                            onDrop={onRootDrop}
                            className={`mb-1 px-2.5 py-1.5 rounded-xl border border-dashed text-[10px] font-bold text-center transition-colors ${
                                isRootDropActive
                                    ? isRootDropInvalid
                                        ? 'border-red-500 bg-red-500/10 text-red-400'
                                        : 'border-blue-500 bg-blue-500/15 text-blue-400'
                                    : isDark
                                        ? 'border-gray-700 text-gray-400 bg-gray-800/40'
                                        : 'border-gray-300 text-gray-500 bg-gray-50'
                            }`}
                        >
                            برای انتقال به سطح اصلی {title} اینجا رها کنید
                        </div>
                    )}

                    {isAddingRootHere && (
                        <div className="px-0.5 pb-1">
                            <InlineCreateRow
                                parentNode={null}
                                placeholder={`نام دفترچه جدید در ${title}...`}
                                accentColor={sectionKey === 'COMPANY' ? '#F59E0B' : '#3B82F6'}
                                isDark={isDark}
                                hasConnector={false}
                                isLast
                                onSubmit={(val) => onSubmitAddRoot(val, sectionKey)}
                                onCancel={onCancelAddRoot}
                                isSubmitting={isCreatingInline}
                            />
                        </div>
                    )}

                    {nodes.length === 0 && !isAddingRootHere ? (
                        <p className={`text-[10px] px-3 py-2 font-bold ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                            موردی در این بخش نیست.
                        </p>
                    ) : (
                        nodes.map((node, idx) => (
                            <NotebookTreeNode
                                key={node.id}
                                node={node}
                                depth={0}
                                isLast={idx === nodes.length - 1}
                                {...nodeProps}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    </div>
);

const NoteBubble = memo(({
    entry,
    isDark,
    userInfo,
    isAdmin,
    isReadingMode,
    notebooks,
    currentNotebookId,
    onEdit,
    onDelete,
    onNavigateNotebook
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editContent, setEditContent] = useState(entry.content || '');
    const [isSaving, setIsSaving] = useState(false);
    const editQuillRef = useRef(null);

    const isAuthor = userInfo?.id === entry.user;
    const canEditOrDelete = isAuthor || isAdmin;

    const renderedHtml = useMemo(
        () => sanitizeAndNormalizeHtml(entry.content, { forDisplay: true }),
        [entry.content]
    );

    useEffect(() => {
        if (isReadingMode && isEditing) {
            stopAllVoiceInputs();
            setIsEditing(false);
        }
    }, [isReadingMode, isEditing]);

    useEffect(() => {
        if (!isEditing) return;
        const editor = editQuillRef.current?.getEditor();
        if (!editor) return;
        return attachQuillCodeHandlers(editor);
    }, [isEditing]);

    const handleCancelEdit = () => {
        stopAllVoiceInputs();
        setIsEditing(false);
    };

    const handleSaveEdit = () => {
        stopAllVoiceInputs();
        const cleanedContent = sanitizeAndNormalizeHtml(editContent);
        if (cleanedContent !== entry.content) {
            setIsSaving(true);
            onEdit(entry.id, cleanedContent, () => {
                setIsSaving(false);
                setIsEditing(false);
            }).catch(() => setIsSaving(false));
        } else {
            setIsEditing(false);
        }
    };

    const handleRenderedClick = (e) => {
        const anchor = e.target.closest('a');
        if (!anchor) return;
        const href = anchor.getAttribute('href') || '';
        const match = href.match(/#notebook-(\d+)$/);
        if (match) {
            e.preventDefault();
            e.stopPropagation();
            if (onNavigateNotebook) {
                onNavigateNotebook(Number(match[1]));
            }
        }
    };

    return (
        <div className={`w-full flex justify-center group ${
            isReadingMode
                ? 'py-1 px-1 sm:px-3 md:px-6'
                : 'py-1 sm:py-2 px-2 sm:px-4 md:px-8'
        }`}>
            <div className={`w-full shadow-sm border transition-colors overflow-hidden ${
                isReadingMode
                    ? 'max-w-6xl p-2.5 sm:p-4 md:p-6 rounded-xl sm:rounded-2xl'
                    : 'max-w-5xl p-3 sm:p-4 md:p-5 rounded-xl sm:rounded-2xl'
            } ${
                isDark ? 'bg-gray-800/90 border-gray-700/80 shadow-black/20' : 'bg-white border-gray-200/90 shadow-gray-200/50'
            }`}>
                {isEditing ? (
                    <div className="relative z-20 bubble-quill-editor">
                        <div className={`mb-2 rounded-xl overflow-hidden border ${isDark ? 'quill-dark border-gray-600' : 'bg-white border-gray-300'}`}>
                            <ReactQuill
                                ref={editQuillRef}
                                theme="snow"
                                value={editContent}
                                onChange={setEditContent}
                                modules={quillModules}
                                className="w-full [&_.ql-editor]:min-h-[100px] md:[&_.ql-editor]:min-h-[120px] [&_.ql-editor]:max-h-[45dvh]"
                            />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                                <QuillVoiceButton quillRef={editQuillRef} size="sm" />
                                <NotebookLinkButton
                                    quillRef={editQuillRef}
                                    notebooks={notebooks}
                                    currentNotebookId={currentNotebookId}
                                    isDark={isDark}
                                    compact
                                />
                            </div>
                            <div className="flex gap-1.5 sm:gap-2 justify-end">
                                <button
                                    onClick={handleCancelEdit}
                                    disabled={isSaving}
                                    className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors ${isDark ? 'bg-gray-700 hover:bg-gray-600 text-white' : 'bg-gray-200 hover:bg-gray-300 text-gray-800'}`}
                                >
                                    انصراف
                                </button>
                                <button
                                    onClick={handleSaveEdit}
                                    disabled={isSaving}
                                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-xs transition-colors shadow-sm min-w-[85px] flex items-center justify-center"
                                >
                                    {isSaving ? <FaSpinner className="animate-spin text-sm" /> : 'ذخیره تغییرات'}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col w-full min-w-0">
                        {canEditOrDelete && !isReadingMode && (
                            <div className="flex items-center justify-end gap-0.5 sm:gap-1 -mt-1 -ml-1 mb-1 opacity-80 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditContent(entry.content || '');
                                        setIsEditing(true);
                                    }}
                                    className={`p-1 sm:p-1.5 rounded-lg transition-colors active:scale-95 ${
                                        isDark ? 'text-gray-400 hover:text-blue-400 hover:bg-gray-700/70' : 'text-gray-400 hover:text-blue-600 hover:bg-gray-100'
                                    }`}
                                    title="ویرایش یادداشت"
                                >
                                    <FaEdit className="text-[11px] sm:text-[13px]" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(entry.id)}
                                    className={`p-1 sm:p-1.5 rounded-lg transition-colors active:scale-95 ${
                                        isDark ? 'text-gray-400 hover:text-red-400 hover:bg-gray-700/70' : 'text-gray-400 hover:text-red-600 hover:bg-gray-100'
                                    }`}
                                    title="حذف یادداشت"
                                >
                                    <FaTrash className="text-[11px] sm:text-[13px]" />
                                </button>
                            </div>
                        )}

                        <div className="w-full min-w-0">
                            {entry.media && entry.media.length > 0 && (
                                <div className={`${entry.content ? 'mb-2.5 sm:mb-4' : ''} flex flex-wrap gap-2 sm:gap-3`}>
                                    {entry.media.map((file, idx) => (
                                        file.file_type === 'IMAGE' ? (
                                            <img
                                                key={idx}
                                                src={file.file}
                                                alt="media"
                                                loading="lazy"
                                                className={`rounded-xl max-w-full max-h-60 sm:max-h-80 object-contain border shadow-sm ${isDark ? 'border-gray-700' : 'border-gray-200'}`}
                                            />
                                        ) : file.file_type === 'VIDEO' ? (
                                            <video
                                                key={idx}
                                                controls
                                                playsInline
                                                className={`rounded-xl max-w-full max-h-60 sm:max-h-80 border shadow-sm ${isDark ? 'border-gray-700' : 'border-gray-200'}`}
                                            >
                                                <source src={file.file} type="video/mp4" />
                                            </video>
                                        ) : file.file_type === 'AUDIO' ? (
                                            <audio
                                                key={idx}
                                                controls
                                                src={file.file}
                                                className="max-w-full"
                                            />
                                        ) : (
                                            <a
                                                key={idx}
                                                href={file.file}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`inline-flex items-center gap-2 border px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-colors shadow-sm max-w-full truncate ${
                                                    isDark ? 'bg-gray-700/50 border-gray-600 text-blue-400 hover:bg-gray-700' : 'bg-gray-50 border-gray-300 text-blue-600 hover:bg-gray-100'
                                                }`}
                                            >
                                                <FaFileDownload className="shrink-0" />
                                                <span className="truncate">دانلود فایل ضمیمه</span>
                                            </a>
                                        )
                                    ))}
                                </div>
                            )}

                            {entry.content && (
                                <div className={`ql-snow w-full overflow-x-hidden ${isDark ? 'quill-dark' : ''}`}>
                                    <div
                                        onClick={handleRenderedClick}
                                        className={`ql-editor note-rendered-content !p-0 max-w-none [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl ${
                                            isDark ? 'text-gray-200' : 'text-gray-800'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: renderedHtml }}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

const NotebookScreen = () => {
    const dispatch = useDispatch();
    const {
        notebooks,
        currentEntries,
        loading,
        entriesLoading = false
    } = useSelector((state) => state.notebook);
    const mode = useSelector((state) => state.theme?.mode || 'dark');

    const { userInfo } = useSelector((state) => state.userLogin);
    const isAdmin = userInfo?.is_admin;

    const isDark = mode === 'dark';

    const [activeNotebook, setActiveNotebook] = useState(null);
    const [inputText, setInputText] = useState('');

    const [treeSearch, setTreeSearch] = useState('');
    const [treeFilter, setTreeFilter] = useState('ALL');
    const [openSections, setOpenSections] = useState({ COMPANY: true, PERSONAL: true });
    const [showSubStripExpanded, setShowSubStripExpanded] = useState(false);

    const [inlineCreateParentId, setInlineCreateParentId] = useState(null);
    const [inlineCreateRootSection, setInlineCreateRootSection] = useState(null);
    const [isCreatingInline, setIsCreatingInline] = useState(false);

    const [modalState, setModalState] = useState({
        isOpen: false,
        mode: 'create',
        targetNotebook: null,
        initialParentId: null,
        initialType: 'PERSONAL'
    });
    const [isModalSubmitting, setIsModalSubmitting] = useState(false);

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: null
    });

    const [toast, setToast] = useState(null);
    const toastTimerRef = useRef(null);

    const [draggedId, setDraggedId] = useState(null);
    const [dropTargetId, setDropTargetId] = useState(null);
    const [dropInvalid, setDropInvalid] = useState(false);
    const [rootDropSection, setRootDropSection] = useState(null);

    const [isFileDragActive, setIsFileDragActive] = useState(false);
    const fileDragCounterRef = useRef(0);

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isReadingMode, setIsReadingMode] = useState(false);
    const [isSending, setIsSending] = useState(false);

    const [selectedFile, setSelectedFile] = useState(null);
    const [isSketchOpen, setIsSketchOpen] = useState(false);
    const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState(null);
    const [showScrollBottom, setShowScrollBottom] = useState(false);

    const [expandedIds, setExpandedIds] = useState(() => {
        if (typeof window !== 'undefined') {
            try {
                const saved = JSON.parse(localStorage.getItem('notebook_expanded_ids_v1') || '[]');
                if (Array.isArray(saved)) {
                    return new Set(saved.map(String));
                }
            } catch (_) {}
        }
        return new Set();
    });

    const fileInputRef = useRef(null);
    const messagesContainerRef = useRef(null);
    const composerContainerRef = useRef(null);
    const quillRef = useRef(null);

    const prevEntriesLengthRef = useRef(0);
    const currentNotebookIdRef = useRef(null);

    const [showFormatting, setShowFormatting] = useState(() => {
        if (typeof window !== 'undefined') {
            return window.innerWidth >= 768;
        }
        return true;
    });
    const [editorDirection, setEditorDirection] = useState('auto');

    const [customInputHeight, setCustomInputHeight] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('notebook_input_height_v3');
            if (saved) {
                const parsed = parseInt(saved, 10);
                if (!isNaN(parsed) && parsed >= 88 && parsed <= 600) {
                    return window.innerWidth < 768 ? Math.min(parsed, 220) : parsed;
                }
            }
        }
        return null;
    });

    const isDraggingRef = useRef(false);
    const startYRef = useRef(0);
    const startHeightRef = useRef(180);

    const notify = useCallback((message, type = 'error') => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
        setToast({ message, type });
        toastTimerRef.current = setTimeout(() => {
            setToast(null);
        }, 3500);
    }, []);

    useEffect(() => () => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
    }, []);

    useEffect(() => {
        if (selectedFile && (selectedFile.type || '').startsWith('image/')) {
            const url = URL.createObjectURL(selectedFile);
            setSelectedFilePreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        }
        setSelectedFilePreviewUrl(null);
        return undefined;
    }, [selectedFile]);

    const resetFileDragState = useCallback(() => {
        fileDragCounterRef.current = 0;
        setIsFileDragActive(false);
    }, []);

    const notebooksById = useMemo(
        () => new Map(notebooks.map((nb) => [nb.id, nb])),
        [notebooks]
    );

    const companyList = useMemo(
        () => notebooks.filter((nb) => nb.notebook_type === 'COMPANY'),
        [notebooks]
    );

    const personalList = useMemo(
        () => notebooks.filter((nb) => nb.notebook_type === 'PERSONAL'),
        [notebooks]
    );

    const fullTreeMap = useMemo(
        () => buildNotebookTree(notebooks).map,
        [notebooks]
    );

    const companyTree = useMemo(
        () => buildNotebookTree(companyList).roots,
        [companyList]
    );

    const personalTree = useMemo(
        () => buildNotebookTree(personalList).roots,
        [personalList]
    );

    const filteredCompany = useMemo(
        () => filterNotebookTree(companyTree, treeSearch),
        [companyTree, treeSearch]
    );

    const filteredPersonal = useMemo(
        () => filterNotebookTree(personalTree, treeSearch),
        [personalTree, treeSearch]
    );

    const effectiveExpandedIds = useMemo(() => {
        if (!treeSearch.trim()) return expandedIds;
        const merged = new Set(expandedIds);
        filteredCompany.matchedExpandIds.forEach((id) => merged.add(id));
        filteredPersonal.matchedExpandIds.forEach((id) => merged.add(id));
        return merged;
    }, [treeSearch, expandedIds, filteredCompany.matchedExpandIds, filteredPersonal.matchedExpandIds]);

    const allExpandableIds = useMemo(
        () => collectExpandableIds(notebooks),
        [notebooks]
    );

    const isAllExpanded = allExpandableIds.size > 0 && Array.from(allExpandableIds).every((id) => expandedIds.has(id));

    const breadcrumbs = useMemo(
        () => (activeNotebook ? getBreadcrumbPath(notebooks, activeNotebook.id) : []),
        [notebooks, activeNotebook]
    );

    const directChildren = useMemo(
        () => (activeNotebook ? fullTreeMap.get(activeNotebook.id)?.children || [] : []),
        [fullTreeMap, activeNotebook]
    );

    const activeNotebookId = activeNotebook?.id ?? null;
    const activeAccentColor = activeNotebook
        ? resolveNotebookColor(activeNotebook.color, activeNotebook.notebook_type)
        : '#3B82F6';

    const showCompanySection = (isAdmin || companyList.length > 0) && (treeFilter === 'ALL' || treeFilter === 'COMPANY');
    const showPersonalSection = treeFilter === 'ALL' || treeFilter === 'PERSONAL';

    const draggedNb = draggedId !== null ? notebooksById.get(draggedId) : null;

    useEffect(() => {
        if (!activeNotebookId || isReadingMode) {
            resetFileDragState();
        }
    }, [activeNotebookId, isReadingMode, resetFileDragState]);

    useEffect(() => {
        const handleWindowDragEndOrDrop = () => {
            resetFileDragState();
        };
        window.addEventListener('dragend', handleWindowDragEndOrDrop);
        window.addEventListener('drop', handleWindowDragEndOrDrop);
        return () => {
            window.removeEventListener('dragend', handleWindowDragEndOrDrop);
            window.removeEventListener('drop', handleWindowDragEndOrDrop);
        };
    }, [resetFileDragState]);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('notebook_expanded_ids_v1', JSON.stringify(Array.from(expandedIds)));
        }
    }, [expandedIds]);

    const expandAncestors = useCallback((list, notebookId) => {
        const ancestors = getAncestorIds(list, notebookId);
        if (ancestors.length === 0) return;
        setExpandedIds((prev) => {
            let changed = false;
            const next = new Set(prev);
            ancestors.forEach((id) => {
                const key = String(id);
                if (!next.has(key)) {
                    next.add(key);
                    changed = true;
                }
            });
            return changed ? next : prev;
        });
    }, []);

    const scrollToBottom = (behavior = 'smooth') => {
        const el = messagesContainerRef.current;
        if (el) {
            el.scrollTo({ top: el.scrollHeight, behavior });
        }
    };

    const handleMessagesScroll = () => {
        const el = messagesContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        setShowScrollBottom(distanceFromBottom > 140);
    };

    useEffect(() => { dispatch(fetchNotebooks()); }, [dispatch]);

    useEffect(() => {
        if (!activeNotebookId || isReadingMode) return;
        const editor = quillRef.current?.getEditor();
        if (!editor) return;
        return attachQuillCodeHandlers(editor);
    }, [activeNotebookId, isReadingMode]);

    useEffect(() => {
        if (!isReadingMode) return;
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                setIsReadingMode(false);
            }
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isReadingMode]);

    useEffect(() => {
        if (notebooks.length > 0) {
            const savedNotebookId = localStorage.getItem('activeNotebookId');
            if (savedNotebookId) {
                const foundNotebook = notebooks.find(nb => String(nb.id) === savedNotebookId);
                if (foundNotebook) {
                    setActiveNotebook(foundNotebook);
                    expandAncestors(notebooks, foundNotebook.id);
                } else {
                    setActiveNotebook(null);
                    localStorage.removeItem('activeNotebookId');
                }
            }
        } else if (!loading && notebooks.length === 0) {
            setActiveNotebook(null);
            localStorage.removeItem('activeNotebookId');
        }
    }, [notebooks, loading, expandAncestors]);

    useEffect(() => {
        if (activeNotebookId !== null) {
            stopAllVoiceInputs();
            const promise = dispatch(fetchNoteEntries(activeNotebookId));
            setSearchQuery('');
            setIsSearchOpen(false);
            setShowScrollBottom(false);
            setShowSubStripExpanded(false);
            return () => {
                if (promise && typeof promise.abort === 'function') {
                    promise.abort();
                }
            };
        }
    }, [activeNotebookId, dispatch]);

    useEffect(() => {
        const isNewNotebook = activeNotebookId !== currentNotebookIdRef.current;
        const isNewMessageAdded = currentEntries.length > prevEntriesLengthRef.current;

        if ((isNewNotebook || isNewMessageAdded) && !searchQuery) {
            const timer = setTimeout(() => {
                scrollToBottom(isNewNotebook ? 'auto' : 'smooth');
            }, 80);
            prevEntriesLengthRef.current = currentEntries.length;
            currentNotebookIdRef.current = activeNotebookId;
            return () => clearTimeout(timer);
        }

        prevEntriesLengthRef.current = currentEntries.length;
        currentNotebookIdRef.current = activeNotebookId;
    }, [currentEntries, activeNotebookId, searchQuery]);

    const handleFileDragEnterCapture = useCallback((e) => {
        if (!activeNotebookId || isReadingMode || draggedId !== null || !hasDraggedFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        fileDragCounterRef.current += 1;
        setIsFileDragActive(true);
    }, [activeNotebookId, isReadingMode, draggedId]);

    const handleFileDragOverCapture = useCallback((e) => {
        if (!activeNotebookId || isReadingMode || draggedId !== null || !hasDraggedFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) {
            e.dataTransfer.dropEffect = 'copy';
        }
        if (!isFileDragActive) {
            setIsFileDragActive(true);
        }
    }, [activeNotebookId, isReadingMode, draggedId, isFileDragActive]);

    const handleFileDragLeaveCapture = useCallback((e) => {
        if (!activeNotebookId || isReadingMode || draggedId !== null || !hasDraggedFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        fileDragCounterRef.current = Math.max(0, fileDragCounterRef.current - 1);
        if (fileDragCounterRef.current === 0 || (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))) {
            resetFileDragState();
        }
    }, [activeNotebookId, isReadingMode, draggedId, resetFileDragState]);

    const handleFileDropCapture = useCallback((e) => {
        if (!activeNotebookId || isReadingMode || draggedId !== null || !hasDraggedFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        resetFileDragState();

        const items = e.dataTransfer?.items;
        if (items && items.length > 0 && typeof items[0].webkitGetAsEntry === 'function') {
            try {
                const entry = items[0].webkitGetAsEntry();
                if (entry?.isDirectory) {
                    notify('امکان پیوست مستقیم پوشه وجود ندارد. لطفاً یک فایل انتخاب کنید.');
                    return;
                }
            } catch (_) {}
        }

        const files = e.dataTransfer?.files;
        if (!files || files.length === 0) return;

        const file = files[0];
        setSelectedFile(file);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }

        if (files.length > 1) {
            notify(`در هر یادداشت یک فایل قابل پیوست است؛ «${file.name}» انتخاب شد.`, 'info');
        } else {
            notify(`فایل «${file.name}» آماده ارسال است.`, 'success');
        }
    }, [activeNotebookId, isReadingMode, draggedId, resetFileDragState, notify]);

    const handleToggleReadingMode = () => {
        setIsReadingMode((prev) => {
            const next = !prev;
            if (next) {
                stopAllVoiceInputs();
                setIsSearchOpen(false);
            }
            return next;
        });
    };

    const handleToggleFormatting = () => {
        setShowFormatting((prev) => {
            const nextState = !prev;
            if (customInputHeight !== null && typeof window !== 'undefined' && window.innerWidth < 768) {
                if (nextState && customInputHeight < 170) {
                    setCustomInputHeight(180);
                } else if (!nextState && customInputHeight > 140) {
                    setCustomInputHeight(110);
                }
            }
            return nextState;
        });
    };

    const handleDividerMouseDown = (e) => {
        e.preventDefault();
        isDraggingRef.current = true;
        startYRef.current = e.clientY;
        const currentBoxHeight = composerContainerRef.current?.offsetHeight || customInputHeight || 160;
        startHeightRef.current = currentBoxHeight;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'row-resize';

        const handleMouseMove = (moveEvent) => {
            if (!isDraggingRef.current) return;
            const delta = startYRef.current - moveEvent.clientY;
            const minH = showFormatting ? 150 : 100;
            const maxHeight = Math.min(window.innerHeight * 0.65, 580);
            const newHeight = Math.max(minH, Math.min(startHeightRef.current + delta, maxHeight));
            setCustomInputHeight(newHeight);
        };

        const handleMouseUp = () => {
            isDraggingRef.current = false;
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            setCustomInputHeight((curr) => {
                if (curr !== null) {
                    localStorage.setItem('notebook_input_height_v3', String(curr));
                }
                return curr;
            });
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    };

    const handleDividerTouchStart = (e) => {
        if (!e.touches?.[0]) return;
        isDraggingRef.current = true;
        startYRef.current = e.touches[0].clientY;
        const currentBoxHeight = composerContainerRef.current?.offsetHeight || customInputHeight || 110;
        startHeightRef.current = currentBoxHeight;

        const handleTouchMove = (moveEvent) => {
            if (!isDraggingRef.current || !moveEvent.touches?.[0]) return;
            if (moveEvent.cancelable) moveEvent.preventDefault();
            const delta = startYRef.current - moveEvent.touches[0].clientY;
            const minH = showFormatting ? 140 : 88;
            const maxHeight = Math.min(window.innerHeight * 0.48, 360);
            const newHeight = Math.max(minH, Math.min(startHeightRef.current + delta, maxHeight));
            setCustomInputHeight(newHeight);
        };

        const handleTouchEnd = () => {
            isDraggingRef.current = false;
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleTouchEnd);
            setCustomInputHeight((curr) => {
                if (curr !== null) {
                    localStorage.setItem('notebook_input_height_v3', String(curr));
                }
                return curr;
            });
        };

        window.addEventListener('touchmove', handleTouchMove, { passive: false });
        window.addEventListener('touchend', handleTouchEnd);
    };

    const handleResetDividerHeight = () => {
        setCustomInputHeight(null);
        localStorage.removeItem('notebook_input_height_v3');
    };

    const toggleDirectionMode = () => {
        const nextMode = editorDirection === 'ltr' ? 'rtl' : 'ltr';
        setEditorDirection(nextMode);
        const editor = quillRef.current?.getEditor();
        if (editor) {
            const range = editor.getSelection();
            const currentFmt = range ? editor.getFormat(range.index, range.length) : {};
            if (!currentFmt['code-block']) {
                editor.format('direction', nextMode === 'rtl' ? 'rtl' : false);
                editor.format('align', nextMode === 'rtl' ? 'right' : 'left');
            }
        }
    };

    const handleSelectNotebook = useCallback((nb) => {
        stopAllVoiceInputs();
        setActiveNotebook(nb);
        localStorage.setItem('activeNotebookId', nb.id);
        expandAncestors(notebooks, nb.id);
    }, [notebooks, expandAncestors]);

    const handleNavigateNotebook = useCallback((targetId) => {
        const target = notebooks.find((nb) => nb.id === targetId);
        if (!target) {
            notify('دفترچه مقصد یافت نشد یا حذف شده است.');
            return;
        }
        handleSelectNotebook(target);
    }, [notebooks, handleSelectNotebook, notify]);

    const handleToggleExpand = useCallback((notebookId) => {
        const key = String(notebookId);
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    }, []);

    const handleToggleExpandAll = () => {
        if (isAllExpanded) {
            setExpandedIds(new Set());
        } else {
            setExpandedIds(new Set(allExpandableIds));
        }
    };

    const handleToggleSection = useCallback((sectionKey) => {
        setOpenSections((prev) => ({
            ...prev,
            [sectionKey]: !prev[sectionKey]
        }));
    }, []);

    const handleStartInlineCreate = useCallback((parentNode) => {
        setInlineCreateRootSection(null);
        setInlineCreateParentId(parentNode.id);
        setExpandedIds((prev) => {
            const next = new Set(prev);
            next.add(String(parentNode.id));
            return next;
        });
        setOpenSections((prev) => ({
            ...prev,
            [parentNode.notebook_type || 'PERSONAL']: true
        }));
    }, []);

    const handleCancelInlineCreate = useCallback(() => {
        setInlineCreateParentId(null);
        setInlineCreateRootSection(null);
    }, []);

    const handleStartAddRoot = useCallback((sectionKey) => {
        setInlineCreateParentId(null);
        setInlineCreateRootSection(sectionKey);
        setOpenSections((prev) => ({
            ...prev,
            [sectionKey]: true
        }));
    }, []);

    const handleSubmitInlineCreate = useCallback((title, parentNode) => {
        setIsCreatingInline(true);
        const type = parentNode.notebook_type || 'PERSONAL';
        dispatch(createNotebook({
            title,
            notebook_type: type,
            parent: parentNode.id,
            color: resolveNotebookColor(parentNode.color, type)
        })).then((action) => {
            setIsCreatingInline(false);
            if (action.meta.requestStatus === 'fulfilled') {
                setInlineCreateParentId(null);
                setExpandedIds((prev) => {
                    const next = new Set(prev);
                    next.add(String(parentNode.id));
                    return next;
                });
                notify(`«${title}» ساخته شد.`, 'success');
            } else {
                notify(getErrorMessage(action.payload));
            }
        });
    }, [dispatch, notify]);

    const handleSubmitAddRoot = useCallback((title, sectionKey) => {
        setIsCreatingInline(true);
        dispatch(createNotebook({
            title,
            notebook_type: sectionKey,
            parent: null,
            color: sectionKey === 'COMPANY' ? '#F59E0B' : '#3B82F6'
        })).then((action) => {
            setIsCreatingInline(false);
            if (action.meta.requestStatus === 'fulfilled') {
                setInlineCreateRootSection(null);
                notify(`«${title}» ساخته شد.`, 'success');
            } else {
                notify(getErrorMessage(action.payload));
            }
        });
    }, [dispatch, notify]);

    const openCreateModal = useCallback((initialParentId = null, initialType = 'PERSONAL') => {
        setModalState({
            isOpen: true,
            mode: 'create',
            targetNotebook: null,
            initialParentId,
            initialType
        });
    }, []);

    const openEditModal = useCallback((notebook) => {
        setModalState({
            isOpen: true,
            mode: 'edit',
            targetNotebook: notebook,
            initialParentId: notebook.parent,
            initialType: notebook.notebook_type || 'PERSONAL'
        });
    }, []);

    const closeModal = useCallback(() => {
        setModalState((prev) => ({ ...prev, isOpen: false }));
    }, []);

    const handleModalSubmit = useCallback((formValues) => {
        setIsModalSubmitting(true);
        if (modalState.mode === 'edit' && modalState.targetNotebook) {
            const targetId = modalState.targetNotebook.id;
            dispatch(updateNotebook({
                notebookId: targetId,
                data: formValues
            })).then((action) => {
                setIsModalSubmitting(false);
                if (action.meta.requestStatus === 'fulfilled') {
                    if (activeNotebook?.id === targetId) {
                        setActiveNotebook(action.payload);
                    }
                    if (formValues.parent !== null) {
                        expandAncestors(notebooks, formValues.parent);
                        setExpandedIds((prev) => {
                            const next = new Set(prev);
                            next.add(String(formValues.parent));
                            return next;
                        });
                    }
                    closeModal();
                    notify('تغییرات دفترچه ذخیره شد.', 'success');
                } else {
                    notify(getErrorMessage(action.payload));
                }
            });
        } else {
            dispatch(createNotebook(formValues)).then((action) => {
                setIsModalSubmitting(false);
                if (action.meta.requestStatus === 'fulfilled') {
                    if (formValues.parent !== null) {
                        setExpandedIds((prev) => {
                            const next = new Set(prev);
                            next.add(String(formValues.parent));
                            return next;
                        });
                    }
                    setOpenSections((prev) => ({
                        ...prev,
                        [formValues.notebook_type]: true
                    }));
                    handleSelectNotebook(action.payload);
                    closeModal();
                    notify(`«${formValues.title}» ساخته شد.`, 'success');
                } else {
                    notify(getErrorMessage(action.payload));
                }
            });
        }
    }, [modalState, dispatch, activeNotebook, notebooks, expandAncestors, closeModal, handleSelectNotebook, notify]);

    const canDropOnNode = useCallback((sourceId, targetNode) => {
        if (!sourceId || !targetNode || sourceId === targetNode.id) return false;
        const source = notebooksById.get(sourceId);
        if (!source) return false;
        if (source.notebook_type !== targetNode.notebook_type) return false;
        if (source.parent === targetNode.id) return false;
        const descendants = getDescendantIds(notebooks, sourceId);
        return !descendants.has(targetNode.id);
    }, [notebooksById, notebooks]);

    const handleDragStartNode = useCallback((e, node) => {
        setDraggedId(node.id);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(node.id));
    }, []);

    const handleDragOverNode = useCallback((e, targetNode) => {
        e.preventDefault();
        e.stopPropagation();
        const valid = canDropOnNode(draggedId, targetNode);
        e.dataTransfer.dropEffect = valid ? 'move' : 'none';
        if (dropTargetId !== targetNode.id || dropInvalid !== !valid) {
            setDropTargetId(targetNode.id);
            setDropInvalid(!valid);
        }
    }, [canDropOnNode, draggedId, dropTargetId, dropInvalid]);

    const handleDragLeaveNode = useCallback((e, targetNode) => {
        e.stopPropagation();
        if (dropTargetId === targetNode.id && !e.currentTarget.contains(e.relatedTarget)) {
            setDropTargetId(null);
            setDropInvalid(false);
        }
    }, [dropTargetId]);

    const handleDragEndNode = useCallback(() => {
        setDraggedId(null);
        setDropTargetId(null);
        setDropInvalid(false);
        setRootDropSection(null);
    }, []);

    const handleDropOnNode = useCallback((e, targetNode) => {
        e.preventDefault();
        e.stopPropagation();
        const sourceId = draggedId || Number(e.dataTransfer.getData('text/plain'));
        setDropTargetId(null);
        setDropInvalid(false);
        setRootDropSection(null);
        setDraggedId(null);

        if (!canDropOnNode(sourceId, targetNode)) {
            const source = notebooksById.get(sourceId);
            if (source && source.notebook_type !== targetNode.notebook_type) {
                notify('جابه‌جایی بین دفترچه شخصی و شرکتی مجاز نیست.');
            }
            return;
        }

        const source = notebooksById.get(sourceId);
        dispatch(updateNotebook({
            notebookId: source.id,
            data: {
                title: source.title,
                notebook_type: source.notebook_type,
                parent: targetNode.id,
                color: source.color
            }
        })).then((action) => {
            if (action.meta.requestStatus === 'fulfilled') {
                setExpandedIds((prev) => {
                    const next = new Set(prev);
                    next.add(String(targetNode.id));
                    return next;
                });
                notify(`«${source.title}» به زیر «${targetNode.title}» منتقل شد.`, 'success');
            } else {
                notify(getErrorMessage(action.payload));
            }
        });
    }, [draggedId, canDropOnNode, notebooksById, dispatch, notify]);

    const handleRootDragOver = useCallback((e, sectionKey) => {
        e.preventDefault();
        const valid = Boolean(draggedNb && draggedNb.notebook_type === sectionKey && draggedNb.parent !== null);
        e.dataTransfer.dropEffect = valid ? 'move' : 'none';
        setRootDropSection(sectionKey);
    }, [draggedNb]);

    const handleRootDrop = useCallback((e, sectionKey) => {
        e.preventDefault();
        const sourceId = draggedId || Number(e.dataTransfer.getData('text/plain'));
        const source = notebooksById.get(sourceId);
        setRootDropSection(null);
        setDropTargetId(null);
        setDropInvalid(false);
        setDraggedId(null);

        if (!source || source.parent === null) return;
        if (source.notebook_type !== sectionKey) {
            notify('جابه‌جایی بین دفترچه شخصی و شرکتی مجاز نیست.');
            return;
        }

        dispatch(updateNotebook({
            notebookId: source.id,
            data: {
                title: source.title,
                notebook_type: source.notebook_type,
                parent: null,
                color: source.color
            }
        })).then((action) => {
            if (action.meta.requestStatus === 'fulfilled') {
                notify(`«${source.title}» به سطح اصلی منتقل شد.`, 'success');
            } else {
                notify(getErrorMessage(action.payload));
            }
        });
    }, [draggedId, notebooksById, dispatch, notify]);

    const handleBackToList = () => {
        stopAllVoiceInputs();
        setIsReadingMode(false);
        setActiveNotebook(null);
        localStorage.removeItem('activeNotebookId');
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
        }
    };

    const handleRemoveSelectedFile = () => {
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleAttachSketch = useCallback((file) => {
        setSelectedFile(file);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        setIsSketchOpen(false);
        notify('طرح به یادداشت پیوست شد.', 'success');
    }, [notify]);

    const handleSendSketchDirect = useCallback(async (file) => {
        if (!activeNotebook || isSending) return false;
        stopAllVoiceInputs();
        setIsSending(true);
        const formData = new FormData();
        formData.append('content', '');
        formData.append('file', file);

        const action = await dispatch(createNoteEntry({ notebookId: activeNotebook.id, formData }));
        setIsSending(false);
        if (action.meta.requestStatus !== 'fulfilled') {
            notify('خطا در ارسال طرح: ' + getErrorMessage(action.payload));
            return false;
        }
        setSearchQuery('');
        setIsSearchOpen(false);
        setIsSketchOpen(false);
        notify('طرح با موفقیت ارسال شد.', 'success');
        return true;
    }, [activeNotebook, isSending, dispatch, notify]);

    const isInputEmpty = !inputText.replace(/<[^>]*>/g, '').trim() && !selectedFile;

    const submitNote = () => {
        if (isInputEmpty || isSending || !activeNotebook) return;

        stopAllVoiceInputs();
        setIsSending(true);
        const formData = new FormData();
        formData.append('content', sanitizeAndNormalizeHtml(inputText));
        if (selectedFile) formData.append('file', selectedFile);

        dispatch(createNoteEntry({ notebookId: activeNotebook.id, formData })).then((action) => {
            setIsSending(false);
            if (action.meta.requestStatus !== 'fulfilled') {
                notify('خطا در ارسال پیام: ' + getErrorMessage(action.payload));
            } else {
                setInputText('');
                handleRemoveSelectedFile();
                setSearchQuery('');
                setIsSearchOpen(false);
            }
        });
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        submitNote();
    };

    const handleEditorKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            submitNote();
        }
    };

    const handleDeleteNotebook = () => {
        if (!activeNotebook) return;
        const descendantIds = getDescendantIds(notebooks, activeNotebook.id);
        const childCount = descendantIds.size - 1;
        const message = childCount > 0
            ? `دفترچه «${activeNotebook.title}» به همراه ${childCount} زیرشاخه و تمام محتویات آن‌ها به‌صورت کامل حذف می‌شود. ادامه می‌دهید؟`
            : `دفترچه «${activeNotebook.title}» و تمام یادداشت‌های آن حذف می‌شود. ادامه می‌دهید؟`;

        setConfirmState({
            isOpen: true,
            title: 'حذف دفترچه',
            message,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, isOpen: false }));
                dispatch(deleteNotebook(activeNotebook.id)).then((action) => {
                    if (action.meta.requestStatus === 'fulfilled') {
                        dispatch(fetchNotebooks());
                        handleBackToList();
                        notify('دفترچه حذف شد.', 'success');
                    } else {
                        notify('خطا در حذف دفترچه: ' + getErrorMessage(action.payload));
                    }
                });
            }
        });
    };

    const handleEditNote = useCallback((entryId, newContent, onSuccess) => {
        return dispatch(editNoteEntry({ entryId, content: newContent })).then((action) => {
            if (action.meta.requestStatus === 'fulfilled') {
                if (onSuccess) onSuccess();
            } else {
                notify('خطا در ویرایش یادداشت.');
                throw new Error('Edit failed');
            }
        });
    }, [dispatch, notify]);

    const handleDeleteNote = useCallback((entryId) => {
        setConfirmState({
            isOpen: true,
            title: 'حذف یادداشت',
            message: 'آیا از حذف این یادداشت یا بایگانی مطمئن هستید؟',
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, isOpen: false }));
                dispatch(deleteNoteEntry(entryId)).then((action) => {
                    if (action.meta.requestStatus !== 'fulfilled') {
                        notify('خطا در حذف پیام: ' + getErrorMessage(action.payload));
                    }
                });
            }
        });
    }, [dispatch, notify]);

    const stripHTML = (html) => (html || '').replace(/<[^>]*>?/gm, ' ').replace(/&nbsp;/gi, ' ');

    const filteredEntries = currentEntries.filter(entry =>
        stripHTML(entry.content).toLowerCase().includes(searchQuery.toLowerCase())
    );

    const canManageNotebook = activeNotebook && (isAdmin || activeNotebook.user === userInfo?.id);
    const showSubHubGrid = directChildren.length > 0 && filteredEntries.length === 0 && !entriesLoading && !searchQuery;

    const sharedNodeProps = {
        activeNotebookId,
        expandedIds: effectiveExpandedIds,
        treeSearch,
        isDark,
        canManage: true,
        userId: userInfo?.id,
        isAdmin,
        inlineCreateParentId,
        isCreatingInline,
        draggedId,
        dropTargetId,
        dropInvalid,
        onSelect: handleSelectNotebook,
        onToggleExpand: handleToggleExpand,
        onStartInlineCreate: handleStartInlineCreate,
        onCancelInlineCreate: handleCancelInlineCreate,
        onSubmitInlineCreate: handleSubmitInlineCreate,
        onEditNode: openEditModal,
        onDragStartNode: handleDragStartNode,
        onDragOverNode: handleDragOverNode,
        onDragLeaveNode: handleDragLeaveNode,
        onDropOnNode: handleDropOnNode,
        onDragEndNode: handleDragEndNode
    };

    return (
        <div
            dir="rtl"
            className={`h-full flex-1 min-h-0 w-full flex flex-col overflow-hidden transition-colors duration-200 relative ${
                isDark ? 'bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-900'
            }`}
        >
            <style>{getCustomScrollbarStyle(isDark)}</style>

            {toast && (
                <div
                    className={`fixed top-4 left-1/2 -translate-x-1/2 z-[1150] px-4 py-2 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all ${
                        toast.type === 'success'
                            ? isDark
                                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : toast.type === 'info'
                                ? isDark
                                    ? 'bg-blue-950/90 border-blue-500/40 text-blue-300'
                                    : 'bg-blue-50 border-blue-300 text-blue-800'
                                : isDark
                                    ? 'bg-red-950/90 border-red-500/40 text-red-300'
                                    : 'bg-red-50 border-red-300 text-red-800'
                    }`}
                >
                    <span>{toast.message}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        className="opacity-70 hover:opacity-100"
                    >
                        <FaTimes className="text-[10px]" />
                    </button>
                </div>
            )}

            <div className="flex flex-1 min-h-0 w-full overflow-hidden">
                <div className={`${isReadingMode ? 'hidden' : activeNotebook ? 'hidden md:flex' : 'flex'} w-full md:w-[310px] flex-col shrink-0 min-h-0 transition-colors duration-200 border-l ${
                    isDark ? 'bg-gray-900/95 border-gray-800' : 'bg-white border-gray-200 shadow-sm'
                }`}>
                    <div className={`px-3.5 py-2.5 md:px-4 md:py-3.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                        isDark ? 'border-gray-800 text-white' : 'border-gray-100 text-gray-800'
                    }`}>
                        <div className="flex items-center gap-2 min-w-0">
                            <div className={`p-1.5 rounded-lg shrink-0 ${isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                                <FaBookOpen className="text-sm md:text-base" />
                            </div>
                            <span className="font-black text-sm md:text-base truncate">دفترچه‌ها</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-500'}`}>
                                {notebooks.length}
                            </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            {allExpandableIds.size > 0 && (
                                <button
                                    type="button"
                                    onClick={handleToggleExpandAll}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                        isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                                    }`}
                                    title={isAllExpanded ? 'بستن همه شاخه‌ها' : 'باز کردن همه شاخه‌ها'}
                                >
                                    {isAllExpanded ? (
                                        <FaAngleDoubleUp className="text-xs" />
                                    ) : (
                                        <FaAngleDoubleDown className="text-xs" />
                                    )}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => openCreateModal(null, treeFilter === 'COMPANY' && isAdmin ? 'COMPANY' : 'PERSONAL')}
                                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors shadow-sm active:scale-95"
                                title="ساخت دفترچه جدید"
                            >
                                <FaPlus className="text-[10px]" />
                                <span>جدید</span>
                            </button>
                        </div>
                    </div>

                    <div className={`px-2.5 py-2 border-b space-y-2 shrink-0 ${isDark ? 'border-gray-800/80' : 'border-gray-100'}`}>
                        <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-colors ${
                            isDark
                                ? 'bg-gray-800/70 border-gray-700/80 focus-within:border-blue-500/60'
                                : 'bg-gray-50 border-gray-200 focus-within:border-blue-400'
                        }`}>
                            <FaSearch className="text-gray-400 text-[11px] shrink-0" />
                            <input
                                type="text"
                                value={treeSearch}
                                onChange={(e) => setTreeSearch(e.target.value)}
                                placeholder="فیلتر در درخت دفترچه‌ها..."
                                className={`bg-transparent border-none focus:outline-none text-xs font-medium flex-1 min-w-0 ${
                                    isDark ? 'text-white placeholder-gray-500' : 'text-gray-900 placeholder-gray-400'
                                }`}
                            />
                            {treeSearch && (
                                <button
                                    type="button"
                                    onClick={() => setTreeSearch('')}
                                    className="text-gray-400 hover:text-red-500 shrink-0"
                                >
                                    <FaTimes className="text-[10px]" />
                                </button>
                            )}
                        </div>

                        {(isAdmin || companyList.length > 0) && (
                            <div className={`grid grid-cols-3 gap-1 p-0.5 rounded-xl text-[11px] font-bold ${
                                isDark ? 'bg-gray-800/70' : 'bg-gray-100'
                            }`}>
                                {[
                                    { key: 'ALL', label: 'همه' },
                                    { key: 'COMPANY', label: 'شرکتی' },
                                    { key: 'PERSONAL', label: 'شخصی' }
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setTreeFilter(tab.key)}
                                        className={`py-1 rounded-lg transition-all ${
                                            treeFilter === tab.key
                                                ? isDark
                                                    ? 'bg-gray-700 text-white shadow-sm'
                                                    : 'bg-white text-gray-900 shadow-sm'
                                                : isDark
                                                    ? 'text-gray-400 hover:text-gray-200'
                                                    : 'text-gray-500 hover:text-gray-800'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="overflow-y-auto overscroll-y-contain touch-pan-y flex-1 min-h-0 p-2 space-y-3 notebook-scrollbar">
                        {loading && notebooks.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 mt-10">
                                <FaSpinner className="animate-spin text-blue-500 text-lg" />
                                <p className={`font-bold text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>در حال بارگذاری...</p>
                            </div>
                        ) : notebooks.length === 0 ? (
                            <div className={`text-center mt-10 px-4 font-bold flex flex-col items-center gap-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                <FaFolderOpen className="text-4xl opacity-40" />
                                <p className="text-xs">هنوز دفترچه‌ای ساخته نشده است.</p>
                                <button
                                    type="button"
                                    onClick={() => openCreateModal(null, 'PERSONAL')}
                                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                                >
                                    <FaPlus className="text-[10px]" />
                                    <span>ساخت اولین دفترچه</span>
                                </button>
                            </div>
                        ) : (
                            <>
                                {showCompanySection && (
                                    <TreeSection
                                        sectionKey="COMPANY"
                                        title="بایگانی شرکتی"
                                        icon={FaBuilding}
                                        badgeColorClass={isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-700'}
                                        headerAccentClass={isDark ? 'text-amber-400 hover:text-amber-300' : 'text-amber-700 hover:text-amber-800'}
                                        nodes={filteredCompany.nodes}
                                        totalCount={companyList.length}
                                        isSectionOpen={openSections.COMPANY || Boolean(treeSearch.trim())}
                                        onToggleSection={handleToggleSection}
                                        canCreate={isAdmin}
                                        isAddingRootHere={inlineCreateRootSection === 'COMPANY'}
                                        onStartAddRoot={handleStartAddRoot}
                                        onCancelAddRoot={handleCancelInlineCreate}
                                        onSubmitAddRoot={handleSubmitAddRoot}
                                        isCreatingInline={isCreatingInline}
                                        isDraggingNested={Boolean(draggedNb && draggedNb.parent !== null && draggedNb.notebook_type === 'COMPANY')}
                                        isRootDropActive={rootDropSection === 'COMPANY'}
                                        isRootDropInvalid={Boolean(draggedNb && draggedNb.notebook_type !== 'COMPANY')}
                                        onRootDragOver={(e) => handleRootDragOver(e, 'COMPANY')}
                                        onRootDragLeave={() => setRootDropSection(null)}
                                        onRootDrop={(e) => handleRootDrop(e, 'COMPANY')}
                                        isDark={isDark}
                                        nodeProps={sharedNodeProps}
                                    />
                                )}

                                {showPersonalSection && (
                                    <TreeSection
                                        sectionKey="PERSONAL"
                                        title="دفترچه‌های شخصی"
                                        icon={FaUser}
                                        badgeColorClass={isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-100 text-blue-700'}
                                        headerAccentClass={isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-700 hover:text-blue-800'}
                                        nodes={filteredPersonal.nodes}
                                        totalCount={personalList.length}
                                        isSectionOpen={openSections.PERSONAL || Boolean(treeSearch.trim())}
                                        onToggleSection={handleToggleSection}
                                        canCreate
                                        isAddingRootHere={inlineCreateRootSection === 'PERSONAL'}
                                        onStartAddRoot={handleStartAddRoot}
                                        onCancelAddRoot={handleCancelInlineCreate}
                                        onSubmitAddRoot={handleSubmitAddRoot}
                                        isCreatingInline={isCreatingInline}
                                        isDraggingNested={Boolean(draggedNb && draggedNb.parent !== null && draggedNb.notebook_type === 'PERSONAL')}
                                        isRootDropActive={rootDropSection === 'PERSONAL'}
                                        isRootDropInvalid={Boolean(draggedNb && draggedNb.notebook_type !== 'PERSONAL')}
                                        onRootDragOver={(e) => handleRootDragOver(e, 'PERSONAL')}
                                        onRootDragLeave={() => setRootDropSection(null)}
                                        onRootDrop={(e) => handleRootDrop(e, 'PERSONAL')}
                                        isDark={isDark}
                                        nodeProps={sharedNodeProps}
                                    />
                                )}

                                {treeSearch.trim() && filteredCompany.nodes.length === 0 && filteredPersonal.nodes.length === 0 && (
                                    <p className={`text-center py-8 text-xs font-bold ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        نتیجه‌ای برای «{treeSearch}» یافت نشد.
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                </div>

                <div
                    onDragEnterCapture={handleFileDragEnterCapture}
                    onDragOverCapture={handleFileDragOverCapture}
                    onDragLeaveCapture={handleFileDragLeaveCapture}
                    onDropCapture={handleFileDropCapture}
                    className={`${!activeNotebook ? 'hidden md:flex' : 'flex'} flex-1 flex-col relative min-w-0 min-h-0 h-full overflow-hidden ${
                        isDark ? 'bg-gray-950' : 'bg-gray-100/50'
                    }`}
                >
                    {activeNotebook && isFileDragActive && !isReadingMode && (
                        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-950/45 backdrop-blur-[2px]">
                            <div className={`w-full max-w-md rounded-3xl border-2 border-dashed p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-3 shadow-2xl ${
                                isDark
                                    ? 'bg-gray-900/95 border-blue-400 text-gray-100'
                                    : 'bg-white/95 border-blue-500 text-gray-900'
                            }`}>
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                                    isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-50 text-blue-600'
                                }`}>
                                    <FaCloudUploadAlt className="text-3xl" />
                                </div>
                                <div className="space-y-1">
                                    <p className="font-black text-sm sm:text-base">
                                        فایل را اینجا رها کنید
                                    </p>
                                    <p className={`text-[11px] sm:text-xs font-bold ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        فایل به یادداشت فعلی در «{activeNotebook.title}» پیوست می‌شود
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeNotebook ? (
                        <>
                            {!isReadingMode && (
                                <div className={`px-2 py-1.5 md:px-6 md:py-2.5 border-b flex flex-col gap-1.5 z-10 shrink-0 transition-colors ${
                                    isDark ? 'bg-gray-900/95 backdrop-blur border-gray-800' : 'bg-white/95 backdrop-blur border-gray-200'
                                }`}>
                                    {breadcrumbs.length > 1 && !isSearchOpen && (
                                        <div className="flex items-center gap-1 overflow-x-auto notebook-scrollbar text-[10px] sm:text-[11px] font-bold pb-0.5">
                                            {breadcrumbs.slice(0, -1).map((ancestor, idx) => {
                                                const ancestorColor = resolveNotebookColor(ancestor.color, ancestor.notebook_type);
                                                return (
                                                    <React.Fragment key={ancestor.id}>
                                                        {idx > 0 && (
                                                            <FaChevronLeft className={`text-[8px] shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectNotebook(ancestor)}
                                                            className={`shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors ${
                                                                isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                                                            }`}
                                                        >
                                                            <FaFolder className="text-[9px]" style={{ color: ancestorColor }} />
                                                            <span>{ancestor.title}</span>
                                                        </button>
                                                    </React.Fragment>
                                                );
                                            })}
                                            <FaChevronLeft className={`text-[8px] shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-1.5 md:gap-2 min-h-[34px] md:min-h-[38px]">
                                        <div className={`flex items-center gap-1.5 md:gap-2.5 min-w-0 flex-1 ${isSearchOpen ? 'hidden sm:flex' : 'flex'}`}>
                                            <button
                                                onClick={handleBackToList}
                                                className={`md:hidden flex items-center justify-center p-1.5 rounded-lg border shrink-0 active:scale-95 transition-transform ${
                                                    isDark ? 'bg-gray-800 text-white border-gray-700' : 'bg-gray-50 text-gray-800 border-gray-200'
                                                }`}
                                                title="بازگشت به درخت دفترچه‌ها"
                                            >
                                                <FaChevronRight className="text-[11px]" />
                                            </button>

                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <h2 className={`font-black text-xs sm:text-base md:text-xl truncate flex items-center gap-1.5 ${isDark ? 'text-white' : 'text-gray-800'}`} title={activeNotebook.title}>
                                                    {directChildren.length > 0 ? (
                                                        <FaFolderOpen className="shrink-0 text-[13px] sm:text-base md:text-lg" style={{ color: activeAccentColor }} />
                                                    ) : (
                                                        <FaRegFileAlt className="shrink-0 text-[12px] sm:text-sm md:text-base" style={{ color: activeAccentColor }} />
                                                    )}
                                                    <span className="truncate">{activeNotebook.title}</span>
                                                </h2>
                                                {activeNotebook.notebook_type === 'COMPANY' ? (
                                                    <span className="bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[8px] sm:text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0">
                                                        شرکتی
                                                    </span>
                                                ) : (
                                                    <span className="bg-blue-500/10 text-blue-500 border border-blue-500/20 text-[8px] sm:text-[10px] px-1.5 py-0.5 rounded-md font-bold shrink-0">
                                                        شخصی
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className={`flex items-center gap-0.5 sm:gap-1.5 ${isSearchOpen ? 'w-full sm:w-auto' : 'shrink-0'}`}>
                                            {isSearchOpen ? (
                                                <div className={`flex items-center px-2.5 py-1 md:px-3 md:py-1.5 rounded-lg md:rounded-xl border transition-all w-full sm:w-auto ${
                                                    isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-100 border-gray-300'
                                                }`}>
                                                    <FaSearch className="text-gray-400 text-[11px] ml-1.5 shrink-0" />
                                                    <input
                                                        type="text"
                                                        placeholder="جستجو در یادداشت‌ها..."
                                                        value={searchQuery}
                                                        onChange={(e) => setSearchQuery(e.target.value)}
                                                        autoFocus
                                                        className={`bg-transparent border-none focus:outline-none text-xs flex-1 sm:w-44 min-w-0 ${
                                                            isDark ? 'text-white placeholder-gray-500' : 'text-gray-900 placeholder-gray-400'
                                                        }`}
                                                    />
                                                    <button
                                                        onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                                                        className="text-gray-400 hover:text-red-500 mr-1 p-0.5 shrink-0"
                                                    >
                                                        <FaTimes className="text-[11px]" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <button
                                                        onClick={handleToggleReadingMode}
                                                        className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors ${
                                                            isDark ? 'text-gray-400 hover:text-emerald-400 hover:bg-gray-800' : 'text-gray-500 hover:text-emerald-600 hover:bg-gray-100'
                                                        }`}
                                                        title="حالت مطالعه تمام‌صفحه"
                                                    >
                                                        <FaExpand className="text-xs md:text-sm" />
                                                    </button>
                                                    <button
                                                        onClick={() => setIsSearchOpen(true)}
                                                        className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors ${
                                                            isDark ? 'text-gray-400 hover:text-blue-400 hover:bg-gray-800' : 'text-gray-500 hover:text-blue-600 hover:bg-gray-100'
                                                        }`}
                                                        title="جستجو در یادداشت‌ها"
                                                    >
                                                        <FaSearch className="text-xs md:text-sm" />
                                                    </button>
                                                </>
                                            )}

                                            {canManageNotebook && !isSearchOpen && (
                                                <>
                                                    <button
                                                        onClick={() => openCreateModal(activeNotebook.id, activeNotebook.notebook_type || 'PERSONAL')}
                                                        className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors ${
                                                            isDark ? 'text-gray-400 hover:text-emerald-400 hover:bg-gray-800' : 'text-gray-500 hover:text-emerald-600 hover:bg-gray-100'
                                                        }`}
                                                        title="افزودن زیرشاخه داخل این دفترچه"
                                                    >
                                                        <FaFolderPlus className="text-xs md:text-sm" />
                                                    </button>
                                                    <button
                                                        onClick={() => openEditModal(activeNotebook)}
                                                        className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors ${
                                                            isDark ? 'text-gray-400 hover:text-blue-400 hover:bg-gray-800' : 'text-gray-500 hover:text-blue-600 hover:bg-gray-100'
                                                        }`}
                                                        title="ویرایش، رنگ و تغییر والد دفترچه"
                                                    >
                                                        <FaCog className="text-xs md:text-sm" />
                                                    </button>
                                                    <button
                                                        onClick={handleDeleteNotebook}
                                                        className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors ${
                                                            isDark ? 'text-gray-400 hover:text-red-400 hover:bg-gray-800' : 'text-gray-500 hover:text-red-600 hover:bg-gray-100'
                                                        }`}
                                                        title="حذف دفترچه"
                                                    >
                                                        <FaTrash className="text-xs md:text-sm" />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {directChildren.length > 0 && !showSubHubGrid && !isSearchOpen && (
                                        <div className={`pt-1.5 border-t ${isDark ? 'border-gray-800/80' : 'border-gray-100'}`}>
                                            <div className={`flex items-center gap-1.5 ${showSubStripExpanded ? 'flex-wrap' : 'overflow-x-auto notebook-scrollbar'}`}>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowSubStripExpanded((prev) => !prev)}
                                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-1 rounded-md shrink-0 transition-colors ${
                                                        isDark ? 'text-gray-400 hover:bg-gray-800 hover:text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
                                                    }`}
                                                    title={showSubStripExpanded ? 'حالت نواری' : 'نمایش همه زیرشاخه‌ها'}
                                                >
                                                    <FaLayerGroup className="text-[9px]" />
                                                    <span>زیرشاخه‌ها ({directChildren.length})</span>
                                                </button>
                                                {directChildren.map((child) => {
                                                    const childColor = resolveNotebookColor(child.color, child.notebook_type);
                                                    return (
                                                        <button
                                                            key={child.id}
                                                            type="button"
                                                            onClick={() => handleSelectNotebook(child)}
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 transition-all active:scale-95 ${
                                                                isDark
                                                                    ? 'bg-gray-800/80 border-gray-700 text-gray-200 hover:border-blue-500/50 hover:text-white'
                                                                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                                                            }`}
                                                        >
                                                            {child.children?.length > 0 ? (
                                                                <FaFolder className="text-[10px] shrink-0" style={{ color: childColor }} />
                                                            ) : (
                                                                <FaRegFileAlt className="text-[9px] shrink-0" style={{ color: childColor }} />
                                                            )}
                                                            <span className="max-w-[150px] truncate">{child.title}</span>
                                                            {child.children?.length > 0 && (
                                                                <span className={`text-[9px] px-1 rounded ${isDark ? 'bg-gray-700 text-gray-400' : 'bg-gray-200 text-gray-600'}`}>
                                                                    {child.totalDescendants}
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                                {canManageNotebook && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openCreateModal(activeNotebook.id, activeNotebook.notebook_type || 'PERSONAL')}
                                                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-dashed text-[10px] font-bold shrink-0 transition-colors ${
                                                            isDark
                                                                ? 'border-gray-700 text-gray-400 hover:border-blue-500/60 hover:text-blue-400'
                                                                : 'border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600'
                                                        }`}
                                                        title="افزودن زیرشاخه"
                                                    >
                                                        <FaPlus className="text-[9px]" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                                <div
                                    ref={messagesContainerRef}
                                    onScroll={handleMessagesScroll}
                                    className={`flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y flex flex-col notebook-scrollbar ${
                                        isReadingMode ? 'py-1 pb-12' : 'py-1'
                                    }`}
                                >
                                    {entriesLoading && filteredEntries.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-gray-400">
                                            <FaSpinner className="animate-spin text-blue-500 text-lg" />
                                            <span className="text-xs font-bold">در حال بارگذاری یادداشت‌ها...</span>
                                        </div>
                                    ) : showSubHubGrid ? (
                                        <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-10 flex flex-col gap-5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <FaLayerGroup className="text-sm" style={{ color: activeAccentColor }} />
                                                    <h3 className={`font-black text-sm sm:text-base ${isDark ? 'text-gray-100' : 'text-gray-800'}`}>
                                                        زیرشاخه‌های «{activeNotebook.title}»
                                                    </h3>
                                                </div>
                                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-200 text-gray-600'}`}>
                                                    {directChildren.length} بخش
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                {directChildren.map((child) => {
                                                    const childColor = resolveNotebookColor(child.color, child.notebook_type);
                                                    return (
                                                        <button
                                                            key={child.id}
                                                            type="button"
                                                            onClick={() => handleSelectNotebook(child)}
                                                            className={`group relative text-right p-4 rounded-2xl border transition-all overflow-hidden flex items-center justify-between gap-3 active:scale-[0.98] ${
                                                                isDark
                                                                    ? 'bg-gray-900/90 border-gray-800 hover:border-gray-600 hover:bg-gray-800/80 shadow-black/20 shadow-sm'
                                                                    : 'bg-white border-gray-200 hover:border-blue-300 hover:shadow-md shadow-sm'
                                                            }`}
                                                        >
                                                            <span
                                                                className="absolute right-0 top-3 bottom-3 w-1 rounded-l-full"
                                                                style={{ backgroundColor: childColor }}
                                                            />
                                                            <div className="flex items-center gap-3 min-w-0 pr-2">
                                                                <div
                                                                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                                                    style={{ backgroundColor: `${childColor}1f`, color: childColor }}
                                                                >
                                                                    {child.children?.length > 0 ? (
                                                                        <FaFolderOpen className="text-sm" />
                                                                    ) : (
                                                                        <FaHashtag className="text-sm" />
                                                                    )}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className={`font-black text-xs sm:text-sm truncate ${isDark ? 'text-gray-100' : 'text-gray-800'}`}>
                                                                        {child.title}
                                                                    </p>
                                                                    <p className={`text-[10px] font-bold mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                        {child.children?.length > 0
                                                                            ? `${child.totalDescendants} زیرشاخه`
                                                                            : 'مشاهده یادداشت‌ها'}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <FaChevronLeft className={`text-[11px] shrink-0 transition-transform group-hover:-translate-x-1 ${isDark ? 'text-gray-600 group-hover:text-gray-300' : 'text-gray-400 group-hover:text-blue-500'}`} />
                                                        </button>
                                                    );
                                                })}

                                                {canManageNotebook && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openCreateModal(activeNotebook.id, activeNotebook.notebook_type || 'PERSONAL')}
                                                        className={`p-4 rounded-2xl border-2 border-dashed transition-all flex items-center justify-center gap-2 text-xs font-bold min-h-[72px] ${
                                                            isDark
                                                                ? 'border-gray-800 text-gray-500 hover:border-blue-500/50 hover:text-blue-400 hover:bg-blue-500/5'
                                                                : 'border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/50'
                                                        }`}
                                                    >
                                                        <FaPlus className="text-[11px]" />
                                                        <span>افزودن زیرشاخه جدید</span>
                                                    </button>
                                                )}
                                            </div>

                                            <p className={`text-center text-[11px] font-bold ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                                می‌توانید از کادر پایین همین صفحه نیز مستقیماً یادداشت ثبت کنید.
                                            </p>
                                        </div>
                                    ) : filteredEntries.length > 0 ? (
                                        filteredEntries.map((entry) => (
                                            <NoteBubble
                                                key={entry.id}
                                                entry={entry}
                                                isDark={isDark}
                                                userInfo={userInfo}
                                                isAdmin={isAdmin}
                                                isReadingMode={isReadingMode}
                                                notebooks={notebooks}
                                                currentNotebookId={activeNotebookId}
                                                onEdit={handleEditNote}
                                                onDelete={handleDeleteNote}
                                                onNavigateNotebook={handleNavigateNotebook}
                                            />
                                        ))
                                    ) : (
                                        <div className="flex-1 flex items-center justify-center text-gray-400 text-xs px-4 text-center">
                                            یادداشتی وجود ندارد یا نتیجه‌ای یافت نشد.
                                        </div>
                                    )}
                                    <div className="h-2 shrink-0" />
                                </div>

                                {isReadingMode && (
                                    <button
                                        type="button"
                                        onClick={handleToggleReadingMode}
                                        className={`absolute bottom-2.5 left-2.5 z-30 px-2.5 py-1.5 rounded-full shadow-lg border backdrop-blur-md flex items-center gap-1.5 text-[11px] font-bold transition-all active:scale-95 ${
                                            isDark
                                                ? 'bg-gray-900/85 border-gray-700 text-gray-200 hover:bg-gray-800'
                                                : 'bg-white/90 border-gray-300 text-gray-800 hover:bg-gray-50'
                                        }`}
                                        title="خروج از حالت مطالعه (Esc)"
                                    >
                                        <FaCompress className="text-[10px]" />
                                        <span>خروج</span>
                                    </button>
                                )}

                                {showScrollBottom && (
                                    <button
                                        type="button"
                                        onClick={() => scrollToBottom('smooth')}
                                        className={`absolute bottom-2 md:bottom-3 left-1/2 -translate-x-1/2 z-20 p-1.5 md:p-2 rounded-full shadow-md border backdrop-blur-md transition-all active:scale-95 ${
                                            isDark
                                                ? 'bg-gray-800/85 border-gray-700 text-gray-200 hover:bg-gray-700'
                                                : 'bg-white/90 border-gray-200 text-gray-700 hover:bg-gray-50'
                                        }`}
                                        title="رفتن به آخرین یادداشت"
                                    >
                                        <FaArrowDown className="text-[10px] md:text-xs" />
                                    </button>
                                )}
                            </div>

                            {!isReadingMode && (
                                <>
                                    <div
                                        onMouseDown={handleDividerMouseDown}
                                        onTouchStart={handleDividerTouchStart}
                                        onDoubleClick={handleResetDividerHeight}
                                        className={`w-full h-2.5 md:h-3.5 cursor-row-resize touch-none flex items-center justify-center select-none transition-colors border-t border-b shrink-0 z-10 ${
                                            isDark
                                                ? 'bg-gray-900 hover:bg-blue-900/30 border-gray-800 hover:border-blue-500/40'
                                                : 'bg-gray-200/70 hover:bg-blue-100 border-gray-300 hover:border-blue-300'
                                        }`}
                                        title="برای تغییر ارتفاع بکشید (دابل‌کلیک برای بازگشت به حالت خودکار)"
                                    >
                                        <div className={`w-8 sm:w-12 h-0.5 md:h-1 rounded-full transition-colors ${
                                            isDark ? 'bg-gray-700' : 'bg-gray-400'
                                        }`} />
                                    </div>

                                    <div
                                        ref={composerContainerRef}
                                        style={customInputHeight !== null ? { height: `${customInputHeight}px` } : undefined}
                                        className={`max-h-[38dvh] md:max-h-[60dvh] p-1 sm:p-2 md:p-3.5 shrink-0 transition-colors flex flex-col ${
                                            isDark ? 'bg-gray-950' : 'bg-white'
                                        }`}
                                    >
                                        <div className="max-w-5xl w-full mx-auto flex flex-col flex-1 min-h-0 relative">
                                            {selectedFile && (
                                                <div className={`mb-1.5 shrink-0 flex items-center gap-2 border max-w-full w-max px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold shadow-sm ${
                                                    isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200 text-gray-800'
                                                }`}>
                                                    {selectedFilePreviewUrl ? (
                                                        <img
                                                            src={selectedFilePreviewUrl}
                                                            alt={selectedFile.name}
                                                            className="w-6 h-6 rounded-md object-cover shrink-0 border border-gray-500/30"
                                                        />
                                                    ) : (
                                                        renderSelectedFileIcon(selectedFile)
                                                    )}
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="truncate max-w-[150px] sm:max-w-[240px]" title={selectedFile.name}>
                                                            {selectedFile.name}
                                                        </span>
                                                        <span className={`text-[9px] sm:text-[10px] shrink-0 font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`} dir="ltr">
                                                            {formatFileSize(selectedFile.size)}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={handleRemoveSelectedFile}
                                                        className="text-gray-400 hover:text-red-500 mr-0.5 p-0.5 rounded-md transition-colors shrink-0"
                                                        title="حذف فایل"
                                                    >
                                                        <FaTimes className="text-[10px]" />
                                                    </button>
                                                </div>
                                            )}

                                            <form
                                                onSubmit={handleSendMessage}
                                                className={`flex-1 min-h-0 flex flex-col border rounded-xl md:rounded-2xl shadow-sm overflow-hidden transition-colors ${
                                                    isFileDragActive
                                                        ? 'border-blue-500 ring-2 ring-blue-500/30'
                                                        : isDark
                                                            ? 'bg-gray-900 border-gray-800 focus-within:border-blue-500/60'
                                                            : 'bg-white border-gray-300 focus-within:border-blue-500'
                                                } ${isDark ? 'bg-gray-900' : 'bg-white'}`}
                                            >
                                                <input
                                                    id="notebook-file-input"
                                                    type="file"
                                                    ref={fileInputRef}
                                                    onChange={handleFileChange}
                                                    className="sr-only"
                                                />

                                                <div
                                                    onKeyDown={handleEditorKeyDown}
                                                    className={`flex-1 min-h-0 flex flex-col overflow-hidden ${isDark ? 'quill-dark' : ''} ${!showFormatting ? 'hide-quill-toolbar' : ''}`}
                                                >
                                                    <ReactQuill
                                                        ref={quillRef}
                                                        theme="snow"
                                                        value={inputText}
                                                        onChange={setInputText}
                                                        modules={quillModules}
                                                        placeholder="یادداشت خود را بنویسید یا فایل را اینجا رها کنید..."
                                                        className={`custom-quill-container ${customInputHeight !== null ? 'is-fixed-height' : ''} ${editorDirection === 'ltr' ? 'force-ltr' : editorDirection === 'rtl' ? 'force-rtl' : ''}`}
                                                    />
                                                </div>

                                                <div className={`py-1 px-1.5 sm:p-2 sm:px-3 flex items-center justify-between border-t shrink-0 relative z-20 ${
                                                    isDark ? 'bg-gray-900 border-gray-800' : 'bg-gray-50 border-gray-200'
                                                }`}>
                                                    <div className="flex items-center gap-1 sm:gap-2">
                                                        <label
                                                            htmlFor="notebook-file-input"
                                                            className={`cursor-pointer inline-flex items-center justify-center p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors active:scale-95 ${
                                                                isDark ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                                                            }`}
                                                            title="پیوست فایل (یا کشیدن و رها کردن در صفحه)"
                                                        >
                                                            <FaPaperclip className="text-[11px] sm:text-sm" />
                                                        </label>

                                                        <NotebookLinkButton
                                                            quillRef={quillRef}
                                                            notebooks={notebooks}
                                                            currentNotebookId={activeNotebookId}
                                                            isDark={isDark}
                                                        />

                                                        <button
                                                            type="button"
                                                            onClick={() => setIsSketchOpen(true)}
                                                            className={`p-1.5 md:p-2 rounded-lg md:rounded-xl transition-colors flex items-center gap-1 text-[10px] sm:text-xs font-bold active:scale-95 ${
                                                                isDark
                                                                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-blue-400'
                                                                    : 'bg-white text-gray-600 hover:bg-gray-100 hover:text-blue-600 border border-gray-200'
                                                            }`}
                                                            title="طراحی جزوه و فلوچارت"
                                                        >
                                                            <FaPenNib className="text-[11px] sm:text-xs" />
                                                            <span className="hidden sm:inline">طراحی</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={handleToggleFormatting}
                                                            className={`p-1.5 px-2 md:p-2 md:px-2.5 rounded-lg md:rounded-xl transition-colors flex items-center gap-1 text-[10px] sm:text-xs font-bold active:scale-95 ${
                                                                showFormatting
                                                                    ? 'bg-blue-600/15 text-blue-500 border border-blue-500/30'
                                                                    : isDark
                                                                        ? 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                                                                        : 'bg-white text-gray-500 hover:bg-gray-100 border border-gray-200'
                                                            }`}
                                                            title={showFormatting ? 'پنهان‌سازی نوار ابزار' : 'نمایش ابزارهای نگارش'}
                                                        >
                                                            <FaFont className="text-[11px] sm:text-xs" />
                                                            <span className="hidden sm:inline">ابزارها</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={toggleDirectionMode}
                                                            className={`p-1.5 px-2 md:p-2 md:px-2.5 rounded-lg md:rounded-xl transition-colors flex items-center gap-1 text-[10px] sm:text-xs font-bold active:scale-95 ${
                                                                editorDirection === 'ltr'
                                                                    ? 'bg-emerald-600/15 text-emerald-500 border border-emerald-500/30'
                                                                    : isDark
                                                                        ? 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                                                                        : 'bg-white text-gray-500 hover:bg-gray-100 border border-gray-200'
                                                            }`}
                                                            title="تغییر جهت چپ‌چین (انگلیسی) / راست‌چین (فارسی)"
                                                        >
                                                            {editorDirection === 'ltr' ? <FaAlignLeft className="text-[10px] sm:text-xs" /> : <FaAlignRight className="text-[10px] sm:text-xs" />}
                                                            <span className="text-[9px] sm:text-xs">{editorDirection === 'ltr' ? 'LTR' : 'RTL'}</span>
                                                        </button>
                                                    </div>

                                                    <div className="flex items-center gap-1 sm:gap-2">
                                                        <QuillVoiceButton quillRef={quillRef} size="sm" />
                                                        <button
                                                            type="submit"
                                                            disabled={isInputEmpty || isSending}
                                                            className={`px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg md:rounded-xl transition-all font-bold text-[11px] sm:text-xs flex items-center gap-1.5 ${
                                                                isInputEmpty || isSending
                                                                    ? (isDark ? 'bg-gray-800 text-gray-600 cursor-not-allowed' : 'bg-gray-200 text-gray-400 cursor-not-allowed')
                                                                    : 'bg-blue-600 text-white hover:bg-blue-500 shadow-md active:scale-95'
                                                            }`}
                                                        >
                                                            <span>ارسال</span>
                                                            {isSending ? <FaSpinner className="text-[11px] sm:text-xs animate-spin" /> : <FaPaperPlane className="text-[10px] sm:text-xs" />}
                                                        </button>
                                                    </div>
                                                </div>
                                            </form>
                                        </div>
                                    </div>
                                </>
                            )}
                        </>
                    ) : (
                        <div className={`hidden md:flex flex-1 items-center justify-center flex-col gap-4 ${isDark ? 'bg-gray-950' : 'bg-gray-50'}`}>
                            <div className={`p-8 rounded-full border-2 border-dashed ${isDark ? 'border-gray-800 bg-gray-900/40' : 'border-gray-200 bg-white'}`}>
                                <FaBook className={`text-6xl ${isDark ? 'text-gray-700' : 'text-gray-300'}`} />
                            </div>
                            <p className={`text-sm font-bold ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>برای شروع، یک دفترچه را از درخت کناری انتخاب کنید</p>
                        </div>
                    )}
                </div>
            </div>

            <NotebookFormModal
                mode={modalState.mode}
                isOpen={modalState.isOpen}
                onClose={closeModal}
                onSubmit={handleModalSubmit}
                notebooks={notebooks}
                targetNotebook={modalState.targetNotebook}
                initialParentId={modalState.initialParentId}
                initialType={modalState.initialType}
                isAdmin={isAdmin}
                isDark={isDark}
                isSubmitting={isModalSubmitting}
            />

            <ConfirmModal
                isOpen={confirmState.isOpen}
                title={confirmState.title}
                message={confirmState.message}
                onConfirm={confirmState.onConfirm}
                onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
                isDark={isDark}
            />

            <NoteSketchModal
                isOpen={isSketchOpen}
                onClose={() => setIsSketchOpen(false)}
                onAttach={handleAttachSketch}
                onSendDirect={handleSendSketchDirect}
                isDark={isDark}
                notebookTitle={activeNotebook?.title || ''}
            />
        </div>
    );
};

export default NotebookScreen;