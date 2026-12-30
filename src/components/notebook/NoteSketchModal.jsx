import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
    FaTimes, FaUndo, FaRedo, FaTrash, FaDownload,
    FaPaperclip, FaPaperPlane, FaMousePointer, FaEraser,
    FaFont, FaSpinner, FaBorderAll, FaFillDrip, FaExclamationTriangle
} from 'react-icons/fa';

const CANVAS_PRESETS = [
    { key: 'landscape', label: 'افقی', w: 1200, h: 720 },
    { key: 'portrait', label: 'عمودی', w: 820, h: 1100 },
    { key: 'square', label: 'مربع', w: 960, h: 960 }
];

const BG_PRESETS = {
    dark: {
        label: 'تیره',
        fill: '#0F172A',
        grid: 'rgba(148, 163, 184, 0.16)',
        dot: 'rgba(148, 163, 184, 0.28)',
        swatch: '#0F172A',
        defaultStroke: '#E2E8F0'
    },
    light: {
        label: 'سفید',
        fill: '#FFFFFF',
        grid: 'rgba(15, 23, 42, 0.08)',
        dot: 'rgba(15, 23, 42, 0.18)',
        swatch: '#FFFFFF',
        defaultStroke: '#0F172A'
    },
    paper: {
        label: 'کاغذی',
        fill: '#FEFCE8',
        grid: 'rgba(120, 113, 108, 0.13)',
        dot: 'rgba(120, 113, 108, 0.24)',
        swatch: '#FEFCE8',
        defaultStroke: '#1C1917'
    }
};

const COLOR_SWATCHES = [
    { value: '#E2E8F0', label: 'روشن' },
    { value: '#0F172A', label: 'تیره' },
    { value: '#3B82F6', label: 'آبی' },
    { value: '#10B981', label: 'سبز' },
    { value: '#F59E0B', label: 'کهربایی' },
    { value: '#EF4444', label: 'قرمز' },
    { value: '#8B5CF6', label: 'بنفش' }
];

const STROKE_WIDTHS = [
    { value: 2, label: 'نازک' },
    { value: 3.5, label: 'متوسط' },
    { value: 6, label: 'ضخیم' }
];

const FONT_SIZES = [
    { value: 18, label: 'S' },
    { value: 24, label: 'M' },
    { value: 32, label: 'L' }
];

const SHAPE_TOOLS = new Set(['line', 'arrow', 'rect', 'ellipse', 'diamond']);
const RTL_REGEX = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const EXPORT_SCALE = 2;
const MAX_HISTORY = 60;

const penPathCache = new WeakMap();

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const hasRtlChars = (text) => RTL_REGEX.test(text || '');

const getResolvedFont = () => {
    if (typeof window === 'undefined' || !document.body) {
        return 'Tahoma, sans-serif';
    }
    return getComputedStyle(document.body).fontFamily || 'Tahoma, sans-serif';
};

const buildPenPath = (pts) => {
    const path = new Path2D();
    if (pts.length === 0) return path;
    path.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
        path.lineTo(pts[1].x, pts[1].y);
        return path;
    }
    if (pts.length > 2) {
        const firstMidX = (pts[0].x + pts[1].x) / 2;
        const firstMidY = (pts[0].y + pts[1].y) / 2;
        path.lineTo(firstMidX, firstMidY);
        for (let i = 1; i < pts.length - 1; i += 1) {
            const midX = (pts[i].x + pts[i + 1].x) / 2;
            const midY = (pts[i].y + pts[i + 1].y) / 2;
            path.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        path.lineTo(last.x, last.y);
    }
    return path;
};

const roundedRectPath = (ctx, x, y, w, h, r) => {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
};

const distToSegmentSq = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
        const ex = px - x1;
        const ey = py - y1;
        return ex * ex + ey * ey;
    }
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const cx = px - (x1 + t * dx);
    const cy = py - (y1 + t * dy);
    return cx * cx + cy * cy;
};

const applyShiftConstraint = (tool, x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;

    if (tool === 'line' || tool === 'arrow') {
        const dist = Math.hypot(dx, dy);
        if (dist === 0) return { x2, y2 };
        const angle = Math.atan2(dy, dx);
        const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
        return {
            x2: x1 + Math.cos(snapped) * dist,
            y2: y1 + Math.sin(snapped) * dist
        };
    }

    const size = Math.max(Math.abs(dx), Math.abs(dy));
    return {
        x2: x1 + (dx >= 0 ? size : -size),
        y2: y1 + (dy >= 0 ? size : -size)
    };
};

const computeNonTextBounds = (el) => {
    const pad = (el.strokeWidth || 3) / 2 + 5;
    if (el.type === 'pen') {
        const pts = el.points || [];
        if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
        let minX = pts[0].x;
        let maxX = pts[0].x;
        let minY = pts[0].y;
        let maxY = pts[0].y;
        for (let i = 1; i < pts.length; i += 1) {
            const p = pts[i];
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        }
        return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
    }
    const minX = Math.min(el.x1, el.x2);
    const maxX = Math.max(el.x1, el.x2);
    const minY = Math.min(el.y1, el.y2);
    const maxY = Math.max(el.y1, el.y2);
    return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
};

const drawBackground = (ctx, w, h, bgMode, gridMode) => {
    const preset = BG_PRESETS[bgMode] || BG_PRESETS.dark;
    ctx.save();
    ctx.fillStyle = preset.fill;
    ctx.fillRect(0, 0, w, h);

    if (gridMode !== 'none' && typeof document !== 'undefined') {
        const step = 32;
        const tile = document.createElement('canvas');
        tile.width = step;
        tile.height = step;
        const tctx = tile.getContext('2d');
        if (tctx) {
            if (gridMode === 'lines') {
                tctx.strokeStyle = preset.grid;
                tctx.lineWidth = 1;
                tctx.beginPath();
                tctx.moveTo(step - 0.5, 0);
                tctx.lineTo(step - 0.5, step);
                tctx.moveTo(0, step - 0.5);
                tctx.lineTo(step, step - 0.5);
                tctx.stroke();
            } else if (gridMode === 'dots') {
                tctx.fillStyle = preset.dot;
                tctx.beginPath();
                tctx.arc(step / 2, step / 2, 1.35, 0, Math.PI * 2);
                tctx.fill();
            }
            const pattern = ctx.createPattern(tile, 'repeat');
            if (pattern) {
                ctx.fillStyle = pattern;
                ctx.fillRect(0, 0, w, h);
            }
        }
    }
    ctx.restore();
};

