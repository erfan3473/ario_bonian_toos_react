import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  createLeaveType,
  updateLeaveType,
  deleteLeaveType,
  resetDropdownUpdateStatus,
} from '../../../features/admin/dropdownsSlice';
import {
  FaUmbrellaBeach,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaSearch,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaChevronDown,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const normalizeDigits = (val) => {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};

const CATEGORY_CONFIG = {
  PAID: { name: 'مرخصی با حقوق', accent: '#10B981' },
  UNPAID: { name: 'مرخصی بدون حقوق', accent: '#EF4444' },
  SICK: { name: 'مرخصی استعلاجی', accent: '#38BDF8' },
  MATERNITY: { name: 'مرخصی زایمان', accent: '#EC4899' },
  SPECIAL: { name: 'مرخصی استثنایی', accent: '#F59E0B' },
  OTHER: { name: 'سایر مرخصی‌ها', accent: '#64748B' },
};

const SUGGESTED_COLORS = [
  { name: 'سبز', color: '#10B981' },
  { name: 'آبی روشن', color: '#38BDF8' },
  { name: 'قرمز', color: '#EF4444' },
  { name: 'نارنجی', color: '#F59E0B' },
  { name: 'بنفش', color: '#8B5CF6' },
  { name: 'صورتی', color: '#EC4899' },
  { name: 'فیروزه‌ای', color: '#14B8A6' },
  { name: 'خاکستری', color: '#64748B' },
];

const LeaveTypesSettings = () => {
  const dispatch = useDispatch();
  const { leaveTypes = [], updateStatus = {} } = useSelector(
    (state) => state.admin.dropdowns || {}
  );
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const isOwnDomain = updateStatus?.domain === 'leaveType';
  const isSubmitting = Boolean(isOwnDomain && updateStatus?.loading);
  const updateSuccess = Boolean(isOwnDomain && updateStatus?.success);
  const updateError = isOwnDomain ? updateStatus?.error : null;
  const actionType = isOwnDomain ? updateStatus?.actionType : null;

  const formRef = useRef(null);
  const errorAlertRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const initialFormState = {
    key: '',
    name: '',
    category: 'PAID',
    description: '',
    max_days_per_year: 0,
    requires_approval: true,
    requires_document: false,
    color_hex: '#38BDF8',
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    if (updateSuccess) {
      const messages = {
        create: 'نوع مرخصی جدید با موفقیت ایجاد شد.',
        update: 'تغییرات نوع مرخصی با موفقیت ذخیره شد.',
        delete: 'نوع مرخصی با موفقیت غیرفعال شد.',
      };
      toast.success(messages[actionType] || 'عملیات با موفقیت انجام شد.', {
        id: 'leave-type-success',
        duration: 4000,
      });

      if (actionType === 'create' || actionType === 'update') {
        setFormData(initialFormState);
        setShowForm(false);
        setEditingId(null);
      }
      setDeleteConfirmId(null);
    }
  }, [updateSuccess, actionType]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, { id: 'leave-type-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const filteredLeaveTypes = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return leaveTypes;
    return leaveTypes.filter(
      (lt) =>
        lt.name?.toLowerCase().includes(query) ||
        lt.key?.toLowerCase().includes(query) ||
        lt.description?.toLowerCase().includes(query)
    );
  }, [leaveTypes, searchTerm]);

  const groupedLeaveTypes = useMemo(() => {
    return filteredLeaveTypes.reduce((acc, lt) => {
      const cat = lt.category || 'OTHER';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(lt);
      return acc;
    }, {});
  }, [filteredLeaveTypes]);

  const openCreateForm = () => {
    dispatch(resetDropdownUpdateStatus());
    setFormData(initialFormState);
    setEditingId(null);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleEdit = (leaveType) => {
    dispatch(resetDropdownUpdateStatus());
    setFormData({
      key: leaveType.key || '',
      name: leaveType.name || '',
      category: leaveType.category || 'PAID',
      description: leaveType.description || '',
      max_days_per_year: leaveType.max_days_per_year ?? 0,
      requires_approval: leaveType.requires_approval ?? true,
      requires_document: leaveType.requires_document ?? false,
      color_hex: leaveType.color_hex || '#38BDF8',
    });
    setEditingId(leaveType.id);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const closeForm = () => {
    dispatch(resetDropdownUpdateStatus());
    setFormData(initialFormState);
    setShowForm(false);
    setEditingId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanKey = normalizeDigits(formData.key)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '');

    if (!formData.name.trim()) {
      toast.error('وارد کردن نام فارسی نوع مرخصی الزامی است.');
      return;
    }
    if (!cleanKey) {
      toast.error('وارد کردن شناسه یکتا با حروف انگلیسی یا خط زیر الزامی است.');
      return;
    }

    const submitData = {
      key: cleanKey,
      name: formData.name.trim(),
      category: formData.category,
      description: formData.description.trim(),
      max_days_per_year: Math.min(
        365,
        Math.max(0, parseInt(normalizeDigits(formData.max_days_per_year), 10) || 0)
      ),
      requires_approval: Boolean(formData.requires_approval),
      requires_document: Boolean(formData.requires_document),
      color_hex: formData.color_hex,
    };

    if (editingId) {
      dispatch(updateLeaveType({ id: editingId, data: submitData }));
    } else {
      dispatch(createLeaveType(submitData));
    }
  };

  const handleConfirmDelete = (id) => {
    dispatch(resetDropdownUpdateStatus());
    dispatch(deleteLeaveType(id));
  };

  const inputBaseClass = `w-full min-h-[42px] px-3.5 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
      : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
  }`;

  const selectBaseClass = `w-full min-h-[42px] pl-9 pr-3.5 py-2.5 text-sm border rounded-sm appearance-none transition-colors focus:outline-none focus:ring-1 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40'
      : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30'
  }`;

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  return (
    <div className="space-y-6">
      <div
        className={`pb-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/15'
        }`}
      >
        <div>
          <h2 className="text-base md:text-lg font-black flex items-center gap-2.5">
            <FaUmbrellaBeach className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
            <span>انواع مرخصی و سقف سهمیه سالانه</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            تعریف قوانین مرخصی استحقاقی، استعلاجی، بدون حقوق و شرایط تأیید مدارک
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openCreateForm}
            className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors self-start sm:self-center ${
              isDark
                ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
            }`}
          >
            <FaPlus />
            <span>تعریف نوع مرخصی جدید</span>
          </button>
        )}
      </div>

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

      {showForm && (
        <div
          ref={formRef}
          className={`border ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/20'
              : 'bg-tactical-lightCanvas border-slate-900/20'
          }`}
        >
          <div
            className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/15'
                : 'bg-tactical-lightElevated border-slate-900/15'
            }`}
          >
            <span className="text-sm font-black">
              {editingId ? 'ویرایش مشخصات نوع مرخصی' : 'ایجاد نوع مرخصی جدید'}
            </span>
            <button
              type="button"
              onClick={closeForm}
              className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
              }`}
            >
              <FaTimes />
              <span>بستن فرم</span>
            </button>
          </div>

          <form id="leave-type-form" onSubmit={handleSubmit} className="p-5 md:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="leave_name" className={labelClass}>
                  عنوان فارسی مرخصی <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="leave_name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="مثال: مرخصی استحقاقی"
                  required
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label htmlFor="leave_key" className={labelClass}>
                  شناسه سیستمی یکتا <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="leave_key"
                  type="text"
                  dir="ltr"
                  value={formData.key}
                  onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                  placeholder="annual_leave"
                  required
                  disabled={Boolean(editingId)}
                  className={`${inputBaseClass} text-left disabled:opacity-55`}
                />
                <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  فقط حروف انگلیسی، اعداد و خط زیر مجاز است
                </p>
              </div>

              <div>
                <label htmlFor="leave_category" className={labelClass}>
                  دسته‌بندی حقوقی
                </label>
                <div className="relative">
                  <select
                    id="leave_category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={selectBaseClass}
                  >
                    {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                      <option key={key} value={key}>
                        {config.name}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                </div>
              </div>

              <div>
                <label htmlFor="leave_max_days" className={labelClass}>
                  سقف روز مجاز در سال (عدد ۰ به معنای نامحدود)
                </label>
                <input
                  id="leave_max_days"
                  type="number"
                  min="0"
                  max="365"
                  dir="ltr"
                  value={formData.max_days_per_year}
                  onChange={(e) => setFormData({ ...formData, max_days_per_year: e.target.value })}
                  className={`${inputBaseClass} text-left`}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="leave_color_hex" className={labelClass}>
                  کد رنگ نمایش در تقویم و گزارش‌ها
                </label>
                <div className="flex flex-wrap sm:flex-nowrap gap-3 items-center">
                  <input
                    type="color"
                    aria-label="انتخاب رنگ مرخصی"
                    value={formData.color_hex}
                    onChange={(e) => setFormData({ ...formData, color_hex: e.target.value })}
                    className={`w-12 min-h-[42px] rounded-sm cursor-pointer border p-1 ${
                      isDark
                        ? 'border-slate-400/20 bg-tactical-canvas'
                        : 'border-slate-900/20 bg-white'
                    }`}
                  />
                  <input
                    id="leave_color_hex"
                    type="text"
                    dir="ltr"
                    value={formData.color_hex}
                    onChange={(e) => setFormData({ ...formData, color_hex: e.target.value })}
                    placeholder="#38BDF8"
                    className={`${inputBaseClass} sm:w-36 text-left uppercase`}
                  />
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_COLORS.map((item) => (
                      <button
                        key={item.color}
                        type="button"
                        onClick={() => setFormData({ ...formData, color_hex: item.color })}
                        className={`w-7 h-7 rounded-sm border transition-transform hover:scale-105 ${
                          formData.color_hex.toUpperCase() === item.color
                            ? 'ring-2 ring-offset-1 ring-tactical-cyan border-white'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: item.color }}
                        title={item.name}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="leave_description" className={labelClass}>
                  توضیحات و ضوابط استفاده
                </label>
                <textarea
                  id="leave_description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="2"
                  placeholder="توضیحات تکمیلی درباره این نوع مرخصی..."
                  className={`${inputBaseClass} resize-none`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label
                className={`flex items-center gap-3 p-3.5 border rounded-sm cursor-pointer ${
                  isDark
                    ? 'bg-tactical-canvas border-slate-400/20'
                    : 'bg-white border-slate-900/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.requires_approval}
                  onChange={(e) =>
                    setFormData({ ...formData, requires_approval: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                />
                <span className="font-bold text-xs">نیاز به تأیید مدیر دارد</span>
              </label>

              <label
                className={`flex items-center gap-3 p-3.5 border rounded-sm cursor-pointer ${
                  isDark
                    ? 'bg-tactical-canvas border-slate-400/20'
                    : 'bg-white border-slate-900/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.requires_document}
                  onChange={(e) =>
                    setFormData({ ...formData, requires_document: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                />
                <span className="font-bold text-xs">نیاز به پیوست مدرک یا گواهی دارد</span>
              </label>
            </div>

            <div
              className="p-4 border-r-4 border flex items-center gap-3"
              style={{
                backgroundColor: isDark ? '#05070A' : '#FFFFFF',
                borderColor: isDark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.12)',
                borderRightColor: formData.color_hex,
              }}
            >
              <div
                className="w-10 h-10 rounded-sm flex items-center justify-center text-white font-black text-base shrink-0"
                style={{ backgroundColor: formData.color_hex }}
              >
                {formData.name?.[0] || 'م'}
              </div>
              <div>
                <span className={`block text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  پیش‌نمایش برچسب در سامانه
                </span>
                <p className="font-black text-sm">{formData.name || 'عنوان مرخصی'}</p>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {CATEGORY_CONFIG[formData.category]?.name} — سقف سالانه:{' '}
                  {Number(formData.max_days_per_year) > 0
                    ? `${formatPersianDigits(formData.max_days_per_year)} روز`
                    : 'نامحدود'}
                </p>
              </div>
            </div>
          </form>

          <div
            className={`sticky bottom-0 z-20 px-5 py-3.5 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[34px]">
              {updateError ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                      : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                  }`}
                >
                  <FaExclamationTriangle className="shrink-0" />
                  <span>{updateError}</span>
                </div>
              ) : (
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {editingId
                    ? 'تأیید و ثبت تغییرات نوع مرخصی'
                    : 'تأیید و افزودن نوع مرخصی به سامانه'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={closeForm}
                disabled={isSubmitting}
                className={`min-h-[40px] px-4 py-2 text-xs font-bold border rounded-sm ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                }`}
              >
                انصراف
              </button>
              <button
                type="submit"
                form="leave-type-form"
                disabled={isSubmitting}
                className={`min-h-[40px] px-6 py-2 text-xs font-black rounded-sm border inline-flex items-center gap-2 disabled:opacity-50 ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaSave />
                <span>
                  {isSubmitting
                    ? 'در حال ثبت...'
                    : editingId
                    ? 'ذخیره تغییرات'
                    : 'ثبت نوع مرخصی'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {updateSuccess && !showForm && (
        <div
          aria-live="polite"
          className={`px-4 py-3 border-r-4 border text-xs font-bold flex items-center gap-2.5 ${
            isDark
              ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
              : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
          }`}
        >
          <FaCheckCircle />
          <span>فهرست انواع مرخصی با موفقیت به‌روزرسانی شد.</span>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div
          className={`p-4 border rounded-sm ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/15'
              : 'bg-tactical-lightCanvas border-slate-900/15'
          }`}
        >
          <span className={`block text-xs font-bold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            کل انواع مرخصی
          </span>
          <span className="text-2xl font-black">{formatPersianDigits(leaveTypes.length)}</span>
        </div>

        <div
          className={`p-4 border-r-4 border rounded-sm ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-emerald'
              : 'bg-tactical-lightCanvas border-slate-900/15 border-r-emerald-600'
          }`}
        >
          <span className={`block text-xs font-bold mb-1 ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}>
            مرخصی با حقوق
          </span>
          <span className="text-2xl font-black">
            {formatPersianDigits(leaveTypes.filter((l) => l.category === 'PAID').length)}
          </span>
        </div>

        <div
          className={`p-4 border-r-4 border rounded-sm ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-danger'
              : 'bg-tactical-lightCanvas border-slate-900/15 border-r-red-600'
          }`}
        >
          <span className={`block text-xs font-bold mb-1 ${isDark ? 'text-tactical-danger' : 'text-red-700'}`}>
            مرخصی بدون حقوق
          </span>
          <span className="text-2xl font-black">
            {formatPersianDigits(leaveTypes.filter((l) => l.category === 'UNPAID').length)}
          </span>
        </div>

        <div
          className={`p-4 border-r-4 border rounded-sm ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-cyan'
              : 'bg-tactical-lightCanvas border-slate-900/15 border-r-brand-700'
          }`}
        >
          <span className={`block text-xs font-bold mb-1 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
            مرخصی استعلاجی
          </span>
          <span className="text-2xl font-black">
            {formatPersianDigits(leaveTypes.filter((l) => l.category === 'SICK').length)}
          </span>
        </div>
      </div>

      <div className="relative">
        <label htmlFor="leave-types-search" className="sr-only">
          جستجو در انواع مرخصی
        </label>
        <FaSearch
          className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs pointer-events-none ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        />
        <input
          id="leave-types-search"
          type="text"
          placeholder="جستجو بر اساس عنوان مرخصی، شناسه یا توضیحات..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`w-full min-h-[42px] pr-10 pl-10 py-2.5 text-sm border rounded-sm focus:outline-none focus:ring-1 ${
            isDark
              ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
              : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
          }`}
        />
        {searchTerm && (
          <button
            type="button"
            aria-label="پاک کردن متن جستجو"
            onClick={() => setSearchTerm('')}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-xs opacity-60 hover:opacity-100"
          >
            <FaTimes />
          </button>
        )}
      </div>

      {filteredLeaveTypes.length === 0 ? (
        <div
          className={`p-10 border border-dashed text-center space-y-3 ${
            isDark
              ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
              : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
          }`}
        >
          <FaUmbrellaBeach className="text-3xl mx-auto opacity-50" />
          <p className="text-sm font-black">
            {searchTerm ? 'نوع مرخصی مطابق با جستجوی شما یافت نشد' : 'هیچ نوع مرخصی تعریف نشده است'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(CATEGORY_CONFIG).map(([catKey, config]) => {
            const items = groupedLeaveTypes[catKey];
            if (!items || items.length === 0) return null;

            return (
              <div
                key={catKey}
                className={`p-5 border space-y-4 ${
                  isDark
                    ? 'bg-tactical-surface2/70 border-slate-400/15'
                    : 'bg-tactical-lightCanvas border-slate-900/15'
                }`}
              >
                <div
                  className={`pb-3 border-b flex items-center justify-between ${
                    isDark ? 'border-slate-400/15' : 'border-slate-900/15'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: config.accent }}
                    />
                    <h3 className="font-black text-sm sm:text-base">{config.name}</h3>
                  </div>
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {formatPersianDigits(items.length)} مورد
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((leaveType) => (
                    <article
                      key={leaveType.id}
                      className={`p-4 border rounded-sm flex flex-col justify-between gap-4 ${
                        isDark
                          ? 'bg-tactical-surface1 border-slate-400/15'
                          : 'bg-white border-slate-900/15 shadow-sm'
                      }`}
                      style={{
                        borderTopWidth: '3px',
                        borderTopColor: leaveType.color_hex || config.accent,
                      }}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div
                            className="w-10 h-10 rounded-sm flex items-center justify-center text-white font-black text-base shrink-0"
                            style={{ backgroundColor: leaveType.color_hex || config.accent }}
                          >
                            {leaveType.name?.[0] || 'م'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="font-black text-sm truncate">{leaveType.name}</h4>
                            <span
                              className={`text-[11px] block truncate ${
                                isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              شناسه: {leaveType.key}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`p-2.5 border flex items-center justify-between text-xs ${
                            isDark
                              ? 'bg-tactical-canvas border-slate-400/15'
                              : 'bg-tactical-lightCanvas border-slate-900/10'
                          }`}
                        >
                          <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                            سقف سهمیه سالانه:
                          </span>
                          <strong className="font-black">
                            {leaveType.max_days_per_year > 0
                              ? `${formatPersianDigits(leaveType.max_days_per_year)} روز`
                              : 'نامحدود'}
                          </strong>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {leaveType.requires_approval && (
                            <span
                              className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                                isDark
                                  ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                                  : 'bg-amber-50 border-amber-300 text-amber-800'
                              }`}
                            >
                              نیاز به تأیید مدیر
                            </span>
                          )}
                          {leaveType.requires_document && (
                            <span
                              className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                                isDark
                                  ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                                  : 'bg-sky-50 border-sky-300 text-sky-800'
                              }`}
                            >
                              نیاز به مدرک
                            </span>
                          )}
                        </div>

                        {leaveType.description && (
                          <p
                            className={`text-xs leading-relaxed line-clamp-2 ${
                              isDark ? 'text-slate-400' : 'text-slate-600'
                            }`}
                          >
                            {leaveType.description}
                          </p>
                        )}
                      </div>

                      <div
                        className={`pt-3 border-t flex flex-wrap items-center justify-end gap-2 ${
                          isDark ? 'border-slate-400/15' : 'border-slate-900/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleEdit(leaveType)}
                          className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            isDark
                              ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-slate-400/20'
                              : 'bg-tactical-lightCanvas hover:bg-slate-200 text-brand-700 border-slate-900/15'
                          }`}
                        >
                          <FaEdit />
                          <span>ویرایش</span>
                        </button>

                        {deleteConfirmId === leaveType.id ? (
                          <div
                            className={`flex items-center gap-1 p-1 border rounded-sm ${
                              isDark
                                ? 'bg-tactical-danger/10 border-tactical-danger/40'
                                : 'bg-red-50 border-red-300'
                            }`}
                          >
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => handleConfirmDelete(leaveType.id)}
                              className="px-2.5 py-1 bg-tactical-danger text-white text-[11px] font-black rounded-sm"
                            >
                              غیرفعال شود
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className={`px-2 py-1 text-[11px] font-bold rounded-sm border ${
                                isDark
                                  ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                                  : 'bg-white text-slate-700 border-slate-300'
                              }`}
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(leaveType.id)}
                            className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                              isDark
                                ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                                : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                            }`}
                          >
                            <FaTrash />
                            <span>غیرفعال‌سازی</span>
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div
        className={`px-4 py-3.5 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
          isDark
            ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
            : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
        }`}
      >
        <FaInfoCircle className={`text-base shrink-0 mt-0.5 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
        <p>
          <strong className="font-black">راهنمای پیکربندی:</strong> هر نوع مرخصی می‌تواند سقف سالانه، الزام تأیید مدیر و الزام پیوست مدرک داشته باشد. رنگ انتخابی برای تفکیک بصری در تقویم و کارتابل مرخصی‌ها استفاده می‌شود.
        </p>
      </div>
    </div>
  );
};

export default LeaveTypesSettings;