import React, { useState, useMemo, memo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowPathIcon,
  ChevronDownIcon,
  MapPinIcon,
} from '@heroicons/react/24/outline';
import { fetchWorkerLocationStats } from '../features/attendance/attendanceSlice';
import { aggregateWorkerDailyLocation } from '../utils/timesheetExcelExport';

const toPersianDigits = (value) =>
  String(value ?? '').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

const formatMinutes = (minutes) => {
  if (minutes === null || minutes === undefined || isNaN(minutes)) return '-';
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
};

const formatMinutesShort = (minutes) => {
  const mins = Number(minutes) || 0;
  if (mins <= 0) return '۰د';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${toPersianDigits(m)}د`;
  if (m === 0) return `${toPersianDigits(h)}س`;
  return `${toPersianDigits(h)}س${toPersianDigits(m)}د`;
};

const decimalHoursToHHMM = (hours) => {
  if (hours === null || hours === undefined || isNaN(hours)) return '-';
  const totalMinutes = Math.round(hours * 60);
  return formatMinutes(totalMinutes);
};

const getStatusInfo = (status, isDark) => {
  const STATUS_MAP = {
    PRESENT: {
      label: 'حاضر',
      color: isDark
        ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40 print:text-slate-900 print:bg-emerald-50 print:border-emerald-400'
        : 'text-emerald-800 bg-emerald-50 border-emerald-600/35',
    },
    ABSENT: {
      label: 'غایب',
      color: isDark
        ? 'text-red-300 bg-red-500/15 border-red-500/40 print:text-red-800 print:bg-red-50 print:border-red-400'
        : 'text-red-700 bg-red-50 border-red-600/35',
    },
    LEAVE: {
      label: 'مرخصی',
      color: isDark
        ? 'text-sky-300 bg-sky-400/15 border-sky-400/40 print:text-sky-900 print:bg-sky-50 print:border-sky-400'
        : 'text-sky-800 bg-sky-50 border-sky-600/35',
    },
    APPROVED: {
      label: 'تایید',
      color: isDark
        ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40 print:text-slate-900 print:bg-emerald-50'
        : 'text-emerald-800 bg-emerald-50 border-emerald-600/35',
    },
    SUPERVISOR_APPROVED: {
      label: 'تایید سرپرست',
      color: isDark
        ? 'text-indigo-300 bg-indigo-500/15 border-indigo-400/40 print:text-indigo-900 print:bg-indigo-50'
        : 'text-indigo-800 bg-indigo-50 border-indigo-600/35',
    },
    APPROVED_PENDING_SIGN: {
      label: 'انتظار امضا',
      color: isDark
        ? 'text-teal-300 bg-teal-500/15 border-teal-400/40 print:text-teal-900 print:bg-teal-50'
        : 'text-teal-800 bg-teal-50 border-teal-600/35',
    },
    PENDING: {
      label: 'انتظار',
      color: isDark
        ? 'text-amber-300 bg-amber-500/15 border-amber-500/40 print:text-amber-900 print:bg-amber-50'
        : 'text-amber-800 bg-amber-50 border-amber-600/35',
    },
    REJECTED: {
      label: 'رد شده',
      color: isDark
        ? 'text-red-300 bg-red-500/15 border-red-500/40 print:text-red-800 print:bg-red-50'
        : 'text-red-700 bg-red-50 border-red-600/35',
    },
    RETURNED: {
      label: 'برگشتی',
      color: isDark
        ? 'text-purple-300 bg-purple-500/15 border-purple-500/40 print:text-purple-900 print:bg-purple-50'
        : 'text-purple-800 bg-purple-50 border-purple-600/35',
    },
    SKIPPED: {
      label: 'رد مرحله',
      color: isDark
        ? 'text-slate-400 bg-slate-500/15 border-slate-500/35 print:text-slate-700 print:bg-slate-100'
        : 'text-slate-600 bg-slate-100 border-slate-400/40',
    },
    NO_CONTRACT: {
      label: 'بدون قرارداد',
      color: isDark
        ? 'text-slate-300 bg-slate-600/20 border-slate-500/40 print:text-slate-700 print:bg-slate-100'
        : 'text-slate-700 bg-slate-100 border-slate-400/40',
    },
    'خروج نخورده': {
      label: 'خروج نخورده',
      color: isDark
        ? 'text-amber-300 bg-amber-500/15 border-amber-500/45 print:text-amber-900 print:bg-amber-50'
        : 'text-amber-800 bg-amber-50 border-amber-600/40',
    },
  };

  return (
    STATUS_MAP[status] || {
      label: status || 'نامشخص',
      color: isDark
        ? 'text-slate-400 bg-tactical-surface2 border-slate-400/20 print:text-slate-700 print:bg-slate-100'
        : 'text-slate-600 bg-slate-100 border-slate-300',
    }
  );
};

const StatusBadge = ({ status, isDark }) => {
  const { label, color } = getStatusInfo(status, isDark);
  return (
    <span
      className={`inline-block px-1 py-0 rounded-[2px] text-[9.5px] print:text-[6.5px] leading-tight font-semibold border tracking-normal whitespace-nowrap ${color}`}
    >
      {label}
    </span>
  );
};

const WorkerLeaveInlineTag = ({ leaveRequests = [], leaveStatus, isDark }) => {
  if (!leaveRequests || leaveRequests.length === 0) return null;
  const primary = leaveRequests[0];
  const st = primary.status || leaveStatus;
  const approvalShort =
    st === 'APPROVED'
      ? 'قطعی'
      : st === 'APPROVED_PENDING_SIGN'
      ? 'انتظار امضا'
      : st === 'SUPERVISOR_APPROVED'
      ? 'تایید سرپرست'
      : st === 'PENDING'
      ? 'انتظار'
      : st === 'REJECTED'
      ? 'رد'
      : primary.status_label || '';

  return (
    <span
      title={`${primary.leave_type_name || 'مرخصی'} (${primary.is_paid ? 'با حقوق' : 'بدون حقوق'}) - ${approvalShort}`}
      className={`inline-flex items-center gap-0.5 px-1 py-0 rounded-[2px] border text-[9px] print:text-[6px] leading-tight whitespace-nowrap ${
        isDark
          ? 'bg-sky-400/10 border-sky-400/30 text-sky-200 print:bg-sky-50 print:border-sky-300 print:text-slate-900'
          : 'bg-sky-50 border-sky-600/25 text-sky-900'
      }`}
    >
      <span className="font-bold">{primary.leave_type_name || 'مرخصی'}</span>
      <span className="opacity-80">•{primary.is_paid ? 'باحقوق' : 'بدون‌حقوق'}</span>
      {approvalShort && <span className="opacity-80">•{approvalShort}</span>}
    </span>
  );
};

const WorkerSvgDonut = ({ stats, isDark, sizeClass = 'w-6 h-6 print:w-4 print:h-4' }) => {
  const comp = stats?.compliance;
  if (!stats || (!comp && stats.total_logs === 0)) {
    return (
      <span className={`text-[9.5px] print:text-[6.5px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
        -
      </span>
    );
  }

  const inside = stats.chart_data?.inside_project_percent ?? 0;
  const excused = stats.chart_data?.excused_percent ?? 0;
  const outside = stats.chart_data?.outside_project_percent ?? 0;
  const off = stats.chart_data?.gps_off_percent ?? 0;
  const effectiveOk = Math.min(100, Math.round(inside + excused));

  const radius = 13.5;
  const circumference = 2 * Math.PI * radius;
  const rawTotal = inside + excused + outside + off;
  const scale = rawTotal > 100 ? 100 / rawTotal : 1;

  const segInside = ((inside * scale) / 100) * circumference;
  const segExcused = ((excused * scale) / 100) * circumference;
  const segOutside = ((outside * scale) / 100) * circumference;
  const segOff = ((off * scale) / 100) * circumference;

  return (
    <div
      className="inline-flex items-center justify-center shrink-0"
      title={`محدوده مجاز: ${inside}% | خروج موجه: ${excused}% | خارج ناموجه: ${outside}% | خاموشی GPS: ${off}%`}
    >
      <svg
        viewBox="0 0 36 36"
        className={`${sizeClass} overflow-visible`}
        role="img"
        aria-label={`${toPersianDigits(effectiveOk)} درصد`}
      >
        <g transform="rotate(-90 18 18)">
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            className={isDark ? 'stroke-slate-700 print:stroke-slate-200' : 'stroke-slate-200'}
            strokeWidth="4.4"
          />
          {segInside > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#10b981"
              strokeWidth="4.4"
              strokeDasharray={`${segInside} ${circumference}`}
              strokeDashoffset={0}
            />
          )}
          {segExcused > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4.4"
              strokeDasharray={`${segExcused} ${circumference}`}
              strokeDashoffset={-segInside}
            />
          )}
          {segOutside > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="4.4"
              strokeDasharray={`${segOutside} ${circumference}`}
              strokeDashoffset={-(segInside + segExcused)}
            />
          )}
          {segOff > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#ef4444"
              strokeWidth="4.4"
              strokeDasharray={`${segOff} ${circumference}`}
              strokeDashoffset={-(segInside + segExcused + segOutside)}
            />
          )}
        </g>
        <text
          x="18"
          y="18.5"
          direction="ltr"
          textAnchor="middle"
          dominantBaseline="central"
          className={`text-[9.5px] font-bold tabular-nums ${
            isDark ? 'fill-slate-100 print:fill-slate-900' : 'fill-slate-900'
          }`}
        >
          {toPersianDigits(effectiveOk)}٪
        </text>
      </svg>
    </div>
  );
};

