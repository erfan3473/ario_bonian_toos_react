import * as XLSX from 'xlsx';
import { decimalHoursToHHMM } from './dateUtils';

const STATUS_LABELS = {
  PRESENT: 'حاضر',
  ABSENT: 'غایب',
  LEAVE: 'مرخصی',
  APPROVED: 'تایید شده',
  SUPERVISOR_APPROVED: 'تایید سرپرست',
  APPROVED_PENDING_SIGN: 'در انتظار امضا',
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

const getEffectiveLocationPercent = (gps) => {
  if (!gps || (!gps.compliance && (gps.total_logs || 0) === 0)) return null;
  const inside = gps.chart_data?.inside_project_percent ?? 0;
  const excused = gps.chart_data?.excused_percent ?? 0;
  return Math.min(100, Math.round(inside + excused));
};

const getLeaveExportDetails = (leaveRequests = [], leaveStatus = null) => {
  if (!leaveRequests || leaveRequests.length === 0) {
    return {
      leaveType: '-',
      leavePayType: '-',
      leaveApproval: leaveStatus ? STATUS_LABELS[leaveStatus] || leaveStatus : '-',
    };
  }
  const primary = leaveRequests[0];
  return {
    leaveType: primary.leave_type_name || 'مرخصی',
    leavePayType: primary.is_paid ? 'با حقوق' : 'بدون حقوق',
    leaveApproval:
      primary.status_label ||
      STATUS_LABELS[primary.status] ||
      STATUS_LABELS[leaveStatus] ||
      primary.status ||
      '-',
  };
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
  exportMode = 'all',
}) => {
  if (!meta) return;

  const isAll = exportMode === 'all' || exportMode === 'both';
  const includeDaily = exportMode === 'daily' || isAll;
  const includeWorker = exportMode === 'worker' || isAll;
  const includeSummary = exportMode === 'summary' || isAll;

  const days = meta.days || [];
  if (!workers.length && !days.length) return;

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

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

  if (includeDaily) {
    const dailyRows = [];
    days.forEach((day) => {
      const dayData = byDay[day.gregorian_date] || { workers: [] };
      (dayData.workers || []).forEach((w, idx) => {
        const attLogs = w.attendance_logs || [];
        const otLogs = w.overtime_logs || [];
        const isIncomplete = attLogs.some((l) => l.time_in && !l.time_out);
        const gps = dailyLocationStats[`${w.worker_id}:${day.gregorian_date}`];
        const comp = gps?.compliance;
        const effectiveOk = getEffectiveLocationPercent(gps);
        const leaveDetails = getLeaveExportDetails(w.leave_requests, w.leave_status);

        const rowObj = {
          'تاریخ شمسی': `${day.year}/${String(day.month).padStart(2, '0')}/${String(day.day).padStart(2, '0')}`,
          'روز هفته': day.weekday_name,
          'نوع روز': getDayTypeLabel(day),
          ردیف: idx + 1,
          'نام پرسنل': w.worker_name || '-',
          'سمت سازمانی': w.position_title || '-',
          وضعیت: isIncomplete ? 'خروج نخورده' : STATUS_LABELS[w.status] || w.status || '-',
          'نوع مرخصی': leaveDetails.leaveType,
          'پرداخت مرخصی': leaveDetails.leavePayType,
          'وضعیت تایید مرخصی': leaveDetails.leaveApproval,
          'وضعیت پیامک غیبت': w.status === 'ABSENT' ? (w.sms_sent ? 'ارسال شده' : 'ارسال نشده') : '-',
        };

        for (let i = 0; i < maxAttPairs; i++) {
          const log = attLogs[i];
          rowObj[`ورود ${i + 1}`] = log?.time_in || '-';
          rowObj[`خروج ${i + 1}`] = log?.time_out
            ? log.time_in && log.time_out < log.time_in
              ? `${log.time_out} (+1)`
              : log.time_out
            : log?.time_in
            ? 'باز'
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
        rowObj['کسری کار'] = w.deficit_hours > 0 ? decimalHoursToHHMM(w.deficit_hours) : '-';

        rowObj['پالیسی مکانی'] = comp ? comp.policy_name : '-';
        rowObj['وضعیت انطباق مکانی'] = comp ? comp.status_label : '-';
        rowObj['امتیاز مکانی'] = comp ? comp.score : '-';
        rowObj['نمودار مکانی (%)'] = effectiveOk !== null ? `${effectiveOk}%` : '-';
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

  if (includeWorker && workers.length > 0) {
    const workerRows = [];

    workers.forEach((worker, wIdx) => {
      const wData = byWorker[worker.worker_id];
      if (!wData) return;

      const wDays = wData.days || [];
      const summary = wData.summary || {};

      wDays.forEach((day) => {
        const attLogs = day.attendance_logs || [];
        const otLogs = day.overtime_logs || [];
        const isIncomplete = attLogs.some((l) => l.time_in && !l.time_out);
        const gps = dailyLocationStats[`${worker.worker_id}:${day.gregorian_date}`];
        const comp = gps?.compliance;
        const effectiveOk = getEffectiveLocationPercent(gps);
        const leaveDetails = getLeaveExportDetails(day.leave_requests, day.leave_status);

        const rowObj = {
          ردیف: wIdx + 1,
          'نام پرسنل': worker.worker_name || '-',
          'کد پرسنلی': worker.worker_code || '-',
          'سمت سازمانی': worker.position_title || '-',
          'تاریخ شمسی': day.jalali_date || '-',
          'روز هفته': day.weekday_name || '-',
          'نوع روز': getDayTypeLabel(day),
          وضعیت: isIncomplete ? 'خروج نخورده' : STATUS_LABELS[day.status] || day.status || '-',
          'نوع مرخصی': leaveDetails.leaveType,
          'پرداخت مرخصی': leaveDetails.leavePayType,
          'وضعیت تایید مرخصی': leaveDetails.leaveApproval,
        };

        for (let i = 0; i < maxAttPairs; i++) {
          const log = attLogs[i];
          rowObj[`ورود ${i + 1}`] = log?.time_in || '-';
          rowObj[`خروج ${i + 1}`] = log?.time_out
            ? log.time_in && log.time_out < log.time_in
              ? `${log.time_out} (+1)`
              : log.time_out
            : log?.time_in
            ? 'باز'
            : '-';
        }

        rowObj['کارکرد کل'] = day.hours_worked > 0 ? decimalHoursToHHMM(day.hours_worked) : '-';
        rowObj['شب‌کاری'] = day.night_hours > 0 ? decimalHoursToHHMM(day.night_hours) : '-';
        rowObj['جمعه‌کاری'] = day.friday_hours > 0 ? decimalHoursToHHMM(day.friday_hours) : '-';
        rowObj['کسری کار'] = day.deficit_hours > 0 ? decimalHoursToHHMM(day.deficit_hours) : '-';

        for (let i = 0; i < maxOtPairs; i++) {
          const ot = otLogs[i];
          rowObj[`اضافه‌کار از ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = ot?.time_in || '-';
          rowObj[`اضافه‌کار تا ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = ot?.time_out || '-';
        }

        rowObj['اضافه‌کار (سیستم)'] = day.calculated_overtime > 0 ? decimalHoursToHHMM(day.calculated_overtime) : '-';
        rowObj['تاییدشده اضافه‌کار'] = day.overtime_hours > 0 ? decimalHoursToHHMM(day.overtime_hours) : '-';
        rowObj['مراحل تأیید'] = formatApprovalSummary(day.overtime_approvals);
        rowObj['وضعیت انطباق مکانی'] = comp ? `${comp.status_label} (${comp.score}%)` : '-';
        rowObj['نمودار مکانی (%)'] = effectiveOk !== null ? `${effectiveOk}%` : '-';
        rowObj['محدوده مجاز (%)'] = comp ? `${gps.chart_data?.inside_project_percent ?? 0}%` : '-';
        rowObj['خروج موجه (%)'] = comp ? `${gps.chart_data?.excused_percent ?? 0}%` : '-';
        rowObj['خارج ناموجه (%)'] = comp ? `${gps.chart_data?.outside_project_percent ?? 0}%` : '-';
        rowObj['خاموشی GPS (%)'] = comp ? `${gps.chart_data?.gps_off_percent ?? 0}%` : '-';
        rowObj['مسافت مکانی (کیلومتر)'] = gps ? gps.distance_kilometers : '-';

        workerRows.push(rowObj);
      });

      const aggGps = aggregateWorkerDailyLocation(
        worker.worker_id,
        days,
        dailyLocationStats,
        locationStatsByWorker[String(worker.worker_id)]
      );
      const aggComp = aggGps?.compliance;
      const aggEffectiveOk = getEffectiveLocationPercent(aggGps);

      const totalRow = {
        ردیف: 'جمع کارگر',
        'نام پرسنل': worker.worker_name || '-',
        'کد پرسنلی': worker.worker_code || '-',
        'سمت سازمانی': worker.position_title || '-',
        'تاریخ شمسی': `حضور: ${summary.total_present_days ?? 0} روز`,
        'روز هفته': `غیبت: ${summary.total_absent_days ?? 0} روز`,
        'نوع روز': `مرخصی: ${summary.total_leave_days ?? 0} روز`,
        وضعیت: `با حقوق: ${summary.total_paid_leave_days ?? 0} | بدون حقوق: ${summary.total_unpaid_leave_days ?? 0}`,
        'نوع مرخصی': '-',
        'پرداخت مرخصی': '-',
        'وضعیت تایید مرخصی': '-',
      };

      for (let i = 0; i < maxAttPairs; i++) {
        totalRow[`ورود ${i + 1}`] = '-';
        totalRow[`خروج ${i + 1}`] = '-';
      }

      totalRow['کارکرد کل'] = decimalHoursToHHMM(summary.total_hours ?? 0);
      totalRow['شب‌کاری'] = decimalHoursToHHMM(summary.total_night_hours ?? 0);
      totalRow['جمعه‌کاری'] = decimalHoursToHHMM(summary.total_friday_hours ?? 0);
      totalRow['کسری کار'] = decimalHoursToHHMM(summary.total_deficit_hours ?? 0);

      for (let i = 0; i < maxOtPairs; i++) {
        totalRow[`اضافه‌کار از ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = '-';
        totalRow[`اضافه‌کار تا ${maxOtPairs > 1 ? i + 1 : ''}`.trim()] = '-';
      }

      totalRow['اضافه‌کار (سیستم)'] = decimalHoursToHHMM(summary.total_calculated_overtime ?? 0);
      totalRow['تاییدشده اضافه‌کار'] = decimalHoursToHHMM(summary.total_overtime_hours ?? 0);
      totalRow['مراحل تأیید'] = '-';
      totalRow['وضعیت انطباق مکانی'] = aggComp ? `${aggComp.status_label} (${aggComp.score}%)` : '-';
      totalRow['نمودار مکانی (%)'] = aggEffectiveOk !== null ? `${aggEffectiveOk}%` : '-';
      totalRow['محدوده مجاز (%)'] = aggComp ? `${aggGps.chart_data?.inside_project_percent ?? 0}%` : '-';
      totalRow['خروج موجه (%)'] = aggComp ? `${aggGps.chart_data?.excused_percent ?? 0}%` : '-';
      totalRow['خارج ناموجه (%)'] = aggComp ? `${aggGps.chart_data?.outside_project_percent ?? 0}%` : '-';
      totalRow['خاموشی GPS (%)'] = aggComp ? `${aggGps.chart_data?.gps_off_percent ?? 0}%` : '-';
      totalRow['مسافت مکانی (کیلومتر)'] = aggGps ? aggGps.distance_kilometers : '-';

      workerRows.push(totalRow);
    });

    if (workerRows.length > 0) {
      const wsWorker = XLSX.utils.json_to_sheet(workerRows);
      wsWorker['!cols'] = autoSizeColumns(workerRows);
      wsWorker['!views'] = [{ rightToLeft: true }];
      XLSX.utils.book_append_sheet(wb, wsWorker, 'گزارش بر اساس کارگر');
    }
  }

  if (includeSummary && workers.length > 0) {
    let sumPresent = 0;
    let sumAbsent = 0;
    let sumLeave = 0;
    let sumPaidLeave = 0;
    let sumUnpaidLeave = 0;
    let sumHours = 0;
    let sumNight = 0;
    let sumFriday = 0;
    let sumDeficit = 0;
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
      const effectiveOk = getEffectiveLocationPercent(gps);

      const presentDays = summary.total_present_days || 0;
      const absentDays = summary.total_absent_days || 0;
      const leaveDays = summary.total_leave_days || 0;
      const paidLeaveDays = summary.total_paid_leave_days || 0;
      const unpaidLeaveDays = summary.total_unpaid_leave_days || 0;
      const hours = summary.total_hours || 0;
      const avgHours = presentDays > 0 ? hours / presentDays : 0;
      const night = summary.total_night_hours || 0;
      const friday = summary.total_friday_hours || 0;
      const deficit = summary.total_deficit_hours || 0;
      const calcOt = summary.total_calculated_overtime || 0;
      const approvedOt = summary.total_overtime_hours || 0;

      sumPresent += presentDays;
      sumAbsent += absentDays;
      sumLeave += leaveDays;
      sumPaidLeave += paidLeaveDays;
      sumUnpaidLeave += unpaidLeaveDays;
      sumHours += hours;
      sumNight += night;
      sumFriday += friday;
      sumDeficit += deficit;
      sumCalcOt += calcOt;
      sumApprovedOt += approvedOt;

      return {
        ردیف: index + 1,
        'نام پرسنل': worker.worker_name || '-',
        'کد پرسنلی': worker.worker_code || '-',
        'سمت سازمانی': worker.position_title || '-',
        'حضور (روز)': presentDays,
        'غیبت (روز)': absentDays,
        'مرخصی کل (روز)': leaveDays,
        'مرخصی باحقوق (روز)': paidLeaveDays,
        'مرخصی بدون‌حقوق (روز)': unpaidLeaveDays,
        'مجموع کارکرد': decimalHoursToHHMM(hours),
        'میانگین حضور روزانه': avgHours > 0 ? decimalHoursToHHMM(avgHours) : '-',
        'شب‌کاری': night > 0 ? decimalHoursToHHMM(night) : '-',
        'جمعه‌کاری': friday > 0 ? decimalHoursToHHMM(friday) : '-',
        'کسری کار': deficit > 0 ? decimalHoursToHHMM(deficit) : '-',
        'اضافه‌کار (سیستم)': calcOt > 0 ? decimalHoursToHHMM(calcOt) : '-',
        'اضافه‌کار (تایید شده)': approvedOt > 0 ? decimalHoursToHHMM(approvedOt) : '-',
        'پالیسی مکانی': comp ? comp.policy_name : '-',
        'وضعیت انطباق مکانی': comp ? comp.status_label : '-',
        'امتیاز مکانی': comp ? comp.score : '-',
        'نمودار مکانی (%)': effectiveOk !== null ? `${effectiveOk}%` : '-',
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
      'غیبت (روز)': sumAbsent,
      'مرخصی کل (روز)': sumLeave,
      'مرخصی باحقوق (روز)': sumPaidLeave,
      'مرخصی بدون‌حقوق (روز)': sumUnpaidLeave,
      'مجموع کارکرد': decimalHoursToHHMM(sumHours),
      'میانگین حضور روزانه': sumPresent > 0 ? decimalHoursToHHMM(sumHours / sumPresent) : '-',
      'شب‌کاری': decimalHoursToHHMM(sumNight),
      'جمعه‌کاری': decimalHoursToHHMM(sumFriday),
      'کسری کار': decimalHoursToHHMM(sumDeficit),
      'اضافه‌کار (سیستم)': decimalHoursToHHMM(sumCalcOt),
      'اضافه‌کار (تایید شده)': decimalHoursToHHMM(sumApprovedOt),
      'پالیسی مکانی': '-',
      'وضعیت انطباق مکانی': '-',
      'امتیاز مکانی': '-',
      'نمودار مکانی (%)': '-',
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
      : exportMode === 'worker'
      ? 'گزارش-پرسنلی'
      : exportMode === 'summary'
      ? 'گزارش-خلاصه'
      : 'گزارش-کامل-حضور';

  XLSX.writeFile(wb, `${filePrefix}-${startDate}-تا-${endDate}.xlsx`);
};