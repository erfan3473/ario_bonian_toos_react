import * as XLSX from 'xlsx';
import { decimalHoursToHHMM } from './dateUtils';

const STATUS_LABELS = {
  PRESENT: 'حاضر',
  ABSENT: 'غایب',
  LEAVE: 'مرخصی',
  APPROVED: 'تایید شده',
  PENDING: 'در انتظار',
  REJECTED: 'رد شده',
  RETURNED: 'برگشتی',
  SKIPPED: 'رد مرحله',
  NO_CONTRACT: 'بدون قرارداد',
};

const COMPLIANCE_LABELS = {
  COMPLIANT: 'منطبق با قانون',
  EXCUSED: 'موجه با مستندات',
  WARNING: 'نیازمند بررسی',
  VIOLATION: 'مغایرت مکانی',
  EXEMPT: 'معاف از ارزیابی',
  NO_DATA: 'بدون دیتای مکانی',
};

const getDayTypeLabel = (day) => {
  if (day.is_official_holiday) return day.holiday_title || 'تعطیل رسمی';
  if (day.is_friday) return 'جمعه';
  return 'عادی';
};

const formatApprovalSummary = (overtimeApprovals = []) => {
  const parts = [];
  overtimeApprovals.forEach((oa) => {
    (oa.steps || []).forEach((s) => {
      const st = STATUS_LABELS[s.status] || s.status || '-';
      parts.push(
        `مرحله ${s.step_order ?? '-'}: ${s.approver_name || '---'} (${st} / ${
          s.approved_minutes_after ?? 0
        } دقیقه)`
      );
    });
  });
  return parts.length > 0 ? parts.join(' | ') : '-';
};

const formatComplianceNotes = (comp) => {
  if (!comp) return '-';
  const items = [];
  (comp.excuses || []).forEach((e) => {
    items.push(`${e.label} (${e.minutes} دقیقه)`);
  });
  (comp.flags || []).forEach((f) => {
    items.push(f);
  });
  return items.length > 0 ? items.join(' | ') : '-';
};

const autoSizeColumns = (rows) => {
  if (!rows || rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = rows.reduce((max, row) => {
      const val = row[key] !== null && row[key] !== undefined ? String(row[key]) : '';
      return Math.max(max, val.length);
    }, key.length);
    return { wch: Math.min(Math.max(maxLen + 4, 10), 48) };
  });
};

