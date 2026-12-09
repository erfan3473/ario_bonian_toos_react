import React, { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowPathIcon, MapPinIcon } from '@heroicons/react/24/outline';
import { decimalHoursToHHMM } from '../utils/dateUtils';
import { fetchWorkerLocationStats } from '../features/attendance/attendanceSlice';
import { aggregateWorkerDailyLocation } from '../utils/timesheetExcelExport';

const toPersianDigits = (value) =>
  String(value ?? '').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

const formatMinutesShort = (minutes) => {
  const mins = Number(minutes) || 0;
  if (mins <= 0) return '۰ د';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${toPersianDigits(m)} د`;
  if (m === 0) return `${toPersianDigits(h)} س`;
  return `${toPersianDigits(h)}س ${toPersianDigits(m)}د`;
};

const SummaryComplianceCell = ({ stats, isDark }) => {
  const comp = stats?.compliance;
  if (!comp) {
    return (
      <span className={`text-[10px] print:text-[7px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
        ---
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

  return (
    <div className="space-y-1 text-right min-w-[180px] max-w-[230px] whitespace-normal print:min-w-0 print:max-w-none">
      <div className="flex items-center justify-between gap-1 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 print:px-1 print:py-0 rounded-[2px] border text-[10px] print:text-[6.5px] font-bold whitespace-nowrap ${
            badgeStyleMap[comp.status] || badgeStyleMap.EXEMPT
          }`}
        >
          <span>{comp.status_label}</span>
          {comp.status !== 'EXEMPT' && comp.status !== 'NO_DATA' && (
            <span className="tabular-nums">({toPersianDigits(comp.score)}٪)</span>
          )}
        </span>
      </div>

      {comp.policy_name && (
        <div
          className={`text-[9.5px] print:text-[6.5px] truncate ${
            isDark ? 'text-slate-400 print:text-slate-700' : 'text-slate-600'
          }`}
          title={comp.policy_name}
        >
          قانون: {comp.policy_name}
        </div>
      )}

      {excuses.length > 0 && (
        <div className="flex flex-col gap-0.5">
          {excuses.slice(0, 2).map((exc, i) => (
            <div
              key={i}
              title={`${exc.label} (${toPersianDigits(exc.minutes)} دقیقه)`}
              className={`text-[9px] print:text-[6.5px] px-1 py-0.5 rounded-[2px] border truncate ${
                isDark
                  ? 'bg-sky-400/10 border-sky-400/30 text-sky-300 print:bg-transparent print:border-0 print:text-slate-800'
                  : 'bg-sky-50 border-sky-600/25 text-sky-800 print:bg-transparent print:border-0'
              }`}
            >
              {exc.label} ({formatMinutesShort(exc.minutes)})
            </div>
          ))}
        </div>
      )}

      {flags.length > 0 && (
        <div className="flex flex-col gap-0.5">
          {flags.slice(0, 2).map((flg, i) => (
            <div
              key={i}
              title={flg}
              className={`text-[9px] print:text-[6.5px] px-1 py-0.5 rounded-[2px] border truncate ${
                isDark
                  ? 'bg-red-500/10 border-red-500/30 text-red-300 print:bg-transparent print:border-0 print:text-red-800'
                  : 'bg-red-50 border-red-600/25 text-red-700 print:bg-transparent print:border-0'
              }`}
            >
              {flg}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const GpsMiniDonut = ({ stats, isDark }) => {
  const comp = stats?.compliance;
  if (!stats || (!comp && stats.total_logs === 0)) {
    return (
      <span className={`text-[10px] print:text-[7px] tracking-normal ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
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
      className="inline-flex items-center justify-center mx-auto shrink-0"
      title={`محدوده مجاز: ${inside}% | خروج موجه: ${excused}% | خارج ناموجه: ${outside}% | خاموشی GPS: ${off}%`}
    >
      <svg
        viewBox="0 0 36 36"
        className="w-10 h-10 print:w-7 print:h-7 overflow-visible"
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

const TimesheetSummary = ({ meta, workers, byWorker, loading }) => {
  const dispatch = useDispatch();
  const mode = useSelector((s) => s.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const {
    filters,
    dailyLocationStats = {},
    locationStatsByWorker = {},
    locationStatsLoadingByWorker = {},
  } = useSelector((state) => state.attendance);

  const days = meta?.days || [];

  const aggregatedGpsByWorker = useMemo(() => {
    const result = {};
    (workers || []).forEach((w) => {
      const wid = String(w.worker_id);
      result[wid] = aggregateWorkerDailyLocation(
        w.worker_id,
        days,
        dailyLocationStats,
        locationStatsByWorker[wid] || null
      );
    });
    return result;
  }, [workers, days, dailyLocationStats, locationStatsByWorker]);

  if (loading || !meta || !workers || workers.length === 0) {
    return null;
  }

  const handleLoadSingleGps = (workerId) => {
    dispatch(
      fetchWorkerLocationStats({
        worker_id: workerId,
        start_date: filters.start_date || meta.start_date,
        end_date: filters.end_date || meta.end_date,
        project_id: filters.projectId || null,
      })
    );
  };

  const totals = workers.reduce(
    (acc, w) => {
      const s = byWorker[w.worker_id]?.summary || {};
      acc.present += s.total_present_days || 0;
      acc.hours += s.total_hours || 0;
      acc.night += s.total_night_hours || 0;
      acc.friday += s.total_friday_hours || 0;
      acc.calcOt += s.total_calculated_overtime || 0;
      acc.approvedOt += s.total_overtime_hours || 0;
      return acc;
    },
    { present: 0, hours: 0, night: 0, friday: 0, calcOt: 0, approvedOt: 0 }
  );

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100 print:text-slate-900' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400 print:text-slate-600' : 'text-slate-600';

  return (
    <div className="mt-6 space-y-2.5 print:mt-2 print:space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-4 rounded-[1px] print:hidden ${isDark ? 'bg-amber-400' : 'bg-amber-600'}`} />
          <h3 className={`text-sm font-bold tracking-normal print:text-[9px] ${textPrimary}`}>
            خلاصه کارنامه کل پرسنل در بازه انتخابی
          </h3>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-[2px] border tabular-nums tracking-normal print:text-[8px] print:py-0 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/20 text-amber-300 print:bg-white print:text-slate-900 print:border-slate-300'
                : 'bg-white border-slate-900/15 text-amber-800'
            }`}
          >
            تعداد پرسنل: {toPersianDigits(workers.length)} نفر
          </span>
        </div>
        <span className={`text-[10px] tracking-normal no-print ${textSecondary}`}>
          آمار مکانی و وضعیت انطباق این جدول به‌صورت خودکار از مجموع روزهای محاسبه‌شده بالا به‌روزرسانی می‌شود
        </span>
      </div>

      <div
        className={`border rounded-[2px] overflow-hidden ${
          isDark
            ? 'bg-tactical-surface1 border-slate-400/20 print:bg-white print:border-slate-400'
            : 'bg-white border-slate-900/20'
        }`}
      >
        <div className="overflow-x-auto print:overflow-visible">
          <table className="print-compact-table min-w-full text-[11px] whitespace-nowrap border-collapse">
            <thead
              className={`border-b-2 tracking-normal ${
                isDark
                  ? 'bg-tactical-surface2 text-slate-200 border-slate-400/25 print:bg-slate-200 print:text-slate-900'
                  : 'bg-tactical-lightElevated text-slate-800 border-slate-900/20'
              }`}
            >
              <tr>
                <th
                  className={`px-2.5 py-2.5 text-right font-bold sticky right-0 z-20 border-e print:static ${
                    isDark
                      ? 'bg-tactical-surface2 border-slate-400/20 print:bg-slate-200'
                      : 'bg-tactical-lightElevated border-slate-900/15'
                  }`}
                >
                  ردیف و نام پرسنل
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  حضور
                  <br />
                  (روز)
                </th>
                <th
                  className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline} ${
                    isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'
                  }`}
                >
                  مجموع
                  <br />
                  کارکرد
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  میانگین
                  <br />
                  روزانه
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  شب‌کاری
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  جمعه‌کاری
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  اضافه‌کار
                  <br />
                  (سیستم)
                </th>
                <th
                  className={`px-2 py-2.5 text-center font-bold border-e-2 print:border-e ${
                    isDark
                      ? 'border-slate-400/30 text-emerald-300 print:text-slate-900'
                      : 'border-slate-900/25 text-emerald-800'
                  }`}
                >
                  اضافه‌کار
                  <br />
                  (تایید شده)
                </th>

                <th
                  className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline} ${
                    isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'
                  }`}
                >
                  انطباق مکانی و
                  <br />
                  شواهد توجیه
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  مسافت
                  <br />
                  (کیلومتر)
                </th>
                <th className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline}`}>
                  تعداد
                  <br />
                  نقاط
                </th>
                <th
                  className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline} ${
                    isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'
                  }`}
                >
                  محدوده
                  <br />
                  مجاز
                </th>
                <th
                  className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline} ${
                    isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'
                  }`}
                >
                  خارج
                  <br />
                  ناموجه
                </th>
                <th
                  className={`px-2 py-2.5 text-center font-bold border-e ${borderHairline} ${
                    isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'
                  }`}
                >
                  خاموشی
                  <br />
                  GPS
                </th>
                <th className="px-2.5 py-2.5 text-center font-bold">
                  نمودار
                  <br />
                  مکانی
                </th>
              </tr>
            </thead>

            <tbody>
              {workers.map((worker, index) => {
                const wData = byWorker[worker.worker_id];
                if (!wData || !wData.summary) return null;

                const summary = wData.summary;
                const presentDays = summary.total_present_days || 0;
                const hours = summary.total_hours || 0;
                const averageHours = presentDays > 0 ? hours / presentDays : 0;
                const night = summary.total_night_hours || 0;
                const friday = summary.total_friday_hours || 0;
                const calcOvertime = summary.total_calculated_overtime || 0;
                const approvedOvertime = summary.total_overtime_hours || 0;

                const wid = String(worker.worker_id);
                const gps = aggregatedGpsByWorker[wid];
                const comp = gps?.compliance;
                const tb = comp?.time_breakdown;
                const isSingleLoading = Boolean(locationStatsLoadingByWorker[wid]);
                const isEven = index % 2 === 0;

                const rowBg = isEven
                  ? isDark
                    ? 'bg-tactical-surface1 hover:bg-tactical-hover border-b-2 border-tactical-canvas print:bg-white'
                    : 'bg-white hover:bg-sky-50/45 border-b-2 border-slate-200'
                  : isDark
                  ? 'bg-tactical-surface2/80 hover:bg-tactical-hover border-b-2 border-tactical-canvas print:bg-slate-50'
                  : 'bg-slate-100/75 hover:bg-sky-50/45 border-b-2 border-slate-200';

                const stickyBg = isEven
                  ? isDark
                    ? 'bg-tactical-surface1 print:bg-white'
                    : 'bg-white'
                  : isDark
                  ? 'bg-tactical-surface2 print:bg-slate-50'
                  : 'bg-slate-100';

                const validMinutes = tb
                  ? (tb.inside_assigned_minutes ??
                      Math.max(0, (gps.raw_counts?.inside || 0) - (tb.excused_outside_minutes || 0))) +
                    (tb.inside_other_projects_minutes || 0) +
                    (tb.transit_minutes || 0)
                  : null;

                return (
                  <tr
                    key={worker.worker_id}
                    className={`transition-colors duration-150 print-row-avoid-break ${rowBg}`}
                  >
                    <td
                      className={`px-2.5 py-2 sticky right-0 z-10 border-e border-s-[3px] align-middle print:static print:border-s ${borderHairline} ${stickyBg} ${
                        isEven
                          ? isDark
                            ? 'border-s-sky-400/50'
                            : 'border-s-sky-600/50'
                          : isDark
                          ? 'border-s-amber-400/50'
                          : 'border-s-amber-600/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 print:gap-1">
                        <span
                          className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 print:min-w-[14px] print:h-3.5 print:px-0.5 print:text-[7px] rounded-[2px] text-[10px] font-bold tabular-nums shrink-0 ${
                            isDark
                              ? 'bg-tactical-canvas text-slate-300 border border-slate-400/20 print:bg-slate-100 print:text-slate-800 print:border-slate-300'
                              : 'bg-white text-slate-700 border border-slate-900/15'
                          }`}
                        >
                          {toPersianDigits(index + 1)}
                        </span>
                        <div className="leading-tight min-w-0 print:flex print:items-center print:gap-1">
                          <div className={`font-bold text-xs print:text-[7.5px] tracking-normal ${textPrimary}`}>
                            {worker.worker_name}
                          </div>
                          <div className={`text-[10px] tabular-nums mt-0.5 print:mt-0 print:text-[6.5px] ${textSecondary}`}>
                            <span className="no-print">کد: </span>
                            ({toPersianDigits(worker.worker_code || '-')})
                            {worker.position_title && (
                              <span className="no-print"> • {worker.position_title}</span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleLoadSingleGps(worker.worker_id)}
                          disabled={isSingleLoading}
                          title="دریافت آمار مکانی تجمیعی همین فرد"
                          className={`ms-auto p-1 rounded-[2px] border transition-colors no-print ${
                            gps
                              ? isDark
                                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-emerald-50 border-emerald-600/35 text-emerald-700 hover:bg-emerald-100'
                              : isDark
                              ? 'bg-tactical-canvas border-slate-400/20 text-sky-400 hover:border-sky-400/50'
                              : 'bg-white border-slate-900/15 text-sky-700 hover:border-sky-600/50'
                          }`}
                        >
                          {isSingleLoading ? (
                            <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <MapPinIcon className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className={`px-2 py-2 text-center border-e tabular-nums font-bold ${borderHairline} ${textPrimary}`}>
                      {toPersianDigits(presentDays)}
                    </td>

                    <td
                      dir="ltr"
                      className={`px-2 py-2 text-center font-bold tabular-nums border-e ${borderHairline} ${
                        isDark ? 'text-sky-300 bg-sky-400/5 print:bg-transparent print:text-slate-900' : 'text-sky-800 bg-sky-50/50 print:bg-transparent'
                      }`}
                    >
                      {toPersianDigits(decimalHoursToHHMM(hours))}
                    </td>

                    <td dir="ltr" className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {averageHours > 0 ? (
                        <span className={`font-semibold ${isDark ? 'text-teal-300 print:text-slate-900' : 'text-teal-700'}`}>
                          {toPersianDigits(decimalHoursToHHMM(averageHours))}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td dir="ltr" className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {night > 0 ? (
                        <span className={`font-semibold ${isDark ? 'text-indigo-300 print:text-slate-900' : 'text-indigo-700'}`}>
                          {toPersianDigits(decimalHoursToHHMM(night))}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td dir="ltr" className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {friday > 0 ? (
                        <span className={`font-semibold ${isDark ? 'text-rose-300 print:text-slate-900' : 'text-rose-700'}`}>
                          {toPersianDigits(decimalHoursToHHMM(friday))}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td dir="ltr" className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {calcOvertime > 0 ? (
                        <span className={`font-semibold ${isDark ? 'text-purple-300 print:text-slate-900' : 'text-purple-700'}`}>
                          {toPersianDigits(decimalHoursToHHMM(calcOvertime))}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td
                      dir="ltr"
                      className={`px-2 py-2 text-center tabular-nums border-e-2 print:border-e ${
                        isDark
                          ? 'border-slate-400/30 bg-emerald-500/5 print:bg-transparent'
                          : 'border-slate-900/25 bg-emerald-50/45 print:bg-transparent'
                      }`}
                    >
                      {approvedOvertime > 0 ? (
                        <span className={`font-bold ${isDark ? 'text-emerald-300 print:text-slate-900' : 'text-emerald-700'}`}>
                          {toPersianDigits(decimalHoursToHHMM(approvedOvertime))}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className={`px-2 py-2 align-middle border-e ${borderHairline}`}>
                      {isSingleLoading ? (
                        <span className="text-[10px] text-sky-400">در حال تحلیل...</span>
                      ) : (
                        <SummaryComplianceCell stats={gps} isDark={isDark} />
                      )}
                    </td>

                    <td className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {isSingleLoading ? (
                        <span className="text-[10px] text-sky-400">...</span>
                      ) : gps && (gps.total_logs > 0 || comp) ? (
                        <span className={`font-bold ${isDark ? 'text-sky-300 print:text-slate-900' : 'text-sky-800'}`}>
                          {toPersianDigits(gps.distance_kilometers)}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {gps && (gps.total_logs > 0 || comp) ? (
                        <span className={`font-semibold ${textPrimary}`}>
                          {toPersianDigits(gps.total_logs)}
                        </span>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {gps && (gps.total_logs > 0 || comp) ? (
                        <div className="leading-tight print:flex print:items-center print:justify-center print:gap-0.5">
                          <div className={`font-bold ${isDark ? 'text-emerald-400 print:text-slate-900' : 'text-emerald-700'}`}>
                            {toPersianDigits(gps.chart_data?.inside_project_percent ?? 0)}٪
                          </div>
                          <div className={`text-[9px] print:text-[6.5px] ${textSecondary}`}>
                            {validMinutes !== null
                              ? formatMinutesShort(validMinutes)
                              : `(${toPersianDigits(gps.raw_counts?.inside ?? 0)})`}
                          </div>
                          {(tb?.excused_outside_minutes || 0) > 0 && (
                            <div className={`text-[9px] font-bold print:text-[6.5px] ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                              +{toPersianDigits(gps.chart_data?.excused_percent ?? 0)}٪ موجه
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {gps && (gps.total_logs > 0 || comp) ? (
                        <div className="leading-tight print:flex print:items-center print:justify-center print:gap-0.5">
                          <div className={`font-bold ${isDark ? 'text-amber-400 print:text-slate-900' : 'text-amber-700'}`}>
                            {toPersianDigits(gps.chart_data?.outside_project_percent ?? 0)}٪
                          </div>
                          <div className={`text-[9px] print:text-[6.5px] ${textSecondary}`}>
                            {tb
                              ? formatMinutesShort(tb.unexplained_outside_minutes || 0)
                              : `(${toPersianDigits(gps.raw_counts?.outside ?? 0)})`}
                          </div>
                        </div>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className={`px-2 py-2 text-center tabular-nums border-e ${borderHairline}`}>
                      {gps && (gps.total_logs > 0 || comp) ? (
                        <div className="leading-tight print:flex print:items-center print:justify-center print:gap-0.5">
                          <div className={`font-bold ${isDark ? 'text-red-400 print:text-slate-900' : 'text-red-700'}`}>
                            {toPersianDigits(gps.chart_data?.gps_off_percent ?? 0)}٪
                          </div>
                          <div className={`text-[9px] print:text-[6.5px] ${textSecondary}`}>
                            {tb
                              ? formatMinutesShort(tb.gps_off_minutes || 0)
                              : `(${toPersianDigits(gps.raw_counts?.off ?? 0)})`}
                          </div>
                        </div>
                      ) : (
                        <span className="opacity-35">-</span>
                      )}
                    </td>

                    <td className="px-2 py-1.5 text-center align-middle">
                      <GpsMiniDonut stats={gps} isDark={isDark} />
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
                <td
                  className={`px-3 py-2.5 text-right sticky right-0 z-10 border-e print:static ${
                    isDark
                      ? 'bg-tactical-surface2 border-slate-400/20 print:bg-slate-200'
                      : 'bg-tactical-lightElevated border-slate-900/15'
                  }`}
                >
                  جمع کل ({toPersianDigits(workers.length)} نفر)
                </td>
                <td className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {toPersianDigits(totals.present)}
                </td>
                <td dir="ltr" className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {toPersianDigits(decimalHoursToHHMM(totals.hours))}
                </td>
                <td dir="ltr" className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {totals.present > 0 ? toPersianDigits(decimalHoursToHHMM(totals.hours / totals.present)) : '-'}
                </td>
                <td dir="ltr" className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {toPersianDigits(decimalHoursToHHMM(totals.night))}
                </td>
                <td dir="ltr" className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {toPersianDigits(decimalHoursToHHMM(totals.friday))}
                </td>
                <td dir="ltr" className={`px-2 py-2.5 text-center tabular-nums border-e ${borderHairline}`}>
                  {toPersianDigits(decimalHoursToHHMM(totals.calcOt))}
                </td>
                <td
                  dir="ltr"
                  className={`px-2 py-2.5 text-center tabular-nums border-e-2 print:border-e ${
                    isDark ? 'border-slate-400/30' : 'border-slate-900/25'
                  }`}
                >
                  {toPersianDigits(decimalHoursToHHMM(totals.approvedOt))}
                </td>
                <td colSpan={7} className={`px-3 py-2.5 text-center text-[10px] print:text-[7px] font-medium ${textSecondary}`}>
                  سبز: محدوده مجاز | آبی: خروج موجه | کهربایی: خارج ناموجه | قرمز: خاموشی GPS
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TimesheetSummary;