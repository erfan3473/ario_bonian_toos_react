import React, { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import {
  FaMapMarkedAlt,
  FaShieldAlt,
  FaRoute,
  FaEnvelopeOpenText,
  FaBalanceScale,
  FaSatelliteDish,
  FaCrosshairs,
  FaBroadcastTower,
  FaClock,
  FaTachometerAlt,
  FaSearchPlus,
  FaSearchMinus,
  FaCompressArrowsAlt,
  FaExpand,
  FaCompress,
  FaQuestionCircle,
  FaInfoCircle,
  FaTimes,
} from 'react-icons/fa';

const toPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const MODE_META = {
  ASSIGNED_PROJECT: {
    code: 'الگوی مکانی ۰۱',
    title: 'محوطه بسته پروژه شیفت',
    subtitle: 'حضور در محدوده پروژه ثبت‌شده و حریم ایمن محیط بسته مجاز است',
  },
  ALL_ACTIVE_PROJECTS: {
    code: 'الگوی مکانی ۰۲',
    title: 'شبکه چندپروژه‌ای و دفتر مرکزی',
    subtitle: 'حضور در تمامی پروژه‌های فعال شرکت و تردد بین آن‌ها مجاز است',
  },
  SELECTED_PROJECTS: {
    code: 'الگوی مکانی ۰۳',
    title: 'پروژه شیفت + پروژه‌های منتخب',
    subtitle: 'حضور در پروژه اصلی و پروژه‌های مجاز انتخاب‌شده معتبر است',
  },
  ROUTE_CORRIDOR: {
    code: 'الگوی مکانی ۰۴',
    title: 'کریدور مسیر تخصیص‌داده‌شده',
    subtitle: 'حرکت در طول مسیر خطی با حاشیه ایمن اطراف آن پایش می‌شود',
  },
  FREE_FIELD: {
    code: 'الگوی مکانی ۰۵',
    title: 'میدانی آزاد و برون‌شهری',
    subtitle: 'محدودیت مکانی وجود ندارد؛ سلامت مکان‌یاب و پیمایش ملاک است',
  },
  EXEMPT: {
    code: 'الگوی مکانی ۰۶',
    title: 'معاف از پایش مکانی',
    subtitle: 'فقط ساعت ورود و خروج ملاک است و جریمه مکانی اعمال نمی‌شود',
  },
};

const ZOOM_LEVELS = [1, 1.25, 1.5, 1.8, 2.2, 2.6, 3.0, 3.5];

const RadarViewport = ({
  data,
  meta,
  isDark,
  simScenario,
  setSimScenario,
  showScenarioSwitcher,
  showGuideDrawer,
  setShowGuideDrawer,
  activeHintKey,
  setActiveHintKey,
  activeHint,
  expandedMode,
  onToggleExpand,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef(null);
  const svgRef = useRef(null);
  const dragOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  const clampPan = useCallback((nextX, nextY, targetZoom) => {
    if (targetZoom <= 1) return { x: 0, y: 0 };
    const maxOffsetX = (640 * (targetZoom - 1)) / 2;
    const maxOffsetY = (280 * (targetZoom - 1)) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  }, []);

  const stepZoom = useCallback(
    (direction) => {
      setZoom((prev) => {
        let next = prev;
        if (direction > 0) {
          const higher = ZOOM_LEVELS.find((lvl) => lvl > prev + 0.01);
          next = higher ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
        } else {
          const lower = [...ZOOM_LEVELS].reverse().find((lvl) => lvl < prev - 0.01);
          next = lower ?? ZOOM_LEVELS[0];
        }
        setPan((p) => clampPan(p.x, p.y, next));
        return next;
      });
    },
    [clampPan]
  );

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [stepZoom]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, [data-no-drag="true"], [data-hotspot="true"]')) return;
    if (zoom <= 1) return;
    setIsDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging || zoom <= 1) return;
    const rect = svgRef.current?.getBoundingClientRect();
    const scaleX = rect && rect.width > 0 ? 640 / rect.width : 1;
    const scaleY = rect && rect.height > 0 ? 280 / rect.height : 1;
    const dx = (e.clientX - dragOriginRef.current.clientX) * scaleX;
    const dy = (e.clientY - dragOriginRef.current.clientY) * scaleY;
    setPan(clampPan(dragOriginRef.current.panX + dx, dragOriginRef.current.panY + dy, zoom));
  };

  const handlePointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleDoubleClick = (e) => {
    if (e.target.closest('button, [data-no-drag="true"], [data-hotspot="true"]')) return;
    setZoom((prev) => {
      const next = prev > 1.1 ? 1 : 1.8;
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const workerMotionPath = useMemo(() => {
    if (
      simScenario === 'COURIER' &&
      data.excuseLetter &&
      data.mode !== 'EXEMPT' &&
      data.mode !== 'FREE_FIELD'
    ) {
      return data.mode === 'ASSIGNED_PROJECT'
        ? 'M 315 140 Q 420 112, 520 76 Q 420 112, 315 140'
        : 'M 185 155 Q 370 95, 555 44 Q 370 95, 185 155';
    }
    if (simScenario === 'BOUNDARY' && data.mode !== 'EXEMPT' && data.mode !== 'FREE_FIELD') {
      return data.mode === 'ASSIGNED_PROJECT'
        ? 'M 202 140 C 202 68, 438 68, 438 140 C 438 212, 202 212, 202 140'
        : 'M 75 155 C 75 90, 275 90, 275 155 C 275 220, 75 220, 75 155';
    }
    if (data.mode === 'ALL_ACTIVE_PROJECTS' || data.mode === 'SELECTED_PROJECTS') {
      return 'M 185 155 C 250 135, 330 115, 435 96 C 460 96, 465 118, 435 122 C 330 142, 250 162, 185 155';
    }
    if (data.mode === 'ROUTE_CORRIDOR') {
      return 'M 95 198 Q 235 82, 365 158 T 545 92 T 365 158 Q 235 82, 95 198';
    }
    if (data.mode === 'FREE_FIELD') {
      return 'M 90 180 C 175 62, 345 58, 470 115 C 560 155, 495 220, 310 200 C 170 184, 120 212, 90 180';
    }
    if (data.mode === 'EXEMPT') {
      return 'M 290 140 L 350 140 L 320 118 Z';
    }
    return 'M 275 138 C 292 110, 345 110, 358 138 C 368 162, 334 176, 302 166 C 274 158, 266 150, 275 138';
  }, [data.mode, data.excuseLetter, simScenario]);

  const renderSvgHelpPin = (cx, cy, hintKey, colorHex) => {
    const isSelected = activeHintKey === hintKey;
    return (
      <g
        data-hotspot="true"
        onClick={(e) => {
          e.stopPropagation();
          setActiveHintKey(hintKey);
          setShowGuideDrawer(true);
        }}
        onMouseEnter={() => setActiveHintKey(hintKey)}
        className="cursor-pointer"
      >
        <circle
          cx={cx}
          cy={cy}
          r={isSelected ? 10.5 : 8.5}
          fill={isDark ? '#0f172a' : '#ffffff'}
          stroke={colorHex}
          strokeWidth={isSelected ? 2.2 : 1.5}
        />
        <text
          x={cx}
          y={cy + 3.5}
          textAnchor="middle"
          fill={colorHex}
          fontSize="10"
          fontWeight="bold"
        >
          ؟
        </text>
      </g>
    );
  };

  return (
    <div
      dir="rtl"
      className={`relative border rounded-[2px] overflow-hidden transition-colors ${
        isDark
          ? 'bg-tactical-canvas border-slate-400/25 text-slate-100'
          : 'bg-slate-50 border-slate-900/20 text-slate-900'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 z-10 ${
          isDark ? 'border-tactical-cyan' : 'border-brand-700'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 z-10 ${
          isDark ? 'border-tactical-cyan' : 'border-brand-700'
        }`}
      />

      <style>{`
        @keyframes tacPulseRing {
          0% { transform: scale(0.85); opacity: 0.8; }
          70% { transform: scale(2.1); opacity: 0; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes tacDashFlow {
          to { stroke-dashoffset: -36; }
        }
        @keyframes tacRadarSweep {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .tac-pulse-ring {
          transform-box: fill-box;
          transform-origin: center;
          animation: tacPulseRing 2s infinite ease-out;
        }
        .tac-dash-flow {
          animation: tacDashFlow 1.5s linear infinite;
        }
        .tac-radar-sweep {
          transform-origin: 320px 140px;
          animation: tacRadarSweep 9s linear infinite;
        }
      `}</style>

      <div
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
          isDark
            ? 'bg-tactical-surface2 border-slate-400/20'
            : 'bg-white border-slate-900/15'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 border rounded-[2px] flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-tactical-canvas border-tactical-cyan/45 text-tactical-cyan'
                : 'bg-brand-50 border-brand-700/35 text-brand-700'
            }`}
          >
            <FaCrosshairs className="text-sm" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] font-black px-2 py-0.5 border rounded-[2px] ${
                  isDark
                    ? 'bg-tactical-cyan/10 border-tactical-cyan/35 text-tactical-cyan'
                    : 'bg-brand-50 border-brand-600/30 text-brand-700'
                }`}
              >
                {meta.code}
              </span>
              <h4 className="text-xs sm:text-sm font-black truncate">{meta.title}</h4>
            </div>
            <p className={`text-[11px] mt-0.5 truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showScenarioSwitcher && (
            <div
              className={`inline-flex p-0.5 border rounded-[2px] text-[10px] font-bold ${
                isDark
                  ? 'bg-tactical-canvas border-slate-400/20'
                  : 'bg-slate-100 border-slate-900/15'
              }`}
            >
              {[
                { id: 'NORMAL', label: 'تردد عادی' },
                { id: 'BOUNDARY', label: 'تست مرز ورود و خروج' },
                ...(data.excuseLetter ? [{ id: 'COURIER', label: 'شبیه‌ساز پیک نامه' }] : []),
              ].map((sc) => {
                const active = simScenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSimScenario(sc.id)}
                    className={`px-2 py-1 rounded-[2px] transition-colors ${
                      active
                        ? isDark
                          ? 'bg-tactical-cyan text-slate-950 font-black'
                          : 'bg-brand-700 text-white font-black'
                        : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGuideDrawer((prev) => !prev)}
            className={`h-7 px-2.5 border rounded-[2px] text-[10px] font-black inline-flex items-center gap-1.5 transition-colors ${
              showGuideDrawer
                ? isDark
                  ? 'bg-tactical-amber/15 border-tactical-amber/50 text-tactical-amber'
                  : 'bg-amber-50 border-amber-400 text-amber-800'
                : isDark
                ? 'bg-tactical-canvas border-slate-400/20 text-slate-300 hover:text-tactical-amber'
                : 'bg-white border-slate-900/15 text-slate-700'
            }`}
          >
            <FaQuestionCircle />
            <span>راهنمای فارسی</span>
          </button>

          {expandedMode && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`h-7 px-2.5 border rounded-[2px] text-[10px] font-black inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-tactical-danger/15 border-tactical-danger/45 text-tactical-danger'
                  : 'bg-red-50 border-red-300 text-red-700'
              }`}
            >
              <FaTimes />
              <span>بستن نمای تمام‌صفحه</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12">
        <div className="xl:col-span-7 p-3 sm:p-4 flex flex-col justify-between gap-2.5">
          <div
            className={`relative border rounded-[2px] overflow-hidden ${
              isDark
                ? 'bg-[#070d17] border-slate-400/20'
                : 'bg-white border-slate-900/15'
            }`}
          >
            <div
              data-no-drag="true"
              className={`px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold ${
                isDark
                  ? 'bg-tactical-surface2/95 border-slate-400/15 text-slate-300'
                  : 'bg-slate-100/90 border-slate-900/10 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>رادار پایش زنده</span>
                <span
                  className={`px-1.5 py-0.5 border rounded-[2px] tabular-nums ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/20 text-tactical-cyan'
                      : 'bg-white border-slate-900/15 text-brand-700'
                  }`}
                >
                  بزرگ‌نمایی: {toPersianDigits(Math.round(zoom * 100))}٪
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepZoom(1)}
                  disabled={zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
                  title="بزرگ‌نمایی نقشه"
                  className={`h-7 px-2 border rounded-[2px] inline-flex items-center gap-1 text-xs font-bold transition-colors disabled:opacity-40 ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/25 text-tactical-cyan'
                      : 'bg-white hover:bg-slate-100 border-slate-900/20 text-brand-700'
                  }`}
                >
                  <FaSearchPlus />
                </button>

                <button
                  type="button"
                  onClick={() => stepZoom(-1)}
                  disabled={zoom <= ZOOM_LEVELS[0]}
                  title="کوچک‌نمایی نقشه"
                  className={`h-7 px-2 border rounded-[2px] inline-flex items-center gap-1 text-xs font-bold transition-colors disabled:opacity-40 ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/25 text-slate-200'
                      : 'bg-white hover:bg-slate-100 border-slate-900/20 text-slate-700'
                  }`}
                >
                  <FaSearchMinus />
                </button>

                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={handleResetView}
                    title="بازنشانی نمای ۱۰۰٪"
                    className={`h-7 px-2 border rounded-[2px] inline-flex items-center gap-1 text-[10px] font-black transition-colors ${
                      isDark
                        ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/25 text-amber-300'
                        : 'bg-white hover:bg-slate-100 border-slate-900/20 text-amber-700'
                    }`}
                  >
                    <FaCompressArrowsAlt />
                    <span>بازنشانی</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleExpand}
                  title={expandedMode ? 'خروج از تمام‌صفحه' : 'نمایش تمام‌صفحه'}
                  className={`h-7 px-2.5 border rounded-[2px] inline-flex items-center gap-1 text-[10px] font-black transition-colors ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/25 text-emerald-300'
                      : 'bg-white hover:bg-slate-100 border-slate-900/20 text-emerald-700'
                  }`}
                >
                  {expandedMode ? <FaCompress /> : <FaExpand />}
                  <span className="hidden sm:inline">
                    {expandedMode ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
                  </span>
                </button>
              </div>
            </div>

            <div
              ref={viewportRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onDoubleClick={handleDoubleClick}
              className={`relative overflow-hidden touch-none ${
                zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
              }`}
            >
              <svg
                ref={svgRef}
                viewBox="0 0 640 280"
                className={`w-full h-auto select-none block ${
                  expandedMode ? 'max-h-[54vh]' : 'max-h-[290px]'
                }`}
                role="img"
                aria-label="شماتیک راداری قوانین مکانی"
              >
                <defs>
                  <pattern id="tacRadarGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke={isDark ? 'rgba(56,189,248,0.07)' : 'rgba(15,23,42,0.06)'}
                      strokeWidth="1"
                    />
                  </pattern>
                  <linearGradient id="tacSweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(16,185,129,0.16)" />
                    <stop offset="100%" stopColor="rgba(16,185,129,0)" />
                  </linearGradient>
                </defs>

                <g
                  transform={`translate(${320 + pan.x} ${140 + pan.y}) scale(${zoom}) translate(-320 -140)`}
                >
                  <rect x="-320" y="-140" width="1280" height="560" fill="url(#tacRadarGrid)" />
                  <line
                    x1="320"
                    y1="-140"
                    x2="320"
                    y2="420"
                    stroke={isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.08)'}
                    strokeDasharray="3 3"
                  />
                  <line
                    x1="-320"
                    y1="140"
                    x2="960"
                    y2="140"
                    stroke={isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.08)'}
                    strokeDasharray="3 3"
                  />

                  {data.mode !== 'EXEMPT' && (
                    <g className="tac-radar-sweep">
                      <path
                        d="M 320 140 L 455 75 A 150 150 0 0 1 465 140 Z"
                        fill="url(#tacSweepGrad)"
                      />
                    </g>
                  )}

                  {data.mode === 'EXEMPT' ? (
                    <g>
                      <circle
                        cx="320"
                        cy="140"
                        r="76"
                        fill={isDark ? 'rgba(56,189,248,0.08)' : 'rgba(2,132,199,0.08)'}
                        stroke={isDark ? '#38bdf8' : '#0284c7'}
                        strokeWidth="1.5"
                        strokeDasharray="6 4"
                      />
                      <circle
                        cx="320"
                        cy="140"
                        r="94"
                        fill="none"
                        stroke={isDark ? 'rgba(56,189,248,0.25)' : 'rgba(2,132,199,0.25)'}
                        strokeWidth="1"
                      />
                      <text
                        x="320"
                        y="134"
                        textAnchor="middle"
                        fill={isDark ? '#e2e8f0' : '#0f172a'}
                        fontSize="13"
                        fontWeight="bold"
                      >
                        معاف از کنترل محدوده جغرافیایی
                      </text>
                      <text
                        x="320"
                        y="156"
                        textAnchor="middle"
                        fill={isDark ? '#38bdf8' : '#0369a1'}
                        fontSize="10"
                        fontWeight="bold"
                      >
                        امتیاز انطباق مکانی همواره ۱۰۰٪ ثبت می‌شود
                      </text>
                      {renderSvgHelpPin(402, 92, 'CORE_ZONE', '#38bdf8')}
                    </g>
                  ) : data.mode === 'FREE_FIELD' ? (
                    <g>
                      <path
                        d="M 90 180 C 175 62, 345 58, 470 115 C 560 155, 495 220, 310 200 C 170 184, 120 212, 90 180"
                        fill="none"
                        stroke={isDark ? 'rgba(56,189,248,0.2)' : 'rgba(2,132,199,0.2)'}
                        strokeWidth="24"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 90 180 C 175 62, 345 58, 470 115 C 560 155, 495 220, 310 200 C 170 184, 120 212, 90 180"
                        fill="none"
                        stroke={isDark ? '#38bdf8' : '#0284c7'}
                        strokeWidth="2"
                        strokeDasharray="6 6"
                        className="tac-dash-flow"
                      />
                      <polygon
                        points="68,166 112,158 120,196 74,200"
                        fill={isDark ? 'rgba(16,185,129,0.22)' : 'rgba(16,185,129,0.18)'}
                        stroke="#10b981"
                        strokeWidth="1.5"
                      />
                      <text x="94" y="218" textAnchor="middle" fill="#10b981" fontSize="9.5" fontWeight="bold">
                        مبدأ / دفتر
                      </text>

                      <circle cx="295" cy="70" r="6" fill="#38bdf8" />
                      <text x="295" y="54" textAnchor="middle" fill={isDark ? '#bae6fd' : '#0369a1'} fontSize="9.5" fontWeight="bold">
                        بازار / تأمین‌کننده
                      </text>

                      <circle cx="512" cy="148" r="6" fill="#38bdf8" />
                      <text x="530" y="151" textAnchor="start" fill={isDark ? '#bae6fd' : '#0369a1'} fontSize="9.5" fontWeight="bold">
                        مسیر برون‌شهری
                      </text>

                      <text x="320" y="250" textAnchor="middle" fill={isDark ? '#94a3b8' : '#475569'} fontSize="10" fontWeight="bold">
                        تردد آزاد شهری و جاده‌ای • سقف خاموشی مکان‌یاب: {toPersianDigits(data.maxGpsPct)}٪
                        {data.maxSpeed ? ` • سقف سرعت: ${toPersianDigits(data.maxSpeed)} کیلومتر بر ساعت` : ''}
                      </text>
                      {renderSvgHelpPin(330, 56, 'CORE_ZONE', '#38bdf8')}
                      {renderSvgHelpPin(122, 156, 'GPS_METRIC', '#10b981')}
                    </g>
                  ) : data.mode === 'ROUTE_CORRIDOR' ? (
                    <g>
                      <path
                        d="M 95 198 Q 235 82, 365 158 T 545 92"
                        fill="none"
                        stroke={isDark ? 'rgba(16,185,129,0.2)' : 'rgba(16,185,129,0.18)'}
                        strokeWidth="36"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 95 198 Q 235 82, 365 158 T 545 92"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2.5"
                        strokeDasharray="6 6"
                        className="tac-dash-flow"
                      />
                      <circle cx="95" cy="198" r="7" fill="#10b981" />
                      <text x="95" y="220" textAnchor="middle" fill="#10b981" fontSize="9.5" fontWeight="bold">
                        نقطه شروع مسیر
                      </text>
                      <circle cx="545" cy="92" r="7" fill="#10b981" />
                      <text x="545" y="75" textAnchor="middle" fill="#10b981" fontSize="9.5" fontWeight="bold">
                        انتهای مسیر
                      </text>
                      <text x="320" y="248" textAnchor="middle" fill={isDark ? '#cbd5e1' : '#334155'} fontSize="10" fontWeight="bold">
                        حاشیه ایمن اطراف کریدور مسیر: {toPersianDigits(data.routeBuf)} متر
                      </text>
                      {renderSvgHelpPin(365, 134, 'CORE_ZONE', '#10b981')}
                    </g>
                  ) : (
                    <g>
                      {data.maxRadius !== null && (
                        <>
                          <circle
                            cx={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                            cy={data.mode === 'ASSIGNED_PROJECT' ? 140 : 155}
                            r="118"
                            fill="none"
                            stroke="rgba(239,68,68,0.55)"
                            strokeWidth="1.2"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                            y="17"
                            textAnchor="middle"
                            fill="#f87171"
                            fontSize="9"
                            fontWeight="bold"
                          >
                            سقف شعاع دوری مجاز: {toPersianDigits(data.maxRadius)} متر
                          </text>
                          {renderSvgHelpPin(
                            data.mode === 'ASSIGNED_PROJECT' ? 412 : 265,
                            64,
                            'MAX_RADIUS',
                            '#f87171'
                          )}
                        </>
                      )}

                      <ellipse
                        cx={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                        cy={data.mode === 'ASSIGNED_PROJECT' ? 140 : 155}
                        rx="118"
                        ry="84"
                        fill={isDark ? 'rgba(245,158,11,0.06)' : 'rgba(245,158,11,0.07)'}
                        stroke={data.requireIn || data.requireOut ? '#f59e0b' : 'rgba(148,163,184,0.35)'}
                        strokeWidth="1.4"
                        strokeDasharray="5 4"
                      />
                      <text
                        x={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                        y={data.mode === 'ASSIGNED_PROJECT' ? 238 : 252}
                        textAnchor="middle"
                        fill={isDark ? '#fbbf24' : '#b45309'}
                        fontSize="9.5"
                        fontWeight="bold"
                      >
                        حاشیه ورود و خروج: {toPersianDigits(data.totalClockRadius)} متر ({toPersianDigits(data.clockTol)} + {toPersianDigits(data.indoorBuf)})
                      </text>
                      {renderSvgHelpPin(
                        data.mode === 'ASSIGNED_PROJECT' ? 212 : 68,
                        175,
                        'CLOCK_MARGIN',
                        '#fbbf24'
                      )}

                      <ellipse
                        cx={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                        cy={data.mode === 'ASSIGNED_PROJECT' ? 140 : 155}
                        rx="84"
                        ry="58"
                        fill={isDark ? 'rgba(56,189,248,0.08)' : 'rgba(2,132,199,0.08)'}
                        stroke={isDark ? '#38bdf8' : '#0284c7'}
                        strokeWidth="1.3"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={data.mode === 'ASSIGNED_PROJECT' ? 320 : 175}
                        y={data.mode === 'ASSIGNED_PROJECT' ? 74 : 90}
                        textAnchor="middle"
                        fill={isDark ? '#7dd3fc' : '#0369a1'}
                        fontSize="9"
                        fontWeight="bold"
                      >
                        حریم ایمن محیط بسته: {toPersianDigits(data.indoorBuf)} متر
                      </text>
                      {renderSvgHelpPin(
                        data.mode === 'ASSIGNED_PROJECT' ? 246 : 102,
                        112,
                        'INDOOR_BUFFER',
                        '#38bdf8'
                      )}

                      {data.mode === 'ASSIGNED_PROJECT' ? (
                        <g>
                          <polygon
                            points="272,116 362,110 378,152 342,178 270,168"
                            fill={isDark ? 'rgba(16,185,129,0.24)' : 'rgba(16,185,129,0.2)'}
                            stroke="#10b981"
                            strokeWidth="2"
                          />
                          <text x="322" y="140" textAnchor="middle" fill="#10b981" fontSize="10.5" fontWeight="bold">
                            پروژه شیفت
                          </text>
                          <text x="322" y="155" textAnchor="middle" fill={isDark ? '#a7f3d0' : '#065f46'} fontSize="8.5" fontWeight="bold">
                            حداقل {toPersianDigits(data.minZone)}٪
                          </text>
                          {renderSvgHelpPin(364, 108, 'CORE_ZONE', '#10b981')}
                        </g>
                      ) : (
                        <g>
                          <polygon
                            points="135,132 212,126 224,168 190,188 132,178"
                            fill={isDark ? 'rgba(16,185,129,0.24)' : 'rgba(16,185,129,0.2)'}
                            stroke="#10b981"
                            strokeWidth="2"
                          />
                          <text x="178" y="160" textAnchor="middle" fill="#10b981" fontSize="10" fontWeight="bold">
                            پروژه مبدأ
                          </text>
                          {renderSvgHelpPin(212, 126, 'CORE_ZONE', '#10b981')}

                          <path
                            d="M 224 148 C 285 132, 340 115, 398 102"
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="2.2"
                            strokeDasharray="5 5"
                            className="tac-dash-flow"
                          />
                          <rect
                            x="266"
                            y="102"
                            width="98"
                            height="19"
                            rx="2"
                            fill={isDark ? '#0f172a' : '#ffffff'}
                            stroke="#38bdf8"
                            strokeWidth="1"
                          />
                          <text x="315" y="115" textAnchor="middle" fill="#38bdf8" fontSize="8.5" fontWeight="bold">
                            فرجه تردد: {toPersianDigits(data.transitMin)} د
                          </text>

                          <polygon
                            points="398,78 482,72 496,116 458,134 396,124"
                            fill={isDark ? 'rgba(56,189,248,0.2)' : 'rgba(2,132,199,0.16)'}
                            stroke="#38bdf8"
                            strokeWidth="2"
                          />
                          <text x="446" y="102" textAnchor="middle" fill={isDark ? '#7dd3fc' : '#0369a1'} fontSize="9.5" fontWeight="bold">
                            {data.mode === 'ALL_ACTIVE_PROJECTS' ? 'سایر پروژه‌ها / دفتر' : 'پروژه‌های مجاز'}
                          </text>
                        </g>
                      )}

                      {data.excuseLetter && (
                        <g>
                          <path
                            d={
                              data.mode === 'ASSIGNED_PROJECT'
                                ? 'M 378 140 Q 452 112, 518 78'
                                : 'M 482 72 Q 525 56, 562 44'
                            }
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="1.6"
                            strokeDasharray="4 4"
                            className="tac-dash-flow"
                          />
                          <circle
                            cx={data.mode === 'ASSIGNED_PROJECT' ? 524 : 568}
                            cy={data.mode === 'ASSIGNED_PROJECT' ? 75 : 42}
                            r="7"
                            fill="#38bdf8"
                          />
                          <text
                            x={data.mode === 'ASSIGNED_PROJECT' ? 524 : 562}
                            y={data.mode === 'ASSIGNED_PROJECT' ? 96 : 62}
                            textAnchor="middle"
                            fill={isDark ? '#7dd3fc' : '#0369a1'}
                            fontSize="8.5"
                            fontWeight="bold"
                          >
                            توجیه پیک دبیرخانه
                          </text>
                          {renderSvgHelpPin(
                            data.mode === 'ASSIGNED_PROJECT' ? 544 : 586,
                            data.mode === 'ASSIGNED_PROJECT' ? 68 : 36,
                            'COURIER_EXCUSE',
                            '#38bdf8'
                          )}
                        </g>
                      )}

                      {data.excuseOfficeReq && data.mode === 'ASSIGNED_PROJECT' && (
                        <g>
                          <path
                            d="M 270 148 Q 175 122, 110 86"
                            fill="none"
                            stroke="#a78bfa"
                            strokeWidth="1.6"
                            strokeDasharray="4 4"
                            className="tac-dash-flow"
                          />
                          <rect
                            x="56"
                            y="62"
                            width="88"
                            height="30"
                            rx="2"
                            fill={isDark ? 'rgba(167,139,250,0.16)' : 'rgba(124,58,237,0.12)'}
                            stroke="#a78bfa"
                            strokeWidth="1.3"
                          />
                          <text x="100" y="80" textAnchor="middle" fill={isDark ? '#c4b5fd' : '#6d28d9'} fontSize="8.5" fontWeight="bold">
                            {data.centralOfficeName}
                          </text>
                          {renderSvgHelpPin(56, 62, 'OFFICE_EXCUSE', '#a78bfa')}
                        </g>
                      )}
                    </g>
                  )}

                  <g
                    data-hotspot="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveHintKey('WORKER_BEACON');
                      setShowGuideDrawer(true);
                    }}
                    className="cursor-pointer"
                  >
                    <circle r="11" fill="rgba(16,185,129,0.35)" className="tac-pulse-ring">
                      <animateMotion dur="7s" repeatCount="indefinite" path={workerMotionPath} />
                    </circle>
                    <circle r="5.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.5">
                      <animateMotion dur="7s" repeatCount="indefinite" path={workerMotionPath} />
                    </circle>
                  </g>
                </g>
              </svg>

              <div
                className={`px-3 py-1.5 border-t text-[10px] font-bold flex items-center justify-between gap-2 ${
                  isDark
                    ? 'bg-tactical-surface2/70 border-slate-400/15 text-slate-400'
                    : 'bg-slate-50 border-slate-900/10 text-slate-600'
                }`}
              >
                <span>
                  {zoom > 1
                    ? 'برای جابه‌جایی روی نقشه بکشید • برای توضیحات روی «؟» کلیک کنید'
                    : 'با دکمه‌های + و - یا چرخ ماوس بزرگ‌نمایی کنید • روی «؟» کلیک کنید'}
                </span>
                <span className="tabular-nums">
                  حریم محیط بسته: {toPersianDigits(data.indoorBuf)} متر | حاشیه ورود/خروج:{' '}
                  {toPersianDigits(data.totalClockRadius)} متر
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'CORE_ZONE', label: 'محدوده اصلی', dot: 'bg-emerald-400' },
              { key: 'INDOOR_BUFFER', label: 'حریم محیط بسته', dot: 'bg-sky-400' },
              { key: 'CLOCK_MARGIN', label: 'حاشیه ورود و خروج', dot: 'bg-amber-400' },
              { key: 'WORKER_BEACON', label: 'نقطه متحرک نیرو', dot: 'bg-emerald-300' },
              ...(data.excuseLetter
                ? [{ key: 'COURIER_EXCUSE', label: 'پیک دبیرخانه', dot: 'bg-sky-300' }]
                : []),
              ...(data.excuseOfficeReq
                ? [{ key: 'OFFICE_EXCUSE', label: 'دفتر مرکزی', dot: 'bg-purple-400' }]
                : []),
            ].map((item) => {
              const selected = activeHintKey === item.key && showGuideDrawer;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveHintKey(item.key);
                    setShowGuideDrawer(true);
                  }}
                  className={`px-2 py-1 border rounded-[2px] text-[10px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                    selected
                      ? isDark
                        ? 'bg-tactical-cyan/15 border-tactical-cyan/55 text-tactical-cyan'
                        : 'bg-brand-50 border-brand-700/45 text-brand-700'
                      : isDark
                      ? 'bg-tactical-surface2 border-slate-400/20 text-slate-300 hover:border-slate-400/45'
                      : 'bg-white border-slate-900/15 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                  <span>{item.label}</span>
                  <FaQuestionCircle className="opacity-65 text-[10px]" />
                </button>
              );
            })}
          </div>

          {showGuideDrawer && activeHint && (
            <div
              className={`p-3 border-r-4 border rounded-[2px] flex items-start justify-between gap-3 ${
                isDark
                  ? 'bg-tactical-surface2/95 border-slate-400/20 border-r-tactical-cyan text-slate-200'
                  : 'bg-white border-slate-900/15 border-r-brand-700 text-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <FaInfoCircle
                  className={`text-sm shrink-0 mt-0.5 ${
                    isDark ? 'text-tactical-cyan' : 'text-brand-700'
                  }`}
                />
                <div className="space-y-1">
                  <div className="text-xs font-black">{activeHint.title}</div>
                  <p
                    className={`text-[11px] leading-relaxed ${
                      isDark ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {activeHint.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideDrawer(false)}
                title="بستن راهنما"
                className="p-1 opacity-60 hover:opacity-100 shrink-0"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
          )}
        </div>

        <div
          className={`xl:col-span-5 p-4 border-t xl:border-t-0 xl:border-r flex flex-col justify-between gap-3.5 ${
            isDark
              ? 'border-slate-400/20 bg-tactical-surface1/80'
              : 'border-slate-900/15 bg-white'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black">
              <button
                type="button"
                onClick={() => {
                  setActiveHintKey('SCORE_BAR');
                  setShowGuideDrawer(true);
                }}
                className="flex items-center gap-1.5 hover:opacity-85"
              >
                <FaBalanceScale className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                <span>آستانه‌های امتیازدهی کارنامه</span>
                <FaQuestionCircle className="text-xs opacity-70" />
              </button>
              <span
                dir="ltr"
                className={`text-[10px] tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
              >
                {toPersianDigits(0)} ── {toPersianDigits(data.yellowMin)} ──{' '}
                {toPersianDigits(data.greenMin)} ── {toPersianDigits(100)}
              </span>
            </div>

            <div className="h-3.5 w-full rounded-[2px] overflow-hidden flex border border-slate-500/30">
              <div
                style={{ width: `${data.yellowMin}%` }}
                className="bg-red-500/85 h-full transition-all duration-300"
                title={`زیر ${toPersianDigits(data.yellowMin)}٪: مغایرت مکانی`}
              />
              <div
                style={{ width: `${Math.max(0, data.greenMin - data.yellowMin)}%` }}
                className="bg-amber-400/90 h-full transition-all duration-300"
                title={`${toPersianDigits(data.yellowMin)}٪ تا ${toPersianDigits(data.greenMin)}٪: نیازمند بررسی`}
              />
              <div
                style={{ width: `${Math.max(0, 100 - data.greenMin)}%` }}
                className="bg-emerald-500/90 h-full transition-all duration-300"
                title={`بالای ${toPersianDigits(data.greenMin)}٪: منطبق با قانون`}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold text-center tabular-nums">
              <div className="px-1.5 py-1 rounded-[2px] bg-red-500/10 border border-red-500/30 text-red-400">
                مغایرت: ۰ تا {toPersianDigits(Math.max(0, data.yellowMin - 1))}٪
              </div>
              <div className="px-1.5 py-1 rounded-[2px] bg-amber-500/10 border border-amber-500/30 text-amber-400">
                بررسی: {toPersianDigits(data.yellowMin)} تا{' '}
                {toPersianDigits(Math.max(data.yellowMin, data.greenMin - 1))}٪
              </div>
              <div className="px-1.5 py-1 rounded-[2px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                منطبق: {toPersianDigits(data.greenMin)} تا ۱۰۰٪
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-[10px]">
            {[
              {
                hintKey: 'CONTINUITY_METRIC',
                icon: <FaClock className="text-[10px]" />,
                title: 'خروج پیوسته / روزانه',
                value: `${toPersianDigits(data.maxSingleOut)} / ${toPersianDigits(data.maxTotalOut)} دقیقه`,
              },
              {
                hintKey: 'GPS_METRIC',
                icon: <FaBroadcastTower className="text-[10px]" />,
                title: 'سقف خاموشی مکان‌یاب',
                value: `${toPersianDigits(data.maxGpsPct)}٪ (${toPersianDigits(data.maxGpsMin)} دقیقه)`,
              },
              {
                hintKey: 'CLOCK_METRIC',
                icon: <FaMapMarkedAlt className="text-[10px]" />,
                title: 'کنترل ورود و خروج',
                value:
                  data.requireIn || data.requireOut
                    ? `${data.requireIn ? 'ورود' : ''}${data.requireIn && data.requireOut ? ' و ' : ''}${data.requireOut ? 'خروج' : ''} (${toPersianDigits(data.totalClockRadius)} متر)`
                    : 'آزاد',
              },
              {
                hintKey: 'MOBILITY_METRIC',
                icon: <FaTachometerAlt className="text-[10px]" />,
                title: 'پیمایش روزانه',
                value:
                  data.minKm !== null || data.maxKm !== null
                    ? `${data.minKm !== null ? `حداقل ${toPersianDigits(data.minKm)} کیلومتر` : ''} ${data.maxKm !== null ? `حداکثر ${toPersianDigits(data.maxKm)} کیلومتر` : ''}`.trim()
                    : 'بدون محدودیت',
              },
            ].map((card) => {
              const isCardSelected = activeHintKey === card.hintKey && showGuideDrawer;
              return (
                <button
                  key={card.hintKey}
                  type="button"
                  onClick={() => {
                    setActiveHintKey(card.hintKey);
                    setShowGuideDrawer(true);
                  }}
                  className={`p-2.5 border rounded-[2px] text-right transition-colors ${
                    isCardSelected
                      ? isDark
                        ? 'bg-tactical-cyan/10 border-tactical-cyan/50'
                        : 'bg-brand-50 border-brand-700/45'
                      : isDark
                      ? 'bg-tactical-canvas border-slate-400/15 hover:border-slate-400/40'
                      : 'bg-slate-50 border-slate-900/10 hover:border-slate-900/30'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between gap-1 mb-1 ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      {card.icon}
                      <span>{card.title}</span>
                    </span>
                    <FaQuestionCircle
                      className={`text-[11px] ${
                        isDark ? 'text-tactical-cyan/80' : 'text-brand-700/80'
                      }`}
                    />
                  </div>
                  <strong className="font-black text-xs tabular-nums block">{card.value}</strong>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
            {data.excuseLetter && (
              <button
                type="button"
                onClick={() => {
                  setActiveHintKey('COURIER_EXCUSE');
                  setShowGuideDrawer(true);
                }}
                className={`px-2 py-0.5 border rounded-[2px] inline-flex items-center gap-1 ${
                  isDark
                    ? 'bg-tactical-emerald/10 border-tactical-emerald/35 text-tactical-emerald'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                }`}
              >
                <FaEnvelopeOpenText />
                <span>توجیه پیک نامه</span>
                <FaQuestionCircle className="opacity-75" />
              </button>
            )}
            {data.excuseOtherProj && (
              <span
                className={`px-2 py-0.5 border rounded-[2px] inline-flex items-center gap-1 ${
                  isDark
                    ? 'bg-tactical-cyan/10 border-tactical-cyan/35 text-tactical-cyan'
                    : 'bg-sky-50 border-sky-300 text-sky-800'
                }`}
              >
                <FaRoute />
                <span>سایر پروژه‌ها</span>
              </span>
            )}
            {data.useDynamicBuffer && (
              <span
                className={`px-2 py-0.5 border rounded-[2px] inline-flex items-center gap-1 ${
                  isDark
                    ? 'bg-sky-500/10 border-sky-400/35 text-sky-300'
                    : 'bg-sky-50 border-sky-300 text-sky-800'
                }`}
              >
                <FaSatelliteDish />
                <span>حریم خطای پویا</span>
              </span>
            )}
            {data.mode === 'EXEMPT' && (
              <span
                className={`px-2 py-0.5 border rounded-[2px] inline-flex items-center gap-1 ${
                  isDark
                    ? 'bg-slate-500/15 border-slate-400/30 text-slate-300'
                    : 'bg-slate-100 border-slate-300 text-slate-700'
                }`}
              >
                <FaShieldAlt />
                <span>معافیت کامل</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const PolicySpatialVisualizer = ({
  policy,
  isDark = true,
  projectsDropdown = [],
}) => {
  const [simScenario, setSimScenario] = useState('NORMAL');
  const [isExpanded, setIsExpanded] = useState(false);
  const [showGuideDrawer, setShowGuideDrawer] = useState(true);
  const [activeHintKey, setActiveHintKey] = useState('CORE_ZONE');

  const data = useMemo(() => {
    const p = policy || {};
    const mode = p.geofence_mode || 'ASSIGNED_PROJECT';
    const indoorBuf = Number(p.accuracy_buffer_meters) || 0;
    const clockTol = Number(p.checkin_checkout_tolerance_meters) || 0;
    const totalClockRadius = indoorBuf + clockTol;
    const routeBuf = Number(p.route_buffer_meters) || 50;
    const transitMin = Number(p.transit_grace_minutes) || 0;
    const minZone = Number(p.min_valid_zone_percent) || 0;
    const maxSingleOut = Number(p.max_single_outside_minutes) || 0;
    const maxTotalOut = Number(p.max_total_outside_minutes) || 0;
    const maxGpsPct = Number(p.max_gps_off_percent) || 0;
    const maxGpsMin = Number(p.max_single_gps_off_minutes) || 0;
    const greenMin = Math.min(100, Math.max(0, Number(p.compliant_min_score ?? 85)));
    const yellowMin = Math.min(greenMin, Math.max(0, Number(p.warning_min_score ?? 60)));

    const centralOfficeObj = projectsDropdown.find(
      (item) => String(item.id) === String(p.central_office_project)
    );
    const centralOfficeName =
      p.central_office_project_name || centralOfficeObj?.name || 'دفتر مرکزی';

    const hasNumeric = (val) =>
      val !== '' && val !== null && val !== undefined && !Number.isNaN(Number(val));

    return {
      mode,
      indoorBuf,
      clockTol,
      totalClockRadius,
      routeBuf,
      transitMin,
      minZone,
      maxSingleOut,
      maxTotalOut,
      maxGpsPct,
      maxGpsMin,
      greenMin,
      yellowMin,
      requireIn: Boolean(p.require_checkin_inside),
      requireOut: Boolean(p.require_checkout_inside),
      useDynamicBuffer: Boolean(p.use_dynamic_accuracy_buffer),
      minKm: hasNumeric(p.min_daily_distance_km) ? Number(p.min_daily_distance_km) : null,
      maxKm: hasNumeric(p.max_daily_distance_km) ? Number(p.max_daily_distance_km) : null,
      maxRadius: hasNumeric(p.max_distance_from_project_meters)
        ? Number(p.max_distance_from_project_meters)
        : null,
      maxStop: hasNumeric(p.max_stationary_minutes) ? Number(p.max_stationary_minutes) : null,
      maxSpeed: hasNumeric(p.max_allowed_speed_kmh) ? Number(p.max_allowed_speed_kmh) : null,
      excuseLetter: Boolean(p.excuse_outgoing_letter_delivery),
      excuseOtherProj: Boolean(p.excuse_other_company_projects),
      excuseOfficeReq: Boolean(p.excuse_central_office_for_requests),
      centralOfficeName,
    };
  }, [policy, projectsDropdown]);

  const hintsCatalog = useMemo(
    () => ({
      CORE_ZONE: {
        title: 'هسته محدوده اصلی (پلیگون سبز)',
        description:
          data.mode === 'FREE_FIELD'
            ? 'در حالت میدانی آزاد، کل مسیر تردد شهری و جاده‌ای نیرو مجاز محسوب می‌شود و خروج از محدوده پروژه جریمه‌ای ندارد.'
            : data.mode === 'EXEMPT'
            ? 'این سمت از کنترل مکانی معاف است و سیستم فقط ساعت ورود و خروج را ملاک قرار می‌دهد.'
            : data.mode === 'ROUTE_CORRIDOR'
            ? `مسیر خطی تعریف‌شده با حاشیه ایمن ${toPersianDigits(data.routeBuf)} متر در دو طرف مسیر که تردد نیرو روی آن مجاز است.`
            : `محدوده اصلی پروژه روی نقشه است. طبق این قانون، نیرو باید حداقل ${toPersianDigits(data.minZone)}٪ از زمان شیفت خود را در محدوده مجاز حضور داشته باشد.`,
      },
      INDOOR_BUFFER: {
        title: 'حلقه آبی: حریم ایمن محیط بسته',
        description: `زیر سقف و داخل ساختمان دقت مکان‌یاب کاهش می‌یابد. این حریم تا شعاع ${toPersianDigits(data.indoorBuf)} متر بیرون از مرز نقشه را همچنان «داخل پروژه» حساب می‌کند تا کارگر یا کارمند دفتر جریمه کاذب نشود.`,
      },
      CLOCK_MARGIN: {
        title: 'حلقه نارنجی: حاشیه امنیت ثبت ورود و خروج',
        description: `مجموع حاشیه ثبت ورود و خروج (${toPersianDigits(data.clockTol)} متر) به علاوه حریم ایمن محیط بسته (${toPersianDigits(data.indoorBuf)} متر) برابر ${toPersianDigits(data.totalClockRadius)} متر است. تا این فاصله بیرون از درِ کارگاه، زدن دکمه ورود و خروج مجاز است.`,
      },
      WORKER_BEACON: {
        title: 'نقطه سبز متحرک: موقعیت لحظه‌ای نیرو',
        description:
          'نمایشگر حرکت نیرو در طول شیفت است. وقتی نیرو سر جایش ثابت می‌ایستد، اپلیکیشن برای حفظ باتری مختصات تکراری نمی‌فرستد و سیستم آن مدت را به عنوان حضور در همان نقطه محاسبه می‌کند.',
      },
      MAX_RADIUS: {
        title: 'حلقه قرمز بیرونی: سقف شعاع دوری مجاز',
        description:
          data.maxRadius !== null
            ? `اگر نیرو از فاصله ${toPersianDigits(data.maxRadius)} متری مرز پروژه دورتر شود، سیستم بلافاصله هشدار خروج از شعاع مجاز ثبت می‌کند.`
            : 'در این پروتکل محدودیت شعاع دوری تعریف نشده و جریمه صرفاً بر اساس درصد و مدت خروج محاسبه می‌شود.',
      },
      COURIER_EXCUSE: {
        title: 'مسیر آبی نقطه‌چین: توجیه خودکار پیک دبیرخانه',
        description: data.excuseLetter
          ? 'فعال است: هر زمان نامه صادره‌ای در دبیرخانه به نام این نیرو ثبت شود، خروج او از کارگاه برای تحویل نامه تخلف محسوب نمی‌شود و در کارنامه با برچسب آبی «پیک دبیرخانه» موجه می‌گردد.'
          : 'غیرفعال است: خروج بابت تحویل نامه در این پروتکل به صورت خودکار موجه نمی‌شود.',
      },
      OFFICE_EXCUSE: {
        title: 'مسیر بنفش: مراجعه اداری به دفتر مرکزی',
        description: data.excuseOfficeReq
          ? `فعال است: اگر برای نیرو درخواست مرخصی یا مالی در مرحله «مراجعه جهت امضا» ثبت شده باشد، حضور او در «${data.centralOfficeName}» به عنوان مراجعه اداری موجه ثبت می‌شود.`
          : 'غیرفعال است: حضور در دفتر مرکزی برای امضای درخواست‌ها به طور خودکار موجه نمی‌شود.',
      },
      CONTINUITY_METRIC: {
        title: 'قانون خروج پیوسته و روزانه',
        description: `نیرو مجاز نیست یک‌ضرب بیش از ${toPersianDigits(data.maxSingleOut)} دقیقه یا در مجموع کل روز بیش از ${toPersianDigits(data.maxTotalOut)} دقیقه بدون دلیل موجه خارج از محدوده بماند.`,
      },
      GPS_METRIC: {
        title: 'کنترل سلامت مکان‌یاب',
        description: `خاموش کردن مکان‌یاب گوشی یا بستن دسترسی موقعیت بیش از ${toPersianDigits(data.maxGpsPct)}٪ کل شیفت یا بیش از ${toPersianDigits(data.maxGpsMin)} دقیقه پشت سر هم باعث کسر امتیاز می‌شود. توقف ثابت با مکان‌یاب روشن جریمه ندارد.`,
      },
      CLOCK_METRIC: {
        title: 'قانون ثبت ورود و خروج در مرز پروژه',
        description:
          data.requireIn || data.requireOut
            ? `ثبت ${data.requireIn ? 'ورود' : ''}${data.requireIn && data.requireOut ? ' و ' : ''}${data.requireOut ? 'خروج' : ''} باید حداکثر تا فاصله ${toPersianDigits(data.totalClockRadius)} متری پروژه انجام شود؛ در غیر این صورت امتیاز این بخش کسر می‌گردد.`
            : 'در این پروتکل ثبت ورود و خروج از هر نقطه‌ای مجاز است و جریمه فاصله ورود و خروج اعمال نمی‌شود.',
      },
      MOBILITY_METRIC: {
        title: 'الگوی حرکت و پیمایش روزانه',
        description:
          data.minKm !== null || data.maxKm !== null
            ? `${data.minKm !== null ? `حداقل پیمایش الزامی ${toPersianDigits(data.minKm)} کیلومتر (مناسب گشت‌زنی و نیروهای میدانی). ` : ''}${data.maxKm !== null ? `حداکثر پیمایش مجاز ${toPersianDigits(data.maxKm)} کیلومتر (مناسب پست ثابت).` : ''}`
            : 'برای این سمت محدودیت حداقل یا حداکثر مسافت طی‌شده در روز تعریف نشده است.',
      },
      SCORE_BAR: {
        title: 'راهنمای طیف امتیاز کارنامه روزانه',
        description: `امتیاز نهایی روز بین ۰ تا ۱۰۰ محاسبه می‌شود: از ${toPersianDigits(data.greenMin)}٪ به بالا وضعیت سبز (منطبق)، بین ${toPersianDigits(data.yellowMin)}٪ تا ${toPersianDigits(Math.max(data.yellowMin, data.greenMin - 1))}٪ وضعیت زرد (نیازمند بررسی مدیر) و زیر ${toPersianDigits(data.yellowMin)}٪ وضعیت قرمز (مغایرت مکانی).`,
      },
    }),
    [data]
  );

  const activeHint = hintsCatalog[activeHintKey] || hintsCatalog.CORE_ZONE;
  const meta = MODE_META[data.mode] || MODE_META.ASSIGNED_PROJECT;
  const showScenarioSwitcher = data.mode !== 'EXEMPT' && data.mode !== 'FREE_FIELD';

  return (
    <>
      <RadarViewport
        data={data}
        meta={meta}
        isDark={isDark}
        simScenario={simScenario}
        setSimScenario={setSimScenario}
        showScenarioSwitcher={showScenarioSwitcher}
        showGuideDrawer={showGuideDrawer}
        setShowGuideDrawer={setShowGuideDrawer}
        activeHintKey={activeHintKey}
        setActiveHintKey={setActiveHintKey}
        activeHint={activeHint}
        expandedMode={false}
        onToggleExpand={() => setIsExpanded(true)}
      />

      {isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center overflow-y-auto"
          onClick={() => setIsExpanded(false)}
        >
          <div className="w-full max-w-6xl my-auto" onClick={(e) => e.stopPropagation()}>
            <RadarViewport
              data={data}
              meta={meta}
              isDark={isDark}
              simScenario={simScenario}
              setSimScenario={setSimScenario}
              showScenarioSwitcher={showScenarioSwitcher}
              showGuideDrawer={showGuideDrawer}
              setShowGuideDrawer={setShowGuideDrawer}
              activeHintKey={activeHintKey}
              setActiveHintKey={setActiveHintKey}
              activeHint={activeHint}
              expandedMode={true}
              onToggleExpand={() => setIsExpanded(false)}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default PolicySpatialVisualizer;