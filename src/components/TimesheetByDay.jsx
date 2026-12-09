import React, { useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowPathIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  PaperAirplaneIcon,
  SignalIcon,
} from '@heroicons/react/24/outline';
import { decimalHoursToHHMM } from '../utils/dateUtils';
import {
  sendAttendanceSms,
  refreshAttendanceSmsStatus,
  fetchAttendanceSmsLogs,
} from '../features/attendance/attendanceSlice';

const toPersianDigits = (value) =>
  String(value ?? '').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

const formatMinutesShort = (minutes) => {
  const mins = Number(minutes) || 0;
  if (mins <= 0) return '۰د';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${toPersianDigits(m)}د`;
  if (m === 0) return `${toPersianDigits(h)}س`;
  return `${toPersianDigits(h)}س${toPersianDigits(m)}د`;
};

const JALALI_MONTH_NAMES = [
  '',
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const formatDayJalaliTitle = (day) => {
  const monthName = JALALI_MONTH_NAMES[Number(day.month)] || toPersianDigits(day.month);
  const y = toPersianDigits(day.year);
  const m = toPersianDigits(String(day.month).padStart(2, '0'));
  const d = toPersianDigits(String(day.day).padStart(2, '0'));
  return `${day.weekday_name} ${toPersianDigits(day.day)} ${monthName} ${y} (${y}/${m}/${d})`;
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

const StatusBadge = ({ status }) => {
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const isDark = mode === 'dark';
  const { label, color } = getStatusInfo(status, isDark);
  return (
    <span
      className={`inline-block px-1 py-0 rounded-[2px] text-[9.5px] print:text-[6.5px] leading-tight font-semibold border tracking-normal whitespace-nowrap ${color}`}
    >
      {label}
    </span>
  );
};

const LeaveInlineTag = ({ leaveRequests = [], leaveStatus, isDark }) => {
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

  const fullTitle = `${primary.leave_type_name || 'مرخصی'} (${primary.is_paid ? 'با حقوق' : 'بدون حقوق'}) - ${approvalShort}`;

  return (
    <span
      title={fullTitle}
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

const ComplianceCell = ({ stats, isDark }) => {
  const comp = stats?.compliance;
  if (!comp) {
    return (
      <span className={`text-[9.5px] print:text-[6.5px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
        -
      </span>
    );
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

  const excuses = comp.excuses || [];
  const flags = comp.flags || [];
  const detailTooltip = [
    comp.policy_name ? `قانون: ${comp.policy_name}` : '',
    ...excuses.map((e) => `توجیه: ${e.label} (${e.minutes} دقیقه)`),
    ...flags.map((f) => `هشدار: ${f}`),
  ]
    .filter(Boolean)
    .join(' | ');

  return (
    <div title={detailTooltip} className="flex items-center gap-1 whitespace-nowrap">
      <span
        className={`inline-flex items-center gap-0.5 px-1 py-0 rounded-[2px] border text-[9px] print:text-[6.2px] leading-tight font-bold whitespace-nowrap ${
          badgeStyleMap[comp.status] || badgeStyleMap.EXEMPT
        }`}
      >
        <span>{comp.status_label}</span>
        {comp.status !== 'EXEMPT' && comp.status !== 'NO_DATA' && (
          <span className="tabular-nums">({toPersianDigits(comp.score)}٪)</span>
        )}
      </span>

      {comp.policy_name && (
        <span
          className={`text-[9px] print:text-[6px] truncate max-w-[75px] print:max-w-[55px] ${
            isDark ? 'text-slate-400 print:text-slate-700' : 'text-slate-600'
          }`}
        >
          {comp.policy_name}
        </span>
      )}

      {excuses.length > 0 && (
        <span
          className={`text-[8.5px] print:text-[6px] px-1 py-0 rounded-[2px] border truncate max-w-[95px] print:max-w-[65px] ${
            isDark
              ? 'bg-sky-400/10 border-sky-400/30 text-sky-300 print:bg-transparent print:border-0 print:text-slate-800'
              : 'bg-sky-50 border-sky-600/25 text-sky-800 print:bg-transparent print:border-0'
          }`}
        >
          {excuses[0].label}
          {excuses.length > 1 ? ` +${toPersianDigits(excuses.length - 1)}` : ''}
        </span>
      )}

      {flags.length > 0 && (
        <span
          className={`text-[8.5px] print:text-[6px] px-1 py-0 rounded-[2px] border truncate max-w-[95px] print:max-w-[65px] ${
            isDark
              ? 'bg-red-500/10 border-red-500/30 text-red-300 print:bg-transparent print:border-0 print:text-red-800'
              : 'bg-red-50 border-red-600/25 text-red-700 print:bg-transparent print:border-0'
          }`}
        >
          {flags[0]}
          {flags.length > 1 ? ` +${toPersianDigits(flags.length - 1)}` : ''}
        </span>
      )}
    </div>
  );
};