const drawElement = (ctx, el, fontFamily, usePathCache = true) => {
    ctx.save();
    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;
    ctx.lineWidth = el.strokeWidth || 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(el.dashed ? [Math.max(8, el.strokeWidth * 3), Math.max(6, el.strokeWidth * 2.4)] : []);

    if (el.type === 'pen') {
        const pts = el.points || [];
        if (pts.length === 1) {
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(pts[0].x, pts[0].y, (el.strokeWidth || 3) / 2, 0, Math.PI * 2);
            ctx.fill();
        } else if (pts.length > 1) {
            if (typeof Path2D !== 'undefined') {
                let cached = usePathCache ? penPathCache.get(el) : null;
                if (!cached) {
                    cached = buildPenPath(pts);
                    if (usePathCache) {
                        penPathCache.set(el, cached);
                    }
                }
                ctx.stroke(cached);
            } else {
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length - 1; i += 1) {
                    const midX = (pts[i].x + pts[i + 1].x) / 2;
                    const midY = (pts[i].y + pts[i + 1].y) / 2;
                    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
                }
                const last = pts[pts.length - 1];
                ctx.lineTo(last.x, last.y);
                ctx.stroke();
            }
        }
    } else if (el.type === 'line') {
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
        ctx.stroke();
    } else if (el.type === 'arrow') {
        const dx = el.x2 - el.x1;
        const dy = el.y2 - el.y1;
        const dist = Math.hypot(dx, dy);
        if (dist >= 1) {
            const headLen = Math.min(Math.max(14, (el.strokeWidth || 3) * 4), dist * 0.85);
            const angle = Math.atan2(dy, dx);
            const shaftEndX = el.x2 - headLen * 0.72 * Math.cos(angle);
            const shaftEndY = el.y2 - headLen * 0.72 * Math.sin(angle);

            ctx.beginPath();
            ctx.moveTo(el.x1, el.y1);
            ctx.lineTo(shaftEndX, shaftEndY);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(el.x2, el.y2);
            ctx.lineTo(
                el.x2 - headLen * Math.cos(angle - Math.PI / 6),
                el.y2 - headLen * Math.sin(angle - Math.PI / 6)
            );
            ctx.lineTo(
                el.x2 - headLen * Math.cos(angle + Math.PI / 6),
                el.y2 - headLen * Math.sin(angle + Math.PI / 6)
            );
            ctx.closePath();
            ctx.fill();
        }
    } else if (el.type === 'rect') {
        const x = Math.min(el.x1, el.x2);
        const y = Math.min(el.y1, el.y2);
        const w = Math.abs(el.x2 - el.x1);
        const h = Math.abs(el.y2 - el.y1);
        roundedRectPath(ctx, x, y, w, h, Math.min(10, w / 4, h / 4));
        if (el.filled) {
            ctx.save();
            ctx.globalAlpha = 0.14;
            ctx.fill();
            ctx.restore();
        }
        ctx.stroke();
    } else if (el.type === 'ellipse') {
        const cx = (el.x1 + el.x2) / 2;
        const cy = (el.y1 + el.y2) / 2;
        const rx = Math.max(0.5, Math.abs(el.x2 - el.x1) / 2);
        const ry = Math.max(0.5, Math.abs(el.y2 - el.y1) / 2);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (el.filled) {
            ctx.save();
            ctx.globalAlpha = 0.14;
            ctx.fill();
            ctx.restore();
        }
        ctx.stroke();
    } else if (el.type === 'diamond') {
        const cx = (el.x1 + el.x2) / 2;
        const cy = (el.y1 + el.y2) / 2;
        const rx = Math.abs(el.x2 - el.x1) / 2;
        const ry = Math.abs(el.y2 - el.y1) / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry);
        ctx.lineTo(cx + rx, cy);
        ctx.lineTo(cx, cy + ry);
        ctx.lineTo(cx - rx, cy);
        ctx.closePath();
        if (el.filled) {
            ctx.save();
            ctx.globalAlpha = 0.14;
            ctx.fill();
            ctx.restore();
        }
        ctx.stroke();
    } else if (el.type === 'text' && el.text) {
        const fontSize = el.fontSize || 24;
        const lineHeight = fontSize * 1.45;
        const lines = el.text.split('\n');
        const align = el.align || (hasRtlChars(el.text) ? 'right' : 'left');
        ctx.setLineDash([]);
        ctx.font = `600 ${fontSize}px ${fontFamily}`;
        ctx.textBaseline = 'top';
        ctx.textAlign = align;
        ctx.direction = hasRtlChars(el.text) ? 'rtl' : 'ltr';
        lines.forEach((line, idx) => {
            ctx.fillText(line, el.x, el.y + idx * lineHeight);
        });
    }

    ctx.restore();
};

const getElementBounds = (el, ctx, fontFamily) => {
    if (el.type !== 'text') {
        if (el._bounds) return el._bounds;
        const computed = computeNonTextBounds(el);
        el._bounds = computed;
        return computed;
    }

    const fontSize = el.fontSize || 24;
    const lineHeight = fontSize * 1.45;
    const lines = (el.text || '').split('\n');
    let maxW = 24;
    if (ctx) {
        ctx.save();
        ctx.font = `600 ${fontSize}px ${fontFamily}`;
        lines.forEach((line) => {
            const w = ctx.measureText(line).width;
            if (w > maxW) maxW = w;
        });
        ctx.restore();
    }
    const totalH = Math.max(lineHeight, lines.length * lineHeight);
    const align = el.align || (hasRtlChars(el.text) ? 'right' : 'left');
    const minX = align === 'right' ? el.x - maxW : el.x;
    const maxX = align === 'right' ? el.x : el.x + maxW;
    return { minX: minX - 6, minY: el.y - 4, maxX: maxX + 6, maxY: el.y + totalH + 4 };
};

const drawSelectionBox = (ctx, bounds) => {
    const x = bounds.minX;
    const y = bounds.minY;
    const w = bounds.maxX - bounds.minX;
    const h = bounds.maxY - bounds.minY;

    ctx.save();
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#FFFFFF';

    const corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h]
    ];
    corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });
    ctx.restore();
};

const hitTestElement = (px, py, el, ctx, fontFamily, allowInterior) => {
    const tol = Math.max(10, (el.strokeWidth || 3) + 6);
    const tolSq = tol * tol;

    if (el.type === 'text') {
        const b = getElementBounds(el, ctx, fontFamily);
        return px >= b.minX && px <= b.maxX && py >= b.minY && py <= b.maxY;
    }

    const b = getElementBounds(el, ctx, fontFamily);
    if (px < b.minX - tol || px > b.maxX + tol || py < b.minY - tol || py > b.maxY + tol) {
        return false;
    }

    if (el.type === 'pen') {
        const pts = el.points || [];
        if (pts.length === 1) {
            const dx = px - pts[0].x;
            const dy = py - pts[0].y;
            return dx * dx + dy * dy <= tolSq;
        }
        for (let i = 0; i < pts.length - 1; i += 1) {
            if (distToSegmentSq(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= tolSq) {
                return true;
            }
        }
        return false;
    }

    if (el.type === 'line' || el.type === 'arrow') {
        return distToSegmentSq(px, py, el.x1, el.y1, el.x2, el.y2) <= tolSq;
    }

    if (el.type === 'rect') {
        const minX = Math.min(el.x1, el.x2);
        const maxX = Math.max(el.x1, el.x2);
        const minY = Math.min(el.y1, el.y2);
        const maxY = Math.max(el.y1, el.y2);
        const onEdge =
            distToSegmentSq(px, py, minX, minY, maxX, minY) <= tolSq ||
            distToSegmentSq(px, py, maxX, minY, maxX, maxY) <= tolSq ||
            distToSegmentSq(px, py, maxX, maxY, minX, maxY) <= tolSq ||
            distToSegmentSq(px, py, minX, maxY, minX, minY) <= tolSq;
        if (onEdge) return true;
        if (el.filled || allowInterior) {
            return px >= minX && px <= maxX && py >= minY && py <= maxY;
        }
        return false;
    }

    if (el.type === 'diamond') {
        const cx = (el.x1 + el.x2) / 2;
        const cy = (el.y1 + el.y2) / 2;
        const rx = Math.max(1, Math.abs(el.x2 - el.x1) / 2);
        const ry = Math.max(1, Math.abs(el.y2 - el.y1) / 2);
        const topX = cx;
        const topY = cy - ry;
        const rightX = cx + rx;
        const rightY = cy;
        const bottomX = cx;
        const bottomY = cy + ry;
        const leftX = cx - rx;
        const leftY = cy;
        const onEdge =
            distToSegmentSq(px, py, topX, topY, rightX, rightY) <= tolSq ||
            distToSegmentSq(px, py, rightX, rightY, bottomX, bottomY) <= tolSq ||
            distToSegmentSq(px, py, bottomX, bottomY, leftX, leftY) <= tolSq ||
            distToSegmentSq(px, py, leftX, leftY, topX, topY) <= tolSq;
        if (onEdge) return true;
        if (el.filled || allowInterior) {
            return Math.abs(px - cx) / rx + Math.abs(py - cy) / ry <= 1.05;
        }
        return false;
    }

    if (el.type === 'ellipse') {
        const cx = (el.x1 + el.x2) / 2;
        const cy = (el.y1 + el.y2) / 2;
        const rx = Math.max(1, Math.abs(el.x2 - el.x1) / 2);
        const ry = Math.max(1, Math.abs(el.y2 - el.y1) / 2);
        const steps = 24;
        for (let i = 0; i < steps; i += 1) {
            const a1 = (i / steps) * Math.PI * 2;
            const a2 = ((i + 1) / steps) * Math.PI * 2;
            if (
                distToSegmentSq(
                    px,
                    py,
                    cx + rx * Math.cos(a1),
                    cy + ry * Math.sin(a1),
                    cx + rx * Math.cos(a2),
                    cy + ry * Math.sin(a2)
                ) <= tolSq
            ) {
                return true;
            }
        }
        if (el.filled || allowInterior) {
            return Math.hypot((px - cx) / rx, (py - cy) / ry) <= 1.05;
        }
        return false;
    }

    return false;
};

const findHitElement = (list, px, py, ctx, fontFamily, { allowInterior = true, ignoreIds = null } = {}) => {
    for (let i = list.length - 1; i >= 0; i -= 1) {
        const el = list[i];
        if (ignoreIds && ignoreIds.has(el.id)) continue;
        if (hitTestElement(px, py, el, ctx, fontFamily, false)) {
            return el;
        }
    }
    if (allowInterior) {
        for (let i = list.length - 1; i >= 0; i -= 1) {
            const el = list[i];
            if (ignoreIds && ignoreIds.has(el.id)) continue;
            if (hitTestElement(px, py, el, ctx, fontFamily, true)) {
                return el;
            }
        }
    }
    return null;
};

const moveElement = (el, dx, dy) => {
    const shiftedBounds = el._bounds
        ? {
            minX: el._bounds.minX + dx,
            minY: el._bounds.minY + dy,
            maxX: el._bounds.maxX + dx,
            maxY: el._bounds.maxY + dy
        }
        : undefined;

    if (el.type === 'pen') {
        const moved = {
            ...el,
            points: (el.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy }))
        };
        if (shiftedBounds) moved._bounds = shiftedBounds;
        return moved;
    }
    if (el.type === 'text') {
        return { ...el, x: el.x + dx, y: el.y + dy };
    }
    const moved = {
        ...el,
        x1: el.x1 + dx,
        y1: el.y1 + dy,
        x2: el.x2 + dx,
        y2: el.y2 + dy
    };
    if (shiftedBounds) moved._bounds = shiftedBounds;
    return moved;
};