export const aggregateWorkerDailyLocation = (
  workerId,
  days = [],
  dailyLocationStats = {},
  fallbackStat = null
) => {
  let foundDays = 0;
  let totalLogs = 0;
  let totalDistanceMeters = 0;
  let sumTrackedMin = 0;
  let sumValidZoneMin = 0;
  let sumExcusedMin = 0;
  let sumUnexplainedOutMin = 0;
  let sumGpsOffMin = 0;
  let weightedScoreSum = 0;
  let latestComp = null;
  const excusesMap = {};
  const flagsList = [];

  days.forEach((d) => {
    const stat = dailyLocationStats[`${workerId}:${d.gregorian_date}`];
    if (stat) {
      foundDays += 1;
      totalLogs += stat.total_logs || 0;
      totalDistanceMeters += stat.distance_meters || 0;

      const comp = stat.compliance;
      if (comp) {
        latestComp = comp;
        const tb = comp.time_breakdown || {};
        const tMin = comp.tracked_minutes || 0;
        const validMin =
          (tb.inside_assigned_minutes || 0) +
          (tb.inside_other_projects_minutes || 0) +
          (tb.transit_minutes || 0);

        sumTrackedMin += tMin;
        sumValidZoneMin += validMin;
        sumExcusedMin += tb.excused_outside_minutes || 0;
        sumUnexplainedOutMin += tb.unexplained_outside_minutes || 0;
        sumGpsOffMin += tb.gps_off_minutes || 0;
        weightedScoreSum += (comp.score || 0) * Math.max(1, tMin);

        (comp.excuses || []).forEach((exc) => {
          const key = `${exc.type}:${exc.label}`;
          if (!excusesMap[key]) {
            excusesMap[key] = { type: exc.type, label: exc.label, minutes: 0 };
          }
          excusesMap[key].minutes += exc.minutes || 0;
        });

        (comp.flags || []).forEach((flg) => {
          if (!flagsList.includes(flg)) flagsList.push(flg);
        });
      }
    }
  });

  if (foundDays === 0) {
    return fallbackStat ? { ...fallbackStat, loadedDaysCount: days.length } : null;
  }

  const denom = Math.max(1, sumTrackedMin);
  const validPct = sumTrackedMin > 0 ? Math.round((sumValidZoneMin / denom) * 1000) / 10 : 0;
  const excusedPct = sumTrackedMin > 0 ? Math.round((sumExcusedMin / denom) * 1000) / 10 : 0;
  const outsidePct = sumTrackedMin > 0 ? Math.round((sumUnexplainedOutMin / denom) * 1000) / 10 : 0;
  const offPct = sumTrackedMin > 0 ? Math.round((sumGpsOffMin / denom) * 1000) / 10 : 0;
  const avgScore = sumTrackedMin > 0 ? Math.round(weightedScoreSum / denom) : latestComp?.score ?? 0;

  let aggStatus = latestComp?.status || 'NO_DATA';
  if (sumTrackedMin > 0 && aggStatus !== 'EXEMPT') {
    if (avgScore >= 85) {
      aggStatus = sumExcusedMin >= 5 ? 'EXCUSED' : 'COMPLIANT';
    } else if (avgScore >= 60) {
      aggStatus = 'WARNING';
    } else {
      aggStatus = 'VIOLATION';
    }
  }

  return {
    loadedDaysCount: foundDays,
    total_logs: totalLogs,
    distance_meters: Math.round(totalDistanceMeters * 100) / 100,
    distance_kilometers: Math.round((totalDistanceMeters / 1000) * 100) / 100,
    chart_data: {
      inside_project_percent: validPct,
      outside_project_percent: outsidePct,
      gps_off_percent: offPct,
      excused_percent: excusedPct,
    },
    raw_counts: {
      inside: sumValidZoneMin + sumExcusedMin,
      outside: sumUnexplainedOutMin,
      off: sumGpsOffMin,
    },
    compliance: latestComp
      ? {
          policy_name: latestComp.policy_name,
          score: avgScore,
          status: aggStatus,
          status_label: COMPLIANCE_LABELS[aggStatus] || aggStatus,
          tracked_minutes: sumTrackedMin,
          time_breakdown: {
            excused_outside_minutes: sumExcusedMin,
            unexplained_outside_minutes: sumUnexplainedOutMin,
            gps_off_minutes: sumGpsOffMin,
          },
          excuses: Object.values(excusesMap),
          flags: flagsList,
        }
      : null,
  };
};