const DailyGpsMiniDonut = ({ stats, isDark }) => {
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
      className="inline-flex items-center justify-center mx-auto shrink-0"
      title={`محدوده مجاز: ${inside}% | خروج موجه: ${excused}% | خارج ناموجه: ${outside}% | خاموشی GPS: ${off}%`}
    >
      <svg
        viewBox="0 0 36 36"
        className="w-6 h-6 print:w-4 print:h-4 overflow-visible"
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

const AttendanceSmsMiniList = ({ logs = [], onRefresh, refreshingId, isLoading }) => {
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  if (isLoading) {
    return (
      <span className={`text-[9px] inline-flex items-center gap-0.5 no-print ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>
        <ArrowPathIcon className="w-2.5 h-2.5 animate-spin" />
        لاگ...
      </span>
    );
  }

  if (!logs.length) {
    return <span className="text-[9px] text-slate-500 no-print">بدون لاگ</span>;
  }

  return (
    <div className="inline-flex items-center gap-1 no-print">
      {logs.map((log) => {
        const statusLabel =
          log.delivery_status === 'DELIVERED'
            ? 'تحویل'
            : log.delivery_status === 'FAILED'
            ? 'ناموفق'
            : log.delivery_status === 'SENT'
            ? 'ارسال'
            : 'نامشخص';

        const statusColor =
          log.delivery_status === 'DELIVERED'
            ? isDark
              ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15'
              : 'text-emerald-800 border-emerald-600/35 bg-emerald-50'
            : log.delivery_status === 'FAILED'
            ? isDark
              ? 'text-red-300 border-red-500/40 bg-red-500/15'
              : 'text-red-700 border-red-600/35 bg-red-50'
            : log.delivery_status === 'SENT'
            ? isDark
              ? 'text-amber-300 border-amber-500/40 bg-amber-500/15'
              : 'text-amber-800 border-amber-600/35 bg-amber-50'
            : isDark
            ? 'text-slate-400 border-slate-400/20 bg-tactical-surface2'
            : 'text-slate-600 border-slate-300 bg-slate-50';

        const canRefresh = !['DELIVERED', 'FAILED'].includes(log.delivery_status);

        return (
          <span
            key={log.id}
            className={`inline-flex items-center gap-0.5 text-[9px] border rounded-[2px] px-1 py-0 ${statusColor}`}
          >
            <span className="font-semibold">{statusLabel}</span>
            {canRefresh && (
              <button
                type="button"
                onClick={() => onRefresh(log.id)}
                disabled={refreshingId === log.id}
                title="استعلام وضعیت از مخابرات"
                className="p-0.5 disabled:opacity-50"
              >
                {refreshingId === log.id ? (
                  <ArrowPathIcon className="w-2.5 h-2.5 animate-spin" />
                ) : (
                  <MagnifyingGlassIcon className="w-2.5 h-2.5" />
                )}
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
};

const ApprovalStepsCompactInline = ({ steps, isDark }) => {
  if (!steps || steps.length === 0) {
    return <span className="text-[9.5px] opacity-30">-</span>;
  }

  return (
    <div className="flex items-center gap-1 whitespace-nowrap">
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

const TimesheetByDay = ({
  meta,
  byDay,
  onFetchDayGps,
  onFetchSingleWorkerDayGps,
  loadingGpsKey,
  isBulkGpsRunning,
}) => {
  const dispatch = useDispatch();
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const smsSendingKey = useSelector((s) => s.attendance.smsSendingKey);
  const smsRefreshingId = useSelector((s) => s.attendance.smsRefreshingId);
  const smsLogsByKey = useSelector((s) => s.attendance.smsLogsByKey || {});
  const smsLogsLoadingKey = useSelector((s) => s.attendance.smsLogsLoadingKey);
  const dailyLocationStats = useSelector((s) => s.attendance.dailyLocationStats || {});

  const [openedSmsKey, setOpenedSmsKey] = useState({});

  const { maxAttCount, maxOtCount } = useMemo(() => {
    let maxA = 1;
    let maxO = 1;
    (meta?.days || []).forEach((d) => {
      const dayWorkers = byDay?.[d.gregorian_date]?.workers || [];
      dayWorkers.forEach((w) => {
        if ((w.attendance_logs?.length || 0) > maxA) maxA = w.attendance_logs.length;
        if ((w.overtime_logs?.length || 0) > maxO) maxO = w.overtime_logs.length;
      });
    });
    return {
      maxAttCount: Math.min(3, maxA),
      maxOtCount: Math.min(2, maxO),
    };
  }, [meta, byDay]);

  if (!meta?.days?.length) {
    return (
      <div
        className={`mt-2 p-4 text-center border border-dashed rounded-[2px] text-xs tracking-normal ${
          isDark
            ? 'bg-tactical-surface1 border-slate-400/20 text-slate-400'
            : 'bg-white border-slate-900/15 text-slate-500'
        }`}
      >
        داده‌ای برای نمایش وجود ندارد.
      </div>
    );
  }

  const handleSendAttendanceSms = (workerId, dateStr) => {
    const key = `${workerId}-${dateStr}`;
    setOpenedSmsKey((prev) => ({ ...prev, [key]: true }));
    dispatch(sendAttendanceSms({ worker_id: workerId, date: dateStr }));
  };

  const handleToggleSmsLogs = (workerId, dateStr) => {
    const key = `${workerId}-${dateStr}`;
    const isOpen = !!openedSmsKey[key];
    setOpenedSmsKey((prev) => ({ ...prev, [key]: !isOpen }));
    if (!isOpen && !smsLogsByKey[key]) {
      dispatch(fetchAttendanceSmsLogs({ worker_id: workerId, date: dateStr }));
    }
  };

  const handleRefreshAttendanceSms = (logId, workerId, dateStr) => {
    dispatch(refreshAttendanceSmsStatus({ log_id: logId, worker_id: workerId, date: dateStr }));
  };

  const rows = [];
  meta.days.forEach((day, dayIndex) => {
    const dayKey = day.gregorian_date;
    const dayData = byDay[dayKey] || { workers: [] };
    const dayWorkers = dayData.workers;

    rows.push({ type: 'dayHeader', day, dayIndex, totalWorkers: dayWorkers.length });

    if (dayWorkers.length === 0) {
      rows.push({ type: 'empty', day, dayIndex });
    } else {
      dayWorkers.forEach((worker, wIndex) => {
        rows.push({ type: 'worker', day, dayIndex, worker, workerIndex: wIndex + 1 });
      });
    }
  });

  const totalColSpan = 13 + maxAttCount * 2 + maxOtCount * 2;
  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <div className="space-y-1.5 print:space-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className={`w-1 h-3.5 rounded-[1px] print:hidden ${isDark ? 'bg-sky-400' : 'bg-sky-600'}`} />
          <h3 className={`text-xs font-bold tracking-normal print:text-[8.5px] ${textPrimary}`}>
            جدول تفکیکی تردد، اضافه‌کاری و پایش مکانی روزانه
          </h3>
        </div>
        <span className={`text-[10.5px] tabular-nums tracking-normal print:text-[7.5px] ${textSecondary}`}>
          {toPersianDigits(meta.days.length)} روز کاری / تقویمی
        </span>
      </div>

      <div
        className={`overflow-x-auto rounded-[2px] border max-h-[80vh] overflow-y-auto print:max-h-none print:overflow-visible ${
          isDark
            ? 'border-slate-400/20 bg-tactical-surface1 print:bg-white print:border-slate-400'
            : 'border-slate-900/20 bg-white'
        }`}
      >
        <table className="print-compact-table w-full text-[10.5px] leading-tight border-collapse">
          <thead className="sticky top-0 z-20 print:static">
            <tr
              className={`border-b tracking-normal whitespace-nowrap ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/30 text-slate-200 print:bg-slate-200 print:text-slate-900'
                  : 'bg-tactical-lightElevated border-slate-900/25 text-slate-800'
              }`}
            >
              <th
                className={`px-2 py-1.5 text-right font-bold sticky right-0 z-30 border-e print:static ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/25 print:bg-slate-200'
                    : 'bg-tactical-lightElevated border-slate-900/20'
                }`}
              >
                ردیف / نام پرسنل
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                وضعیت / مرخصی
              </th>

              {Array.from({ length: maxAttCount }).map((_, idx) => (
                <React.Fragment key={`d-att-h-${idx}`}>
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

              {Array.from({ length: maxOtCount }).map((_, idx) => (
                <React.Fragment key={`d-ot-h-${idx}`}>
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
                مراحل تأیید
              </th>
              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e-2 ${
                  isDark ? 'border-slate-400/35' : 'border-slate-900/25'
                }`}
              >
                کارکرد (کل / شب / جمعه)
              </th>

              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                  isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'
                }`}
              >
                انطباق مکانی و شواهد
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                مسافت (کم)
              </th>
              <th className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline}`}>
                نقاط
              </th>
              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                  isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'
                }`}
              >
                محدوده مجاز
              </th>
              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                  isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'
                }`}
              >
                خارج ناموجه
              </th>
              <th
                className={`px-1.5 py-1.5 text-center font-bold border-e ${borderHairline} ${
                  isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'
                }`}
              >
                خاموشی GPS
              </th>
              <th className="px-1.5 py-1.5 text-center font-bold">
                نمودار
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => {
              if (row.type === 'dayHeader') {
                const { day, totalWorkers } = row;
                const isHoliday = day.is_official_holiday;
                const isFriday = day.is_friday;
                const isThisDayLoading = loadingGpsKey === `day:${day.gregorian_date}`;

                return (
                  <tr
                    key={`header-${day.gregorian_date}`}
                    className={`print-day-header border-t border-b ${
                      isDark
                        ? 'border-t-sky-400/40 border-b-slate-400/25 bg-tactical-canvas print:bg-slate-200'
                        : 'border-t-sky-600/40 border-b-slate-900/20 bg-slate-200/90'
                    }`}
                  >
                    <td colSpan={totalColSpan} className="px-2.5 py-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold text-[11px] print:text-[7.5px] tracking-normal tabular-nums ${
                              isDark ? 'text-sky-300 print:text-slate-900' : 'text-slate-900'
                            }`}
                          >
                            {formatDayJalaliTitle(day)}
                          </span>
                          <span
                            className={`px-1.5 py-0 rounded-[2px] text-[9.5px] print:text-[6.5px] font-semibold border tracking-normal ${
                              isHoliday
                                ? isDark
                                  ? 'bg-red-500/15 text-red-300 border-red-500/40 print:bg-red-50 print:text-red-800'
                                  : 'bg-red-50 text-red-700 border-red-600/35'
                                : isFriday
                                ? isDark
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 print:bg-amber-50 print:text-amber-800'
                                  : 'bg-amber-50 text-amber-800 border-amber-600/35'
                                : isDark
                                ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20 print:bg-white print:text-slate-800'
                                : 'bg-white text-slate-700 border-slate-900/15'
                            }`}
                          >
                            {isHoliday ? day.holiday_title || 'تعطیل رسمی' : isFriday ? 'جمعه' : 'روز عادی'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] print:text-[7px] font-semibold px-1.5 py-0 rounded-[2px] border tabular-nums tracking-normal ${
                              isDark
                                ? 'text-slate-200 bg-tactical-surface2 border-slate-400/20 print:bg-white print:text-slate-900'
                                : 'text-slate-800 bg-white border-slate-900/15'
                            }`}
                          >
                            پرسنل: {toPersianDigits(totalWorkers)} نفر
                          </span>

                          {totalWorkers > 0 && onFetchDayGps && (
                            <button
                              type="button"
                              disabled={isBulkGpsRunning || isThisDayLoading}
                              onClick={() => onFetchDayGps(day.gregorian_date)}
                              className={`h-5 px-1.5 rounded-[2px] border text-[9.5px] font-semibold inline-flex items-center gap-1 tracking-normal transition-colors disabled:opacity-50 no-print ${
                                isDark
                                  ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/20'
                                  : 'bg-white border-emerald-600/40 text-emerald-800 hover:bg-emerald-50'
                              }`}
                              title="محاسبه آمار موقعیت مکانی فقط برای این روز"
                            >
                              {isThisDayLoading ? (
                                <ArrowPathIcon className="w-2.5 h-2.5 animate-spin" />
                              ) : (
                                <SignalIcon className="w-2.5 h-2.5" />
                              )}
                              <span>مکانی روز</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              }

              if (row.type === 'empty') {
                return (
                  <tr key={`empty-${row.day.gregorian_date}`}>
                    <td
                      colSpan={totalColSpan}
                      className={`px-2 py-1.5 text-center text-[10px] tracking-normal ${textSecondary}`}
                    >
                      هیچ کارگری در این روز ثبت نشده است.
                    </td>
                  </tr>
                );
              }

              const { day, worker, workerIndex } = row;
              const attendanceLogs = worker.attendance_logs || [];
              const overtimeLogs = worker.overtime_logs || [];
              const overtimeApprovals = worker.overtime_approvals || [];
              const extraAttLogs = attendanceLogs.slice(3);
              const isIncomplete = attendanceLogs.some((l) => l.time_in && !l.time_out);
              const isEven = workerIndex % 2 === 1;

              const smsKey = `${worker.worker_id}-${day.gregorian_date}`;
              const currentLogs =
                smsLogsByKey[smsKey] !== undefined ? smsLogsByKey[smsKey] : worker.sms_logs || [];
              const hasSuccessfulOrPendingSms = currentLogs.some((l) =>
                ['SENT', 'DELIVERED'].includes(l.delivery_status)
              );
              const isSmsAlreadySent =
                currentLogs.length > 0 ? hasSuccessfulOrPendingSms : Boolean(worker.sms_sent);

              const isSmsOpen = !!openedSmsKey[smsKey];
              const isSmsLogsLoading = smsLogsLoadingKey === smsKey;
              const isSending = smsSendingKey === smsKey;

              const gpsKey = `${worker.worker_id}:${day.gregorian_date}`;
              const gps = dailyLocationStats[gpsKey];
              const tb = gps?.compliance?.time_breakdown;
              const isRowGpsLoading =
                loadingGpsKey === `row:${gpsKey}` || loadingGpsKey === `day:${day.gregorian_date}`;

              const rowBgClass = isEven
                ? isDark
                  ? 'bg-tactical-surface1 hover:bg-tactical-hover border-b border-slate-400/15 print:bg-white'
                  : 'bg-white hover:bg-sky-50/50 border-b border-slate-200'
                : isDark
                ? 'bg-tactical-surface2/75 hover:bg-tactical-hover border-b border-slate-400/15 print:bg-slate-50'
                : 'bg-slate-50/90 hover:bg-sky-50/50 border-b border-slate-200';

              const stickyBgClass = isEven
                ? isDark
                  ? 'bg-tactical-surface1 print:bg-white'
                  : 'bg-white'
                : isDark
                ? 'bg-tactical-surface2 print:bg-slate-50'
                : 'bg-slate-50';

              return (
                <tr
                  key={`${day.gregorian_date}-${worker.worker_id}`}
                  className={`transition-colors duration-100 print-row-avoid-break ${rowBgClass}`}
                >
                  <td
                    className={`px-2 py-1 text-right font-bold sticky right-0 z-10 border-e border-s-2 align-middle whitespace-nowrap print:static print:border-s ${borderHairline} ${stickyBgClass} ${textPrimary} ${
                      isEven
                        ? isDark
                          ? 'border-s-sky-400/50'
                          : 'border-s-sky-600/50'
                        : isDark
                        ? 'border-s-amber-400/50'
                        : 'border-s-amber-600/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 print:gap-1">
                      <span
                        className={`inline-flex items-center justify-center min-w-[18px] h-4 px-1 print:min-w-[13px] print:h-3 print:px-0.5 print:text-[6.5px] rounded-[2px] text-[9.5px] font-bold tabular-nums border shrink-0 ${
                          isDark
                            ? 'bg-tactical-canvas border-slate-400/20 text-slate-300 print:bg-slate-100 print:text-slate-800 print:border-slate-300'
                            : 'bg-white border-slate-900/15 text-slate-700'
                        }`}
                      >
                        {toPersianDigits(workerIndex)}
                      </span>
                      <span className="tracking-normal truncate max-w-[135px] print:max-w-none" title={`${worker.worker_name}${worker.position_title ? ` (${worker.position_title})` : ''}`}>
                        {worker.worker_name}
                      </span>
                      {worker.position_title && (
                        <span className={`text-[9px] font-normal truncate max-w-[75px] print:hidden ${textSecondary}`}>
                          • {worker.position_title}
                        </span>
                      )}

                      {worker.status === 'PRESENT' && onFetchSingleWorkerDayGps && (
                        <button
                          type="button"
                          disabled={isBulkGpsRunning || isRowGpsLoading}
                          onClick={() => onFetchSingleWorkerDayGps(worker.worker_id, day.gregorian_date)}
                          title="دریافت آمار مکانی این فرد در همین روز"
                          className={`ms-auto p-0.5 rounded-[2px] border transition-colors no-print ${
                            gps
                              ? isDark
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-600/35 text-emerald-700'
                              : isDark
                              ? 'bg-tactical-canvas border-slate-400/20 text-sky-400 hover:border-sky-400/50'
                              : 'bg-white border-slate-900/15 text-sky-700 hover:border-sky-600/50'
                          }`}
                        >
                          {isRowGpsLoading ? (
                            <ArrowPathIcon className="w-2.5 h-2.5 animate-spin" />
                          ) : (
                            <MapPinIcon className="w-2.5 h-2.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>

                  <td className={`px-1.5 py-1 border-e align-middle whitespace-nowrap ${borderHairline}`}>
                    <div className="flex items-center justify-center gap-1 print:gap-0.5">
                      <StatusBadge status={isIncomplete ? 'خروج نخورده' : worker.status} />

                      <LeaveInlineTag
                        leaveRequests={worker.leave_requests}
                        leaveStatus={worker.leave_status}
                        isDark={isDark}
                      />

                      {worker.status === 'ABSENT' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleSendAttendanceSms(worker.worker_id, day.gregorian_date)
                            }
                            disabled={isSending || isSmsAlreadySent}
                            title={
                              isSmsAlreadySent ? 'پیامک قبلاً ارسال شده است' : 'ارسال پیامک یادآوری'
                            }
                            className={`inline-flex items-center gap-0.5 px-1 py-0 text-[9px] font-semibold rounded-[2px] border leading-tight transition-colors no-print ${
                              isSmsAlreadySent
                                ? isDark
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 cursor-not-allowed'
                                  : 'border-emerald-600/35 bg-emerald-50 text-emerald-800 cursor-not-allowed'
                                : isDark
                                ? 'border-red-500/45 bg-red-500/15 text-red-300 hover:bg-red-500/25 disabled:opacity-50'
                                : 'border-red-600/35 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50'
                            }`}
                          >
                            {isSending ? (
                              <ArrowPathIcon className="w-2.5 h-2.5 animate-spin" />
                            ) : isSmsAlreadySent ? (
                              <CheckIcon className="w-2.5 h-2.5" />
                            ) : (
                              <PaperAirplaneIcon className="w-2.5 h-2.5" />
                            )}
                            <span>{isSmsAlreadySent ? 'ارسال شد' : 'پیامک'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSmsLogs(worker.worker_id, day.gregorian_date)}
                            className={`inline-flex items-center gap-0.5 px-1 py-0 text-[9px] font-semibold rounded-[2px] border leading-tight transition-colors no-print ${
                              isDark
                                ? 'border-sky-400/40 bg-sky-400/10 text-sky-300 hover:bg-sky-400/20'
                                : 'border-sky-600/35 bg-sky-50 text-sky-800 hover:bg-sky-100'
                            }`}
                          >
                            <MagnifyingGlassIcon className="w-2.5 h-2.5" />
                            <span>پیگیری</span>
                          </button>
                        </>
                      )}

                      {worker.status === 'ABSENT' && isSmsOpen && (
                        <AttendanceSmsMiniList
                          logs={currentLogs}
                          isLoading={isSmsLogsLoading}
                          refreshingId={smsRefreshingId}
                          onRefresh={(logId) =>
                            handleRefreshAttendanceSms(logId, worker.worker_id, day.gregorian_date)
                          }
                        />
                      )}
                    </div>
                  </td>

                  {Array.from({ length: maxAttCount }).map((_, idx) => {
                    const log = attendanceLogs[idx];
                    const nextDay = log?.time_in && log?.time_out && log.time_out < log.time_in;
                    const isLastCol = idx === maxAttCount - 1;

                    return (
                      <React.Fragment key={`d-att-c-${idx}`}>
                        <td
                          dir="ltr"
                          className={`px-1.5 py-1 border-e text-center align-middle tabular-nums whitespace-nowrap ${borderHairline}`}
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
                          className={`px-1.5 py-1 border-e text-center align-middle tabular-nums whitespace-nowrap ${borderHairline}`}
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

                  {Array.from({ length: maxOtCount }).map((_, idx) => {
                    const ot = overtimeLogs[idx];
                    return (
                      <React.Fragment key={`d-ot-c-${idx}`}>
                        <td
                          dir="ltr"
                          className={`px-1.5 py-1 border-e text-center align-middle tabular-nums whitespace-nowrap ${borderHairline}`}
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
                          className={`px-1.5 py-1 border-e text-center align-middle tabular-nums whitespace-nowrap ${borderHairline}`}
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
                    className={`px-1.5 py-1 border-e text-center align-middle tabular-nums font-semibold whitespace-nowrap ${borderHairline} ${
                      worker.calculated_overtime > 0
                        ? isDark
                          ? 'text-purple-300 print:text-slate-900'
                          : 'text-purple-700'
                        : 'opacity-25'
                    }`}
                  >
                    {worker.calculated_overtime > 0
                      ? toPersianDigits(decimalHoursToHHMM(worker.calculated_overtime))
                      : '-'}
                  </td>

                  <td
                    dir="ltr"
                    className={`px-1.5 py-1 border-e text-center align-middle tabular-nums font-bold whitespace-nowrap ${borderHairline} ${
                      worker.overtime_hours > 0
                        ? isDark
                          ? 'text-emerald-300 bg-emerald-500/5 print:bg-transparent print:text-slate-900'
                          : 'text-emerald-800 bg-emerald-50/45 print:bg-transparent'
                        : 'opacity-25'
                    }`}
                  >
                    {worker.overtime_hours > 0
                      ? toPersianDigits(decimalHoursToHHMM(worker.overtime_hours))
                      : '-'}
                  </td>

                  <td className={`px-1.5 py-1 border-e align-middle whitespace-nowrap ${borderHairline}`}>
                    {overtimeLogs.length > 0 ? (
                      <div className="flex items-center gap-1">
                        {overtimeLogs.map((log) => {
                          const approvalRecord = overtimeApprovals.find(
                            (oa) => oa.overtime_id === log.id
                          );
                          return (
                            <ApprovalStepsCompactInline
                              key={log.id}
                              steps={approvalRecord ? approvalRecord.steps : []}
                              isDark={isDark}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-[9.5px] text-center block opacity-25">-</span>
                    )}
                  </td>

                  <td
                    className={`px-1.5 py-1 text-center align-middle whitespace-nowrap border-e-2 print:border-e ${
                      isDark ? 'border-slate-400/30' : 'border-slate-900/25'
                    }`}
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span dir="ltr" className={`font-bold tabular-nums ${textPrimary}`}>
                        {toPersianDigits(decimalHoursToHHMM(worker.hours_worked))}
                      </span>

                      {worker.night_hours > 0 && (
                        <span
                          className={`text-[9px] print:text-[6px] px-1 py-0 rounded-[2px] border print:border-0 tabular-nums ${
                            isDark
                              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35 print:bg-transparent print:text-slate-800'
                              : 'bg-indigo-50 text-indigo-800 border-indigo-600/30 print:bg-transparent'
                          }`}
                        >
                          شب <span dir="ltr" className="font-bold">{toPersianDigits(decimalHoursToHHMM(worker.night_hours))}</span>
                        </span>
                      )}

                      {worker.friday_hours > 0 && (
                        <span
                          className={`text-[9px] print:text-[6px] px-1 py-0 rounded-[2px] border print:border-0 tabular-nums ${
                            isDark
                              ? 'bg-rose-500/15 text-rose-300 border-rose-400/35 print:bg-transparent print:text-slate-800'
                              : 'bg-rose-50 text-rose-800 border-rose-600/30 print:bg-transparent'
                          }`}
                        >
                          جمعه <span dir="ltr" className="font-bold">{toPersianDigits(decimalHoursToHHMM(worker.friday_hours))}</span>
                        </span>
                      )}
                    </div>
                  </td>

                  <td className={`px-1.5 py-1 align-middle border-e whitespace-nowrap ${borderHairline}`}>
                    {isRowGpsLoading ? (
                      <span className="text-[9.5px] text-sky-400">تحلیل...</span>
                    ) : (
                      <ComplianceCell stats={gps} isDark={isDark} />
                    )}
                  </td>

                  <td className={`px-1.5 py-1 text-center align-middle tabular-nums border-e whitespace-nowrap ${borderHairline}`}>
                    {isRowGpsLoading ? (
                      <span className="text-[9.5px] text-sky-400">...</span>
                    ) : gps && (gps.total_logs > 0 || gps.compliance) ? (
                      <span className={`font-bold ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'}`}>
                        {toPersianDigits(gps.distance_kilometers)}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>

                  <td className={`px-1.5 py-1 text-center align-middle tabular-nums border-e whitespace-nowrap ${borderHairline}`}>
                    {gps && (gps.total_logs > 0 || gps.compliance) ? (
                      <span className={`font-semibold ${textPrimary}`}>
                        {toPersianDigits(gps.total_logs)}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>

                  <td className={`px-1.5 py-1 text-center align-middle tabular-nums border-e whitespace-nowrap ${borderHairline}`}>
                    {gps && (gps.total_logs > 0 || gps.compliance) ? (
                      <span className="inline-flex items-center gap-0.5">
                        <span className={`font-bold ${isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'}`}>
                          {toPersianDigits(gps.chart_data?.inside_project_percent ?? 0)}٪
                        </span>
                        <span className={`text-[8.5px] print:text-[6px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(
                                (tb.inside_assigned_minutes || 0) +
                                  (tb.inside_other_projects_minutes || 0) +
                                  (tb.transit_minutes || 0)
                              )
                            : toPersianDigits(gps.raw_counts?.inside ?? 0)})
                        </span>
                        {(tb?.excused_outside_minutes || 0) > 0 && (
                          <span className={`text-[8.5px] font-bold print:text-[6px] ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                            +{toPersianDigits(gps.chart_data?.excused_percent ?? 0)}٪
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>

                  <td className={`px-1.5 py-1 text-center align-middle tabular-nums border-e whitespace-nowrap ${borderHairline}`}>
                    {gps && (gps.total_logs > 0 || gps.compliance) ? (
                      <span className="inline-flex items-center gap-0.5">
                        <span className={`font-bold ${isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'}`}>
                          {toPersianDigits(gps.chart_data?.outside_project_percent ?? 0)}٪
                        </span>
                        <span className={`text-[8.5px] print:text-[6px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(tb.unexplained_outside_minutes || 0)
                            : toPersianDigits(gps.raw_counts?.outside ?? 0)})
                        </span>
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>

                  <td className={`px-1.5 py-1 text-center align-middle tabular-nums border-e whitespace-nowrap ${borderHairline}`}>
                    {gps && (gps.total_logs > 0 || gps.compliance) ? (
                      <span className="inline-flex items-center gap-0.5">
                        <span className={`font-bold ${isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'}`}>
                          {toPersianDigits(gps.chart_data?.gps_off_percent ?? 0)}٪
                        </span>
                        <span className={`text-[8.5px] print:text-[6px] ${textSecondary}`}>
                          ({tb
                            ? formatMinutesShort(tb.gps_off_minutes || 0)
                            : toPersianDigits(gps.raw_counts?.off ?? 0)})
                        </span>
                      </span>
                    ) : (
                      <span className="opacity-25">-</span>
                    )}
                  </td>

                  <td className="px-1 py-0.5 text-center align-middle">
                    <DailyGpsMiniDonut stats={gps} isDark={isDark} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TimesheetByDay;