const SvgIcon = ({ children }) => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
    >
        {children}
    </svg>
);

const TOOL_ITEMS = [
    { key: 'select', label: 'انتخاب', render: () => <FaMousePointer className="text-[11px]" /> },
    { key: 'pen', label: 'قلم', render: () => <SvgIcon><path d="M4 20c3-2 4-8 8-8s2 6 8-6" /></SvgIcon> },
    { key: 'line', label: 'خط', render: () => <SvgIcon><line x1="4" y1="20" x2="20" y2="4" /></SvgIcon> },
    { key: 'arrow', label: 'فلش', render: () => <SvgIcon><line x1="4" y1="20" x2="19" y2="5" /><polyline points="10 5 19 5 19 14" /></SvgIcon> },
    { key: 'rect', label: 'مستطیل', render: () => <SvgIcon><rect x="4" y="6" width="16" height="12" rx="2.5" /></SvgIcon> },
    { key: 'ellipse', label: 'بیضی', render: () => <SvgIcon><ellipse cx="12" cy="12" rx="8.5" ry="6.5" /></SvgIcon> },
    { key: 'diamond', label: 'لوزی', render: () => <SvgIcon><polygon points="12 3 21 12 12 21 3 12" /></SvgIcon> },
    { key: 'text', label: 'متن', render: () => <FaFont className="text-[11px]" /> },
    { key: 'eraser', label: 'پاک‌کن', render: () => <FaEraser className="text-[11px]" /> }
];

