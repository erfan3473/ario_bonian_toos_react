import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  fetchFinancialRequests,
  fetchEquipmentRequests,
  fetchLeaveRequests,
  fetchLeaveTypes,
  fetchRequestsStats,
  updateFinancialStatus,
  updateEquipmentStatus,
  updateLeaveStatus,
  refreshRequestSmsStatus,
  resetUpdateStatus,
} from '../../features/admin/adminRequestSlice';
import {
  ArchiveBoxIcon,
  ArrowPathIcon,
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  ChatBubbleBottomCenterTextIcon,
  CheckBadgeIcon,
  CheckIcon,
  ChevronLeftIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  CreditCardIcon,
  DocumentCheckIcon,
  DocumentDuplicateIcon,
  ExclamationTriangleIcon,
  FolderIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PhoneIcon,
  PresentationChartLineIcon,
  ShoppingCartIcon,
  UserIcon,
  WrenchScrewdriverIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { formatJalaliDate } from '../../utils/dateUtils';

const toPersianDigits = (value) =>
  String(value ?? '').replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

const TAB_FILTERS = {
  financial: [
    { key: 'IN_PROGRESS', label: 'در جریان', statKey: 'in_progress' },
    { key: 'ALL', label: 'همه موارد', statKey: 'total' },
    { key: 'PENDING', label: 'در انتظار سرپرست', statKey: 'pending' },
    { key: 'SUPERVISOR_APPROVED', label: 'در انتظار هیئت مدیره', statKey: 'supervisor_approved' },
    { key: 'APPROVED_PENDING_SIGN', label: 'در انتظار امضا', statKey: 'approved_pending_sign' },
    { key: 'SIGNED', label: 'آماده پرداخت', statKey: 'signed' },
    { key: 'PAID', label: 'پرداخت شده', statKey: 'paid' },
    { key: 'REJECTED', label: 'رد شده', statKey: 'rejected' },
  ],
  equipment: [
    { key: 'IN_PROGRESS', label: 'در جریان', statKey: 'in_progress' },
    { key: 'ALL', label: 'همه موارد', statKey: 'total' },
    { key: 'PENDING', label: 'در انتظار بررسی', statKey: 'pending' },
    { key: 'AVAILABLE_IN_STORE', label: 'موجود در انبار', statKey: 'available_in_store' },
    { key: 'TRANSFER_REQUIRED', label: 'نیازمند حواله', statKey: 'transfer_required' },
    { key: 'PENDING_PURCHASE', label: 'در انتظار تایید خرید', statKey: 'pending_purchase' },
    { key: 'APPROVED_FOR_PURCHASE', label: 'تایید خرید', statKey: 'approved_for_purchase' },
    { key: 'DELIVERED', label: 'تحویل شده', statKey: 'delivered' },
    { key: 'REJECTED', label: 'رد شده', statKey: 'rejected' },
  ],
  leave: [
    { key: 'IN_PROGRESS', label: 'در جریان', statKey: 'in_progress' },
    { key: 'ALL', label: 'همه موارد', statKey: 'total' },
    { key: 'PENDING', label: 'در انتظار سرپرست', statKey: 'pending' },
    { key: 'SUPERVISOR_APPROVED', label: 'در انتظار هیئت مدیره', statKey: 'supervisor_approved' },
    { key: 'APPROVED_PENDING_SIGN', label: 'در انتظار امضا', statKey: 'approved_pending_sign' },
    { key: 'APPROVED', label: 'ثبت قطعی', statKey: 'approved' },
    { key: 'REJECTED', label: 'رد شده', statKey: 'rejected' },
  ],
};

const TAB_TITLES = {
  financial: 'درخواست‌های مالی',
  equipment: 'درخواست‌های تجهیزات',
  leave: 'درخواست‌های مرخصی',
};

const TERMINAL_STATUSES = ['PAID', 'DELIVERED', 'APPROVED', 'REJECTED'];

const CornerBrackets = ({ accent = 'cyan', isDark = true }) => {
  const accentMap = {
    cyan: isDark ? 'border-sky-400/60' : 'border-sky-600/60',
    amber: isDark ? 'border-amber-400/60' : 'border-amber-600/60',
    emerald: isDark ? 'border-emerald-400/60' : 'border-emerald-600/60',
    danger: isDark ? 'border-red-400/60' : 'border-red-600/60',
  };
  const colorClass = accentMap[accent] || accentMap.cyan;

  return (
    <>
      <span aria-hidden="true" className={`pointer-events-none absolute top-0 start-0 w-2 h-2 border-t border-s ${colorClass}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute top-0 end-0 w-2 h-2 border-t border-e ${colorClass}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 start-0 w-2 h-2 border-b border-s ${colorClass}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 end-0 w-2 h-2 border-b border-e ${colorClass}`} />
    </>
  );
};

const RequestManagementScreen = () => {
  const dispatch = useDispatch();

  const {
    financial,
    equipment,
    leave,
    leaveTypes,
    stats,
    updating,
    refreshingSms,
    updateSuccess,
    updateError,
  } = useSelector((state) => state.adminRequests);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = ['financial', 'equipment', 'leave'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'financial';
  const targetRequestId = searchParams.get('requestId')
    ? Number(searchParams.get('requestId'))
    : null;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [filterStatus, setFilterStatus] = useState(targetRequestId ? 'ALL' : 'IN_PROGRESS');
  const [highlightedId, setHighlightedId] = useState(null);
  const handledDeepLinkRef = useRef(false);
  const [selectedLeaveType, setSelectedLeaveType] = useState('');
  const [selectedFinancialType, setSelectedFinancialType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    dispatch(fetchRequestsStats());
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  const loadTabData = () => {
    const isInProgress = filterStatus === 'IN_PROGRESS';
    const statusParam = filterStatus === 'ALL' || isInProgress ? null : filterStatus;

    if (activeTab === 'financial') {
      dispatch(
        fetchFinancialRequests({
          status: statusParam,
          inProgress: isInProgress,
          requestType: selectedFinancialType || null,
          search: debouncedSearch,
        })
      );
    } else if (activeTab === 'equipment') {
      dispatch(
        fetchEquipmentRequests({
          status: statusParam,
          inProgress: isInProgress,
          search: debouncedSearch,
        })
      );
    } else if (activeTab === 'leave') {
      dispatch(
        fetchLeaveRequests({
          status: statusParam,
          inProgress: isInProgress,
          leaveType: selectedLeaveType || null,
          search: debouncedSearch,
        })
      );
    }
  };

  useEffect(() => {
    loadTabData();
  }, [dispatch, activeTab, filterStatus, selectedLeaveType, selectedFinancialType, debouncedSearch]);

  useEffect(() => {
    if (updateSuccess) {
      toast.success('وضعیت درخواست با موفقیت بروزرسانی شد');
      setShowModal(false);
      setSelectedRequestId(null);
      setNoteInput('');
      dispatch(resetUpdateStatus());
      loadTabData();
      dispatch(fetchRequestsStats());
    }
  }, [updateSuccess]);

  const currentData = useMemo(() => {
    if (activeTab === 'financial') return financial;
    if (activeTab === 'equipment') return equipment;
    return leave;
  }, [activeTab, financial, equipment, leave]);

  useEffect(() => {
    if (!targetRequestId || handledDeepLinkRef.current || currentData.loading) return;

    const found = currentData.data.find((item) => Number(item.id) === targetRequestId);
    if (!found) return;

    handledDeepLinkRef.current = true;
    setHighlightedId(found.id);
    handleOpenModal(found);
    setTimeout(() => {
      const el = document.getElementById(`request-card-${found.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);

    const clearTimer = setTimeout(() => {
      setHighlightedId(null);
    }, 4500);

    return () => clearTimeout(clearTimer);
  }, [targetRequestId, currentData.loading, currentData.data]);

  const selectedRequest = useMemo(() => {
    if (!selectedRequestId) return null;
    return currentData.data.find((item) => item.id === selectedRequestId) || null;
  }, [currentData.data, selectedRequestId]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setFilterStatus('IN_PROGRESS');
    setSelectedLeaveType('');
    setSelectedFinancialType('');
  };

  const handleOpenModal = (request) => {
    setSelectedRequestId(request.id);
    if (activeTab === 'financial') {
      setNoteInput(request.admin_note || '');
    } else {
      setNoteInput(request.rejection_reason || '');
    }
    setShowModal(true);
  };

  const handleStatusTransition = (nextStatus) => {
    if (!selectedRequest) return;

    if (nextStatus === 'REJECTED' && !noteInput.trim()) {
      toast.error('لطفاً علت رد درخواست را وارد نمایید');
      return;
    }

    if (activeTab === 'financial') {
      dispatch(
        updateFinancialStatus({
          id: selectedRequest.id,
          status: nextStatus,
          admin_note: noteInput,
        })
      );
    } else if (activeTab === 'equipment') {
      dispatch(
        updateEquipmentStatus({
          id: selectedRequest.id,
          status: nextStatus,
          rejection_reason: noteInput,
        })
      );
    } else if (activeTab === 'leave') {
      dispatch(
        updateLeaveStatus({
          id: selectedRequest.id,
          status: nextStatus,
          rejection_reason: noteInput,
        })
      );
    }
  };

  const handleRefreshSms = () => {
    if (!selectedRequest) return;
    const typeMap = {
      financial: 'FINANCIAL',
      equipment: 'EQUIPMENT',
      leave: 'LEAVE',
    };
    dispatch(
      refreshRequestSmsStatus({
        request_type: typeMap[activeTab],
        request_id: selectedRequest.id,
      })
    );
  };

  const formatNumber = (num) => {
    if (num === null || num === undefined) return '۰';
    return new Intl.NumberFormat('fa-IR').format(num);
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status, statusDisplay) => {
    const styleMap = {
      PENDING: isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        : 'bg-amber-50 text-amber-800 border-amber-600/35',
      SUPERVISOR_APPROVED: isDark
        ? 'bg-sky-400/15 text-sky-300 border-sky-400/40'
        : 'bg-sky-50 text-sky-800 border-sky-600/35',
      APPROVED_PENDING_SIGN: isDark
        ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
        : 'bg-purple-50 text-purple-800 border-purple-600/35',
      SIGNED: isDark
        ? 'bg-indigo-500/15 text-indigo-300 border-indigo-400/40'
        : 'bg-indigo-50 text-indigo-800 border-indigo-600/35',
      AVAILABLE_IN_STORE: isDark
        ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
        : 'bg-teal-50 text-teal-800 border-teal-600/35',
      TRANSFER_REQUIRED: isDark
        ? 'bg-orange-500/15 text-orange-300 border-orange-500/40'
        : 'bg-orange-50 text-orange-800 border-orange-600/35',
      PENDING_PURCHASE: isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        : 'bg-amber-50 text-amber-800 border-amber-600/35',
      APPROVED_FOR_PURCHASE: isDark
        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
        : 'bg-cyan-50 text-cyan-800 border-cyan-600/35',
      APPROVED: isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
        : 'bg-emerald-50 text-emerald-800 border-emerald-600/35',
      PAID: isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
        : 'bg-emerald-50 text-emerald-800 border-emerald-600/35',
      DELIVERED: isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
        : 'bg-emerald-50 text-emerald-800 border-emerald-600/35',
      REJECTED: isDark
        ? 'bg-red-500/15 text-red-300 border-red-500/40'
        : 'bg-red-50 text-red-700 border-red-600/35',
    };

    return (
      <span
        className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-semibold tracking-normal inline-flex items-center gap-1.5 whitespace-nowrap ${
          styleMap[status] ||
          (isDark
            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/25'
            : 'bg-slate-100 text-slate-700 border-slate-300')
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
        {statusDisplay || status}
      </span>
    );
  };

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const surfacePanel = isDark ? 'bg-tactical-surface1' : 'bg-tactical-lightSurface';
  const surfaceHeader = isDark ? 'bg-tactical-surface2' : 'bg-tactical-lightElevated';
  const textPrimary = isDark ? 'text-slate-100' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-600';

  const inputBase = `h-10 px-3 rounded-[2px] text-xs sm:text-sm font-medium border focus:outline-none transition-colors tracking-normal ${
    isDark
      ? 'bg-tactical-canvas border-slate-400/20 text-slate-100 placeholder-slate-500 focus:border-sky-400'
      : 'bg-slate-50 border-slate-900/20 text-slate-900 placeholder-slate-400 focus:border-sky-600'
  }`;

  return (
    <div
      className={`relative min-h-screen transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas text-slate-200 tactical-grid-dark'
          : 'bg-tactical-lightCanvas text-slate-900 tactical-grid-light'
      }`}
    >
      {isDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 tactical-scanlines"
        />
      )}

      {/* نوار مسیر و وضعیت کارتابل */}
      <div
        className={`relative z-10 border-b ${borderHairline} ${
          isDark ? 'bg-tactical-surface1/95' : 'bg-white/95'
        } backdrop-blur-sm`}
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-10 flex items-center justify-between gap-3 text-[11px] tracking-normal">
          <nav aria-label="مسیر صفحه" className="flex items-center gap-1.5 min-w-0 font-medium">
            <Link
              to="/"
              className={`transition-colors ${
                isDark ? 'text-sky-400 hover:text-sky-300' : 'text-sky-700 hover:text-sky-800'
              }`}
            >
              پایگاه اصلی
            </Link>
            <ChevronLeftIcon className="w-3 h-3 text-slate-500 shrink-0" />
            <span className={textSecondary}>مدیریت</span>
            <ChevronLeftIcon className="w-3 h-3 text-slate-500 shrink-0" />
            <span className={`font-semibold truncate ${textPrimary}`}>
              کارتابل درخواست‌ها ({TAB_TITLES[activeTab]})
            </span>
          </nav>

          {stats.data && (
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border text-[11px] font-medium tabular-nums shrink-0 ${
                (stats.data.in_progress_count || 0) > 0
                  ? isDark
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                    : 'border-amber-600/35 bg-amber-50 text-amber-800'
                  : isDark
                  ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'
                  : 'border-emerald-600/35 bg-emerald-50 text-emerald-800'
              }`}
            >
              در جریان: {formatNumber(stats.data.in_progress_count || 0)} پرونده
            </span>
          )}
        </div>
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4">
        {/* ═══════════════════════════════════════════════════════════ */}
        {/* سرصفحه اصلی و نوار آمار کلی درخواست‌ها */}
        {/* ═══════════════════════════════════════════════════════════ */}
        <div className={`relative border rounded-[2px] ${surfacePanel} ${borderHairline}`}>
          <CornerBrackets accent="cyan" isDark={isDark} />

          <div className="p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-[2px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-sky-400/10 border-sky-400/40 text-sky-400'
                    : 'bg-sky-50 border-sky-600/35 text-sky-700'
                }`}
              >
                <ClipboardDocumentListIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className={`text-lg sm:text-xl font-bold tracking-normal ${textPrimary}`}>
                    کارتابل مدیریت درخواست‌ها
                  </h1>
                  <span
                    className={`px-2 py-0.5 rounded-[2px] border text-[10px] font-medium tracking-normal ${
                      isDark
                        ? 'border-slate-400/20 bg-tactical-surface2 text-slate-400'
                        : 'border-slate-900/15 bg-slate-100 text-slate-600'
                    }`}
                  >
                    مالی • تجهیزات و انبار • مرخصی
                  </span>
                </div>
                <p className={`mt-1 text-xs tracking-normal ${textSecondary}`}>
                  بررسی چندمرحله‌ای، ثبت امضای فیزیکی، واریز مالی، استعلام انبار و پیگیری وضعیت پیامک‌ها
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                loadTabData();
                dispatch(fetchRequestsStats());
              }}
              className={`w-full md:w-auto h-9 px-4 rounded-[2px] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors border tracking-normal ${
                isDark
                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/25 hover:border-sky-400/50'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-900/20 hover:border-sky-600/50'
              }`}
            >
              <ArrowPathIcon className={`w-4 h-4 ${currentData.loading ? 'animate-spin' : ''}`} />
              <span>بروزرسانی کارتابل</span>
            </button>
          </div>

          {stats.data && (
            <div
              className={`grid grid-cols-2 lg:grid-cols-4 border-t ${borderHairline} divide-y sm:divide-y-0 divide-x divide-x-reverse ${
                isDark
                  ? 'divide-slate-400/15 bg-tactical-canvas/55'
                  : 'divide-slate-900/15 bg-slate-50/75'
              }`}
            >
              <StatCell
                icon={<PresentationChartLineIcon className="w-5 h-5" />}
                title="کل درخواست‌ها"
                value={formatNumber(stats.data.total_count || 0)}
                accent="cyan"
                isDark={isDark}
              />
              <StatCell
                icon={<ClockIcon className="w-5 h-5" />}
                title="در جریان و نیازمند اقدام"
                value={formatNumber(stats.data.in_progress_count || 0)}
                accent="amber"
                pulse={(stats.data.in_progress_count || 0) > 0}
                isDark={isDark}
              />
              <StatCell
                icon={<CheckBadgeIcon className="w-5 h-5" />}
                title="تکمیل و نهایی شده"
                value={formatNumber(stats.data.completed_count || 0)}
                accent="emerald"
                isDark={isDark}
              />
              <StatCell
                icon={<XCircleIcon className="w-5 h-5" />}
                title="رد شده"
                value={formatNumber(stats.data.rejected_count || 0)}
                accent="danger"
                isDark={isDark}
              />
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* تب‌های سه‌گانه، جستجو و فیلترهای وضعیت */}
        {/* ═══════════════════════════════════════════════════════════ */}
        <div className={`relative border rounded-[2px] ${surfacePanel} ${borderHairline}`}>
          <CornerBrackets accent="cyan" isDark={isDark} />

          {/* تب‌های سه‌گانه */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-3 border-b ${borderHairline} ${surfaceHeader} divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse ${
              isDark ? 'divide-slate-400/15' : 'divide-slate-900/15'
            }`}
          >
            <TabButton
              active={activeTab === 'financial'}
              onClick={() => handleTabChange('financial')}
              icon={<BanknotesIcon className="w-4 h-4" />}
              label="درخواست‌های مالی"
              total={stats.data?.total_count_financial || 0}
              inProgress={stats.data?.financial?.in_progress || 0}
              isDark={isDark}
            />
            <TabButton
              active={activeTab === 'equipment'}
              onClick={() => handleTabChange('equipment')}
              icon={<WrenchScrewdriverIcon className="w-4 h-4" />}
              label="درخواست‌های تجهیزات"
              total={stats.data?.total_count_equipment || 0}
              inProgress={stats.data?.equipment?.in_progress || 0}
              isDark={isDark}
            />
            <TabButton
              active={activeTab === 'leave'}
              onClick={() => handleTabChange('leave')}
              icon={<CalendarDaysIcon className="w-4 h-4" />}
              label="درخواست‌های مرخصی"
              total={stats.data?.total_count_leave || 0}
              inProgress={stats.data?.leave?.in_progress || 0}
              isDark={isDark}
            />
          </div>

          <div className="p-3.5 sm:p-4 space-y-3.5">
            {/* ردیف جستجو و فیلتر تخصصی */}
            <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'financial'
                      ? 'جستجو بر اساس نام کارمند، کد ملی، شماره تماس یا شرح درخواست...'
                      : activeTab === 'equipment'
                      ? 'جستجو بر اساس نام کالا، نام کارمند یا پروژه...'
                      : 'جستجو بر اساس نام کارمند، کد ملی یا دلیل مرخصی...'
                  }
                  className={`${inputBase} w-full ps-3 pe-9`}
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-400 transition-colors"
                    aria-label="پاک کردن جستجو"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                ) : (
                  <MagnifyingGlassIcon className="w-4 h-4 absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                )}
              </div>

              {activeTab === 'leave' && (
                <select
                  value={selectedLeaveType}
                  onChange={(e) => setSelectedLeaveType(e.target.value)}
                  className={`${inputBase} lg:w-64 font-semibold`}
                >
                  <option value="">همه انواع مرخصی</option>
                  {leaveTypes.map((lt) => (
                    <option key={lt.id} value={lt.id}>
                      {lt.name} ({lt.category_display})
                    </option>
                  ))}
                </select>
              )}

              {activeTab === 'financial' && (
                <select
                  value={selectedFinancialType}
                  onChange={(e) => setSelectedFinancialType(e.target.value)}
                  className={`${inputBase} lg:w-52 font-semibold`}
                >
                  <option value="">همه انواع مالی</option>
                  <option value="LOAN">وام</option>
                  <option value="ASSISTANCE">مساعده</option>
                  <option value="ADVANCE">علی‌الحساب</option>
                </select>
              )}
            </div>

            {/* فیلترهای وضعیت */}
            <div className={`pt-3 border-t ${borderHairline} flex flex-wrap items-center gap-1.5`}>
              {TAB_FILTERS[activeTab].map((f) => {
                const countVal = stats.data?.[activeTab]?.[f.statKey];
                return (
                  <FilterButton
                    key={f.key}
                    active={filterStatus === f.key}
                    onClick={() => setFilterStatus(f.key)}
                    label={f.label}
                    count={countVal}
                    isDark={isDark}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════ */}
        {/* فهرست پرونده‌های درخواست */}
        {/* ═══════════════════════════════════════════════════════════ */}
        {currentData.loading ? (
          <div className={`border rounded-[2px] overflow-hidden ${surfacePanel} ${borderHairline}`}>
            <div className={`h-0.5 w-full ${isDark ? 'bg-sky-400/20' : 'bg-sky-600/20'} overflow-hidden`}>
              <div
                className={`h-full w-1/2 animate-shimmer ${
                  isDark
                    ? 'bg-gradient-to-r from-transparent via-sky-400 to-transparent'
                    : 'bg-gradient-to-r from-transparent via-sky-600 to-transparent'
                }`}
                style={{ backgroundSize: '200% 100%' }}
              />
            </div>
            <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className={`h-52 rounded-[2px] border animate-pulse ${
                    isDark
                      ? 'bg-tactical-surface2/60 border-slate-400/10'
                      : 'bg-slate-100 border-slate-900/10'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : currentData.error ? (
          <div
            className={`p-4 rounded-[2px] border text-xs sm:text-sm font-semibold flex items-center gap-2.5 tracking-normal ${
              isDark
                ? 'bg-red-500/10 border-red-500/45 text-red-300'
                : 'bg-red-50 border-red-600/35 text-red-700'
            }`}
          >
            <ExclamationTriangleIcon className="w-5 h-5 shrink-0" />
            <span>{currentData.error}</span>
          </div>
        ) : currentData.data.length === 0 ? (
          <div
            className={`relative text-center py-16 px-4 rounded-[2px] border border-dashed ${surfacePanel} ${borderHairline}`}
          >
            <CornerBrackets accent="cyan" isDark={isDark} />
            <ClipboardDocumentListIcon className="w-11 h-11 mx-auto mb-3 opacity-25" />
            <p className={`text-sm sm:text-base font-bold tracking-normal ${textPrimary}`}>
              هیچ درخواستی مطابق این فیلتر یافت نشد.
            </p>
            <p className={`text-xs mt-1 tracking-normal ${textSecondary}`}>
              وضعیت فیلتر یا عبارت جستجو را تغییر دهید و مجدداً بررسی نمایید.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-6">
            {currentData.data.map((request, idx) => (
              <RequestCard
                key={request.id}
                index={idx}
                request={request}
                type={activeTab}
                isHighlighted={highlightedId === request.id}
                onAction={() => handleOpenModal(request)}
                formatNumber={formatNumber}
                formatDateTime={formatDateTime}
                getStatusBadge={getStatusBadge}
                isDark={isDark}
              />
            ))}
          </div>
        )}

        {showModal && selectedRequest && (
          <ActionModal
            request={selectedRequest}
            type={activeTab}
            noteInput={noteInput}
            setNoteInput={setNoteInput}
            onTransition={handleStatusTransition}
            onRefreshSms={handleRefreshSms}
            onClose={() => setShowModal(false)}
            loading={updating}
            refreshingSms={refreshingSms}
            error={updateError}
            formatNumber={formatNumber}
            formatDateTime={formatDateTime}
            getStatusBadge={getStatusBadge}
            isDark={isDark}
          />
        )}
      </div>
    </div>
  );
};

const StatCell = ({ icon, title, value, accent, pulse, isDark }) => {
  const colorMap = {
    cyan: isDark ? 'text-sky-400' : 'text-sky-700',
    amber: isDark ? 'text-amber-400' : 'text-amber-700',
    emerald: isDark ? 'text-emerald-400' : 'text-emerald-700',
    danger: isDark ? 'text-red-400' : 'text-red-600',
  };

  return (
    <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className={`text-[11px] font-medium truncate tracking-normal ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {title}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <p className={`text-xl sm:text-2xl font-bold tabular-nums ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
            {value}
          </p>
          {pulse && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
        </div>
      </div>
      <div
        className={`w-9 h-9 rounded-[2px] border flex items-center justify-center shrink-0 ${
          isDark ? 'bg-tactical-surface2 border-slate-400/15' : 'bg-white border-slate-900/15'
        } ${colorMap[accent]}`}
      >
        {icon}
      </div>
    </div>
  );
};

const TabButton = ({ active, onClick, icon, label, total, inProgress, isDark }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-between gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 tracking-normal transition-colors duration-150 ${
      active
        ? isDark
          ? 'border-b-sky-400 bg-sky-400/10 text-sky-300'
          : 'border-b-sky-600 bg-white text-sky-800'
        : isDark
        ? 'border-b-transparent text-slate-400 hover:text-slate-100 hover:bg-tactical-hover'
        : 'border-b-transparent text-slate-600 hover:text-slate-950 hover:bg-slate-100'
    }`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{label}</span>
    </div>
    <div className="flex items-center gap-1.5 shrink-0">
      {inProgress > 0 && (
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded-[2px] border font-bold tabular-nums ${
            isDark
              ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
              : 'bg-amber-50 border-amber-600/35 text-amber-800'
          }`}
        >
          {toPersianDigits(inProgress)} فعال
        </span>
      )}
      <span
        className={`text-[10px] px-1.5 py-0.5 rounded-[2px] border font-bold tabular-nums ${
          active
            ? isDark
              ? 'bg-sky-400/15 border-sky-400/40 text-sky-300'
              : 'bg-sky-50 border-sky-600/30 text-sky-800'
            : isDark
            ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
            : 'bg-white border-slate-900/15 text-slate-700'
        }`}
      >
        {toPersianDigits(total)}
      </span>
    </div>
  </button>
);

const FilterButton = ({ active, onClick, label, count, isDark }) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-8 px-3 rounded-[2px] border font-semibold text-xs tracking-normal transition-colors inline-flex items-center gap-1.5 ${
      active
        ? isDark
          ? 'bg-sky-400/15 border-sky-400/60 text-sky-300'
          : 'bg-sky-600 border-sky-700 text-white'
        : isDark
        ? 'bg-tactical-surface2/70 border-slate-400/15 text-slate-300 hover:bg-tactical-hover'
        : 'bg-slate-50 border-slate-900/15 text-slate-700 hover:bg-slate-100'
    }`}
  >
    <span>{label}</span>
    {typeof count === 'number' && (
      <span
        className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-bold tabular-nums leading-none ${
          active
            ? isDark
              ? 'bg-tactical-canvas/70 text-sky-300'
              : 'bg-white/20 text-white'
            : isDark
            ? 'bg-tactical-canvas text-slate-400'
            : 'bg-slate-200 text-slate-700'
        }`}
      >
        {toPersianDigits(count)}
      </span>
    )}
  </button>
);

const WorkflowStepper = ({ type, status, isDark }) => {
  if (status === 'REJECTED') {
    return (
      <div
        className={`rounded-[2px] px-3 py-2 text-xs font-semibold flex items-center gap-2 border tracking-normal ${
          isDark
            ? 'bg-red-500/10 text-red-300 border-red-500/35'
            : 'bg-red-50 text-red-700 border-red-600/30'
        }`}
      >
        <XCircleIcon className="w-4 h-4 shrink-0" />
        <span>پرونده در این مرحله رد و مختومه شده است</span>
      </div>
    );
  }

  const stepsMap = {
    leave: [
      { key: 'PENDING', label: 'سرپرست' },
      { key: 'SUPERVISOR_APPROVED', label: 'هیئت مدیره' },
      { key: 'APPROVED_PENDING_SIGN', label: 'امضای فیزیکی' },
      { key: 'APPROVED', label: 'ثبت قطعی' },
    ],
    financial: [
      { key: 'PENDING', label: 'سرپرست' },
      { key: 'SUPERVISOR_APPROVED', label: 'هیئت مدیره' },
      { key: 'APPROVED_PENDING_SIGN', label: 'امضای اسناد' },
      { key: 'SIGNED', label: 'آماده پرداخت' },
      { key: 'PAID', label: 'واریز شد' },
    ],
    equipment: [
      { key: 'PENDING', label: 'بررسی انبار' },
      { key: 'PENDING_PURCHASE', label: 'تایید خرید' },
      { key: 'DELIVERED', label: 'تحویل کالا' },
    ],
  };

  let currentIdx = 0;
  if (type === 'leave') {
    const order = ['PENDING', 'SUPERVISOR_APPROVED', 'APPROVED_PENDING_SIGN', 'APPROVED'];
    currentIdx = Math.max(0, order.indexOf(status));
  } else if (type === 'financial') {
    const order = ['PENDING', 'SUPERVISOR_APPROVED', 'APPROVED_PENDING_SIGN', 'SIGNED', 'PAID'];
    currentIdx = Math.max(0, order.indexOf(status));
  } else if (type === 'equipment') {
    if (status === 'PENDING') currentIdx = 0;
    else if (['TRANSFER_REQUIRED', 'PENDING_PURCHASE', 'APPROVED_FOR_PURCHASE'].includes(status))
      currentIdx = 1;
    else currentIdx = 2;
  }

  const steps = stepsMap[type] || [];

  return (
    <div className="flex items-center justify-between gap-1 pt-1">
      {steps.map((step, idx) => {
        const isCompleted = idx < currentIdx || TERMINAL_STATUSES.includes(status);
        const isCurrent = idx === currentIdx && !TERMINAL_STATUSES.includes(status);

        return (
          <React.Fragment key={step.key}>
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div
                className={`w-6 h-6 rounded-[2px] border flex items-center justify-center text-[10px] font-bold tabular-nums transition-colors ${
                  isCompleted
                    ? isDark
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-emerald-600 border-emerald-700 text-white'
                    : isCurrent
                    ? isDark
                      ? 'bg-sky-400 border-sky-300 text-slate-950'
                      : 'bg-sky-600 border-sky-700 text-white'
                    : isDark
                    ? 'bg-tactical-canvas border-slate-400/20 text-slate-500'
                    : 'bg-slate-100 border-slate-900/15 text-slate-500'
                }`}
              >
                {isCompleted ? <CheckIcon className="w-3.5 h-3.5" /> : toPersianDigits(idx + 1)}
              </div>
              <span
                className={`text-[10px] font-semibold truncate max-w-[70px] tracking-normal ${
                  isCompleted
                    ? isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-700'
                    : isCurrent
                    ? isDark
                      ? 'text-sky-300'
                      : 'text-sky-800'
                    : 'text-slate-500'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`h-px flex-1 mb-4 ${
                  idx < currentIdx
                    ? 'bg-emerald-500'
                    : isDark
                    ? 'bg-slate-400/20'
                    : 'bg-slate-900/15'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const RequestCard = ({
  index,
  request,
  type,
  isHighlighted = false,
  onAction,
  formatNumber,
  formatDateTime,
  getStatusBadge,
  isDark,
}) => {
  const isTerminal = TERMINAL_STATUSES.includes(request.status);
  const isRejected = request.status === 'REJECTED';
  const empDetails = request.employee_details || {};
  const isEven = index % 2 === 0;

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const textPrimary = isDark ? 'text-slate-100' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-600';
  const innerBoxClass = isDark
    ? 'bg-tactical-canvas/75 border-slate-400/15'
    : 'bg-slate-50 border-slate-900/10';

  const cardSurface = isHighlighted
    ? isDark
      ? 'bg-amber-950/30 border-amber-400 border-s-amber-400 ring-1 ring-amber-400/60'
      : 'bg-amber-50/80 border-amber-600 border-s-amber-600 ring-1 ring-amber-500/50'
    : isRejected
    ? isDark
      ? 'bg-red-950/15 border-red-500/35 border-s-red-500 hover:border-red-400/60'
      : 'bg-red-50/40 border-red-500/35 border-s-red-600 hover:border-red-600/60'
    : isTerminal
    ? isEven
      ? isDark
        ? 'bg-tactical-surface1 border-slate-400/20 border-s-emerald-400/75 hover:border-emerald-400/50'
        : 'bg-white border-slate-900/15 border-s-emerald-600/75 hover:border-emerald-600/50'
      : isDark
      ? 'bg-tactical-surface2/85 border-slate-400/20 border-s-emerald-400/60 hover:border-emerald-400/50'
      : 'bg-slate-50 border-slate-900/15 border-s-emerald-600/60 hover:border-emerald-600/50'
    : isEven
    ? isDark
      ? 'bg-tactical-surface1 border-slate-400/20 border-s-sky-400/75 hover:border-sky-400/55'
      : 'bg-white border-slate-900/15 border-s-sky-600/75 hover:border-sky-600/55'
    : isDark
    ? 'bg-tactical-surface2/85 border-slate-400/25 border-s-amber-400/75 hover:border-sky-400/55'
    : 'bg-slate-100/70 border-slate-900/20 border-s-amber-600/75 hover:border-sky-600/55';

  const renderDomainContent = () => {
    if (type === 'financial') {
      const hasBank = Boolean(empDetails.shaba_number || empDetails.bank_account_number);
      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
              <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
                نوع درخواست
              </p>
              <p className={`font-bold text-xs sm:text-sm tracking-normal ${textPrimary}`}>
                {request.type_display}
              </p>
            </div>
            <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
              <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
                مبلغ درخواستی
              </p>
              <p
                className={`font-bold text-xs sm:text-sm tabular-nums tracking-normal ${
                  isDark ? 'text-sky-300' : 'text-sky-800'
                }`}
              >
                {formatNumber(request.amount)} ریال
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs px-1 tracking-normal">
            <span className={textSecondary}>وضعیت حساب بانکی:</span>
            {hasBank ? (
              <span
                className={`font-semibold inline-flex items-center gap-1 ${
                  isDark ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                <CreditCardIcon className="w-3.5 h-3.5" />
                شبا / حساب ثبت شده
              </span>
            ) : (
              <span
                className={`font-semibold inline-flex items-center gap-1 ${
                  isDark ? 'text-amber-400' : 'text-amber-700'
                }`}
              >
                <ExclamationTriangleIcon className="w-3.5 h-3.5" />
                فاقد شبا در پرونده
              </span>
            )}
          </div>

          <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
            <p className={`text-[10px] font-medium mb-1 tracking-normal ${textSecondary}`}>
              شرح درخواست
            </p>
            <p
              className={`text-xs leading-6 line-clamp-2 break-words tracking-normal ${textPrimary}`}
            >
              {request.reason || 'بدون توضیح'}
            </p>
          </div>
        </div>
      );
    }

    if (type === 'equipment') {
      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2.5">
            <div className={`col-span-2 p-2.5 rounded-[2px] border ${innerBoxClass}`}>
              <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
                کالای درخواستی
              </p>
              <p className={`font-bold text-xs sm:text-sm truncate tracking-normal ${textPrimary}`}>
                {request.item_name}
              </p>
              {request.catalog_item_title && (
                <p
                  className={`text-[10px] font-semibold mt-0.5 truncate tracking-normal ${
                    isDark ? 'text-teal-300' : 'text-teal-700'
                  }`}
                >
                  کاتالوگ: {request.catalog_item_title}
                </p>
              )}
            </div>
            <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
              <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
                تعداد
              </p>
              <p className={`font-bold text-sm sm:text-base tabular-nums ${textPrimary}`}>
                {formatNumber(request.count)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs px-1 tracking-normal">
            <FolderIcon className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-700'}`} />
            <span className={textSecondary}>پروژه:</span>
            <span className={`font-semibold truncate ${textPrimary}`}>
              {request.project_name || 'نامشخص'}
            </span>
          </div>

          {request.system_inventory_note && (
            <div
              className={`p-2.5 rounded-[2px] border text-xs flex items-start gap-2 tracking-normal ${
                isDark
                  ? 'bg-teal-500/10 border-teal-500/35 text-teal-200'
                  : 'bg-teal-50 border-teal-600/30 text-teal-900'
              }`}
            >
              <BuildingStorefrontIcon className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
              <span className="leading-6 break-words line-clamp-2">
                {request.system_inventory_note}
              </span>
            </div>
          )}
        </div>
      );
    }

    const balance = request.leave_balance;
    const isInsufficient = balance && balance.remaining_days < request.total_days;

    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
            <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
              نوع مرخصی
            </p>
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-[1px] shrink-0"
                style={{ backgroundColor: request.leave_type_color || '#38BDF8' }}
              />
              <p className={`font-bold text-xs sm:text-sm truncate tracking-normal ${textPrimary}`}>
                {request.leave_type_name}
              </p>
            </div>
          </div>

          <div className={`p-2.5 rounded-[2px] border ${innerBoxClass}`}>
            <p className={`text-[10px] font-medium mb-0.5 tracking-normal ${textSecondary}`}>
              مدت و بازه
            </p>
            <p
              className={`font-bold text-xs sm:text-sm tabular-nums tracking-normal ${
                isDark ? 'text-sky-300' : 'text-sky-800'
              }`}
            >
              {formatNumber(request.total_days)} روز
            </p>
            <p className={`text-[10px] font-medium mt-0.5 tabular-nums ${textSecondary}`}>
              {toPersianDigits(formatJalaliDate(request.start_date))} تا{' '}
              {toPersianDigits(formatJalaliDate(request.end_date))}
            </p>
          </div>
        </div>

        {balance ? (
          <div
            className={`px-2.5 py-2 rounded-[2px] border text-xs flex items-center justify-between tracking-normal ${
              isInsufficient
                ? isDark
                  ? 'bg-amber-500/10 border-amber-400/40 text-amber-300'
                  : 'bg-amber-50 border-amber-600/35 text-amber-800'
                : `${innerBoxClass} ${textSecondary}`
            }`}
          >
            <span>مانده مرخصی سال {formatNumber(balance.year)}:</span>
            <span className={`font-bold tabular-nums ${!isInsufficient ? textPrimary : ''}`}>
              {formatNumber(balance.remaining_days)} روز از {formatNumber(balance.allocated_days)}{' '}
              روز
            </span>
          </div>
        ) : (
          <div className={`text-[11px] px-1 tracking-normal ${textSecondary}`}>
            سهمیه سالانه برای این نوع مرخصی تعریف نشده است
          </div>
        )}
      </div>
    );
  };

  return (
    <article
      id={`request-card-${request.id}`}
      className={`relative rounded-[2px] border border-s-[3px] flex flex-col justify-between transition-colors duration-150 ${cardSurface}`}
    >
      <div>
        {/* نوار سرصفحه پرونده */}
        <div
          className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 ${borderHairline} ${
            isDark ? 'bg-tactical-canvas/45' : 'bg-slate-50/80'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-1.5 py-0.5 rounded-[2px] border text-[10px] font-bold tabular-nums shrink-0 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/20 text-slate-300'
                  : 'bg-white border-slate-900/15 text-slate-700'
              }`}
            >
              پرونده {formatNumber(request.id)}
            </span>
            <span className={`text-[10px] tabular-nums truncate ${textSecondary}`}>
              ثبت: {formatDateTime(request.created_at)}
            </span>
          </div>
          <div className="shrink-0">{getStatusBadge(request.status, request.status_display)}</div>
        </div>

        {/* بدنه پرونده */}
        <div className="p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className={`text-sm sm:text-[15px] font-bold truncate tracking-normal ${textPrimary}`}>
                  {request.employee_name || 'نامشخص'}
                </h3>
                {empDetails.position_name && (
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-[2px] font-semibold text-white tracking-normal"
                    style={{ backgroundColor: empDetails.position_color || '#0284C7' }}
                  >
                    {empDetails.position_name}
                  </span>
                )}
              </div>
              {empDetails.phone_number && (
                <div className={`inline-flex items-center gap-1 text-[11px] mt-1 tabular-nums ${textSecondary}`} dir="ltr">
                  <PhoneIcon className="w-3 h-3" />
                  <span>{toPersianDigits(empDetails.phone_number)}</span>
                </div>
              )}
            </div>
          </div>

          {renderDomainContent()}

          {(request.admin_note || request.rejection_reason) && (
            <div
              className={`rounded-[2px] p-2.5 mt-3 border border-s-[3px] text-xs tracking-normal ${
                request.status === 'REJECTED'
                  ? isDark
                    ? 'bg-red-500/10 border-red-500/30 border-s-red-500 text-red-200'
                    : 'bg-red-50 border-red-500/30 border-s-red-600 text-red-900'
                  : isDark
                  ? 'bg-sky-400/10 border-sky-400/30 border-s-sky-400 text-sky-200'
                  : 'bg-sky-50 border-sky-600/25 border-s-sky-600 text-sky-900'
              }`}
            >
              <p className="font-bold mb-0.5">
                {request.status === 'REJECTED' ? 'علت رد درخواست:' : 'یادداشت مدیریت:'}
              </p>
              <p className="break-words whitespace-pre-wrap leading-6">
                {request.admin_note || request.rejection_reason}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* نوار مراحل و دکمه اقدام */}
      <div className={`px-3.5 sm:px-4 py-3 border-t space-y-3 ${borderHairline}`}>
        <WorkflowStepper type={type} status={request.status} isDark={isDark} />

        <button
          type="button"
          onClick={onAction}
          className={`w-full h-9 px-4 rounded-[2px] font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 tracking-normal ${
            isTerminal
              ? isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border border-slate-400/25'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-900/15'
              : isDark
              ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
              : 'bg-sky-600 hover:bg-sky-700 text-white'
          }`}
        >
          {isTerminal ? (
            <>
              <ClipboardDocumentListIcon className="w-4 h-4 shrink-0" />
              <span>مشاهده پرونده و سوابق</span>
            </>
          ) : (
            <>
              <DocumentCheckIcon className="w-4 h-4 shrink-0" />
              <span>بررسی و اقدام مرحله بعد</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};

const ActionModal = ({
  request,
  type,
  noteInput,
  setNoteInput,
  onTransition,
  onRefreshSms,
  onClose,
  loading,
  refreshingSms,
  error,
  formatNumber,
  formatDateTime,
  getStatusBadge,
  isDark,
}) => {
  const empDetails = request.employee_details || {};
  const isTerminal = TERMINAL_STATUSES.includes(request.status);

  const borderHairline = isDark ? 'border-slate-400/15' : 'border-slate-900/15';
  const surfaceHeader = isDark ? 'bg-tactical-surface2' : 'bg-tactical-lightElevated';
  const textPrimary = isDark ? 'text-slate-100' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-600';

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} کپی شد`);
  };

  const actionBtnBase =
    'h-10 px-4 rounded-[2px] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 tracking-normal border';

  const renderActionButtons = () => {
    if (isTerminal) return null;

    if (type === 'leave') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {request.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={() => onTransition('SUPERVISOR_APPROVED')}
                disabled={loading}
                className={`${actionBtnBase} ${
                  isDark
                    ? 'bg-sky-400/15 border-sky-400/50 text-sky-300 hover:bg-sky-400/25'
                    : 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700'
                }`}
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span>تایید سرپرست (ارسال به هیئت مدیره)</span>
              </button>
              <button
                type="button"
                onClick={() => onTransition('APPROVED_PENDING_SIGN')}
                disabled={loading}
                className={`${actionBtnBase} ${
                  isDark
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                    : 'bg-amber-600 border-amber-700 text-white hover:bg-amber-700'
                }`}
              >
                <PencilSquareIcon className="w-4 h-4 shrink-0" />
                <span>تایید هیئت مدیره و پیامک امضا</span>
              </button>
            </>
          )}

          {request.status === 'SUPERVISOR_APPROVED' && (
            <button
              type="button"
              onClick={() => onTransition('APPROVED_PENDING_SIGN')}
              disabled={loading}
              className={`sm:col-span-2 ${actionBtnBase} ${
                isDark
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                  : 'bg-amber-600 border-amber-700 text-white hover:bg-amber-700'
              }`}
            >
              <PencilSquareIcon className="w-4 h-4 shrink-0" />
              <span>تایید هیئت مدیره و ارسال پیامک دعوت به امضا</span>
            </button>
          )}

          {request.status === 'APPROVED_PENDING_SIGN' && (
            <button
              type="button"
              onClick={() => onTransition('APPROVED')}
              disabled={loading}
              className={`sm:col-span-2 ${actionBtnBase} ${
                isDark
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 hover:bg-emerald-400'
                  : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
              }`}
            >
              <CheckBadgeIcon className="w-4 h-4 shrink-0" />
              <span>ثبت امضای فیزیکی و تایید قطعی مرخصی</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onTransition('REJECTED')}
            disabled={loading}
            className={`sm:col-span-2 ${actionBtnBase} ${
              isDark
                ? 'bg-red-500/15 border-red-500/45 text-red-300 hover:bg-red-500/25'
                : 'bg-red-50 border-red-600/40 text-red-700 hover:bg-red-100'
            }`}
          >
            <XCircleIcon className="w-4 h-4 shrink-0" />
            <span>رد درخواست مرخصی</span>
          </button>
        </div>
      );
    }

    if (type === 'financial') {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {request.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={() => onTransition('SUPERVISOR_APPROVED')}
                disabled={loading}
                className={`${actionBtnBase} ${
                  isDark
                    ? 'bg-sky-400/15 border-sky-400/50 text-sky-300 hover:bg-sky-400/25'
                    : 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700'
                }`}
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span>تایید سرپرست (ارسال به هیئت مدیره)</span>
              </button>
              <button
                type="button"
                onClick={() => onTransition('APPROVED_PENDING_SIGN')}
                disabled={loading}
                className={`${actionBtnBase} ${
                  isDark
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                    : 'bg-amber-600 border-amber-700 text-white hover:bg-amber-700'
                }`}
              >
                <PencilSquareIcon className="w-4 h-4 shrink-0" />
                <span>تایید هیئت مدیره و پیامک امضا</span>
              </button>
            </>
          )}

          {request.status === 'SUPERVISOR_APPROVED' && (
            <button
              type="button"
              onClick={() => onTransition('APPROVED_PENDING_SIGN')}
              disabled={loading}
              className={`sm:col-span-2 ${actionBtnBase} ${
                isDark
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                  : 'bg-amber-600 border-amber-700 text-white hover:bg-amber-700'
              }`}
            >
              <PencilSquareIcon className="w-4 h-4 shrink-0" />
              <span>تایید هیئت مدیره و ارسال پیامک امضای اسناد</span>
            </button>
          )}

          {request.status === 'APPROVED_PENDING_SIGN' && (
            <button
              type="button"
              onClick={() => onTransition('SIGNED')}
              disabled={loading}
              className={`sm:col-span-2 ${actionBtnBase} ${
                isDark
                  ? 'bg-sky-400 border-sky-300 text-slate-950 hover:bg-sky-300'
                  : 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700'
              }`}
            >
              <DocumentCheckIcon className="w-4 h-4 shrink-0" />
              <span>ثبت امضای اسناد مالی (آماده پرداخت)</span>
            </button>
          )}

          {request.status === 'SIGNED' && (
            <button
              type="button"
              onClick={() => onTransition('PAID')}
              disabled={loading}
              className={`sm:col-span-2 ${actionBtnBase} ${
                isDark
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 hover:bg-emerald-400'
                  : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
              }`}
            >
              <CreditCardIcon className="w-4 h-4 shrink-0" />
              <span>ثبت پرداخت و ارسال پیامک واریز</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onTransition('REJECTED')}
            disabled={loading}
            className={`sm:col-span-2 ${actionBtnBase} ${
              isDark
                ? 'bg-red-500/15 border-red-500/45 text-red-300 hover:bg-red-500/25'
                : 'bg-red-50 border-red-600/40 text-red-700 hover:bg-red-100'
            }`}
          >
            <XCircleIcon className="w-4 h-4 shrink-0" />
            <span>رد درخواست مالی</span>
          </button>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {request.status !== 'APPROVED_FOR_PURCHASE' && (
          <>
            <button
              type="button"
              onClick={() => onTransition('AVAILABLE_IN_STORE')}
              disabled={loading}
              className={`${actionBtnBase} ${
                isDark
                  ? 'bg-teal-500/15 border-teal-400/50 text-teal-300 hover:bg-teal-500/25'
                  : 'bg-teal-600 border-teal-700 text-white hover:bg-teal-700'
              }`}
            >
              <BuildingStorefrontIcon className="w-4 h-4 shrink-0" />
              <span>موجود در انبار کارگاه (پیامک تحویل)</span>
            </button>
            <button
              type="button"
              onClick={() => onTransition('TRANSFER_REQUIRED')}
              disabled={loading}
              className={`${actionBtnBase} ${
                isDark
                  ? 'bg-orange-500/15 border-orange-400/50 text-orange-300 hover:bg-orange-500/25'
                  : 'bg-orange-600 border-orange-700 text-white hover:bg-orange-700'
              }`}
            >
              <ArrowsRightLeftIcon className="w-4 h-4 shrink-0" />
              <span>نیازمند حواله انتقال از انبار دیگر</span>
            </button>
            <button
              type="button"
              onClick={() => onTransition('PENDING_PURCHASE')}
              disabled={loading}
              className={`${actionBtnBase} ${
                isDark
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/25'
                  : 'bg-amber-600 border-amber-700 text-white hover:bg-amber-700'
              }`}
            >
              <ShoppingCartIcon className="w-4 h-4 shrink-0" />
              <span>کسری کارگاه (انتظار تایید خرید)</span>
            </button>
            <button
              type="button"
              onClick={() => onTransition('APPROVED_FOR_PURCHASE')}
              disabled={loading}
              className={`${actionBtnBase} ${
                isDark
                  ? 'bg-sky-400/15 border-sky-400/50 text-sky-300 hover:bg-sky-400/25'
                  : 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700'
              }`}
            >
              <CheckIcon className="w-4 h-4 shrink-0" />
              <span>تایید جهت خرید</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onTransition('DELIVERED')}
          disabled={loading}
          className={`sm:col-span-2 ${actionBtnBase} ${
            isDark
              ? 'bg-emerald-500 border-emerald-400 text-slate-950 hover:bg-emerald-400'
              : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
          }`}
        >
          <ArchiveBoxIcon className="w-4 h-4 shrink-0" />
          <span>ثبت تحویل نهایی کالا به متقاضی</span>
        </button>

        <button
          type="button"
          onClick={() => onTransition('REJECTED')}
          disabled={loading}
          className={`sm:col-span-2 ${actionBtnBase} ${
            isDark
              ? 'bg-red-500/15 border-red-500/45 text-red-300 hover:bg-red-500/25'
              : 'bg-red-50 border-red-600/40 text-red-700 hover:bg-red-100'
          }`}
        >
          <XCircleIcon className="w-4 h-4 shrink-0" />
          <span>رد درخواست تجهیزات</span>
        </button>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-[1050] p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative rounded-[2px] max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border overflow-hidden ${
          isDark
            ? 'bg-tactical-surface1 border-sky-400/45 text-slate-100'
            : 'bg-white border-sky-600/45 text-slate-900'
        }`}
      >
        <CornerBrackets accent="cyan" isDark={isDark} />

        {/* هدر پنجره پرونده */}
        <div
          className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${borderHairline} ${surfaceHeader}`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <ClipboardDocumentCheckIcon
              className={`w-5 h-5 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}
            />
            <h2 className={`text-sm sm:text-base font-bold truncate tabular-nums tracking-normal ${textPrimary}`}>
              پرونده درخواست شماره {formatNumber(request.id)}
            </h2>
            {getStatusBadge(request.status, request.status_display)}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-red-400 transition-colors shrink-0"
            aria-label="بستن پرونده"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 min-w-0">
          {/* مشخصات متقاضی و جزئیات درخواست */}
          <div
            className={`rounded-[2px] p-4 border ${borderHairline} ${
              isDark ? 'bg-tactical-canvas/65' : 'bg-slate-50'
            }`}
          >
            <h3
              className={`text-xs font-bold mb-2.5 pb-2 border-b tracking-normal ${borderHairline} ${
                isDark ? 'text-sky-400' : 'text-sky-800'
              }`}
            >
              مشخصات متقاضی و جزئیات درخواست
            </h3>

            <div className="space-y-0.5">
              <DetailRow label="نام و نام خانوادگی" value={request.employee_name || 'نامشخص'} isDark={isDark} />
              <DetailRow label="سمت سازمانی" value={empDetails.position_name || 'ثبت نشده'} isDark={isDark} />
              <DetailRow
                label="کد ملی / شماره تماس"
                value={toPersianDigits(`${empDetails.code_meli || '-'} | ${empDetails.phone_number || '-'}`)}
                isDark={isDark}
              />

              {type === 'financial' && (
                <>
                  <DetailRow label="نوع درخواست مالی" value={request.type_display} isDark={isDark} />
                  <DetailRow
                    label="مبلغ درخواستی"
                    value={`${formatNumber(request.amount)} ریال`}
                    isDark={isDark}
                    highlight
                  />
                  <DetailRow label="دلیل درخواست" value={request.reason || 'ندارد'} isDark={isDark} />
                </>
              )}

              {type === 'equipment' && (
                <>
                  <DetailRow label="کالای درخواستی" value={request.item_name} isDark={isDark} highlight />
                  {request.catalog_item_title && (
                    <DetailRow
                      label="کالای متناظر در کاتالوگ"
                      value={request.catalog_item_title}
                      isDark={isDark}
                    />
                  )}
                  <DetailRow label="تعداد درخواستی" value={formatNumber(request.count)} isDark={isDark} />
                  <DetailRow label="پروژه" value={request.project_name || 'نامشخص'} isDark={isDark} />
                  <DetailRow label="توضیحات متقاضی" value={request.description || 'ندارد'} isDark={isDark} />
                </>
              )}

              {type === 'leave' && (
                <>
                  <DetailRow label="نوع مرخصی" value={request.leave_type_name} isDark={isDark} highlight />
                  <DetailRow
                    label="بازه زمانی"
                    value={`از ${toPersianDigits(formatJalaliDate(request.start_date))} تا ${toPersianDigits(
                      formatJalaliDate(request.end_date)
                    )} (${formatNumber(request.total_days)} روز)`}
                    isDark={isDark}
                  />
                  <DetailRow label="دلیل مرخصی" value={request.reason || 'ندارد'} isDark={isDark} />
                </>
              )}

              <DetailRow label="زمان ثبت اولیه" value={formatDateTime(request.created_at)} isDark={isDark} />
            </div>
          </div>

          {/* اطلاعات بانکی (مالی) */}
          {type === 'financial' && (
            <div
              className={`rounded-[2px] p-4 border ${
                isDark
                  ? 'bg-sky-400/10 border-sky-400/30'
                  : 'bg-sky-50 border-sky-600/30'
              }`}
            >
              <h3
                className={`text-xs font-bold mb-3 flex items-center gap-2 tracking-normal ${
                  isDark ? 'text-sky-300' : 'text-sky-900'
                }`}
              >
                <CreditCardIcon className="w-4 h-4 shrink-0" />
                <span>اطلاعات بانکی جهت واریز وجه</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={`p-3 rounded-[2px] border flex items-center justify-between gap-2 ${borderHairline} ${
                    isDark ? 'bg-tactical-canvas' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>
                      شماره شبا
                    </p>
                    <p
                      className={`text-xs font-bold truncate mt-0.5 tabular-nums ${textPrimary}`}
                      dir="ltr"
                    >
                      {empDetails.shaba_number || 'ثبت نشده'}
                    </p>
                  </div>
                  {empDetails.shaba_number && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(empDetails.shaba_number, 'شماره شبا')}
                      className={`p-2 rounded-[2px] border transition-colors shrink-0 ${
                        isDark
                          ? 'bg-sky-400/10 border-sky-400/35 text-sky-300 hover:bg-sky-400 hover:text-slate-950'
                          : 'bg-sky-50 border-sky-600/30 text-sky-700 hover:bg-sky-600 hover:text-white'
                      }`}
                      title="کپی شماره شبا"
                      aria-label="کپی شماره شبا"
                    >
                      <DocumentDuplicateIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div
                  className={`p-3 rounded-[2px] border flex items-center justify-between gap-2 ${borderHairline} ${
                    isDark ? 'bg-tactical-canvas' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>
                      شماره حساب بانکی
                    </p>
                    <p
                      className={`text-xs font-bold truncate mt-0.5 tabular-nums ${textPrimary}`}
                      dir="ltr"
                    >
                      {empDetails.bank_account_number || 'ثبت نشده'}
                    </p>
                  </div>
                  {empDetails.bank_account_number && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(empDetails.bank_account_number, 'شماره حساب')}
                      className={`p-2 rounded-[2px] border transition-colors shrink-0 ${
                        isDark
                          ? 'bg-sky-400/10 border-sky-400/35 text-sky-300 hover:bg-sky-400 hover:text-slate-950'
                          : 'bg-sky-50 border-sky-600/30 text-sky-700 hover:bg-sky-600 hover:text-white'
                      }`}
                      title="کپی شماره حساب"
                      aria-label="کپی شماره حساب"
                    >
                      <DocumentDuplicateIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* سهمیه و مانده مرخصی */}
          {type === 'leave' && (
            <div
              className={`rounded-[2px] p-4 border ${borderHairline} ${
                isDark ? 'bg-tactical-canvas/65' : 'bg-slate-50'
              }`}
            >
              <h3
                className={`text-xs font-bold mb-3 tracking-normal ${
                  isDark ? 'text-emerald-400' : 'text-emerald-800'
                }`}
              >
                وضعیت سهمیه و مانده مرخصی سالانه
              </h3>
              {request.leave_balance ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div
                    className={`p-2.5 rounded-[2px] border ${borderHairline} ${
                      isDark ? 'bg-tactical-surface1' : 'bg-white'
                    }`}
                  >
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>سال</p>
                    <p className={`font-bold text-sm mt-0.5 tabular-nums ${textPrimary}`}>
                      {formatNumber(request.leave_balance.year)}
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-[2px] border ${borderHairline} ${
                      isDark ? 'bg-tactical-surface1' : 'bg-white'
                    }`}
                  >
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>
                      سهمیه کل
                    </p>
                    <p className={`font-bold text-sm mt-0.5 tabular-nums ${textPrimary}`}>
                      {formatNumber(request.leave_balance.allocated_days)} روز
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-[2px] border ${borderHairline} ${
                      isDark ? 'bg-tactical-surface1' : 'bg-white'
                    }`}
                  >
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>
                      مصرف‌شده
                    </p>
                    <p
                      className={`font-bold text-sm mt-0.5 tabular-nums ${
                        isDark ? 'text-amber-400' : 'text-amber-700'
                      }`}
                    >
                      {formatNumber(request.leave_balance.used_days)} روز
                    </p>
                  </div>
                  <div
                    className={`p-2.5 rounded-[2px] border ${borderHairline} ${
                      isDark ? 'bg-tactical-surface1' : 'bg-white'
                    }`}
                  >
                    <p className={`text-[10px] font-medium tracking-normal ${textSecondary}`}>
                      مانده فعلی
                    </p>
                    <p
                      className={`font-bold text-sm mt-0.5 tabular-nums ${
                        request.leave_balance.remaining_days < request.total_days
                          ? isDark
                            ? 'text-red-400'
                            : 'text-red-600'
                          : isDark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatNumber(request.leave_balance.remaining_days)} روز
                    </p>
                  </div>
                </div>
              ) : (
                <p className={`text-xs tracking-normal ${textSecondary}`}>
                  رکورد مانده مرخصی برای این کارمند و نوع مرخصی یافت نشد.
                </p>
              )}
            </div>
          )}

          {/* استعلام انبار (تجهیزات) */}
          {type === 'equipment' && request.system_inventory_note && (
            <div
              className={`rounded-[2px] p-4 border ${
                isDark
                  ? 'bg-teal-500/10 border-teal-500/35'
                  : 'bg-teal-50 border-teal-600/30'
              }`}
            >
              <h3
                className={`text-xs font-bold mb-1.5 flex items-center gap-2 tracking-normal ${
                  isDark ? 'text-teal-300' : 'text-teal-900'
                }`}
              >
                <BuildingStorefrontIcon className="w-4 h-4 shrink-0" />
                <span>نتیجه استعلام خودکار سیستم از انبار</span>
              </h3>
              <p
                className={`text-xs leading-6 whitespace-pre-wrap tracking-normal ${
                  isDark ? 'text-teal-100' : 'text-teal-950'
                }`}
              >
                {request.system_inventory_note}
              </p>
            </div>
          )}

          {/* تاریخچه تاییدات و امضا */}
          {(request.supervisor_approver_name ||
            request.board_approver_name ||
            request.signed_at ||
            request.paid_at ||
            request.approved_by_name) && (
            <div
              className={`rounded-[2px] p-4 border ${borderHairline} ${
                isDark ? 'bg-tactical-canvas/65' : 'bg-slate-50'
              }`}
            >
              <h3
                className={`text-xs font-bold mb-2 pb-2 border-b tracking-normal ${borderHairline} ${textPrimary}`}
              >
                تاریخچه تاییدات و امضا
              </h3>
              <div className="space-y-0.5">
                {request.supervisor_approver_name && (
                  <DetailRow
                    label="تاییدکننده سرپرست"
                    value={request.supervisor_approver_name}
                    isDark={isDark}
                  />
                )}
                {request.board_approver_name && (
                  <DetailRow
                    label="تاییدکننده هیئت مدیره"
                    value={request.board_approver_name}
                    isDark={isDark}
                  />
                )}
                {request.approved_by_name && (
                  <DetailRow
                    label="تاییدکننده خرید / تحویل"
                    value={request.approved_by_name}
                    isDark={isDark}
                  />
                )}
                {request.signed_at && (
                  <DetailRow
                    label="ثبت امضای فیزیکی"
                    value={`${request.signed_registered_by_name || '-'} (${formatDateTime(
                      request.signed_at
                    )})`}
                    isDark={isDark}
                  />
                )}
                {request.paid_at && (
                  <DetailRow
                    label="ثبت پرداخت و واریز"
                    value={`${request.paid_by_name || '-'} (${formatDateTime(request.paid_at)})`}
                    isDark={isDark}
                  />
                )}
              </div>
            </div>
          )}

          {/* لاگ پیامک‌های ارسالی */}
          <div
            className={`rounded-[2px] p-4 border ${borderHairline} ${
              isDark ? 'bg-tactical-canvas/65' : 'bg-slate-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3
                className={`text-xs font-bold flex items-center gap-2 tracking-normal ${textPrimary}`}
              >
                <ChatBubbleBottomCenterTextIcon
                  className={`w-4 h-4 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}
                />
                <span className="tabular-nums">
                  گزارش پیامک‌های ارسالی ({formatNumber(request.sms_logs?.length || 0)})
                </span>
              </h3>
              {request.sms_logs && request.sms_logs.length > 0 && (
                <button
                  type="button"
                  onClick={onRefreshSms}
                  disabled={refreshingSms}
                  className={`h-7 px-2.5 rounded-[2px] border text-[11px] font-semibold inline-flex items-center gap-1.5 tracking-normal transition-colors disabled:opacity-50 ${
                    isDark
                      ? 'bg-sky-400/10 border-sky-400/40 text-sky-300 hover:bg-sky-400/20'
                      : 'bg-sky-50 border-sky-600/35 text-sky-800 hover:bg-sky-100'
                  }`}
                >
                  <ArrowPathIcon className={`w-3.5 h-3.5 ${refreshingSms ? 'animate-spin' : ''}`} />
                  <span>استعلام وضعیت تحویل</span>
                </button>
              )}
            </div>

            {request.sms_logs && request.sms_logs.length > 0 ? (
              <div className="space-y-2">
                {request.sms_logs.map((log) => (
                  <div
                    key={log.id}
                    className={`p-3 rounded-[2px] border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${borderHairline} ${
                      isDark ? 'bg-tactical-surface1' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0 tracking-normal">
                      <p className={`font-bold ${textPrimary}`}>
                        {log.recipient_name} ({toPersianDigits(log.phone)})
                      </p>
                      <p className={`text-[11px] mt-0.5 tabular-nums ${textSecondary}`}>
                        الگوی پیامک: {toPersianDigits(log.pattern_body_id || '-')} | ارسال:{' '}
                        {formatDateTime(log.created_at)}
                        {log.checked_at ? ` | استعلام: ${formatDateTime(log.checked_at)}` : ''}
                      </p>
                      {log.error && (
                        <p className="text-[11px] text-red-400 mt-1">{log.error}</p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-semibold shrink-0 self-start sm:self-center tracking-normal ${
                        log.delivery_status === 'DELIVERED'
                          ? isDark
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-600/35 text-emerald-800'
                          : log.delivery_status === 'FAILED'
                          ? isDark
                            ? 'bg-red-500/15 border-red-500/40 text-red-300'
                            : 'bg-red-50 border-red-600/35 text-red-700'
                          : isDark
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-amber-50 border-amber-600/35 text-amber-800'
                      }`}
                    >
                      {log.delivery_status_display}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs tracking-normal ${textSecondary}`}>
                هنوز پیامکی برای این درخواست ثبت نشده است.
              </p>
            )}
          </div>

          {/* فیلد یادداشت / علت رد */}
          {!isTerminal && (
            <div>
              <label
                className={`block font-semibold mb-1.5 text-xs tracking-normal ${textSecondary}`}
              >
                {type === 'financial'
                  ? 'یادداشت مدیریت / توضیحات واریز یا علت رد'
                  : 'علت رد درخواست (در صورت رد کردن الزامی است)'}
              </label>
              <textarea
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                rows="3"
                placeholder={
                  type === 'financial'
                    ? 'یادداشت مدیریتی، شماره پیگیری واریز یا علت رد را وارد نمایید...'
                    : 'در صورت رد درخواست، دلیل آن را برای کارمند ثبت نمایید...'
                }
                className={`w-full rounded-[2px] p-3 text-xs sm:text-sm focus:outline-none border tracking-normal ${
                  isDark
                    ? 'bg-tactical-canvas text-slate-100 border-slate-400/25 placeholder-slate-500 focus:border-sky-400'
                    : 'bg-slate-50 text-slate-900 border-slate-900/20 placeholder-slate-400 focus:border-sky-600'
                }`}
              />
            </div>
          )}

          {error && (
            <div
              className={`rounded-[2px] p-3 border text-xs font-semibold flex items-center gap-2 tracking-normal ${
                isDark
                  ? 'bg-red-500/10 border-red-500/45 text-red-300'
                  : 'bg-red-50 border-red-600/35 text-red-700'
              }`}
            >
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {!isTerminal && (
          <div className={`p-4 border-t shrink-0 ${borderHairline} ${surfaceHeader}`}>
            {renderActionButtons()}
          </div>
        )}
      </div>
    </div>
  );
};

const DetailRow = ({ label, value, isDark, highlight }) => (
  <div
    className={`flex flex-col sm:flex-row sm:items-start sm:justify-between py-2 border-b last:border-0 border-dashed gap-1 sm:gap-4 tracking-normal ${
      isDark ? 'border-slate-400/15' : 'border-slate-900/10'
    }`}
  >
    <span className={`text-xs font-medium shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
      {label}:
    </span>
    <span
      className={`text-xs sm:text-[13px] font-bold break-words whitespace-pre-wrap sm:text-left min-w-0 tabular-nums ${
        highlight
          ? isDark
            ? 'text-sky-300'
            : 'text-sky-800'
          : isDark
          ? 'text-slate-100'
          : 'text-slate-900'
      }`}
    >
      {value}
    </span>
  </div>
);

export default RequestManagementScreen;