export const exportTimesheetToExcel = ({
  meta,
  workers = [],
  byWorker = {},
  byDay = {},
  dailyLocationStats = {},
  locationStatsByWorker = {},
  startDate,
  endDate,
  projectName = 'همه پروژه‌ها',
  exportMode = 'both',
}) => {
  if (!meta) return;

  const includeDaily = exportMode === 'daily' || exportMode === 'both';
  const includeSummary = exportMode === 'summary' || exportMode === 'both';

  const days = meta.days || [];
  if (includeSummary && !includeDaily && !workers.length) return;
  if (includeDaily && !includeSummary && !days.length) return;
  if (includeDaily && includeSummary && !workers.length && !days.length) return;

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  if (includeDaily) {
    let maxAttPairs = 1;
    let maxOtPairs = 1;

    days.forEach((day) => {
      const dayWorkers = byDay[day.gregorian_date]?.workers || [];
      dayWorkers.forEach((w) => {
        if ((w.attendance_logs?.length || 0) > maxAttPairs) {
          maxAttPairs = w.attendance_logs.length;
        }
        if ((w.overtime_logs?.length || 0) > maxOtPairs) {
          maxOtPairs = w.overtime_logs.length;
        }
      });
    });

    const dailyRows = [];
    days.forEach((day) => {
      const dayData = byDay[day.gregorian_date] || { workers: [] };
      (dayData.workers || []).forEach((w, idx) => {
        const attLogs = w.attendance_logs || [];
        const otLogs = w.overtime_logs || [];
        const isIncomplete = attLogs.some((l) => l.time_in && !l.time_out);
        const gps = dailyLocationStats[`${w.worker_id}:${day.gregorian_date}`];
        const comp = gps?.compliance;

        const rowObj = {
          'تاریخ شمسی': `${day.year}/${day.month}/${day.day}`,
          'روز هفته': day.weekday_name,
          'نوع روز': getDayTypeLabel(day),
          ردیف: idx + 1,
          'نام پرسنل': w.worker_name || '-',
          'سمت سازمانی': w.position_title || '-',
          وضعیت: isIncomplete ? 'خروج نخورده' : STATUS_LABELS[w.status] || w.status || '-',
          'وضعیت پیامک غیبت': w.status === 'ABSENT' ? (w.sms_sent ? 'ارسال شده' : 'ارسال نشده') : '-',
        };

        for (let i = 0; i < maxAttPairs; i++) {
          const log = attLogs[i];
          rowObj[`ورود ${i + 1}`] = log?.time_in || '-';
          rowObj[`خروج ${i + 1}`] = log?.time_out
            ? log.time_in && log.time_out < log.time_in
              ? `${log.time_out} (+1)`
              : log.time_out
            : '-';
        }

        for (let i = 0; i < maxOtPairs; i++) {
          const ot = otLogs[i];
          rowObj[`اضافه‌کار از ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = ot?.time_in || '-';
          rowObj[`اضافه‌کار تا ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = ot?.time_out || '-';
        }

        rowObj['جمع اضافه‌کار (سیستم)'] = w.calculated_overtime > 0 ? decimalHoursToHHMM(w.calculated_overtime) : '-';
        rowObj['تاییدشده اضافه‌کار'] = w.overtime_hours > 0 ? decimalHoursToHHMM(w.overtime_hours) : '-';
        rowObj['مراحل تأیید'] = formatApprovalSummary(w.overtime_approvals);
        rowObj['کارکرد کل'] = decimalHoursToHHMM(w.hours_worked);
        rowObj['شب‌کاری'] = w.night_hours > 0 ? decimalHoursToHHMM(w.night_hours) : '-';
        rowObj['جمعه‌کاری'] = w.friday_hours > 0 ? decimalHoursToHHMM(w.friday_hours) : '-';

        rowObj['پالیسی مکانی'] = comp ? comp.policy_name : '-';
        rowObj['وضعیت انطباق مکانی'] = comp ? comp.status_label : '-';
        rowObj['امتیاز مکانی'] = comp ? comp.score : '-';
        rowObj['مسافت (کیلومتر)'] = gps ? gps.distance_kilometers : '-';
        rowObj['تعداد نقاط'] = gps ? gps.total_logs : '-';
        rowObj['محدوده مجاز (%)'] = comp ? `${gps.chart_data?.inside_project_percent ?? 0}%` : '-';
        rowObj['خروج موجه (%)'] = comp ? `${gps.chart_data?.excused_percent ?? 0}%` : '-';
        rowObj['خارج ناموجه (%)'] = comp ? `${gps.chart_data?.outside_project_percent ?? 0}%` : '-';
        rowObj['خاموشی GPS (%)'] = comp ? `${gps.chart_data?.gps_off_percent ?? 0}%` : '-';
        rowObj['شواهد توجیه و هشدارها'] = formatComplianceNotes(comp);

        dailyRows.push(rowObj);
      });
    });

    if (dailyRows.length > 0) {
      const wsDaily = XLSX.utils.json_to_sheet(dailyRows);
      wsDaily['!cols'] = autoSizeColumns(dailyRows);
      wsDaily['!views'] = [{ rightToLeft: true }];
      XLSX.utils.book_append_sheet(wb, wsDaily, 'گزارش روزانه');
    }
  }

  if (includeSummary && workers.length > 0) {
    let sumPresent = 0;
    let sumHours = 0;
    let sumNight = 0;
    let sumFriday = 0;
    let sumCalcOt = 0;
    let sumApprovedOt = 0;

    const summaryRows = workers.map((worker, index) => {
      const summary = byWorker[worker.worker_id]?.summary || {};
      const gps = aggregateWorkerDailyLocation(
        worker.worker_id,
        days,
        dailyLocationStats,
        locationStatsByWorker[String(worker.worker_id)]
      );
      const comp = gps?.compliance;

      const presentDays = summary.total_present_days || 0;
      const hours = summary.total_hours || 0;
      const avgHours = presentDays > 0 ? hours / presentDays : 0;
      const night = summary.total_night_hours || 0;
      const friday = summary.total_friday_hours || 0;
      const calcOt = summary.total_calculated_overtime || 0;
      const approvedOt = summary.total_overtime_hours || 0;

      sumPresent += presentDays;
      sumHours += hours;
      sumNight += night;
      sumFriday += friday;
      sumCalcOt += calcOt;
      sumApprovedOt += approvedOt;

      return {
        ردیف: index + 1,
        'نام پرسنل': worker.worker_name || '-',
        'کد پرسنلی': worker.worker_code || '-',
        'سمت سازمانی': worker.position_title || '-',
        'حضور (روز)': presentDays,
        'مجموع کارکرد': decimalHoursToHHMM(hours),
        'میانگین حضور روزانه': avgHours > 0 ? decimalHoursToHHMM(avgHours) : '-',
        'شب‌کاری': night > 0 ? decimalHoursToHHMM(night) : '-',
        'جمعه‌کاری': friday > 0 ? decimalHoursToHHMM(friday) : '-',
        'اضافه‌کار (سیستم)': calcOt > 0 ? decimalHoursToHHMM(calcOt) : '-',
        'اضافه‌کار (تایید شده)': approvedOt > 0 ? decimalHoursToHHMM(approvedOt) : '-',
        'پالیسی مکانی': comp ? comp.policy_name : '-',
        'وضعیت انطباق مکانی': comp ? comp.status_label : '-',
        'امتیاز مکانی': comp ? comp.score : '-',
        'مسافت مکانی (کیلومتر)': gps ? gps.distance_kilometers : '-',
        'محدوده مجاز (%)': comp ? `${gps.chart_data?.inside_project_percent ?? 0}%` : '-',
        'خروج موجه (%)': comp ? `${gps.chart_data?.excused_percent ?? 0}%` : '-',
        'خارج ناموجه (%)': comp ? `${gps.chart_data?.outside_project_percent ?? 0}%` : '-',
        'خاموشی GPS (%)': comp ? `${gps.chart_data?.gps_off_percent ?? 0}%` : '-',
        'خلاصه شواهد و هشدارها': formatComplianceNotes(comp),
      };
    });

    summaryRows.push({
      ردیف: 'جمع کل',
      'نام پرسنل': `پروژه: ${projectName}`,
      'کد پرسنلی': `${workers.length} نفر`,
      'سمت سازمانی': '-',
      'حضور (روز)': sumPresent,
      'مجموع کارکرد': decimalHoursToHHMM(sumHours),
      'میانگین حضور روزانه': sumPresent > 0 ? decimalHoursToHHMM(sumHours / sumPresent) : '-',
      'شب‌کاری': decimalHoursToHHMM(sumNight),
      'جمعه‌کاری': decimalHoursToHHMM(sumFriday),
      'اضافه‌کار (سیستم)': decimalHoursToHHMM(sumCalcOt),
      'اضافه‌کار (تایید شده)': decimalHoursToHHMM(sumApprovedOt),
      'پالیسی مکانی': '-',
      'وضعیت انطباق مکانی': '-',
      'امتیاز مکانی': '-',
      'مسافت مکانی (کیلومتر)': '-',
      'محدوده مجاز (%)': '-',
      'خروج موجه (%)': '-',
      'خارج ناموجه (%)': '-',
      'خاموشی GPS (%)': '-',
      'خلاصه شواهد و هشدارها': '-',
    });

    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = autoSizeColumns(summaryRows);
    wsSummary['!views'] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'خلاصه پرسنل');
  }

  if (!wb.SheetNames.length) return;

  const filePrefix =
    exportMode === 'daily'
      ? 'گزارش-روزانه'
      : exportMode === 'summary'
      ? 'گزارش-خلاصه'
      : 'گزارش-کامل-حضور';

  XLSX.writeFile(wb, `${filePrefix}-${startDate}-تا-${endDate}.xlsx`);
};