const ApprovalStepsCompactInline = ({ steps, isDark }) => {
  if (!steps || steps.length === 0) {
    return <span className="text-[9.5px] opacity-30">-</span>;
  }

  return (
    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
      {steps.map((step, idx) => {
        const isApp = step.status === 'APPROVED';
        const isRej = step.status === 'REJECTED';
        const chipClass = isApp
          ? isDark
            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 print:bg-transparent print:border-slate-400 print:text-slate-900'
            : 'bg-emerald-50 border-emerald-600/30 text-emerald-800'
          : isRej
          ? isDark
            ? 'bg-red-500/10 border-red-500/35 text-red-300 print:bg-transparent print:border-slate-400 print:text-red-800'
            : 'bg-red-50 border-red-600/30 text-red-700'
          : isDark
          ? 'bg-tactical-canvas border-slate-400/25 text-slate-300 print:bg-transparent print:border-slate-300 print:text-slate-800'
          : 'bg-slate-50 border-slate-900/15 text-slate-700';

        return (
          <span
            key={idx}
            title={`مرحله ${step.step_order ?? '-'}: ${step.approver_name || '---'} | ${step.approved_minutes_after ?? 0} دقیقه`}
            className={`inline-flex items-center gap-1 px-1 py-0 rounded-[2px] border text-[9px] print:text-[6px] leading-tight tabular-nums ${chipClass}`}
          >
            <span className="font-bold">{toPersianDigits(step.step_order ?? idx + 1)}:</span>
            <span className="truncate max-w-[65px] print:max-w-[50px]">{step.approver_name || '---'}</span>
            <span className="font-bold">({toPersianDigits(step.approved_minutes_after ?? 0)}د)</span>
          </span>
        );
      })}
    </div>
  );
};

