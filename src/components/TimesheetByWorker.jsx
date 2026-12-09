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
  if (mins <= 0) return '۰ د';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${toPersianDigits(m)} د`;
  if (m === 0) return `${toPersianDigits(h)} س`;
  return `${toPersianDigits(h)}س ${toPersianDigits(m)}د`;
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
      label: 'تایید شده',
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
      label: 'در انتظار امضا',
      color: isDark
        ? 'text-teal-300 bg-teal-500/15 border-teal-400/40 print:text-teal-900 print:bg-teal-50'
        : 'text-teal-800 bg-teal-50 border-teal-600/35',
    },
    PENDING: {
      label: 'در انتظار',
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
      className={`inline-block px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] text-[10px] print:text-[7px] font-semibold border tracking-normal whitespace-nowrap ${color}`}
    >
      {label}
    </span>
  );
};

const WorkerLeaveBadge = ({ leaveRequests = [], leaveStatus, isDark }) => {
  if (!leaveRequests || leaveRequests.length === 0) return null;
  const primary = leaveRequests[0];
  const st = primary.status || leaveStatus;
  const approvalShort =
    st === 'APPROVED'
      ? 'تایید قطعی'
      : st === 'APPROVED_PENDING_SIGN'
      ? 'در انتظار امضا'
      : st === 'SUPERVISOR_APPROVED'
      ? 'تایید سرپرست'
      : st === 'PENDING'
      ? 'در انتظار تایید'
      : st === 'REJECTED'
      ? 'رد شده'
      : primary.status_label || '';

  return (
    <div
      className={`mt-1 print:mt-0.5 px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border text-[9px] print:text-[6.5px] leading-tight text-right ${
        isDark
          ? 'bg-sky-400/10 border-sky-400/30 text-sky-200 print:bg-sky-50 print:border-sky-300 print:text-slate-900'
          : 'bg-sky-50 border-sky-600/25 text-sky-900'
      }`}
    >
      <div className="font-bold whitespace-nowrap">
        {primary.leave_type_name || 'مرخصی'} ({primary.is_paid ? 'با حقوق' : 'بدون حقوق'})
      </div>
      {approvalShort && (
        <div className={`text-[8.5px] print:text-[6px] ${isDark ? 'text-sky-300/90 print:text-slate-700' : 'text-sky-700'}`}>
          {approvalShort}
        </div>
      )}
    </div>
  );
};

const WorkerSvgDonut = ({ stats, isDark, sizeClass = 'w-11 h-11 print:w-8 print:h-8' }) => {
  const comp = stats?.compliance;
  if (!stats || (!comp && stats.total_logs === 0)) {
    return (
      <span className={`text-[10px] print:text-[7px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
        ---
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
            strokeWidth="4.2"
          />
          {segInside > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#10b981"
              strokeWidth="4.2"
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
              strokeWidth="4.2"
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
              strokeWidth="4.2"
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
              strokeWidth="4.2"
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
          className={`text-[9px] font-bold tabular-nums ${
            isDark ? 'fill-slate-100 print:fill-slate-900' : 'fill-slate-900'
          }`}
        >
          {toPersianDigits(effectiveOk)}٪
        </text>
      </svg>
    </div>
  );
};