const NoteSketchModal = ({
    isOpen,
    onClose,
    onAttach,
    onSendDirect,
    isDark,
    notebookTitle = ''
}) => {
    const [tool, setTool] = useState('pen');
    const [presetKey, setPresetKey] = useState('landscape');
    const [bgMode, setBgMode] = useState(isDark ? 'dark' : 'light');
    const [gridMode, setGridMode] = useState('dots');
    const [strokeColor, setStrokeColor] = useState(isDark ? '#E2E8F0' : '#0F172A');
    const [strokeWidth, setStrokeWidth] = useState(3.5);
    const [fontSize, setFontSize] = useState(24);
    const [dashed, setDashed] = useState(false);
    const [filled, setFilled] = useState(false);

    const [historyState, setHistoryState] = useState({ stack: [[]], index: 0 });
    const [selectedId, setSelectedId] = useState(null);
    const [textDraft, setTextDraft] = useState(null);
    const [isExporting, setIsExporting] = useState(false);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [displaySize, setDisplaySize] = useState({ w: 800, h: 480 });

    const staticCanvasRef = useRef(null);
    const activeCanvasRef = useRef(null);
    const staticCtxRef = useRef(null);
    const activeCtxRef = useRef(null);
    const bgCacheCanvasRef = useRef(null);
    const stageRef = useRef(null);
    const textAreaRef = useRef(null);
    const textDraftRef = useRef(null);
    const pointerActionRef = useRef(null);
    const skipStaticRedrawListRef = useRef(null);
    const rafIdRef = useRef(null);
    const backingSizeRef = useRef({ w: 1200, h: 720, scaleX: 1, scaleY: 1 });
    const fontFamilyRef = useRef('Tahoma, sans-serif');
    const wasOpenRef = useRef(false);

    const canvasPreset = CANVAS_PRESETS.find((p) => p.key === presetKey) || CANVAS_PRESETS[0];
    const committedElements = historyState.stack[historyState.index];
    const canUndo = historyState.index > 0;
    const canRedo = historyState.index < historyState.stack.length - 1;

    const committedElementsRef = useRef(committedElements);
    const selectedIdRef = useRef(selectedId);
    const toolRef = useRef(tool);
    const presetRef = useRef(canvasPreset);

    textDraftRef.current = textDraft;
    committedElementsRef.current = committedElements;
    selectedIdRef.current = selectedId;
    toolRef.current = tool;
    presetRef.current = canvasPreset;

    const getStaticCtx = useCallback(() => {
        const canvas = staticCanvasRef.current;
        if (!canvas) return null;
        if (!staticCtxRef.current || staticCtxRef.current.canvas !== canvas) {
            staticCtxRef.current = canvas.getContext('2d', { alpha: false });
        }
        return staticCtxRef.current;
    }, []);

    const getActiveCtx = useCallback(() => {
        const canvas = activeCanvasRef.current;
        if (!canvas) return null;
        if (!activeCtxRef.current || activeCtxRef.current.canvas !== canvas) {
            activeCtxRef.current = canvas.getContext('2d');
        }
        return activeCtxRef.current;
    }, []);

    const syncBackingSizes = useCallback(() => {
        const { w: bw, h: bh } = backingSizeRef.current;
        if (staticCanvasRef.current) {
            if (staticCanvasRef.current.width !== bw || staticCanvasRef.current.height !== bh) {
                staticCanvasRef.current.width = bw;
                staticCanvasRef.current.height = bh;
            }
        }
        if (activeCanvasRef.current) {
            if (activeCanvasRef.current.width !== bw || activeCanvasRef.current.height !== bh) {
                activeCanvasRef.current.width = bw;
                activeCanvasRef.current.height = bh;
            }
        }
    }, []);

    const clearActiveLayer = useCallback(() => {
        const activeCanvas = activeCanvasRef.current;
        const ctx = getActiveCtx();
        if (!activeCanvas || !ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
    }, [getActiveCtx]);

    const renderStaticLayer = useCallback((extraExcludedIds = null) => {
        syncBackingSizes();
        const staticCanvas = staticCanvasRef.current;
        const ctx = getStaticCtx();
        if (!staticCanvas || !ctx) return;

        const { scaleX, scaleY } = backingSizeRef.current;
        const { w, h } = presetRef.current;
        const bgCanvas = bgCacheCanvasRef.current;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (bgCanvas && bgCanvas.width === staticCanvas.width && bgCanvas.height === staticCanvas.height) {
            ctx.drawImage(bgCanvas, 0, 0);
        } else {
            ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
            drawBackground(ctx, w, h, bgMode, gridMode);
        }

        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        const editingId = textDraftRef.current?.editingId || null;
        const list = committedElementsRef.current;
        const fontFamily = fontFamilyRef.current;

        for (let i = 0; i < list.length; i += 1) {
            const el = list[i];
            if (editingId && el.id === editingId) continue;
            if (extraExcludedIds && extraExcludedIds.has(el.id)) continue;
            drawElement(ctx, el, fontFamily, true);
        }
    }, [bgMode, gridMode, syncBackingSizes, getStaticCtx]);

    const appendToStaticLayer = useCallback((el) => {
        const ctx = getStaticCtx();
        if (!ctx) return;
        const { scaleX, scaleY } = backingSizeRef.current;
        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        drawElement(ctx, el, fontFamilyRef.current, true);
    }, [getStaticCtx]);

    const flushIncrementalPen = useCallback((action) => {
        const ctx = getActiveCtx();
        if (!ctx) return;
        const el = action.element;
        const pts = el.points;
        if (pts.length === 0) return;

        const { scaleX, scaleY } = backingSizeRef.current;
        ctx.save();
        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
        ctx.strokeStyle = el.color;
        ctx.fillStyle = el.color;
        ctx.lineWidth = el.strokeWidth || 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([]);

        if (action.drawnIndex === 0) {
            ctx.beginPath();
            ctx.arc(pts[0].x, pts[0].y, (el.strokeWidth || 3) / 2, 0, Math.PI * 2);
            ctx.fill();
            action.drawnIndex = 1;
            action.lastMid = pts[0];
        }

        if (action.drawnIndex < pts.length) {
            ctx.beginPath();
            while (action.drawnIndex < pts.length) {
                const idx = action.drawnIndex;
                if (idx === 1) {
                    const midX = (pts[0].x + pts[1].x) / 2;
                    const midY = (pts[0].y + pts[1].y) / 2;
                    ctx.moveTo(pts[0].x, pts[0].y);
                    ctx.lineTo(midX, midY);
                    action.lastMid = { x: midX, y: midY };
                } else {
                    const ctrl = pts[idx - 1];
                    const curr = pts[idx];
                    const midX = (ctrl.x + curr.x) / 2;
                    const midY = (ctrl.y + curr.y) / 2;
                    ctx.moveTo(action.lastMid.x, action.lastMid.y);
                    ctx.quadraticCurveTo(ctrl.x, ctrl.y, midX, midY);
                    action.lastMid = { x: midX, y: midY };
                }
                action.drawnIndex += 1;
            }
            ctx.stroke();
        }
        ctx.restore();
    }, [getActiveCtx]);

    const renderActiveLayer = useCallback(() => {
        const action = pointerActionRef.current;

        if (action?.mode === 'draw' && action.incremental) {
            flushIncrementalPen(action);
            return;
        }

        syncBackingSizes();
        const activeCanvas = activeCanvasRef.current;
        const ctx = getActiveCtx();
        if (!activeCanvas || !ctx) return;

        const { scaleX, scaleY } = backingSizeRef.current;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
        ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

        const fontFamily = fontFamilyRef.current;

        if (action?.mode === 'draw' && action.element) {
            drawElement(ctx, action.element, fontFamily, false);
            return;
        }

        if (action?.mode === 'move' && action.moved && action.lastUpdated) {
            drawElement(ctx, action.lastUpdated, fontFamily, false);
            drawSelectionBox(ctx, getElementBounds(action.lastUpdated, ctx, fontFamily));
            return;
        }

        if (selectedIdRef.current && toolRef.current === 'select') {
            const editingId = textDraftRef.current?.editingId || null;
            if (selectedIdRef.current !== editingId) {
                const sel = committedElementsRef.current.find((el) => el.id === selectedIdRef.current);
                if (sel) {
                    drawSelectionBox(ctx, getElementBounds(sel, ctx, fontFamily));
                }
            }
        }
    }, [syncBackingSizes, getActiveCtx, flushIncrementalPen]);

    const scheduleActiveRender = useCallback(() => {
        if (rafIdRef.current !== null) return;
        rafIdRef.current = window.requestAnimationFrame(() => {
            rafIdRef.current = null;
            renderActiveLayer();
        });
    }, [renderActiveLayer]);

    const cancelPendingFrame = useCallback(() => {
        if (rafIdRef.current !== null) {
            window.cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
        }
    }, []);

    useEffect(() => () => cancelPendingFrame(), [cancelPendingFrame]);

    useEffect(() => {
        if (isOpen && !wasOpenRef.current) {
            fontFamilyRef.current = getResolvedFont();
            const initialBg = isDark ? 'dark' : 'light';
            setTool('pen');
            setPresetKey('landscape');
            setBgMode(initialBg);
            setGridMode('dots');
            setStrokeColor(BG_PRESETS[initialBg].defaultStroke);
            setStrokeWidth(3.5);
            setFontSize(24);
            setDashed(false);
            setFilled(false);
            setHistoryState({ stack: [[]], index: 0 });
            setSelectedId(null);
            setTextDraft(null);
            setIsExporting(false);
            setConfirmDiscard(false);
            pointerActionRef.current = null;
            skipStaticRedrawListRef.current = null;
            staticCtxRef.current = null;
            activeCtxRef.current = null;
            cancelPendingFrame();
        }
        wasOpenRef.current = isOpen;
    }, [isOpen, isDark, cancelPendingFrame]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const stageEl = stageRef.current;
        if (!stageEl) return undefined;

        const updateFit = () => {
            const availW = Math.max(120, stageEl.clientWidth - 20);
            const availH = Math.max(120, stageEl.clientHeight - 20);
            const ratio = canvasPreset.w / canvasPreset.h;
            let w = availW;
            let h = w / ratio;
            if (h > availH) {
                h = availH;
                w = h * ratio;
            }
            const nextW = Math.floor(w);
            const nextH = Math.floor(h);
            setDisplaySize((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
        };

        updateFit();
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(updateFit);
            ro.observe(stageEl);
            return () => ro.disconnect();
        }
        window.addEventListener('resize', updateFit);
        return () => window.removeEventListener('resize', updateFit);
    }, [isOpen, canvasPreset.w, canvasPreset.h]);

    useEffect(() => {
        if (!isOpen || typeof document === 'undefined') return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const maxW = canvasPreset.w * EXPORT_SCALE;
        const maxH = canvasPreset.h * EXPORT_SCALE;
        const targetW = Math.max(240, Math.min(maxW, Math.round(displaySize.w * dpr)));
        const targetH = Math.max(240, Math.min(maxH, Math.round(displaySize.h * dpr)));
        const scaleX = targetW / canvasPreset.w;
        const scaleY = targetH / canvasPreset.h;

        backingSizeRef.current = { w: targetW, h: targetH, scaleX, scaleY };

        if (!bgCacheCanvasRef.current) {
            bgCacheCanvasRef.current = document.createElement('canvas');
        }
        const bgCanvas = bgCacheCanvasRef.current;
        if (bgCanvas.width !== targetW || bgCanvas.height !== targetH) {
            bgCanvas.width = targetW;
            bgCanvas.height = targetH;
        }
        const bgCtx = bgCanvas.getContext('2d', { alpha: false });
        if (bgCtx) {
            bgCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
            drawBackground(bgCtx, canvasPreset.w, canvasPreset.h, bgMode, gridMode);
        }

        skipStaticRedrawListRef.current = null;
        renderStaticLayer();
        renderActiveLayer();
    }, [isOpen, canvasPreset.w, canvasPreset.h, displaySize.w, displaySize.h, bgMode, gridMode, renderStaticLayer, renderActiveLayer]);

    useEffect(() => {
        if (!isOpen) return;
        if (skipStaticRedrawListRef.current === committedElements) {
            skipStaticRedrawListRef.current = null;
            return;
        }
        renderStaticLayer();
        renderActiveLayer();
    }, [isOpen, committedElements, textDraft?.editingId, renderStaticLayer, renderActiveLayer]);

    useEffect(() => {
        if (!isOpen) return;
        renderActiveLayer();
    }, [isOpen, selectedId, tool, renderActiveLayer]);

    const commitElements = useCallback((nextElements) => {
        setHistoryState((prev) => {
            const sliced = prev.stack.slice(0, prev.index + 1);
            sliced.push(nextElements);
            if (sliced.length > MAX_HISTORY) {
                sliced.shift();
            }
            return {
                stack: sliced,
                index: sliced.length - 1
            };
        });
    }, []);

    const handleUndo = useCallback(() => {
        pointerActionRef.current = null;
        skipStaticRedrawListRef.current = null;
        cancelPendingFrame();
        setTextDraft(null);
        setHistoryState((prev) => (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev));
    }, [cancelPendingFrame]);

    const handleRedo = useCallback(() => {
        pointerActionRef.current = null;
        skipStaticRedrawListRef.current = null;
        cancelPendingFrame();
        setTextDraft(null);
        setHistoryState((prev) => (prev.index < prev.stack.length - 1 ? { ...prev, index: prev.index + 1 } : prev));
    }, [cancelPendingFrame]);

    const commitTextDraft = useCallback(() => {
        const draft = textDraftRef.current;
        if (!draft) return committedElementsRef.current;
        textDraftRef.current = null;
        setTextDraft(null);

        const raw = draft.text || '';
        const trimmed = raw.replace(/\s+$/, '');
        if (!trimmed) {
            if (draft.editingId) {
                const without = committedElementsRef.current.filter((el) => el.id !== draft.editingId);
                commitElements(without);
                if (selectedIdRef.current === draft.editingId) setSelectedId(null);
                return without;
            }
            return committedElementsRef.current;
        }

        const align = hasRtlChars(trimmed) ? 'right' : 'left';
        const nextEl = {
            id: draft.editingId || createId(),
            type: 'text',
            x: draft.x,
            y: draft.y,
            text: trimmed,
            color: draft.color,
            fontSize: draft.fontSize,
            align
        };

        const nextList = draft.editingId
            ? committedElementsRef.current.map((el) => (el.id === draft.editingId ? nextEl : el))
            : [...committedElementsRef.current, nextEl];
        commitElements(nextList);
        return nextList;
    }, [commitElements]);

    const handleRequestClose = useCallback(() => {
        if (isExporting) return;
        const activeList = textDraftRef.current ? commitTextDraft() : committedElementsRef.current;
        if (activeList.length > 0 && !confirmDiscard) {
            setConfirmDiscard(true);
            return;
        }
        setConfirmDiscard(false);
        onClose();
    }, [isExporting, confirmDiscard, commitTextDraft, onClose]);

    const handleDeleteSelected = useCallback(() => {
        if (!selectedIdRef.current) return;
        const next = committedElementsRef.current.filter((el) => el.id !== selectedIdRef.current);
        commitElements(next);
        setSelectedId(null);
    }, [commitElements]);

    useEffect(() => {
        if (!isOpen) return undefined;

        const handleKeyDown = (e) => {
            const isTyping = e.target && e.target.tagName === 'TEXTAREA';

            if (e.key === 'Escape') {
                e.stopPropagation();
                if (textDraftRef.current) {
                    textDraftRef.current = null;
                    setTextDraft(null);
                    return;
                }
                if (confirmDiscard) {
                    setConfirmDiscard(false);
                    return;
                }
                handleRequestClose();
                return;
            }

            if (isTyping) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    handleRedo();
                } else {
                    handleUndo();
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                handleRedo();
            } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdRef.current) {
                e.preventDefault();
                handleDeleteSelected();
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [isOpen, confirmDiscard, handleRequestClose, handleUndo, handleRedo, handleDeleteSelected]);

    const mapClientToCanvas = (clientX, clientY, rect) => ({
        x: ((clientX - rect.left) / rect.width) * presetRef.current.w,
        y: ((clientY - rect.top) / rect.height) * presetRef.current.h
    });

    const handleBgChange = (nextBg) => {
        const prevDefault = BG_PRESETS[bgMode]?.defaultStroke;
        const nextDefault = BG_PRESETS[nextBg]?.defaultStroke;
        setBgMode(nextBg);
        if (prevDefault && nextDefault && strokeColor.toLowerCase() === prevDefault.toLowerCase()) {
            setStrokeColor(nextDefault);
        }
    };

    const handleCycleGrid = () => {
        setGridMode((prev) => (prev === 'dots' ? 'lines' : prev === 'lines' ? 'none' : 'dots'));
    };

    const handleToolChange = (nextTool) => {
        if (textDraftRef.current) {
            commitTextDraft();
        }
        setTool(nextTool);
        if (nextTool !== 'select') {
            setSelectedId(null);
        }
    };

    const openTextDraftAt = (x, y, existingEl = null) => {
        const safeX = existingEl
            ? existingEl.x
            : Math.max(Math.min(200, canvasPreset.w - 40), Math.min(x, canvasPreset.w - 24));
        const safeY = existingEl
            ? existingEl.y
            : Math.max(16, Math.min(y, canvasPreset.h - 48));

        setTextDraft({
            editingId: existingEl ? existingEl.id : null,
            x: safeX,
            y: safeY,
            text: existingEl ? existingEl.text : '',
            color: existingEl ? existingEl.color : strokeColor,
            fontSize: existingEl ? (existingEl.fontSize || 24) : fontSize
        });
        setTimeout(() => {
            textAreaRef.current?.focus();
            if (existingEl && textAreaRef.current) {
                const len = existingEl.text.length;
                textAreaRef.current.setSelectionRange(len, len);
            }
        }, 0);
    };

    const handlePointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        setConfirmDiscard(false);

        const activeCanvas = activeCanvasRef.current;
        if (!activeCanvas) return;
        const rect = activeCanvas.getBoundingClientRect();
        const pt = mapClientToCanvas(e.clientX, e.clientY, rect);
        const ctx = getActiveCtx();

        if (tool === 'text') {
            e.preventDefault();
            if (textDraftRef.current) {
                commitTextDraft();
                return;
            }
            openTextDraftAt(pt.x, pt.y);
            return;
        }

        if (textDraftRef.current) {
            commitTextDraft();
        }

        if (tool === 'select') {
            const hit = findHitElement(committedElementsRef.current, pt.x, pt.y, ctx, fontFamilyRef.current, { allowInterior: true });
            if (!hit) {
                setSelectedId(null);
                return;
            }
            setSelectedId(hit.id);
            selectedIdRef.current = hit.id;
            pointerActionRef.current = {
                mode: 'move',
                targetId: hit.id,
                startPt: pt,
                original: hit,
                lastUpdated: hit,
                moved: false,
                rect
            };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            scheduleActiveRender();
            return;
        }

        if (tool === 'eraser') {
            const erasedIds = new Set();
            const hit = findHitElement(committedElementsRef.current, pt.x, pt.y, ctx, fontFamilyRef.current, { allowInterior: false });
            if (hit) {
                erasedIds.add(hit.id);
                renderStaticLayer(erasedIds);
            }
            pointerActionRef.current = {
                mode: 'erase',
                erasedIds,
                changed: Boolean(hit),
                rect
            };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            return;
        }

        if (tool === 'pen') {
            const newEl = {
                id: createId(),
                type: 'pen',
                color: strokeColor,
                strokeWidth,
                dashed,
                points: [pt]
            };
            const incremental = !dashed;
            if (incremental) {
                clearActiveLayer();
            }
            pointerActionRef.current = {
                mode: 'draw',
                element: newEl,
                rect,
                incremental,
                drawnIndex: 0,
                lastMid: pt
            };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            if (incremental) {
                flushIncrementalPen(pointerActionRef.current);
            } else {
                scheduleActiveRender();
            }
            return;
        }

        if (SHAPE_TOOLS.has(tool)) {
            const newEl = {
                id: createId(),
                type: tool,
                color: strokeColor,
                strokeWidth,
                dashed,
                filled: tool === 'rect' || tool === 'ellipse' || tool === 'diamond' ? filled : false,
                x1: pt.x,
                y1: pt.y,
                x2: pt.x,
                y2: pt.y
            };
            pointerActionRef.current = { mode: 'draw', element: newEl, rect, incremental: false };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            scheduleActiveRender();
        }
    };

    const handlePointerMove = (e) => {
        const action = pointerActionRef.current;
        if (!action) return;

        const rect = action.rect;

        if (action.mode === 'move') {
            const pt = mapClientToCanvas(e.clientX, e.clientY, rect);
            const dx = pt.x - action.startPt.x;
            const dy = pt.y - action.startPt.y;
            if (!action.moved) {
                if (dx * dx + dy * dy < 4) return;
                action.moved = true;
                renderStaticLayer(new Set([action.targetId]));
            }
            action.lastUpdated = moveElement(action.original, dx, dy);
            scheduleActiveRender();
            return;
        }

        if (action.mode === 'erase') {
            const pt = mapClientToCanvas(e.clientX, e.clientY, rect);
            const ctx = getActiveCtx();
            const hit = findHitElement(committedElementsRef.current, pt.x, pt.y, ctx, fontFamilyRef.current, {
                allowInterior: false,
                ignoreIds: action.erasedIds
            });
            if (hit) {
                action.erasedIds.add(hit.id);
                action.changed = true;
                renderStaticLayer(action.erasedIds);
            }
            return;
        }

        if (action.mode === 'draw') {
            if (action.element.type === 'pen') {
                const nativeEvt = e.nativeEvent || e;
                const coalesced = typeof nativeEvt.getCoalescedEvents === 'function'
                    ? nativeEvt.getCoalescedEvents()
                    : null;
                const events = coalesced && coalesced.length > 0 ? coalesced : [e];
                const pts = action.element.points;
                let added = false;

                for (let i = 0; i < events.length; i += 1) {
                    const ev = events[i];
                    const pt = mapClientToCanvas(ev.clientX, ev.clientY, rect);
                    const last = pts[pts.length - 1];
                    const dx = pt.x - last.x;
                    const dy = pt.y - last.y;
                    if (dx * dx + dy * dy >= 6) {
                        pts.push(pt);
                        added = true;
                    }
                }

                if (added) {
                    scheduleActiveRender();
                }
            } else {
                const pt = mapClientToCanvas(e.clientX, e.clientY, rect);
                const end = e.shiftKey
                    ? applyShiftConstraint(action.element.type, action.element.x1, action.element.y1, pt.x, pt.y)
                    : { x2: pt.x, y2: pt.y };
                action.element.x2 = end.x2;
                action.element.y2 = end.y2;
                scheduleActiveRender();
            }
        }
    };

    const handlePointerUp = (e) => {
        const action = pointerActionRef.current;
        if (!action) return;
        pointerActionRef.current = null;
        cancelPendingFrame();
        e.currentTarget.releasePointerCapture?.(e.pointerId);

        if (action.mode === 'move') {
            if (action.moved && action.lastUpdated) {
                const nextList = committedElementsRef.current.map((el) => (
                    el.id === action.targetId ? action.lastUpdated : el
                ));
                commitElements(nextList);
            } else {
                renderActiveLayer();
            }
            return;
        }

        if (action.mode === 'erase') {
            if (action.changed) {
                const remaining = committedElementsRef.current.filter((el) => !action.erasedIds.has(el.id));
                skipStaticRedrawListRef.current = remaining;
                commitElements(remaining);
                if (selectedIdRef.current && action.erasedIds.has(selectedIdRef.current)) {
                    setSelectedId(null);
                }
            }
            return;
        }

        if (action.mode === 'draw') {
            const el = action.element;
            if (el.type !== 'pen' && Math.hypot(el.x2 - el.x1, el.y2 - el.y1) < 4) {
                clearActiveLayer();
                return;
            }
            const finalized = el.type === 'pen'
                ? { ...el, points: [...el.points] }
                : { ...el };
            finalized._bounds = computeNonTextBounds(finalized);
            appendToStaticLayer(finalized);
            clearActiveLayer();

            const nextList = [...committedElementsRef.current, finalized];
            skipStaticRedrawListRef.current = nextList;
            commitElements(nextList);
        }
    };

    const handlePointerCancel = (e) => {
        const action = pointerActionRef.current;
        if (!action) return;
        pointerActionRef.current = null;
        cancelPendingFrame();
        e.currentTarget.releasePointerCapture?.(e.pointerId);
        renderStaticLayer();
        renderActiveLayer();
    };

    const handleCanvasDoubleClick = (e) => {
        const activeCanvas = activeCanvasRef.current;
        if (!activeCanvas) return;
        const rect = activeCanvas.getBoundingClientRect();
        const pt = mapClientToCanvas(e.clientX, e.clientY, rect);
        const ctx = getActiveCtx();
        const hit = findHitElement(committedElementsRef.current, pt.x, pt.y, ctx, fontFamilyRef.current, { allowInterior: true });
        if (hit && hit.type === 'text') {
            setSelectedId(null);
            openTextDraftAt(hit.x, hit.y, hit);
        }
    };

    const buildPngFile = useCallback((listToRender) => new Promise((resolve) => {
        const offscreen = document.createElement('canvas');
        offscreen.width = canvasPreset.w * EXPORT_SCALE;
        offscreen.height = canvasPreset.h * EXPORT_SCALE;
        const ctx = offscreen.getContext('2d', { alpha: false });
        if (!ctx) {
            resolve(null);
            return;
        }

        ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
        drawBackground(ctx, canvasPreset.w, canvasPreset.h, bgMode, gridMode);
        listToRender.forEach((el) => drawElement(ctx, el, fontFamilyRef.current, true));

        offscreen.toBlob((blob) => {
            if (!blob) {
                resolve(null);
                return;
            }
            resolve(new File([blob], `sketch-${Date.now()}.png`, { type: 'image/png' }));
        }, 'image/png');
    }), [canvasPreset.w, canvasPreset.h, bgMode, gridMode]);

    const handleExportAction = async (mode) => {
        if (isExporting) return;
        const finalElements = textDraftRef.current ? commitTextDraft() : committedElementsRef.current;
        if (finalElements.length === 0) return;

        setIsExporting(true);
        const file = await buildPngFile(finalElements);
        if (!file) {
            setIsExporting(false);
            return;
        }

        if (mode === 'download') {
            const url = URL.createObjectURL(file);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = file.name;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setIsExporting(false);
            return;
        }

        if (mode === 'send' && onSendDirect) {
            try {
                await onSendDirect(file);
            } finally {
                setIsExporting(false);
            }
            return;
        }

        setIsExporting(false);
        if (onAttach) {
            onAttach(file);
        }
    };

    const handleClearCanvas = () => {
        if (committedElementsRef.current.length === 0 && !textDraftRef.current) return;
        pointerActionRef.current = null;
        skipStaticRedrawListRef.current = null;
        cancelPendingFrame();
        setTextDraft(null);
        setSelectedId(null);
        commitElements([]);
    };

    const handleTextKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            commitTextDraft();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            textDraftRef.current = null;
            setTextDraft(null);
        }
    };

    if (!isOpen || typeof document === 'undefined') return null;

    const draftIsRtl = textDraft ? (textDraft.text ? hasRtlChars(textDraft.text) : true) : true;
    const isEmpty = committedElements.length === 0 && !(textDraft?.text || '').trim();
    const canFillTool = tool === 'rect' || tool === 'ellipse' || tool === 'diamond';
    const canvasCursor =
        tool === 'text'
            ? 'cursor-text'
            : tool === 'select'
                ? 'cursor-move'
                : tool === 'eraser'
                    ? 'cursor-pointer'
                    : 'cursor-crosshair';

    return createPortal(
        <div
            dir="rtl"
            className="fixed inset-0 z-[1130] flex items-center justify-center p-1.5 sm:p-4 bg-black/75"
            onClick={handleRequestClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-6xl h-[96dvh] sm:h-[92dvh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
                    isDark ? 'bg-gray-900 border-gray-700 text-gray-100' : 'bg-white border-gray-200 text-gray-900'
                }`}
            >
                <div className={`px-3 sm:px-4 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                    isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-gray-50'
                }`}>
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="font-black text-xs sm:text-sm truncate">
                            طراحی جزوه و فلوچارت
                        </span>
                        {notebookTitle && (
                            <span className={`hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-[180px] ${
                                isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-200 text-gray-600'
                            }`}>
                                {notebookTitle}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                        <div className={`hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg border ${
                            isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
                        }`}>
                            {CANVAS_PRESETS.map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    onClick={() => setPresetKey(p.key)}
                                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                                        presetKey === p.key
                                            ? 'bg-blue-600 text-white'
                                            : isDark
                                                ? 'text-gray-400 hover:text-white'
                                                : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={handleUndo}
                            disabled={!canUndo}
                            className={`p-1.5 rounded-lg border transition-colors disabled:opacity-35 ${
                                isDark ? 'bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                            }`}
                            title="واگرد (Ctrl+Z)"
                        >
                            <FaUndo className="text-[11px]" />
                        </button>
                        <button
                            type="button"
                            onClick={handleRedo}
                            disabled={!canRedo}
                            className={`p-1.5 rounded-lg border transition-colors disabled:opacity-35 ${
                                isDark ? 'bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                            }`}
                            title="ازنو (Ctrl+Y)"
                        >
                            <FaRedo className="text-[11px]" />
                        </button>
                        <button
                            type="button"
                            onClick={selectedId ? handleDeleteSelected : handleClearCanvas}
                            disabled={isEmpty && !selectedId}
                            className={`p-1.5 rounded-lg border transition-colors disabled:opacity-35 ${
                                isDark ? 'bg-gray-800 border-gray-700 text-red-400 hover:bg-red-500/15' : 'bg-white border-gray-200 text-red-500 hover:bg-red-50'
                            }`}
                            title={selectedId ? 'حذف المان انتخاب‌شده (Delete)' : 'پاک کردن کل صفحه'}
                        >
                            <FaTrash className="text-[11px]" />
                        </button>
                        <button
                            type="button"
                            onClick={handleRequestClose}
                            className={`p-1.5 rounded-lg transition-colors ${
                                isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200'
                            }`}
                            title="بستن"
                        >
                            <FaTimes className="text-xs" />
                        </button>
                    </div>
                </div>

                {confirmDiscard && (
                    <div className={`px-3 sm:px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                        isDark ? 'bg-amber-950/50 border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}>
                        <span className="text-xs font-bold flex items-center gap-1.5">
                            <FaExclamationTriangle className="text-[11px] shrink-0" />
                            <span>طرح هنوز پیوست نشده است. بدون ذخیره بسته شود؟</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setConfirmDiscard(false)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                    isDark ? 'bg-gray-800 text-gray-200 hover:bg-gray-700' : 'bg-white border border-gray-300 text-gray-700'
                                }`}
                            >
                                ادامه طراحی
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setConfirmDiscard(false);
                                    onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-600 hover:bg-red-500 text-white"
                            >
                                بستن
                            </button>
                        </div>
                    </div>
                )}

                <div className={`px-2 sm:px-3 py-2 border-b flex items-center gap-2 overflow-x-auto notebook-scrollbar shrink-0 ${
                    isDark ? 'border-gray-800 bg-gray-900/80' : 'border-gray-100 bg-white'
                }`}>
                    <div className={`flex items-center gap-1 p-0.5 rounded-xl border shrink-0 ${
                        isDark ? 'bg-gray-800/80 border-gray-700' : 'bg-gray-100 border-gray-200'
                    }`}>
                        {TOOL_ITEMS.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => handleToolChange(item.key)}
                                title={item.label}
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all shrink-0 active:scale-95 ${
                                    tool === item.key
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : isDark
                                            ? 'text-gray-300 hover:bg-gray-700'
                                            : 'text-gray-700 hover:bg-white'
                                }`}
                            >
                                {item.render()}
                                <span className="hidden lg:inline">{item.label}</span>
                            </button>
                        ))}
                    </div>

                    <span className={`w-px h-5 shrink-0 ${isDark ? 'bg-gray-700' : 'bg-gray-200'}`} />

                    <div className="flex items-center gap-1 shrink-0">
                        {COLOR_SWATCHES.map((swatch) => {
                            const active = strokeColor.toLowerCase() === swatch.value.toLowerCase();
                            return (
                                <button
                                    key={swatch.value}
                                    type="button"
                                    onClick={() => setStrokeColor(swatch.value)}
                                    title={swatch.label}
                                    style={{ backgroundColor: swatch.value }}
                                    className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border shrink-0 transition-transform active:scale-90 ${
                                        active
                                            ? 'ring-2 ring-blue-500 ring-offset-1 scale-110'
                                            : 'opacity-85 hover:opacity-100'
                                    } ${isDark ? 'border-gray-600 ring-offset-gray-900' : 'border-gray-300 ring-offset-white'}`}
                                />
                            );
                        })}
                    </div>

                    <span className={`w-px h-5 shrink-0 ${isDark ? 'bg-gray-700' : 'bg-gray-200'}`} />

                    {tool === 'text' ? (
                        <div className={`flex items-center gap-0.5 p-0.5 rounded-lg border shrink-0 ${
                            isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-100 border-gray-200'
                        }`}>
                            {FONT_SIZES.map((f) => (
                                <button
                                    key={f.value}
                                    type="button"
                                    onClick={() => setFontSize(f.value)}
                                    className={`px-2 py-1 rounded-md text-[10px] font-black transition-colors ${
                                        fontSize === f.value
                                            ? 'bg-blue-600 text-white'
                                            : isDark
                                                ? 'text-gray-300 hover:bg-gray-700'
                                                : 'text-gray-600 hover:bg-white'
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className={`flex items-center gap-0.5 p-0.5 rounded-lg border shrink-0 ${
                            isDark ? 'bg-gray-800 border-gray-700' : 'bg-gray-100 border-gray-200'
                        }`}>
                            {STROKE_WIDTHS.map((w) => (
                                <button
                                    key={w.value}
                                    type="button"
                                    onClick={() => setStrokeWidth(w.value)}
                                    title={w.label}
                                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                        strokeWidth === w.value
                                            ? 'bg-blue-600 text-white'
                                            : isDark
                                                ? 'text-gray-300 hover:bg-gray-700'
                                                : 'text-gray-600 hover:bg-white'
                                    }`}
                                >
                                    <span
                                        className="rounded-full bg-current"
                                        style={{ width: `${w.value + 5}px`, height: `${w.value + 5}px` }}
                                    />
                                </button>
                            ))}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => setDashed((prev) => !prev)}
                        title="خط‌چین"
                        className={`p-1.5 rounded-lg border shrink-0 transition-colors ${
                            dashed
                                ? 'bg-blue-600/20 border-blue-500 text-blue-500'
                                : isDark
                                    ? 'bg-gray-800 border-gray-700 text-gray-400 hover:text-white'
                                    : 'bg-gray-100 border-gray-200 text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        <SvgIcon><line x1="3" y1="12" x2="8" y2="12" /><line x1="11" y1="12" x2="14" y2="12" /><line x1="17" y1="12" x2="21" y2="12" /></SvgIcon>
                    </button>

                    <button
                        type="button"
                        onClick={() => setFilled((prev) => !prev)}
                        title="پرکردن ملایم داخل شکل"
                        className={`p-1.5 rounded-lg border shrink-0 transition-colors ${
                            filled && canFillTool
                                ? 'bg-blue-600/20 border-blue-500 text-blue-500'
                                : filled
                                    ? 'bg-blue-600/15 border-blue-500/60 text-blue-400'
                                    : isDark
                                        ? 'bg-gray-800 border-gray-700 text-gray-400 hover:text-white'
                                        : 'bg-gray-100 border-gray-200 text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        <FaFillDrip className="text-[11px]" />
                    </button>

                    <span className={`w-px h-5 shrink-0 ${isDark ? 'bg-gray-700' : 'bg-gray-200'}`} />

                    <div className="flex items-center gap-1 shrink-0">
                        {Object.entries(BG_PRESETS).map(([key, info]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => handleBgChange(key)}
                                title={`پس‌زمینه ${info.label}`}
                                style={{ backgroundColor: info.swatch }}
                                className={`w-5 h-5 rounded-md border shrink-0 transition-transform ${
                                    bgMode === key ? 'ring-2 ring-blue-500 scale-105' : 'opacity-80 hover:opacity-100'
                                } ${isDark ? 'border-gray-600' : 'border-gray-300'}`}
                            />
                        ))}
                        <button
                            type="button"
                            onClick={handleCycleGrid}
                            title={`شبکه: ${gridMode === 'dots' ? 'نقطه‌ای' : gridMode === 'lines' ? 'شطرنجی' : 'بدون شبکه'}`}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 shrink-0 transition-colors ${
                                gridMode !== 'none'
                                    ? 'bg-blue-600/15 border-blue-500/50 text-blue-500'
                                    : isDark
                                        ? 'bg-gray-800 border-gray-700 text-gray-400'
                                        : 'bg-gray-100 border-gray-200 text-gray-600'
                            }`}
                        >
                            <FaBorderAll className="text-[10px]" />
                            <span className="hidden sm:inline">
                                {gridMode === 'dots' ? 'نقطه‌ای' : gridMode === 'lines' ? 'شطرنجی' : 'ساده'}
                            </span>
                        </button>
                    </div>
                </div>

                <div
                    ref={stageRef}
                    dir="ltr"
                    className={`flex-1 min-h-0 flex items-center justify-center overflow-hidden p-2 sm:p-3 select-none ${
                        isDark ? 'bg-gray-950' : 'bg-gray-200/70'
                    }`}
                >
                    <div
                        style={{
                            width: `${displaySize.w}px`,
                            height: `${displaySize.h}px`,
                            transform: 'translateZ(0)',
                            contain: 'strict',
                            willChange: 'transform'
                        }}
                        className="relative rounded-xl overflow-hidden shadow-2xl border border-gray-500/30 shrink-0"
                    >
                        <canvas
                            ref={staticCanvasRef}
                            className="block absolute inset-0 w-full h-full pointer-events-none"
                        />
                        <canvas
                            ref={activeCanvasRef}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerCancel}
                            onDoubleClick={handleCanvasDoubleClick}
                            className={`block absolute inset-0 w-full h-full touch-none ${canvasCursor}`}
                        />

                        {textDraft && (
                            <textarea
                                ref={textAreaRef}
                                value={textDraft.text}
                                onChange={(e) => setTextDraft((prev) => (prev ? { ...prev, text: e.target.value } : null))}
                                onKeyDown={handleTextKeyDown}
                                onBlur={commitTextDraft}
                                rows={Math.max(1, textDraft.text.split('\n').length)}
                                placeholder="متن..."
                                dir={draftIsRtl ? 'rtl' : 'ltr'}
                                style={{
                                    top: `${(textDraft.y / canvasPreset.h) * 100}%`,
                                    ...(draftIsRtl
                                        ? { right: `${((canvasPreset.w - textDraft.x) / canvasPreset.w) * 100}%` }
                                        : { left: `${(textDraft.x / canvasPreset.w) * 100}%` }),
                                    color: textDraft.color,
                                    fontSize: `${Math.max(12, (textDraft.fontSize * displaySize.w) / canvasPreset.w)}px`,
                                    lineHeight: 1.45,
                                    fontWeight: 600,
                                    minWidth: '96px',
                                    maxWidth: '65%',
                                    textAlign: draftIsRtl ? 'right' : 'left'
                                }}
                                className="absolute z-20 bg-blue-500/10 border border-dashed border-blue-500 rounded px-1.5 py-0.5 focus:outline-none resize-none overflow-hidden"
                            />
                        )}
                    </div>
                </div>

                <div className={`px-3 sm:px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                    isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-gray-50'
                }`}>
                    <span className={`hidden md:inline text-[10px] font-bold ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                        نکته: نگه داشتن Shift حین کشیدن، خط و شکل را صاف/مربع می‌کند. برای ویرایش متن روی آن دابل‌کلیک کنید.
                    </span>

                    <div className="flex items-center gap-1.5 sm:gap-2 mr-auto">
                        <button
                            type="button"
                            onClick={() => handleExportAction('download')}
                            disabled={isEmpty || isExporting}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                                isDark ? 'bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-100'
                            }`}
                            title="ذخیره روی دستگاه"
                        >
                            <FaDownload className="text-[11px]" />
                            <span className="hidden sm:inline">دانلود</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleExportAction('attach')}
                            disabled={isEmpty || isExporting}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                                isDark
                                    ? 'bg-gray-800 border-blue-500/40 text-blue-400 hover:bg-blue-500/15'
                                    : 'bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100'
                            }`}
                        >
                            {isExporting ? <FaSpinner className="animate-spin text-xs" /> : <FaPaperclip className="text-[11px]" />}
                            <span>پیوست به یادداشت</span>
                        </button>

                        {onSendDirect && (
                            <button
                                type="button"
                                onClick={() => handleExportAction('send')}
                                disabled={isEmpty || isExporting}
                                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                            >
                                {isExporting ? <FaSpinner className="animate-spin text-xs" /> : <FaPaperPlane className="text-[10px]" />}
                                <span>ارسال مستقیم</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default NoteSketchModal;