const getDayType = (day) => {
  if (day.is_official_holiday) return 'تعطیل رسمی';
  if (day.is_friday) return 'جمعه';
  return 'عادی';
};

const WorkerTableRowsBlock = memo(({
  worker,
  index,
  wData,
  metaDays,
  maxAttCount,
  maxOtCount,
  totalColSpan,
  dailyLocationStats,
  fallbackGps,
  isGpsOpen,
  gpsLoading,
  gpsError,
  onToggleGps,
  isDark,
}) => {
  const days = wData.days || [];
  const summary = wData.summary || {};

  const gps = useMemo(
    () => aggregateWorkerDailyLocation(worker.worker_id, metaDays, dailyLocationStats, fallbackGps),
    [worker.worker_id, metaDays, dailyLocationStats, fallbackGps]
  );

  const comp = gps?.compliance;
  const tb = comp?.time_breakdown;

  const insidePct = gps?.chart_data?.inside_project_percent ?? 0;
  const excusedPct = gps?.chart_data?.excused_percent ?? 0;
  const outsidePct = gps?.chart_data?.outside_project_percent ?? 0;

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <>
      <tr
        className={`print-day-header border-t-2 border-b ${
          isDark
            ? 'border-t-sky-400/45 border-b-slate-400/25 bg-tactical-canvas print:bg-slate-200'
            : 'border-t-sky-600/45 border-b-slate-900/20 bg-slate-200/90'
        }`}
      >
        <td colSpan={totalColSpan} className="px-2.5 py-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-4 px-1 print:min-w-[14px] print:h-3.5 print:text-[7px] rounded-[2px] border text-[10px] font-bold tabular-nums ${
                  isDark
                    ? 'bg-tactical-surface2 border-sky-400/40 text-sky-300 print:bg-white print:border-slate-400 print:text-slate-900'
                    : 'bg-white border-sky-600/40 text-sky-800'
                }`}
              >
                {toPersianDigits(index + 1)}
              </span>
              <span className={`font-bold text-[11px] print:text-[8px] tracking-normal ${textPrimary}`}>
                {worker.worker_name}
              </span>
              <span className={`text-[10px] print:text-[7px] tabular-nums ${textSecondary}`}>
                کد: {toPersianDigits(worker.worker_code || '-')}
                {worker.position_title ? ` • ${worker.position_title}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 print:gap-1">
              <span
                className={`text-[10px] print:text-[6.8px] px-1.5 py-0 rounded-[2px] border tabular-nums ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/20 text-slate-200 print:bg-white print:border-slate-300 print:text-slate-900'
                    : 'bg-white border-slate-900/15 text-slate-800'
                }`}
              >
                حضور: <strong>{toPersianDigits(summary.total_present_days ?? 0)}</strong> | غیبت:{' '}
                <strong>{toPersianDigits(summary.total_absent_days ?? 0)}</strong> | مرخصی:{' '}
                <strong>{toPersianDigits(summary.total_leave_days ?? 0)}</strong> روز
              </span>

              <span
                className={`text-[10px] print:text-[6.8px] px-1.5 py-0 rounded-[2px] border tabular-nums ${
                  isDark
                    ? 'bg-tactical-surface2 border-sky-400/35 text-sky-300 print:bg-white print:border-slate-300 print:text-slate-900'
                    : 'bg-sky-50 border-sky-600/30 text-sky-900'
                }`}
              >
                کل کارکرد: <strong dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_hours ?? 0))}</strong>
              </span>

              {comp && (
                <div className="inline-flex items-center gap-1">
                  <WorkerSvgDonut stats={gps} isDark={isDark} sizeClass="w-5 h-5 print:w-4 print:h-4" />
                  <span
                    className={`text-[9.5px] print:text-[6.5px] font-bold px-1.5 py-0 rounded-[2px] border tabular-nums ${
                      isDark
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 print:bg-white print:border-slate-400 print:text-slate-900'
                        : 'bg-emerald-50 border-emerald-600/35 text-emerald-800'
                    }`}
                  >
                    {comp.status_label} ({toPersianDigits(comp.score)}٪) • {toPersianDigits(gps.distance_kilometers)} کم
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onToggleGps(worker.worker_id)}
                className={`h-5 px-2 rounded-[2px] text-[9.5px] font-semibold inline-flex items-center gap-1 border tracking-normal transition-colors no-print ${
                  isGpsOpen
                    ? isDark
                      ? 'bg-sky-400 text-slate-950 border-sky-400'
                      : 'bg-sky-600 text-white border-sky-600'
                    : isDark
                    ? 'bg-tactical-surface2 text-sky-300 border-sky-400/35 hover:bg-tactical-hover'
                    : 'bg-white text-sky-700 border-sky-600/35 hover:bg-sky-50'
                }`}
              >
                <MapPinIcon className="w-3 h-3" />
                <span>جزئیات مکانی</span>
                <ChevronDownIcon
                  className={`w-2.5 h-2.5 transition-transform ${isGpsOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>
        </td>
      </tr>

      {isGpsOpen && (
        <tr className={`no-print border-b ${borderHairline} ${isDark ? 'bg-tactical-canvas/90' : 'bg-sky-50/40'}`}>
          <td colSpan={totalColSpan} className="px-3 py-1.5">
            {gpsLoading ? (
              <div className="flex items-center gap-1.5 text-[10.5px] text-sky-400">
                <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                <span>در حال دریافت و تحلیل نقاط مکانی...</span>
              </div>
            ) : gpsError ? (
              <div className="text-[10.5px] text-red-400">{gpsError}</div>
            ) : gps && (gps.total_logs > 0 || comp) ? (
              <div className="flex flex-wrap items-center gap-3 text-[10px]">
                <WorkerSvgDonut stats={gps} isDark={isDark} sizeClass="w-8 h-8" />
                {comp && (
                  <span className="font-bold">
                    وضعیت: {comp.status_label} ({toPersianDigits(comp.score)}٪)
                    {comp.policy_name ? ` • قانون: ${comp.policy_name}` : ''}
                  </span>
                )}
                <span className="tabular-nums">
                  مسافت: <strong>{toPersianDigits(gps.distance_kilometers)}</strong> کیلومتر | نقاط:{' '}
                  <strong>{toPersianDigits(gps.total_logs)}</strong>
                </span>
                <span className={`tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                  محدوده مجاز: <strong>{toPersianDigits(insidePct)}٪</strong> (
                  {tb
                    ? formatMinutesShort(
                        (tb.inside_assigned_minutes || 0) +
                          (tb.inside_other_projects_minutes || 0) +
                          (tb.transit_minutes || 0)
                      )
                    : `${toPersianDigits(gps.raw_counts?.inside ?? 0)} نقطه`}
                  )
                </span>
                {(tb?.excused_outside_minutes || 0) > 0 && (
                  <span className={`tabular-nums ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                    خروج موجه: <strong>{toPersianDigits(excusedPct)}٪</strong> ({formatMinutesShort(tb.excused_outside_minutes)})
                  </span>
                )}
                <span className={`tabular-nums ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                  خارج ناموجه: <strong>{toPersianDigits(outsidePct)}٪</strong> (
                  {tb
                    ? formatMinutesShort(tb.unexplained_outside_minutes || 0)
                    : `${toPersianDigits(gps.raw_counts?.outside ?? 0)} نقطه`}
                  )
                </span>
                <span className={`tabular-nums ${isDark ? 'text-red-400' : 'text-red-700'}`}>
                  خاموشی GPS: <strong>{toPersianDigits(gps.chart_data?.gps_off_percent ?? 0)}٪</strong> (
                  {tb
                    ? formatMinutesShort(tb.gps_off_minutes || 0)
                    : `${toPersianDigits(gps.raw_counts?.off ?? 0)} نقطه`}
                  )
                </span>
                {(comp?.excuses || []).map((exc, i) => (
                  <span
                    key={`e-${i}`}
                    className={`px-1.5 py-0 rounded-[2px] border text-[9px] ${
                      isDark ? 'bg-sky-400/10 border-sky-400/30 text-sky-300' : 'bg-sky-50 border-sky-600/25 text-sky-800'
                    }`}
                  >
                    {exc.label} ({formatMinutesShort(exc.minutes)})
                  </span>
                ))}
                {(comp?.flags || []).map((flg, i) => (
                  <span
                    key={`f-${i}`}
                    className={`px-1.5 py-0 rounded-[2px] border text-[9px] ${
                      isDark ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-red-50 border-red-600/25 text-red-700'
                    }`}
                  >
                    {flg}
                  </span>
                ))}
              </div>
            ) : (
              <div className={`text-[10px] ${textSecondary}`}>
                اطلاعات موقعیت مکانی در ساعات موظفی این بازه ثبت نشده است.
              </div>
            )}
          </td>
        </tr>
      )}

      {days.map((day, dayIndex) => {
        const attLogs = day.attendance_logs || [];
        const otLogs = day.overtime_logs || [];
        const extraAttLogs = attLogs.slice(3);
        const isIncomplete = attLogs.some((l) => l.time_in && !l.time_out);
        const isEven = dayIndex % 2 === 0;
        const dayGps = dailyLocationStats[`${worker.worker_id}:${day.gregorian_date}`];
        const dayComp = dayGps?.compliance;

        const otMap = {};
        (day.overtime_approvals || []).forEach((app) => {
          otMap[app.overtime_id] = app.steps || [];
        });

        let rowBg = isEven
          ? isDark
            ? 'bg-tactical-surface1 hover:bg-tactical-hover border-b border-slate-400/15 print:bg-white'
            : 'bg-white hover:bg-sky-50/50 border-b border-slate-200'
          : isDark
          ? 'bg-tactical-surface2/75 hover:bg-tactical-hover border-b border-slate-400/15 print:bg-slate-50'
          : 'bg-slate-50/90 hover:bg-sky-50/50 border-b border-slate-200';

        if (day.is_official_holiday) {
          rowBg = isDark
            ? 'bg-red-950/25 hover:bg-red-950/40 border-b border-slate-400/15 print:bg-red-50/60'
            : 'bg-red-50/70 hover:bg-red-50 border-b border-red-200';
        } else if (day.is_friday) {
          rowBg = isDark
            ? 'bg-amber-950/20 hover:bg-amber-950/35 border-b border-slate-400/15 print:bg-amber-50/60'
            : 'bg-amber-50/60 hover:bg-amber-50 border-b border-amber-200';
        }

        const stickyBg = isEven
          ? isDark
            ? 'bg-tactical-surface1 print:bg-white'
            : 'bg-white'
          : isDark
          ? 'bg-tactical-surface2 print:bg-slate-50'
          : 'bg-slate-50';

        return (
          <tr
            key={`${worker.worker_id}-${day.gregorian_date}`}
            className={`transition-colors duration-100 print-row-avoid-break ${rowBg}`}
          >
            <td
              className={`px-2 py-1 text-right sticky right-0 z-10 border-e border-s-2 whitespace-nowrap print:static print:border-s ${borderHairline} ${stickyBg} ${
                day.is_official_holiday
                  ? 'border-s-red-500/70'
                  : day.is_friday
                  ? 'border-s-amber-500/70'
                  : isEven
                  ? isDark
                    ? 'border-s-sky-400/40'
                    : 'border-s-sky-600/40'
                  : isDark
                  ? 'border-s-slate-400/35'
                  : 'border-s-slate-500/35'
              }`}
            >
              <div className="inline-flex items-center gap-1.5">
                <span className={`font-bold tracking-normal ${textPrimary}`}>
                  {day.weekday_name}
                </span>
                <span className={`text-[9.5px] print:text-[6.5px] tabular-nums ${textSecondary}`}>
                  {toPersianDigits(day.jalali_date)}
                </span>
                {day.holiday_title && (
                  <span
                    className={`text-[9px] print:text-[6px] font-semibold truncate max-w-[90px] ${
                      isDark ? 'text-red-400 print:text-red-800' : 'text-red-600'
                    }`}
                    title={day.holiday_title}
                  >
                    • {day.holiday_title}
                  </span>
                )}
              </div>
            </td>

            <td className={`px-1.5 py-1 text-center border-e whitespace-nowrap ${borderHairline}`}>
              <span
                className={`inline-block px-1 py-0 rounded-[2px] text-[9.5px] print:text-[6.2px] leading-tight font-semibold border tracking-normal ${
                  day.is_official_holiday
                    ? isDark
                      ? 'bg-red-500/15 text-red-300 border-red-500/35 print:bg-red-50 print:text-red-800'
                      : 'bg-red-50 text-red-700 border-red-600/30'
                    : day.is_friday
                    ? isDark
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 print:bg-amber-50 print:text-amber-800'
                      : 'bg-amber-50 text-amber-800 border-amber-600/30'
                    : isDark
                    ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 print:bg-white print:text-slate-800'
                    : 'bg-slate-100 text-slate-700 border-slate-900/15'
                }`}
              >
                {getDayType(day)}
              </span>
            </td>

            <td className={`px-1.5 py-1 text-center border-e align-middle whitespace-nowrap ${borderHairline}`}>
              <div className="inline-flex items-center justify-center gap-1 print:gap-0.5">
                <StatusBadge
                  status={isIncomplete ? 'خروج نخورده' : day.status}
                  isDark={isDark}
                />
                <WorkerLeaveInlineTag
                  leaveRequests={day.leave_requests}
                  leaveStatus={day.leave_status}
                  isDark={isDark}
                />
              </div>
            </td>

            {Array.from({ length: maxAttCount }).map((_, idx) => {
              const log = attLogs[idx];
              const nextDay =
                log?.time_in && log?.time_out && log.time_out < log.time_in;
              const isLastCol = idx === maxAttCount - 1;

              return (
                <React.Fragment key={`att-c-${idx}`}>
                  <td
                    dir="ltr"
                    className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
                  >
                    {log?.time_in ? (
                      <span
                        className={`font-bold ${
                          isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'
                        }`}
                      >
                        {toPersianDigits(log.time_in)}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                    {isLastCol && extraAttLogs.length > 0 && (
                      <span className="ms-0.5 text-[8.5px] print:text-[6px] text-sky-400 print:text-slate-700">
                        +{toPersianDigits(extraAttLogs.length)}
                      </span>
                    )}
                  </td>

                  <td
                    dir="ltr"
                    className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
                  >
                    {log?.time_out ? (
                      <span
                        className={`font-bold ${
                          isDark ? 'text-red-400 print:text-slate-900' : 'text-red-600'
                        }`}
                      >
                        {toPersianDigits(log.time_out)}
                        {nextDay && (
                          <span className="text-[8.5px] print:text-[6px] ms-0.5 text-amber-400 print:text-slate-700">(+۱)</span>
                        )}
                      </span>
                    ) : log?.time_in ? (
                      <span className="text-[9.5px] print:text-[6.5px] text-amber-400 print:text-slate-800 font-semibold">باز</span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>
                </React.Fragment>
              );
            })}

            <td className={`px-1.5 py-1 text-center border-e align-middle whitespace-nowrap ${borderHairline}`}>
              <div className="inline-flex items-center justify-center gap-1">
                <span dir="ltr" className={`font-bold tabular-nums ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-900'}`}>
                  {day.hours_worked > 0
                    ? toPersianDigits(decimalHoursToHHMM(day.hours_worked))
                    : '-'}
                </span>

                {day.night_hours > 0 && (
                  <span
                    className={`text-[9px] print:text-[6px] px-1 py-0 rounded-[2px] border print:border-0 tabular-nums ${
                      isDark
                        ? 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35 print:bg-transparent print:text-slate-800'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-600/30 print:bg-transparent'
                    }`}
                  >
                    شب <span dir="ltr" className="font-bold">{toPersianDigits(decimalHoursToHHMM(day.night_hours))}</span>
                  </span>
                )}

                {day.friday_hours > 0 && (
                  <span
                    className={`text-[9px] print:text-[6px] px-1 py-0 rounded-[2px] border print:border-0 tabular-nums ${
                      isDark
                        ? 'bg-rose-500/15 text-rose-300 border-rose-400/35 print:bg-transparent print:text-slate-800'
                        : 'bg-rose-50 text-rose-800 border-rose-600/30 print:bg-transparent'
                    }`}
                  >
                    جمعه <span dir="ltr" className="font-bold">{toPersianDigits(decimalHoursToHHMM(day.friday_hours))}</span>
                  </span>
                )}

                {day.deficit_hours > 0 && (
                  <span
                    className={`text-[9px] print:text-[6px] px-1 py-0 rounded-[2px] border print:border-0 tabular-nums ${
                      isDark
                        ? 'bg-amber-500/15 text-amber-300 border-amber-400/35 print:bg-transparent print:text-red-800'
                        : 'bg-amber-50 text-amber-800 border-amber-600/30 print:bg-transparent'
                    }`}
                  >
                    کسری <span dir="ltr" className="font-bold">{toPersianDigits(decimalHoursToHHMM(day.deficit_hours))}</span>
                  </span>
                )}
              </div>
            </td>

            {Array.from({ length: maxOtCount }).map((_, idx) => {
              const ot = otLogs[idx];
              return (
                <React.Fragment key={`ot-c-${idx}`}>
                  <td
                    dir="ltr"
                    className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
                  >
                    {ot?.time_in ? (
                      <span
                        className={`font-bold ${
                          isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-700'
                        }`}
                      >
                        {toPersianDigits(ot.time_in)}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>
                  <td
                    dir="ltr"
                    className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
                  >
                    {ot?.time_out ? (
                      <span
                        className={`font-bold ${
                          isDark ? 'text-purple-300 print:text-slate-900' : 'text-purple-700'
                        }`}
                      >
                        {toPersianDigits(ot.time_out)}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>
                </React.Fragment>
              );
            })}

            <td
              dir="ltr"
              className={`px-1.5 py-1 text-center border-e tabular-nums font-semibold whitespace-nowrap ${borderHairline} ${
                day.calculated_overtime > 0
                  ? isDark
                    ? 'text-purple-300 print:text-slate-900'
                    : 'text-purple-700'
                  : 'opacity-25'
              }`}
            >
              {day.calculated_overtime > 0
                ? toPersianDigits(decimalHoursToHHMM(day.calculated_overtime))
                : '-'}
            </td>

            <td
              dir="ltr"
              className={`px-1.5 py-1 text-center border-e tabular-nums font-bold whitespace-nowrap ${borderHairline} ${
                day.overtime_hours > 0
                  ? isDark
                    ? 'text-emerald-300 bg-emerald-500/5 print:bg-transparent print:text-slate-900'
                    : 'text-emerald-800 bg-emerald-50/45 print:bg-transparent'
                  : 'opacity-25'
              }`}
            >
              {day.overtime_hours > 0
                ? toPersianDigits(decimalHoursToHHMM(day.overtime_hours))
                : '-'}
            </td>

            <td className={`px-1.5 py-1 text-center border-e align-middle whitespace-nowrap ${borderHairline}`}>
              {otLogs.length > 0 ? (
                <div className="flex items-center justify-center gap-1">
                  {otLogs.map((ot) => (
                    <ApprovalStepsCompactInline
                      key={ot.id}
                      steps={otMap[ot.id] || []}
                      isDark={isDark}
                    />
                  ))}
                </div>
              ) : (
                <span className="opacity-25">-</span>
              )}
            </td>

            <td className="px-1.5 py-0.5 text-center align-middle whitespace-nowrap">
              {dayComp ? (
                <div className="inline-flex items-center justify-center gap-1">
                  <WorkerSvgDonut
                    stats={dayGps}
                    isDark={isDark}
                    sizeClass="w-5 h-5 print:w-3.5 print:h-3.5"
                  />
                  <span className={`text-[9px] print:text-[6px] font-bold ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'}`}>
                    {dayComp.status_label}
                  </span>
                  <span className={`text-[8.5px] print:text-[6px] tabular-nums ${textSecondary}`}>
                    ({toPersianDigits(dayGps.distance_kilometers)}کم)
                  </span>
                </div>
              ) : (
                <span className="opacity-25">-</span>
              )}
            </td>
          </tr>
        );
      })}

      <tr
        className={`print-row-avoid-break border-b-2 font-bold text-[10px] print:text-[6.8px] ${
          isDark
            ? 'bg-tactical-surface2/90 border-sky-400/35 text-slate-200 print:bg-slate-100 print:text-slate-900'
            : 'bg-slate-200/75 border-sky-600/35 text-slate-900'
        }`}
      >
        <td
          colSpan={3}
          className={`px-2 py-1 text-right sticky right-0 z-10 border-e print:static whitespace-nowrap ${borderHairline} ${
            isDark ? 'bg-tactical-surface2 print:bg-slate-100' : 'bg-slate-200/90'
          }`}
        >
          جمع {worker.worker_name}: حضور {toPersianDigits(summary.total_present_days ?? 0)} | غیبت{' '}
          {toPersianDigits(summary.total_absent_days ?? 0)} | مرخصی{' '}
          {toPersianDigits(summary.total_leave_days ?? 0)} روز
        </td>
        <td colSpan={maxAttCount * 2} className={`px-1.5 py-1 text-center border-e whitespace-nowrap ${borderHairline}`}>
          باحقوق: {toPersianDigits(summary.total_paid_leave_days ?? 0)} | بدون‌حقوق:{' '}
          {toPersianDigits(summary.total_unpaid_leave_days ?? 0)}
        </td>
        <td className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}>
          <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_hours ?? 0))}</span>
          {(summary.total_night_hours ?? 0) > 0 && (
            <span className="ms-1 text-[9px] print:text-[6px]">
              (شب <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_night_hours))}</span>)
            </span>
          )}
          {(summary.total_deficit_hours ?? 0) > 0 && (
            <span className="ms-1 text-[9px] print:text-[6px]">
              (کسری <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_deficit_hours))}</span>)
            </span>
          )}
        </td>
        <td colSpan={maxOtCount * 2} className={`px-1.5 py-1 text-center border-e ${borderHairline}`}>
          -
        </td>
        <td dir="ltr" className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}>
          {toPersianDigits(decimalHoursToHHMM(summary.total_calculated_overtime ?? 0))}
        </td>
        <td dir="ltr" className={`px-1.5 py-1 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}>
          {toPersianDigits(decimalHoursToHHMM(summary.total_overtime_hours ?? 0))}
        </td>
        <td colSpan={2} className="px-1.5 py-1 text-center whitespace-nowrap">
          {comp ? `${comp.status_label} (${toPersianDigits(comp.score)}٪) • ${toPersianDigits(gps.distance_kilometers)} کم` : '-'}
        </td>
      </tr>
    </>
  );
});

const TimesheetByWorker = ({ meta, workers, byWorker }) => {
  const dispatch = useDispatch();
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const {
    filters,
    dailyLocationStats = {},
    locationStatsByWorker = {},
    locationStatsLoadingByWorker = {},
    locationStatsErrorByWorker = {},
  } = useSelector((state) => state.attendance);

  const [openedGpsWorkers, setOpenedGpsWorkers] = useState({});

  const { maxAttCount, maxOtCount } = useMemo(() => {
    let maxA = 1;
    let maxO = 1;
    (workers || []).forEach((w) => {
      const days = byWorker?.[w.worker_id]?.days || [];
      days.forEach((d) => {
        if ((d.attendance_logs?.length || 0) > maxA) maxA = d.attendance_logs.length;
        if ((d.overtime_logs?.length || 0) > maxO) maxO = d.overtime_logs.length;
      });
    });
    return {
      maxAttCount: Math.min(3, maxA),
      maxOtCount: Math.min(2, maxO),
    };
  }, [workers, byWorker]);

  if (!workers || workers.length === 0) {
    return (
      <div
        className={`p-4 text-center text-xs rounded-[2px] border border-dashed tracking-normal ${
          isDark
            ? 'bg-tactical-surface1 border-slate-400/20 text-slate-400'
            : 'bg-white border-slate-900/15 text-slate-500'
        }`}
      >
        داده‌ای برای نمایش وجود ندارد.
      </div>
    );
  }

  const handleToggleGps = (workerId) => {
    const key = String(workerId);
    const willOpen = !openedGpsWorkers[key];
    setOpenedGpsWorkers((prev) => ({ ...prev, [key]: willOpen }));

    if (willOpen && !locationStatsByWorker[key]) {
      dispatch(
        fetchWorkerLocationStats({
          worker_id: workerId,
          start_date: filters.start_date,
          end_date: filters.end_date,
          project_id: filters.projectId,
        })
      );
    }
  };

  const metaDays = meta?.days || [];
  const totalColSpan = 8 + maxAttCount * 2 + maxOtCount * 2;
  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <div className="space-y-1.5 print:space-y-0.5 mt-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`w-1 h-3.5 rounded-[1px] print:hidden ${isDark ? 'bg-sky-400' : 'bg-sky-600'}`} />
          <h3 className={`text-xs font-bold tracking-normal print:text-[8.5px] ${textPrimary}`}>
            جدول تفکیکی تردد، مرخصی و اضافه‌کاری بر اساس پرسنل
          </h3>
        </div>
        <span className={`text-[10.5px] tabular-nums tracking-normal print:text-[7.5px] ${textSecondary}`}>
          {toPersianDigits(workers.length)} نفر
        </span>
      </div>

      <div
        className={`overflow-x-auto rounded-[2px] border max-h-[80vh] overflow-y-auto print:max-h-none print:overflow-visible ${
          isDark
            ? 'border-slate-400/20 bg-tactical-surface1 print:bg-white print:border-slate-400'
            : 'border-slate-900/20 bg-white'
        }`}
      >
        <table className="print-compact-table min-w-full text-[10.5px] leading-tight border-collapse">
          <thead className="sticky top-0 z-20 print:static">
            <tr
              className={`border-b tracking-normal whitespace-nowrap ${
                isDark
                  ? 'bg-tactical-surface2 text-slate-200 border-slate-400/30 print:bg-slate-200 print:text-slate-900'
                  : 'bg-tactical-lightElevated text-slate-800 border-slate-900/25'
              }`}
            >
              <th
                className={`px-2 py-1.5 text-right font-bold sticky right-0 z-30 border-e print:static ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/25 print:bg-slate-200'
                    : 'bg-tactical-lightElevated border-slate-900/20'
                }`}
              >
                روز و تاریخ
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                نوع روز
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                وضعیت / مرخصی
              </th>

              {Array.from({ length: maxAttCount }).map((_, idx) => (
                <React.Fragment key={`att-h-${idx}`}>
                  <th
                    className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                      isDark ? 'bg-emerald-500/10 text-emerald-300 print:bg-slate-200 print:text-slate-900' : 'bg-emerald-50/70 text-emerald-800'
                    }`}
                  >
                    ورود {toPersianDigits(idx + 1)}
                  </th>
                  <th
                    className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                      isDark ? 'bg-red-500/10 text-red-300 print:bg-slate-200 print:text-slate-900' : 'bg-red-50/70 text-red-800'
                    }`}
                  >
                    خروج {toPersianDigits(idx + 1)}
                  </th>
                </React.Fragment>
              ))}

              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                کارکرد (کل / شب / جمعه / کسری)
              </th>

              {Array.from({ length: maxOtCount }).map((_, idx) => (
                <React.Fragment key={`ot-h-${idx}`}>
                  <th
                    className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                      isDark ? 'bg-amber-500/10 text-amber-300 print:bg-slate-200 print:text-slate-900' : 'bg-amber-50/70 text-amber-800'
                    }`}
                  >
                    اضافه‌کار از {maxOtCount > 1 ? toPersianDigits(idx + 1) : ''}
                  </th>
                  <th
                    className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                      isDark ? 'bg-amber-500/10 text-amber-300 print:bg-slate-200 print:text-slate-900' : 'bg-amber-50/70 text-amber-800'
                    }`}
                  >
                    اضافه‌کار تا {maxOtCount > 1 ? toPersianDigits(idx + 1) : ''}
                  </th>
                </React.Fragment>
              ))}

              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                اضافه‌کار سیستم
              </th>
              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                  isDark ? 'text-emerald-300 print:text-slate-900' : 'text-emerald-800'
                }`}
              >
                اضافه‌کار تایید
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                مراحل تأیید اضافه‌کاری
              </th>
              <th className="px-1.5 py-1.5 text-center font-bold">
                پایش مکانی
              </th>
            </tr>
          </thead>

          <tbody>
            {workers.map((w, index) => {
              const wData = byWorker[w.worker_id];
              if (!wData) return null;
              const wid = String(w.worker_id);

              return (
                <WorkerTableRowsBlock
                  key={w.worker_id}
                  worker={w}
                  index={index}
                  wData={wData}
                  metaDays={metaDays}
                  maxAttCount={maxAttCount}
                  maxOtCount={maxOtCount}
                  totalColSpan={totalColSpan}
                  dailyLocationStats={dailyLocationStats}
                  fallbackGps={locationStatsByWorker[wid] || null}
                  isGpsOpen={Boolean(openedGpsWorkers[wid])}
                  gpsLoading={Boolean(locationStatsLoadingByWorker[wid])}
                  gpsError={locationStatsErrorByWorker[wid]}
                  onToggleGps={handleToggleGps}
                  isDark={isDark}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TimesheetByWorker;