const WorkerComplianceBlock = ({ comp, isDark }) => {
  if (!comp) {
    return <span className="text-[10px] opacity-40">---</span>;
  }

  const badgeStyleMap = {
    COMPLIANT: isDark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 print:bg-emerald-50 print:text-emerald-900'
      : 'bg-emerald-50 text-emerald-800 border-emerald-600/35',
    EXCUSED: isDark
      ? 'bg-sky-400/15 text-sky-300 border-sky-400/40 print:bg-sky-50 print:text-sky-900'
      : 'bg-sky-50 text-sky-800 border-sky-600/35',
    WARNING: isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/45 print:bg-amber-50 print:text-amber-900'
      : 'bg-amber-50 text-amber-800 border-amber-600/40',
    VIOLATION: isDark
      ? 'bg-red-500/15 text-red-300 border-red-500/45 print:bg-red-50 print:text-red-800'
      : 'bg-red-50 text-red-700 border-red-600/40',
    EXEMPT: isDark
      ? 'bg-slate-500/15 text-slate-300 border-slate-400/30 print:bg-slate-100 print:text-slate-800'
      : 'bg-slate-100 text-slate-700 border-slate-400/40',
    NO_DATA: isDark
      ? 'bg-slate-600/20 text-slate-400 border-slate-500/35 print:bg-slate-100 print:text-slate-700'
      : 'bg-slate-100 text-slate-600 border-slate-400/40',
  };

  return (
    <div className="space-y-1 text-right">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border text-[10px] print:text-[6.5px] font-bold ${
            badgeStyleMap[comp.status] || badgeStyleMap.EXEMPT
          }`}
        >
          <span>{comp.status_label}</span>
          {comp.status !== 'EXEMPT' && comp.status !== 'NO_DATA' && (
            <span className="tabular-nums">({toPersianDigits(comp.score)}٪)</span>
          )}
        </span>
        {comp.policy_name && (
          <span className={`text-[10px] print:text-[6.5px] ${isDark ? 'text-slate-400 print:text-slate-700' : 'text-slate-600'}`}>
            ({comp.policy_name})
          </span>
        )}
      </div>

      {(comp.excuses || []).map((exc, i) => (
        <div
          key={`exc-${i}`}
          className={`text-[9.5px] print:text-[6.5px] px-1.5 py-0.5 print:py-0 rounded-[2px] border ${
            isDark
              ? 'bg-sky-400/10 border-sky-400/30 text-sky-300 print:bg-transparent print:border-0 print:text-slate-800'
              : 'bg-sky-50 border-sky-600/25 text-sky-800 print:bg-transparent print:border-0'
          }`}
        >
          {exc.label} ({formatMinutesShort(exc.minutes)})
        </div>
      ))}

      {(comp.flags || []).map((flg, i) => (
        <div
          key={`flg-${i}`}
          className={`text-[9.5px] print:text-[6.5px] px-1.5 py-0.5 print:py-0 rounded-[2px] border ${
            isDark
              ? 'bg-red-500/10 border-red-500/30 text-red-300 print:bg-transparent print:border-0 print:text-red-800'
              : 'bg-red-50 border-red-600/25 text-red-700 print:bg-transparent print:border-0'
          }`}
        >
          {flg}
        </div>
      ))}
    </div>
  );
};

const ApprovalStepsMiniTable = ({ steps, isDark }) => {
  if (!steps || steps.length === 0) {
    return <span className="text-[10px] opacity-35">-</span>;
  }

  return (
    <table
      className={`print-mini-table min-w-[175px] print:min-w-0 w-full text-[10px] border rounded-[2px] overflow-hidden ${
        isDark ? 'border-slate-400/20 print:border-slate-300' : 'border-slate-900/15'
      }`}
    >
      <thead>
        <tr className={isDark ? 'bg-tactical-surface2 print:bg-slate-100' : 'bg-slate-100'}>
          <th className={`px-1 py-0.5 text-center font-semibold border-b ${isDark ? 'border-slate-400/15 text-slate-300 print:text-slate-800' : 'border-slate-900/10 text-slate-700'}`}>
            مرحله
          </th>
          <th className={`px-1 py-0.5 text-center font-semibold border-b ${isDark ? 'border-slate-400/15 text-slate-300 print:text-slate-800' : 'border-slate-900/10 text-slate-700'}`}>
            وضعیت
          </th>
          <th className={`px-1 py-0.5 text-center font-semibold border-b ${isDark ? 'border-slate-400/15 text-slate-300 print:text-slate-800' : 'border-slate-900/10 text-slate-700'}`}>
            تأییدکننده
          </th>
          <th className={`px-1 py-0.5 text-center font-semibold border-b ${isDark ? 'border-slate-400/15 text-slate-300 print:text-slate-800' : 'border-slate-900/10 text-slate-700'}`}>
            دقیقه
          </th>
        </tr>
      </thead>
      <tbody>
        {steps.map((step, idx) => (
          <tr
            key={idx}
            className={`border-t ${
              isDark
                ? 'border-slate-400/15 even:bg-tactical-canvas/50 print:even:bg-slate-50'
                : 'border-slate-900/10 even:bg-slate-50'
            }`}
          >
            <td className="px-1 py-0.5 text-center tabular-nums">
              {step.step_order !== null && step.step_order !== undefined
                ? toPersianDigits(step.step_order)
                : '-'}
            </td>
            <td className="px-1 py-0.5 text-center">
              <StatusBadge status={step.status} isDark={isDark} />
            </td>
            <td className="px-1 py-0.5 text-center whitespace-nowrap tracking-normal" title={step.approver_position || ''}>
              {step.approver_name || '---'}
            </td>
            <td className="px-1 py-0.5 text-center tabular-nums">
              {toPersianDigits(step.approved_minutes_after ?? 0)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const getDayType = (day) => {
  if (day.is_official_holiday) return 'تعطیل رسمی';
  if (day.is_friday) return 'جمعه';
  return 'عادی';
};

const WorkerTimesheetCard = memo(({
  worker,
  index,
  wData,
  metaDays,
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

  const { maxAttCount, maxOtCount } = useMemo(() => {
    let maxA = 1;
    let maxO = 1;
    days.forEach((d) => {
      if ((d.attendance_logs?.length || 0) > maxA) maxA = d.attendance_logs.length;
      if ((d.overtime_logs?.length || 0) > maxO) maxO = d.overtime_logs.length;
    });
    return {
      maxAttCount: Math.min(3, maxA),
      maxOtCount: Math.min(2, maxO),
    };
  }, [days]);

  const insidePct = gps?.chart_data?.inside_project_percent ?? 0;
  const excusedPct = gps?.chart_data?.excused_percent ?? 0;
  const outsidePct = gps?.chart_data?.outside_project_percent ?? 0;

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <div
      className={`print-worker-card overflow-hidden rounded-[2px] border ${
        isDark
          ? 'bg-tactical-surface1 border-slate-400/20 print:bg-white print:border-slate-400'
          : 'bg-white border-slate-900/20'
      }`}
    >
      <div
        className={`px-3.5 py-2.5 print:px-2 print:py-1 border-b flex flex-wrap items-center justify-between gap-2 ${borderHairline} ${
          isDark
            ? 'bg-tactical-surface2 print:bg-slate-200'
            : 'bg-tactical-lightElevated'
        }`}
      >
        <div className="flex items-center gap-2.5 print:gap-1.5">
          <span
            className={`inline-flex items-center justify-center min-w-[22px] h-6 px-1.5 print:min-w-[16px] print:h-4 print:px-1 print:text-[7.5px] rounded-[2px] border text-[11px] font-bold tabular-nums ${
              isDark
                ? 'bg-tactical-canvas border-sky-400/35 text-sky-300 print:bg-white print:border-slate-400 print:text-slate-900'
                : 'bg-white border-sky-600/35 text-sky-800'
            }`}
          >
            {toPersianDigits(index + 1)}
          </span>
          <div className="leading-tight print:flex print:items-center print:gap-2">
            <h3 className={`font-bold text-xs sm:text-sm print:text-[8.5px] tracking-normal ${textPrimary}`}>
              {worker.worker_name}
            </h3>
            <div className={`text-[10px] print:text-[7.5px] mt-0.5 print:mt-0 tabular-nums tracking-normal ${textSecondary}`}>
              کد پرسنلی: {toPersianDigits(worker.worker_code || '-')}
              {worker.position_title && ` • ${worker.position_title}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 print:gap-1">
          <div
            className={`text-[11px] print:text-[7px] px-2 py-0.5 print:px-1 print:py-0 rounded-[2px] border tabular-nums tracking-normal ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/20 text-slate-200 print:bg-white print:border-slate-300 print:text-slate-900'
                : 'bg-white border-slate-900/15 text-slate-800'
            }`}
          >
            حضور: <strong>{toPersianDigits(summary.total_present_days ?? 0)}</strong> روز
          </div>

          {(summary.total_leave_days ?? 0) > 0 && (
            <div
              className={`text-[11px] print:text-[7px] px-2 py-0.5 print:px-1 print:py-0 rounded-[2px] border tabular-nums tracking-normal ${
                isDark
                  ? 'bg-sky-500/10 border-sky-400/30 text-sky-300 print:bg-white print:border-slate-300 print:text-slate-900'
                  : 'bg-sky-50 border-sky-600/30 text-sky-800'
              }`}
            >
              مرخصی: <strong>{toPersianDigits(summary.total_leave_days)}</strong> روز
            </div>
          )}

          <div
            className={`text-[11px] print:text-[7px] px-2 py-0.5 print:px-1 print:py-0 rounded-[2px] border tabular-nums tracking-normal ${
              isDark
                ? 'bg-tactical-canvas border-sky-400/30 text-sky-300 print:bg-white print:border-slate-300 print:text-slate-900'
                : 'bg-sky-50 border-sky-600/30 text-sky-800'
            }`}
          >
            کل کارکرد:{' '}
            <strong dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_hours ?? 0))}</strong>
          </div>

          <button
            type="button"
            onClick={() => onToggleGps(worker.worker_id)}
            className={`h-7 px-2.5 rounded-[2px] text-[11px] font-semibold inline-flex items-center gap-1.5 border tracking-normal transition-colors no-print ${
              isGpsOpen
                ? isDark
                  ? 'bg-sky-400 text-slate-950 border-sky-400'
                  : 'bg-sky-600 text-white border-sky-600'
                : isDark
                ? 'bg-tactical-canvas text-sky-300 border-sky-400/35 hover:bg-tactical-hover'
                : 'bg-white text-sky-700 border-sky-600/35 hover:bg-sky-50'
            }`}
          >
            <MapPinIcon className="w-3.5 h-3.5" />
            <span>آمار موقعیت مکانی</span>
            <ChevronDownIcon
              className={`w-3 h-3 transition-transform ${isGpsOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {(isGpsOpen || gps) && (
        <div
          className={`border-b p-3 print:p-1 ${borderHairline} ${
            isDark ? 'bg-tactical-canvas/70 print:bg-slate-50' : 'bg-slate-50/75'
          }`}
        >
          {gpsLoading ? (
            <div className="flex items-center gap-2 text-xs text-sky-400 tracking-normal">
              <ArrowPathIcon className="w-4 h-4 animate-spin" />
              <span>در حال دریافت و تحلیل نقاط مکانی...</span>
            </div>
          ) : gpsError ? (
            <div className="text-xs text-red-400 tracking-normal">{gpsError}</div>
          ) : gps ? (
            gps.total_logs === 0 && !comp ? (
              <div className={`text-xs print:text-[7px] text-center py-2 print:py-0.5 tracking-normal ${textSecondary}`}>
                اطلاعات موقعیت مکانی در ساعات موظفی این بازه ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto print:overflow-visible">
                <table
                  className={`print-compact-table w-full text-[11px] border rounded-[2px] border-collapse ${
                    isDark ? 'border-slate-400/20 print:border-slate-300' : 'border-slate-900/15'
                  }`}
                >
                  <thead>
                    <tr
                      className={`border-b tracking-normal ${
                        isDark
                          ? 'bg-tactical-surface2 border-slate-400/20 text-slate-300 print:bg-slate-100 print:text-slate-900'
                          : 'bg-white border-slate-900/15 text-slate-700'
                      }`}
                    >
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline}`}>
                        انطباق مکانی و شواهد
                      </th>
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline}`}>
                        مسافت طی‌شده (کیلومتر)
                      </th>
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline}`}>
                        کل نقاط ثبت‌شده
                      </th>
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline} ${isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'}`}>
                        محدوده مجاز
                      </th>
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline} ${isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'}`}>
                        خارج ناموجه
                      </th>
                      <th className={`px-3 py-1.5 text-center border-e ${borderHairline} ${isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'}`}>
                        خاموشی GPS
                      </th>
                      <th className="px-3 py-1.5 text-center">نمودار دایره‌ای</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className={isDark ? 'bg-tactical-surface1 print:bg-white' : 'bg-white'}>
                      <td className={`px-3 py-2 align-middle border-e ${borderHairline}`}>
                        <WorkerComplianceBlock comp={comp} isDark={isDark} />
                      </td>
                      <td className={`px-3 py-2 text-center font-bold tabular-nums border-e ${borderHairline} ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'}`}>
                        {toPersianDigits(gps.distance_kilometers)}
                      </td>
                      <td className={`px-3 py-2 text-center font-bold tabular-nums border-e ${borderHairline} ${textPrimary}`}>
                        {toPersianDigits(gps.total_logs)}
                      </td>
                      <td className={`px-3 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                        <span className={`font-bold ${isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'}`}>
                          {toPersianDigits(insidePct)}٪
                        </span>{' '}
                        <span className={`text-[10px] print:text-[6.5px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(
                                (tb.inside_assigned_minutes || 0) +
                                  (tb.inside_other_projects_minutes || 0) +
                                  (tb.transit_minutes || 0)
                              )
                            : `${toPersianDigits(gps.raw_counts?.inside ?? 0)} نقطه`})
                        </span>
                        {(tb?.excused_outside_minutes || 0) > 0 && (
                          <div className={`text-[9.5px] print:text-[6.5px] font-bold ${isDark ? 'text-sky-300 print:text-slate-800' : 'text-sky-700'}`}>
                            +{toPersianDigits(excusedPct)}٪ موجه ({formatMinutesShort(tb.excused_outside_minutes)})
                          </div>
                        )}
                      </td>
                      <td className={`px-3 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                        <span className={`font-bold ${isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'}`}>
                          {toPersianDigits(outsidePct)}٪
                        </span>{' '}
                        <span className={`text-[10px] print:text-[6.5px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(tb.unexplained_outside_minutes || 0)
                            : `${toPersianDigits(gps.raw_counts?.outside ?? 0)} نقطه`})
                        </span>
                      </td>
                      <td className={`px-3 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                        <span className={`font-bold ${isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'}`}>
                          {toPersianDigits(gps.chart_data?.gps_off_percent ?? 0)}٪
                        </span>{' '}
                        <span className={`text-[10px] print:text-[6.5px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(tb.gps_off_minutes || 0)
                            : `${toPersianDigits(gps.raw_counts?.off ?? 0)} نقطه`})
                        </span>
                      </td>
                      <td className="px-3 py-1.5 text-center align-middle">
                        <WorkerSvgDonut
                          stats={gps}
                          isDark={isDark}
                          sizeClass="w-11 h-11 print:w-8 print:h-8"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )
          ) : null}
        </div>
      )}

      <div className="overflow-x-auto print:overflow-visible">
        <table className="print-compact-table min-w-full text-[11px] border-collapse">
          <thead
            className={`border-b-2 tracking-normal ${
              isDark
                ? 'bg-tactical-surface2/90 text-slate-200 border-slate-400/25 print:bg-slate-200 print:text-slate-900'
                : 'bg-tactical-lightElevated text-slate-800 border-slate-900/20'
            }`}
          >
            <tr>
              <th className={`px-2.5 py-2 text-right font-bold border-e ${borderHairline}`}>
                روز و تاریخ
              </th>
              <th className={`px-2 py-2 text-center font-bold border-e ${borderHairline}`}>
                نوع روز
              </th>
              <th className={`px-2 py-2 text-center font-bold border-e ${borderHairline}`}>
                وضعیت / مرخصی
              </th>

              {Array.from({ length: maxAttCount }).map((_, idx) => (
                <React.Fragment key={`att-h-${idx}`}>
                  <th
                    className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline} ${
                      isDark ? 'bg-emerald-500/10 text-emerald-300 print:bg-slate-200 print:text-slate-900' : 'bg-emerald-50/70 text-emerald-800'
                    }`}
                  >
                    ورود {toPersianDigits(idx + 1)}
                  </th>
                  <th
                    className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline} ${
                      isDark ? 'bg-red-500/10 text-red-300 print:bg-slate-200 print:text-slate-900' : 'bg-red-50/70 text-red-800'
                    }`}
                  >
                    خروج {toPersianDigits(idx + 1)}
                  </th>
                </React.Fragment>
              ))}

              <th className={`px-2 py-2 text-center font-bold border-e ${borderHairline}`}>
                کارکرد
                <br />
                (کل / شب / جمعه / کسری)
              </th>

              {Array.from({ length: maxOtCount }).map((_, idx) => (
                <React.Fragment key={`ot-h-${idx}`}>
                  <th
                    className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline} ${
                      isDark ? 'bg-amber-500/10 text-amber-300 print:bg-slate-200 print:text-slate-900' : 'bg-amber-50/70 text-amber-800'
                    }`}
                  >
                    اضافه‌کار از {maxOtCount > 1 ? toPersianDigits(idx + 1) : ''}
                  </th>
                  <th
                    className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline} ${
                      isDark ? 'bg-amber-500/10 text-amber-300 print:bg-slate-200 print:text-slate-900' : 'bg-amber-50/70 text-amber-800'
                    }`}
                  >
                    اضافه‌کار تا {maxOtCount > 1 ? toPersianDigits(idx + 1) : ''}
                  </th>
                </React.Fragment>
              ))}

              <th className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline}`}>
                اضافه‌کار
                <br />
                (سیستم)
              </th>
              <th
                className={`px-2 py-2 text-center font-bold border-e whitespace-nowrap ${borderHairline} ${
                  isDark ? 'text-emerald-300 print:text-slate-900' : 'text-emerald-800'
                }`}
              >
                تاییدشده
                <br />
                اضافه‌کار
              </th>
              <th className={`px-2 py-2 text-center font-bold border-e ${borderHairline}`}>
                مراحل تأیید اضافه‌کاری
              </th>
              <th className="px-2 py-2 text-center font-bold whitespace-nowrap">
                پایش مکانی
              </th>
            </tr>
          </thead>

          <tbody>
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
                  ? 'bg-tactical-surface1 hover:bg-tactical-hover border-b-2 border-tactical-canvas print:bg-white'
                  : 'bg-white hover:bg-sky-50/45 border-b-2 border-slate-200'
                : isDark
                ? 'bg-tactical-surface2/80 hover:bg-tactical-hover border-b-2 border-tactical-canvas print:bg-slate-50'
                : 'bg-slate-100/75 hover:bg-sky-50/45 border-b-2 border-slate-200';

              if (day.is_official_holiday) {
                rowBg = isDark
                  ? 'bg-red-950/25 hover:bg-red-950/40 border-b-2 border-tactical-canvas print:bg-red-50/60'
                  : 'bg-red-50/70 hover:bg-red-50 border-b-2 border-red-200';
              } else if (day.is_friday) {
                rowBg = isDark
                  ? 'bg-amber-950/20 hover:bg-amber-950/35 border-b-2 border-tactical-canvas print:bg-amber-50/60'
                  : 'bg-amber-50/60 hover:bg-amber-50 border-b-2 border-amber-200';
              }

              return (
                <tr
                  key={`${worker.worker_id}-${day.gregorian_date}`}
                  className={`transition-colors duration-150 print-row-avoid-break ${rowBg}`}
                >
                  <td
                    className={`px-2.5 py-2 text-right border-e border-s-[3px] whitespace-nowrap ${borderHairline} ${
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
                    <div className="print:flex print:items-center print:gap-1.5">
                      <div className={`font-bold tracking-normal ${textPrimary}`}>
                        {day.weekday_name}
                      </div>
                      <div className={`text-[10px] print:text-[7px] mt-0.5 print:mt-0 tabular-nums ${textSecondary}`}>
                        {toPersianDigits(day.jalali_date)}
                      </div>
                    </div>
                    {day.holiday_title && (
                      <div
                        className={`text-[9px] print:text-[6.5px] mt-0.5 print:mt-0 font-semibold tracking-normal ${
                          isDark ? 'text-red-400 print:text-red-800' : 'text-red-600'
                        }`}
                      >
                        {day.holiday_title}
                      </div>
                    )}
                  </td>

                  <td className={`px-2 py-2 text-center border-e whitespace-nowrap ${borderHairline}`}>
                    <span
                      className={`inline-block px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] text-[10px] print:text-[6.5px] font-semibold border tracking-normal ${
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

                  <td className={`px-2 py-2 text-center border-e align-middle ${borderHairline}`}>
                    <StatusBadge
                      status={isIncomplete ? 'خروج نخورده' : day.status}
                      isDark={isDark}
                    />
                    <WorkerLeaveBadge
                      leaveRequests={day.leave_requests}
                      leaveStatus={day.leave_status}
                      isDark={isDark}
                    />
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
                          className={`px-2 py-2 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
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
                            <span className="opacity-30">-</span>
                          )}
                          {isLastCol && extraAttLogs.length > 0 && (
                            <span className="block print:inline print:ms-0.5 text-[9px] print:text-[6.5px] text-sky-400 print:text-slate-700 mt-0.5 print:mt-0">
                              +{toPersianDigits(extraAttLogs.length)}
                            </span>
                          )}
                        </td>

                        <td
                          dir="ltr"
                          className={`px-2 py-2 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
                        >
                          {log?.time_out ? (
                            <span
                              className={`font-bold ${
                                isDark ? 'text-red-400 print:text-slate-900' : 'text-red-600'
                              }`}
                            >
                              {toPersianDigits(log.time_out)}
                              {nextDay && (
                                <span className="text-[9px] print:text-[6.5px] ms-0.5 text-amber-400 print:text-slate-700">(+۱)</span>
                              )}
                            </span>
                          ) : log?.time_in ? (
                            <span className="text-[10px] print:text-[7px] text-amber-400 print:text-slate-800 font-semibold">باز</span>
                          ) : (
                            <span className="opacity-30">-</span>
                          )}
                        </td>
                      </React.Fragment>
                    );
                  })}

                  <td className={`px-2 py-2 text-center border-e align-middle ${borderHairline}`}>
                    <div className="flex flex-wrap items-center justify-center gap-1 print:gap-0.5">
                      <div
                        className={`text-[11px] print:text-[7.5px] px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border print:border-0 inline-flex items-center gap-1 print:gap-0.5 ${
                          isDark
                            ? 'bg-tactical-canvas text-sky-300 border-slate-400/20 print:bg-transparent print:text-slate-900'
                            : 'bg-sky-50/70 text-sky-900 border-slate-900/15 print:bg-transparent'
                        }`}
                      >
                        <span className={`text-[9.5px] print:text-[7px] ${textSecondary}`}>کل:</span>
                        <span dir="ltr" className="font-bold tabular-nums">
                          {day.hours_worked > 0
                            ? toPersianDigits(decimalHoursToHHMM(day.hours_worked))
                            : '-'}
                        </span>
                      </div>

                      {day.night_hours > 0 && (
                        <div
                          className={`text-[9.5px] print:text-[7px] px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border print:border-0 inline-flex items-center gap-1 print:gap-0.5 ${
                            isDark
                              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35 print:bg-transparent print:text-slate-800'
                              : 'bg-indigo-50 text-indigo-800 border-indigo-600/30 print:bg-transparent'
                          }`}
                        >
                          شب:
                          <span dir="ltr" className="font-bold tabular-nums">
                            {toPersianDigits(decimalHoursToHHMM(day.night_hours))}
                          </span>
                        </div>
                      )}

                      {day.friday_hours > 0 && (
                        <div
                          className={`text-[9.5px] print:text-[7px] px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border print:border-0 inline-flex items-center gap-1 print:gap-0.5 ${
                            isDark
                              ? 'bg-rose-500/15 text-rose-300 border-rose-400/35 print:bg-transparent print:text-slate-800'
                              : 'bg-rose-50 text-rose-800 border-rose-600/30 print:bg-transparent'
                          }`}
                        >
                          جمعه:
                          <span dir="ltr" className="font-bold tabular-nums">
                            {toPersianDigits(decimalHoursToHHMM(day.friday_hours))}
                          </span>
                        </div>
                      )}

                      {day.deficit_hours > 0 && (
                        <div
                          className={`text-[9.5px] print:text-[7px] px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border print:border-0 inline-flex items-center gap-1 print:gap-0.5 ${
                            isDark
                              ? 'bg-amber-500/15 text-amber-300 border-amber-400/35 print:bg-transparent print:text-red-800'
                              : 'bg-amber-50 text-amber-800 border-amber-600/30 print:bg-transparent'
                          }`}
                        >
                          کسری:
                          <span dir="ltr" className="font-bold tabular-nums">
                            {toPersianDigits(decimalHoursToHHMM(day.deficit_hours))}
                          </span>
                        </div>
                      )}
                    </div>
                  </td>

                  {Array.from({ length: maxOtCount }).map((_, idx) => {
                    const ot = otLogs[idx];
                    return (
                      <React.Fragment key={`ot-c-${idx}`}>
                        <td
                          dir="ltr"
                          className={`px-2 py-2 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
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
                            <span className="opacity-30">-</span>
                          )}
                        </td>
                        <td
                          dir="ltr"
                          className={`px-2 py-2 text-center border-e tabular-nums whitespace-nowrap ${borderHairline}`}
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
                            <span className="opacity-30">-</span>
                          )}
                        </td>
                      </React.Fragment>
                    );
                  })}

                  <td
                    dir="ltr"
                    className={`px-2 py-2 text-center border-e tabular-nums font-semibold whitespace-nowrap ${borderHairline} ${
                      day.calculated_overtime > 0
                        ? isDark
                          ? 'text-purple-300 print:text-slate-900'
                          : 'text-purple-700'
                        : 'opacity-35'
                    }`}
                  >
                    {day.calculated_overtime > 0
                      ? toPersianDigits(decimalHoursToHHMM(day.calculated_overtime))
                      : '-'}
                  </td>

                  <td
                    dir="ltr"
                    className={`px-2 py-2 text-center border-e tabular-nums font-bold whitespace-nowrap ${borderHairline} ${
                      day.overtime_hours > 0
                        ? isDark
                          ? 'text-emerald-300 bg-emerald-500/5 print:bg-transparent print:text-slate-900'
                          : 'text-emerald-800 bg-emerald-50/45 print:bg-transparent'
                        : 'opacity-35'
                    }`}
                  >
                    {day.overtime_hours > 0
                      ? toPersianDigits(decimalHoursToHHMM(day.overtime_hours))
                      : '-'}
                  </td>

                  <td className={`px-2 py-1.5 text-center border-e align-middle ${borderHairline}`}>
                    {otLogs.length > 0 ? (
                      <div className="flex flex-col gap-1 print:gap-0.5">
                        {otLogs.map((ot) => (
                          <ApprovalStepsMiniTable
                            key={ot.id}
                            steps={otMap[ot.id] || []}
                            isDark={isDark}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="opacity-30">-</span>
                    )}
                  </td>

                  <td className="px-2 py-1.5 text-center align-middle whitespace-nowrap">
                    {dayComp ? (
                      <div className="inline-flex items-center justify-center gap-1.5 print:gap-1">
                        <WorkerSvgDonut
                          stats={dayGps}
                          isDark={isDark}
                          sizeClass="w-8 h-8 print:w-6 print:h-6"
                        />
                        <div className="leading-tight text-right">
                          <div className={`text-[9.5px] print:text-[6.5px] font-bold ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'}`}>
                            {dayComp.status_label}
                          </div>
                          <div className={`text-[9px] print:text-[6px] tabular-nums ${textSecondary}`}>
                            {toPersianDigits(dayGps.distance_kilometers)} کم
                          </div>
                        </div>
                      </div>
                    ) : (
                      <span className="opacity-30">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr
              className={`border-t-2 font-bold tracking-normal ${
                isDark
                  ? 'bg-tactical-surface2 border-sky-400/35 text-slate-100 print:bg-slate-200 print:text-slate-900'
                  : 'bg-tactical-lightElevated border-sky-600/35 text-slate-900'
              }`}
            >
              <td colSpan={3} className={`px-2.5 py-2 text-right border-e ${borderHairline}`}>
                جمع کل: حضور {toPersianDigits(summary.total_present_days ?? 0)} | غیبت{' '}
                {toPersianDigits(summary.total_absent_days ?? 0)} | مرخصی{' '}
                {toPersianDigits(summary.total_leave_days ?? 0)} روز
              </td>
              <td colSpan={maxAttCount * 2} className={`px-2 py-2 text-center border-e ${borderHairline}`}>
                باحقوق: {toPersianDigits(summary.total_paid_leave_days ?? 0)} | بدون‌حقوق:{' '}
                {toPersianDigits(summary.total_unpaid_leave_days ?? 0)}
              </td>
              <td className={`px-2 py-2 text-center border-e tabular-nums ${borderHairline}`}>
                <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_hours ?? 0))}</span>
                {(summary.total_night_hours ?? 0) > 0 && (
                  <span className="ms-1.5 text-[9.5px] print:text-[6.5px]">
                    (شب: <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_night_hours))}</span>)
                  </span>
                )}
                {(summary.total_deficit_hours ?? 0) > 0 && (
                  <span className="ms-1.5 text-[9.5px] print:text-[6.5px]">
                    (کسری: <span dir="ltr">{toPersianDigits(decimalHoursToHHMM(summary.total_deficit_hours))}</span>)
                  </span>
                )}
              </td>
              <td colSpan={maxOtCount * 2} className={`px-2 py-2 text-center border-e ${borderHairline}`}>
                -
              </td>
              <td dir="ltr" className={`px-2 py-2 text-center border-e tabular-nums ${borderHairline}`}>
                {toPersianDigits(decimalHoursToHHMM(summary.total_calculated_overtime ?? 0))}
              </td>
              <td dir="ltr" className={`px-2 py-2 text-center border-e tabular-nums ${borderHairline}`}>
                {toPersianDigits(decimalHoursToHHMM(summary.total_overtime_hours ?? 0))}
              </td>
              <td colSpan={2} className="px-2 py-2 text-center">
                -
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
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

  if (!workers || workers.length === 0) {
    return (
      <div
        className={`p-6 text-center text-xs rounded-[2px] border border-dashed tracking-normal ${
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
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <div className="space-y-5 print:space-y-2 mt-2 print:mt-1">
      <div className="flex items-center justify-between gap-2 print:mb-0.5">
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-4 rounded-[1px] print:hidden ${isDark ? 'bg-sky-400' : 'bg-sky-600'}`} />
          <h3 className={`text-sm font-bold tracking-normal print:text-[9px] ${textPrimary}`}>
            کارنامه تفکیکی تردد، مرخصی و اضافه‌کاری بر اساس پرسنل
          </h3>
        </div>
        <span className={`text-[11px] tabular-nums tracking-normal print:text-[8px] ${textSecondary}`}>
          {toPersianDigits(workers.length)} نفر
        </span>
      </div>

      {workers.map((w, index) => {
        const wData = byWorker[w.worker_id];
        if (!wData) return null;
        const wid = String(w.worker_id);

        return (
          <WorkerTimesheetCard
            key={w.worker_id}
            worker={w}
            index={index}
            wData={wData}
            metaDays={metaDays}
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
    </div>
  );
};

export default TimesheetByWorker;