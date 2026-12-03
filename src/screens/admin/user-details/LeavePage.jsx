import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchUserDetail } from '../../../features/admin/usersSlice';
import {
  fetchEmployeeLeaveSummary,
  approveLeaveRequest,
  rejectLeaveRequest,
  clearLeaveSummary,
  resetLeaveUpdateStatus,
} from '../../../features/admin/leaveSlice';
import { formatJalaliDate } from '../../../utils/dateUtils';
import {
  FaUmbrellaBeach,
  FaArrowRight,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaExclamationTriangle,
  FaCalendarCheck,
  FaChevronDown,
  FaSyncAlt,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const getCurrentJalaliYear = () => {
  try {
    const formatted = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      year: 'numeric',
    }).format(new Date());
    const parsed = parseInt(formatted.replace(/\D/g, ''), 10);
    if (parsed >= 1390 && parsed <= 1550) {
      return parsed;
    }
  } catch {
    return 1405;
  }
  return 1405;
};

const LeavePage = () => {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const errorAlertRef = useRef(null);

  const selectedUser = useSelector((state) => state.admin.users.selectedUser);
  const usersLoading = useSelector((state) => state.admin.users.loading);
  const {
    leaveSummary,
    loading: leaveLoading = {},
    error: leaveError = {},
    updateStatus = {},
  } = useSelector((state) => state.admin.leave || {});

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const userLoading = typeof usersLoading === 'object' ? usersLoading?.userDetail : usersLoading;
  const isUpdating = Boolean(updateStatus?.loading);
  const updateSuccess = Boolean(updateStatus?.success);
  const updateError = updateStatus?.error || null;
  const actionType = updateStatus?.actionType || null;

  const currentJalaliYear = useMemo(() => getCurrentJalaliYear(), []);
  const [selectedYear, setSelectedYear] = useState(currentJalaliYear);
  const [isInitializing, setIsInitializing] = useState(true);
  const [confirmApproveId, setConfirmApproveId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const employeeId = selectedUser?.employee_details?.id;

  const yearOptions = useMemo(
    () => Array.from({ length: 5 }, (_, idx) => currentJalaliYear - 2 + idx),
    [currentJalaliYear]
  );

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    setIsInitializing(true);
    dispatch(resetLeaveUpdateStatus());

    const loadUser = async () => {
      try {
        await dispatch(fetchUserDetail(userId)).unwrap();
      } finally {
        if (isMounted) setIsInitializing(false);
      }
    };

    loadUser();

    return () => {
      isMounted = false;
      dispatch(clearLeaveSummary());
    };
  }, [dispatch, userId]);

  useEffect(() => {
    if (employeeId && !isInitializing) {
      dispatch(fetchEmployeeLeaveSummary({ employeeId, year: selectedYear }));
    }
  }, [dispatch, employeeId, selectedYear, isInitializing]);

  useEffect(() => {
    if (updateSuccess) {
      const message =
        actionType === 'approve'
          ? 'درخواست مرخصی تأیید و از سهمیه کسر شد.'
          : 'درخواست مرخصی رد شد.';
      toast.success(message, { id: 'leave-action-success', duration: 4000 });
      setConfirmApproveId(null);
      setRejectingId(null);
      setRejectReason('');
      if (employeeId) {
        dispatch(fetchEmployeeLeaveSummary({ employeeId, year: selectedYear }));
      }
    }
  }, [updateSuccess, actionType, dispatch, employeeId, selectedYear]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, { id: 'leave-action-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const handleConfirmApprove = (requestId) => {
    dispatch(resetLeaveUpdateStatus());
    dispatch(approveLeaveRequest(requestId));
  };

  const handleOpenReject = (requestId) => {
    dispatch(resetLeaveUpdateStatus());
    setConfirmApproveId(null);
    setRejectingId(requestId);
    setRejectReason('');
  };

  const handleConfirmReject = (requestId) => {
    if (!rejectReason.trim()) {
      toast.error('وارد کردن دلیل رد درخواست مرخصی الزامی است.');
      return;
    }
    dispatch(resetLeaveUpdateStatus());
    dispatch(rejectLeaveRequest({ requestId, reason: rejectReason.trim() }));
  };

  const handleRefreshSummary = () => {
    if (employeeId) {
      dispatch(resetLeaveUpdateStatus());
      dispatch(fetchEmployeeLeaveSummary({ employeeId, year: selectedYear }));
    }
  };

  if (isInitializing || userLoading) {
    return (
      <div
        dir="rtl"
        className={`min-h-[75vh] flex items-center justify-center p-4 ${
          isDark
            ? 'bg-tactical-canvas tactical-grid-dark'
            : 'bg-tactical-lightCanvas tactical-grid-light'
        }`}
      >
        <div
          className={`px-8 py-6 border flex flex-col items-center gap-4 ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 text-slate-200'
              : 'bg-tactical-lightSurface border-slate-900/15 text-slate-800'
          }`}
        >
          <div
            className={`w-8 h-8 border-2 border-t-transparent rounded-full animate-spin ${
              isDark ? 'border-tactical-cyan' : 'border-brand-700'
            }`}
          />
          <div className="text-xs font-bold tracking-wide">
            در حال فراخوانی پرونده مرخصی‌ها و سهمیه سالانه...
          </div>
        </div>
      </div>
    );
  }

  if (!selectedUser) {
    return (
      <div
        dir="rtl"
        className={`min-h-[65vh] flex items-center justify-center p-4 ${
          isDark
            ? 'bg-tactical-canvas tactical-grid-dark'
            : 'bg-tactical-lightCanvas tactical-grid-light'
        }`}
      >
        <div
          className={`px-6 py-4 border-r-4 border text-sm font-bold ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 border-r-tactical-danger text-tactical-danger'
              : 'bg-tactical-lightSurface border-slate-900/15 border-r-red-600 text-red-700'
          }`}
        >
          خطای ۴۰۴ — پرونده کاربر در سامانه یافت نشد
        </div>
      </div>
    );
  }

  const pendingCount = leaveSummary?.pending_requests?.length || 0;
  const approvedCount = leaveSummary?.recent_leaves?.length || 0;

  return (
    <div
      dir="rtl"
      className={`min-h-screen py-6 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto space-y-4">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border text-xs ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 text-slate-400'
              : 'bg-tactical-lightSurface border-slate-900/15 text-slate-600'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                pendingCount > 0
                  ? isDark
                    ? 'bg-tactical-amber animate-pulse'
                    : 'bg-amber-600 animate-pulse'
                  : isDark
                  ? 'bg-tactical-emerald'
                  : 'bg-emerald-600'
              }`}
            />
            <span className="font-bold">واحد مدیریت مرخصی‌ها و سهمیه کارگزینی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>سال انتخابی: {formatPersianDigits(selectedYear)}</span>
            <span className="opacity-35">|</span>
            <span>
              درخواست‌های در انتظار:{' '}
              <strong
                className={
                  pendingCount > 0
                    ? isDark
                      ? 'text-tactical-amber'
                      : 'text-amber-700'
                    : isDark
                    ? 'text-tactical-emerald'
                    : 'text-emerald-700'
                }
              >
                {formatPersianDigits(pendingCount)} مورد
              </strong>
            </span>
            <span className="opacity-35">|</span>
            <span>تأییدشده در این سال: {formatPersianDigits(approvedCount)} مورد</span>
          </div>
        </div>

        <nav
          aria-label="مسیر صفحه"
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border text-xs ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 text-slate-400'
              : 'bg-tactical-lightSurface border-slate-900/15 text-slate-600'
          }`}
        >
          <ol className="flex items-center gap-2 min-w-0 overflow-hidden">
            <li className="shrink-0">
              <Link
                to="/admin/users"
                className={`font-bold transition-colors ${
                  isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                }`}
              >
                فهرست پرسنل
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className="truncate">
              <Link
                to={`/admin/users/${userId}`}
                className={`font-bold truncate block transition-colors ${
                  isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                }`}
              >
                پرونده {selectedUser.first_name} {selectedUser.last_name}
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              مدیریت مرخصی‌ها
            </li>
          </ol>

          <button
            type="button"
            onClick={() => navigate(`/admin/users/${userId}`)}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به پرونده</span>
          </button>
        </nav>

        <section
          className={`relative border ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15'
              : 'bg-tactical-lightSurface border-slate-900/15 shadow-sm'
          }`}
        >
          <span
            className={`pointer-events-none absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 ${
              isDark ? 'border-tactical-cyan' : 'border-brand-700'
            }`}
          />
          <span
            className={`pointer-events-none absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 ${
              isDark ? 'border-tactical-cyan' : 'border-brand-700'
            }`}
          />

          <div
            className={`px-6 py-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/15'
                : 'bg-tactical-lightElevated/60 border-slate-900/15'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-10 h-10 border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-tactical-canvas border-tactical-cyan/40 text-tactical-cyan'
                    : 'bg-white border-brand-700/30 text-brand-700'
                }`}
              >
                <FaUmbrellaBeach className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">
                  مدیریت مرخصی‌های {selectedUser.first_name} {selectedUser.last_name}
                </h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  بررسی مانده سهمیه مرخصی‌ها، تأیید یا رد درخواست‌های در انتظار و مشاهده سوابق سال {formatPersianDigits(selectedYear)}
                </p>
              </div>
            </div>

            {employeeId && (
              <div className="flex items-center gap-2.5 self-start sm:self-center">
                <div className="relative">
                  <label htmlFor="leave-year-select" className="sr-only">
                    انتخاب سال شمسی
                  </label>
                  <select
                    id="leave-year-select"
                    value={selectedYear}
                    onChange={(e) => {
                      setConfirmApproveId(null);
                      setRejectingId(null);
                      setSelectedYear(Number(e.target.value));
                    }}
                    className={`min-h-[40px] pl-9 pr-3.5 py-2 text-xs font-bold border rounded-sm appearance-none focus:outline-none focus:ring-1 ${
                      isDark
                        ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40'
                        : 'bg-white text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30'
                    }`}
                  >
                    {yearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        سال {formatPersianDigits(yr)}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] pointer-events-none opacity-60" />
                </div>

                <button
                  type="button"
                  onClick={handleRefreshSummary}
                  disabled={leaveLoading?.summary}
                  className={`min-h-[40px] px-3.5 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
                      : 'bg-white hover:bg-slate-100 text-brand-700 border-brand-700/40'
                  }`}
                >
                  <FaSyncAlt className={leaveLoading?.summary ? 'animate-spin' : ''} />
                  <span>بروزرسانی</span>
                </button>
              </div>
            )}
          </div>

          <div className="p-6 md:p-8 space-y-8">
            {updateError && (
              <div
                ref={errorAlertRef}
                role="alert"
                aria-live="assertive"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center gap-3 ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <FaExclamationTriangle className="text-base shrink-0" />
                <span>{updateError}</span>
              </div>
            )}

            {leaveError?.summary && (
              <div
                role="alert"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center gap-3 ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <FaExclamationTriangle className="text-base shrink-0" />
                <span>{leaveError.summary}</span>
              </div>
            )}

            {!employeeId ? (
              <div
                role="alert"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
                  isDark
                    ? 'bg-tactical-amber/10 border-tactical-amber/30 border-r-tactical-amber text-tactical-amber'
                    : 'bg-amber-50 border-amber-300 border-r-amber-600 text-amber-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FaExclamationTriangle className="text-base shrink-0" />
                  <span>
                    برای این حساب کاربری هنوز پرونده پرسنلی ثبت نشده است و امکان مشاهده سهمیه مرخصی وجود ندارد.
                  </span>
                </div>
                <Link
                  to={`/admin/users/${userId}/organizational`}
                  className={`px-3.5 py-1.5 border rounded-sm text-xs font-black ${
                    isDark
                      ? 'bg-tactical-surface1 border-tactical-amber/50 text-tactical-amber hover:bg-tactical-hover'
                      : 'bg-white border-amber-500 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  تکمیل اطلاعات سازمانی
                </Link>
              </div>
            ) : leaveLoading?.summary ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div
                  className={`w-8 h-8 border-2 border-t-transparent rounded-full animate-spin ${
                    isDark ? 'border-tactical-cyan' : 'border-brand-700'
                  }`}
                />
                <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  در حال بارگذاری سهمیه و درخواست‌های مرخصی سال {formatPersianDigits(selectedYear)}...
                </span>
              </div>
            ) : (
              <>
                <div>
                  <div
                    className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                      isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                    }`}
                  >
                    <span>۰۱ | مانده سهمیه مرخصی‌های سالانه</span>
                    <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>
                      سال {formatPersianDigits(selectedYear)}
                    </span>
                  </div>

                  {leaveSummary?.leave_balances?.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {leaveSummary.leave_balances.map((balance) => {
                        const cardColor = balance.color || '#38BDF8';
                        const progressPercent =
                          balance.allocated > 0
                            ? Math.min(100, Math.round((balance.used / balance.allocated) * 100))
                            : 0;

                        return (
                          <div
                            key={balance.id}
                            className={`p-4 border rounded-sm space-y-4 ${
                              isDark
                                ? 'bg-tactical-surface2 border-slate-400/15'
                                : 'bg-tactical-lightCanvas border-slate-900/15'
                            }`}
                            style={{
                              borderTopWidth: '3px',
                              borderTopColor: cardColor,
                            }}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="text-sm font-black truncate">{balance.leave_type}</h3>
                                <span
                                  className={`text-[11px] font-medium ${
                                    isDark ? 'text-slate-400' : 'text-slate-500'
                                  }`}
                                >
                                  {balance.category}
                                </span>
                              </div>
                              <span
                                className="px-2 py-0.5 border rounded-sm text-[11px] font-bold shrink-0"
                                style={{
                                  backgroundColor: `${cardColor}18`,
                                  borderColor: cardColor,
                                  color: isDark ? '#F8FAFC' : cardColor,
                                }}
                              >
                                {formatPersianDigits(progressPercent)}٪ مصرف‌شده
                              </span>
                            </div>

                            <div
                              className={`grid grid-cols-3 gap-2 p-3 border text-center text-xs ${
                                isDark
                                  ? 'bg-tactical-canvas border-slate-400/15'
                                  : 'bg-white border-slate-900/10'
                              }`}
                            >
                              <div>
                                <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  سهمیه کل
                                </span>
                                <strong className="font-black">
                                  {formatPersianDigits(balance.allocated)} روز
                                </strong>
                              </div>

                              <div>
                                <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  مصرف‌شده
                                </span>
                                <strong className={isDark ? 'text-tactical-amber font-black' : 'text-amber-700 font-black'}>
                                  {formatPersianDigits(balance.used)} روز
                                </strong>
                              </div>

                              <div>
                                <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                  باقیمانده
                                </span>
                                <strong
                                  className={`font-black ${
                                    balance.remaining > 0
                                      ? isDark
                                        ? 'text-tactical-emerald'
                                        : 'text-emerald-700'
                                      : isDark
                                      ? 'text-tactical-danger'
                                      : 'text-red-700'
                                  }`}
                                >
                                  {formatPersianDigits(balance.remaining)} روز
                                </strong>
                              </div>
                            </div>

                            <div
                              className={`w-full h-1.5 overflow-hidden ${
                                isDark ? 'bg-tactical-canvas' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className="h-full transition-all duration-300"
                                style={{
                                  width: `${progressPercent}%`,
                                  backgroundColor: cardColor,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className={`p-6 border border-dashed text-center text-xs font-bold ${
                        isDark
                          ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                          : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                      }`}
                    >
                      سهمیه مرخصی برای سال {formatPersianDigits(selectedYear)} تعریف نشده است.
                    </div>
                  )}
                </div>

                <div>
                  <div
                    className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                      isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FaClock className={isDark ? 'text-tactical-amber' : 'text-amber-700'} />
                      <span>۰۲ | درخواست‌های در انتظار بررسی (سال {formatPersianDigits(selectedYear)})</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 border rounded-sm ${
                        pendingCount > 0
                          ? isDark
                            ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                            : 'bg-amber-50 border-amber-400 text-amber-800'
                          : isDark
                          ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                          : 'bg-white border-slate-900/15 text-slate-600'
                      }`}
                    >
                      {formatPersianDigits(pendingCount)} درخواست باز
                    </span>
                  </div>

                  {pendingCount > 0 ? (
                    <div className="space-y-4">
                      {leaveSummary.pending_requests.map((request) => {
                        const isConfirmingThisApprove = confirmApproveId === request.id;
                        const isRejectingThis = rejectingId === request.id;

                        return (
                          <article
                            key={request.id}
                            className={`p-5 border-r-4 border space-y-4 ${
                              isDark
                                ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-amber'
                                : 'bg-amber-50/40 border-slate-900/15 border-r-amber-600'
                            }`}
                          >
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                              <div className="space-y-3 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span
                                    className={`px-2 py-0.5 border text-[11px] font-bold ${
                                      isDark
                                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                                        : 'bg-white border-slate-900/15 text-slate-600'
                                    }`}
                                  >
                                    شماره {formatPersianDigits(request.id)}
                                  </span>
                                  <h3 className="text-base font-black">{request.leave_type_name}</h3>
                                  <span
                                    className={`px-2.5 py-0.5 border text-xs font-bold ${
                                      isDark
                                        ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                                        : 'bg-amber-100 border-amber-400 text-amber-800'
                                    }`}
                                  >
                                    {request.status_display}
                                  </span>
                                </div>

                                <div
                                  className={`grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 border text-xs ${
                                    isDark
                                      ? 'bg-tactical-canvas border-slate-400/15'
                                      : 'bg-white border-slate-900/10'
                                  }`}
                                >
                                  <div>
                                    <span className={`block mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                      تاریخ شروع
                                    </span>
                                    <strong className="font-black">
                                      {formatPersianDigits(formatJalaliDate(request.start_date))}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className={`block mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                      تاریخ پایان
                                    </span>
                                    <strong className="font-black">
                                      {formatPersianDigits(formatJalaliDate(request.end_date))}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className={`block mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                      مدت مرخصی
                                    </span>
                                    <strong className={isDark ? 'text-tactical-cyan font-black' : 'text-brand-700 font-black'}>
                                      {formatPersianDigits(request.total_days)} روز
                                    </strong>
                                  </div>
                                </div>

                                {request.reason && (
                                  <div
                                    className={`p-3 border text-xs leading-relaxed ${
                                      isDark
                                        ? 'bg-tactical-canvas border-slate-400/15 text-slate-300'
                                        : 'bg-white border-slate-900/10 text-slate-700'
                                    }`}
                                  >
                                    <strong className="font-black">توضیحات متقاضی: </strong>
                                    <span>{request.reason}</span>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                                {!isConfirmingThisApprove && !isRejectingThis && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isUpdating}
                                      onClick={() => {
                                        setRejectingId(null);
                                        setConfirmApproveId(request.id);
                                      }}
                                      className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                                        isDark
                                          ? 'bg-tactical-emerald hover:bg-emerald-400 text-slate-950 border-tactical-emerald'
                                          : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                      }`}
                                    >
                                      <FaCheckCircle />
                                      <span>تأیید درخواست</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isUpdating}
                                      onClick={() => handleOpenReject(request.id)}
                                      className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                                        isDark
                                          ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                                          : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                                      }`}
                                    >
                                      <FaTimesCircle />
                                      <span>رد درخواست</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {isConfirmingThisApprove && (
                              <div
                                className={`p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                                  isDark
                                    ? 'bg-tactical-emerald/10 border-tactical-emerald/40'
                                    : 'bg-emerald-50 border-emerald-300'
                                }`}
                              >
                                <span
                                  className={`text-xs font-black ${
                                    isDark ? 'text-tactical-emerald' : 'text-emerald-800'
                                  }`}
                                >
                                  آیا از تأیید این درخواست و کسر {formatPersianDigits(request.total_days)} روز از سهمیه اطمینان دارید؟
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleConfirmApprove(request.id)}
                                    className={`min-h-[36px] px-4 py-1.5 border rounded-sm text-xs font-black disabled:opacity-50 ${
                                      isDark
                                        ? 'bg-tactical-emerald text-slate-950 border-tactical-emerald'
                                        : 'bg-emerald-600 text-white border-emerald-700'
                                    }`}
                                  >
                                    {isUpdating ? 'در حال ثبت...' : 'تأیید نهایی'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => setConfirmApproveId(null)}
                                    className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold ${
                                      isDark
                                        ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                                        : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    انصراف
                                  </button>
                                </div>
                              </div>
                            )}

                            {isRejectingThis && (
                              <div
                                className={`p-4 border space-y-3 ${
                                  isDark
                                    ? 'bg-tactical-danger/10 border-tactical-danger/40'
                                    : 'bg-red-50 border-red-300'
                                }`}
                              >
                                <label
                                  htmlFor={`reject-reason-${request.id}`}
                                  className={`block text-xs font-black ${
                                    isDark ? 'text-tactical-danger' : 'text-red-800'
                                  }`}
                                >
                                  دلیل رد درخواست مرخصی <span className="text-tactical-danger">*</span>
                                </label>
                                <input
                                  id={`reject-reason-${request.id}`}
                                  type="text"
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="علت مخالفت با درخواست را به صورت شفاف وارد کنید..."
                                  className={`w-full min-h-[40px] px-3.5 py-2 text-xs border rounded-sm focus:outline-none focus:ring-1 ${
                                    isDark
                                      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-danger focus:ring-tactical-danger/40'
                                      : 'bg-white text-slate-900 border-red-300 focus:border-red-600 focus:ring-red-600/30'
                                  }`}
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => {
                                      setRejectingId(null);
                                      setRejectReason('');
                                    }}
                                    className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold ${
                                      isDark
                                        ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                                        : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                  >
                                    انصراف
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleConfirmReject(request.id)}
                                    className="min-h-[36px] px-4 py-1.5 bg-tactical-danger text-white border border-tactical-danger rounded-sm text-xs font-black disabled:opacity-50"
                                  >
                                    {isUpdating ? 'در حال ثبت...' : 'ثبت رد درخواست'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className={`p-6 border border-dashed text-center text-xs font-bold ${
                        isDark
                          ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                          : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                      }`}
                    >
                      درخواست مرخصی در انتظار بررسی برای سال {formatPersianDigits(selectedYear)} وجود ندارد.
                    </div>
                  )}
                </div>

                <div>
                  <div
                    className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                      isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FaCalendarCheck className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'} />
                      <span>۰۳ | سوابق مرخصی‌های تأییدشده (سال {formatPersianDigits(selectedYear)})</span>
                    </span>
                    <span>{formatPersianDigits(approvedCount)} مورد ثبت‌شده</span>
                  </div>

                  {approvedCount > 0 ? (
                    <div className="space-y-3">
                      {leaveSummary.recent_leaves.map((leave) => (
                        <div
                          key={leave.id}
                          className={`p-3.5 border-r-4 border flex flex-wrap items-center justify-between gap-3 ${
                            isDark
                              ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-emerald'
                              : 'bg-tactical-lightCanvas border-slate-900/15 border-r-emerald-600'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-black">{leave.leave_type_name}</div>
                            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              از {formatPersianDigits(formatJalaliDate(leave.start_date))} تا{' '}
                              {formatPersianDigits(formatJalaliDate(leave.end_date))}
                            </div>
                          </div>

                          <span
                            className={`px-3 py-1 border rounded-sm text-xs font-black ${
                              isDark
                                ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            }`}
                          >
                            {formatPersianDigits(leave.total_days)} روز
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className={`p-6 border border-dashed text-center text-xs font-bold ${
                        isDark
                          ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                          : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                      }`}
                    >
                      سابقه مرخصی تأییدشده‌ای برای سال {formatPersianDigits(selectedYear)} ثبت نشده است.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default LeavePage;