import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  createEmploymentType,
  updateEmploymentType,
  deleteEmploymentType,
  resetDropdownUpdateStatus,
} from '../../../features/admin/dropdownsSlice';
import {
  FaUserTie,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaCheckCircle,
  FaExclamationTriangle,
  FaShieldAlt,
  FaClock,
  FaUmbrellaBeach,
  FaCoins,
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

const PAYMENT_TYPE_LABELS = {
  daily: 'پرداخت روزانه',
  monthly: 'پرداخت ماهانه',
  hourly: 'پرداخت ساعتی',
  contract: 'پرداخت قراردادی',
};

const formatMinutesToHoursText = (minutes) => {
  const mins = Number(minutes) || 0;
  if (mins <= 0) return '۰ دقیقه';
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) return `${formatPersianDigits(rem)} دقیقه`;
  if (rem === 0) return `${formatPersianDigits(hrs)} ساعت`;
  return `${formatPersianDigits(hrs)} ساعت و ${formatPersianDigits(rem)} دقیقه`;
};

const EmploymentTypesSettings = () => {
  const dispatch = useDispatch();
  const formRef = useRef(null);
  const errorAlertRef = useRef(null);

  const { employmentTypes = [], updateStatus = {} } = useSelector(
    (state) => state.admin.dropdowns || {}
  );
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const isOwnDomain = updateStatus?.domain === 'employmentType';
  const isSubmitting = Boolean(isOwnDomain && updateStatus?.loading);
  const updateSuccess = Boolean(isOwnDomain && updateStatus?.success);
  const updateError = isOwnDomain ? updateStatus?.error : null;
  const actionType = isOwnDomain ? updateStatus?.actionType : null;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const initialFormState = {
    key: '',
    description: '',
    requires_insurance: false,
    insurance_percentage: 0,
    tax_percentage: 0,
    daily_required_minutes: 480,
    payment_type: 'daily',
    has_overtime: true,
    has_leave_entitlement: false,
    has_severance_pay: false,
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    if (updateSuccess) {
      const messages = {
        create: 'نوع استخدام جدید با موفقیت ایجاد شد.',
        update: 'تغییرات نوع استخدام با موفقیت ذخیره شد.',
        delete: 'نوع استخدام با موفقیت غیرفعال شد.',
      };
      toast.success(messages[actionType] || 'عملیات با موفقیت انجام شد.', {
        id: 'employment-type-success',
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
      toast.error(updateError, { id: 'employment-type-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const openCreateForm = () => {
    dispatch(resetDropdownUpdateStatus());
    setFormData(initialFormState);
    setEditingId(null);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleEdit = (empType) => {
    dispatch(resetDropdownUpdateStatus());
    setFormData({
      key: empType.key || '',
      description: empType.description || '',
      requires_insurance: Boolean(empType.requires_insurance),
      insurance_percentage: empType.insurance_percentage ?? 0,
      tax_percentage: empType.tax_percentage ?? 0,
      daily_required_minutes: empType.daily_required_minutes ?? 480,
      payment_type: empType.payment_type || 'daily',
      has_overtime: empType.has_overtime !== undefined ? Boolean(empType.has_overtime) : true,
      has_leave_entitlement: Boolean(empType.has_leave_entitlement),
      has_severance_pay: Boolean(empType.has_severance_pay),
    });
    setEditingId(empType.id);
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

    if (!cleanKey) {
      toast.error('وارد کردن شناسه سیستمی معتبر با حروف انگلیسی یا خط زیر الزامی است.');
      return;
    }

    if (!formData.description.trim()) {
      toast.error('وارد کردن عنوان فارسی نوع استخدام الزامی است.');
      return;
    }

    const payload = {
      key: cleanKey,
      description: formData.description.trim(),
      requires_insurance: Boolean(formData.requires_insurance),
      insurance_percentage: Math.min(100, Math.max(0, parseFloat(normalizeDigits(formData.insurance_percentage)) || 0)),
      tax_percentage: Math.min(100, Math.max(0, parseFloat(normalizeDigits(formData.tax_percentage)) || 0)),
      daily_required_minutes: Math.max(0, parseInt(normalizeDigits(formData.daily_required_minutes), 10) || 0),
      payment_type: formData.payment_type,
      has_overtime: Boolean(formData.has_overtime),
      has_leave_entitlement: Boolean(formData.has_leave_entitlement),
      has_severance_pay: Boolean(formData.has_severance_pay),
    };

    if (editingId) {
      dispatch(updateEmploymentType({ id: editingId, data: payload }));
    } else {
      dispatch(createEmploymentType(payload));
    }
  };

  const handleConfirmDelete = (id) => {
    dispatch(resetDropdownUpdateStatus());
    dispatch(deleteEmploymentType(id));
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
            <FaUserTie className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
            <span>انواع حقوق، دستمزد و الگوهای استخدام</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            تعریف ضرایب بیمه سهم کارفرما، مالیات، موظفی روزانه و مزایای قانونی قراردادها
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
            <span>ایجاد الگوی استخدام جدید</span>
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
              {editingId ? 'ویرایش الگوی استخدام و پرداخت' : 'ثبت الگوی استخدام جدید'}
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

          <form id="employment-type-form" onSubmit={handleSubmit} className="p-5 md:p-6 space-y-6">
            <div>
              <div
                className={`pb-2 mb-4 border-b text-xs font-bold flex items-center justify-between ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span>۰۱ | مشخصات پایه و نرخ‌های قانونی</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>تعریف الگو</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="emp_type_description" className={labelClass}>
                    عنوان فارسی الگو <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="emp_type_description"
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="مثال: رسمی تمام‌وقت"
                    required
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="emp_type_key" className={labelClass}>
                    شناسه سیستمی یکتا <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="emp_type_key"
                    type="text"
                    dir="ltr"
                    value={formData.key}
                    onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                    placeholder="permanent_monthly"
                    required
                    disabled={Boolean(editingId)}
                    className={`${inputBaseClass} text-left disabled:opacity-55`}
                  />
                  <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    فقط حروف انگلیسی کوچک و خط زیر
                  </p>
                </div>

                <div>
                  <label htmlFor="emp_type_payment" className={labelClass}>
                    مبنای محاسبه پرداخت
                  </label>
                  <div className="relative">
                    <select
                      id="emp_type_payment"
                      value={formData.payment_type}
                      onChange={(e) => setFormData({ ...formData, payment_type: e.target.value })}
                      className={selectBaseClass}
                    >
                      <option value="daily">پرداخت روزانه (روزمزد)</option>
                      <option value="monthly">پرداخت ماهانه</option>
                      <option value="hourly">پرداخت ساعتی</option>
                      <option value="contract">پرداخت قراردادی (پیمانکاری)</option>
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="emp_type_insurance" className={labelClass}>
                    درصد بیمه سهم کارفرما
                  </label>
                  <input
                    id="emp_type_insurance"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    dir="ltr"
                    value={formData.insurance_percentage}
                    onChange={(e) =>
                      setFormData({ ...formData, insurance_percentage: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="emp_type_tax" className={labelClass}>
                    درصد مالیات
                  </label>
                  <input
                    id="emp_type_tax"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    dir="ltr"
                    value={formData.tax_percentage}
                    onChange={(e) => setFormData({ ...formData, tax_percentage: e.target.value })}
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="emp_type_minutes" className={labelClass}>
                    ساعات موظفی روزانه (بر حسب دقیقه)
                  </label>
                  <input
                    id="emp_type_minutes"
                    type="number"
                    min="0"
                    max="1440"
                    dir="ltr"
                    value={formData.daily_required_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, daily_required_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                  <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                    معادل {formatMinutesToHoursText(formData.daily_required_minutes)} در روز
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div
                className={`pb-2 mb-4 border-b text-xs font-bold flex items-center justify-between ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span>۰۲ | مزایا و شمول قوانین کار</span>
                <span>ضوابط حقوقی</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { key: 'requires_insurance', label: 'مشمول بیمه تأمین اجتماعی', icon: <FaShieldAlt /> },
                  { key: 'has_overtime', label: 'محاسبه اضافه‌کاری', icon: <FaClock /> },
                  { key: 'has_leave_entitlement', label: 'استحقاق مرخصی سالانه', icon: <FaUmbrellaBeach /> },
                  { key: 'has_severance_pay', label: 'محاسبه حق سنوات', icon: <FaCoins /> },
                ].map((item) => {
                  const checked = Boolean(formData[item.key]);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center gap-3 p-3.5 border rounded-sm cursor-pointer transition-colors ${
                        checked
                          ? isDark
                            ? 'bg-tactical-cyan/10 border-tactical-cyan/40 text-slate-100'
                            : 'bg-brand-50 border-brand-600/40 text-slate-900'
                          : isDark
                          ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                          : 'bg-white border-slate-900/15 text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setFormData({ ...formData, [item.key]: e.target.checked })}
                        className="w-4 h-4 accent-cyan-500 cursor-pointer shrink-0"
                      />
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                    </label>
                  );
                })}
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
                    ? 'تأیید و ثبت تغییرات الگوی استخدام'
                    : 'تأیید و افزودن الگوی استخدام به سامانه'}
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
                form="employment-type-form"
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
                    : 'ثبت الگوی استخدام'}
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
          <span>فهرست انواع استخدام با موفقیت به‌روزرسانی شد.</span>
        </div>
      )}

      {employmentTypes.length === 0 ? (
        <div
          className={`p-10 border border-dashed text-center space-y-3 ${
            isDark
              ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
              : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
          }`}
        >
          <FaUserTie className="text-3xl mx-auto opacity-50" />
          <p className="text-sm font-black">هیچ الگوی استخدامی در سامانه تعریف نشده است</p>
          <p className="text-xs opacity-80">
            برای تعریف قراردادهای پرسنلی، ابتدا یک الگوی استخدام ایجاد کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {employmentTypes.map((empType) => (
            <article
              key={empType.id}
              className={`p-5 border-r-4 border rounded-sm flex flex-col justify-between gap-4 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-cyan'
                  : 'bg-tactical-lightCanvas border-slate-900/15 border-r-brand-700'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-black truncate">{empType.description}</h3>
                    <span
                      className={`text-[11px] font-bold block mt-0.5 ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      شناسه: {empType.key}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-1 border rounded-sm text-[11px] font-black shrink-0 ${
                      isDark
                        ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                        : 'bg-brand-50 border-brand-600/40 text-brand-700'
                    }`}
                  >
                    {PAYMENT_TYPE_LABELS[empType.payment_type] || empType.payment_type}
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
                      بیمه کارفرما
                    </span>
                    <strong className="font-black">
                      {empType.requires_insurance
                        ? `${formatPersianDigits(empType.insurance_percentage)}٪`
                        : 'ندارد'}
                    </strong>
                  </div>

                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      نرخ مالیات
                    </span>
                    <strong className="font-black">
                      {formatPersianDigits(empType.tax_percentage || 0)}٪
                    </strong>
                  </div>

                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      موظفی روزانه
                    </span>
                    <strong className="font-black">
                      {formatMinutesToHoursText(empType.daily_required_minutes ?? 480)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {empType.requires_insurance && (
                    <span
                      className={`px-2.5 py-0.5 border rounded-sm text-[11px] font-bold ${
                        isDark
                          ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      }`}
                    >
                      مشمول بیمه
                    </span>
                  )}
                  {empType.has_overtime && (
                    <span
                      className={`px-2.5 py-0.5 border rounded-sm text-[11px] font-bold ${
                        isDark
                          ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                          : 'bg-sky-50 border-sky-300 text-sky-800'
                      }`}
                    >
                      اضافه‌کاری دارد
                    </span>
                  )}
                  {empType.has_leave_entitlement && (
                    <span
                      className={`px-2.5 py-0.5 border rounded-sm text-[11px] font-bold ${
                        isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      حق مرخصی دارد
                    </span>
                  )}
                  {empType.has_severance_pay && (
                    <span
                      className={`px-2.5 py-0.5 border rounded-sm text-[11px] font-bold ${
                        isDark
                          ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      }`}
                    >
                      حق سنوات دارد
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`pt-3 border-t flex flex-wrap items-center justify-end gap-2 ${
                  isDark ? 'border-slate-400/15' : 'border-slate-900/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleEdit(empType)}
                  className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-slate-400/20'
                      : 'bg-white hover:bg-slate-100 text-brand-700 border-slate-900/15'
                  }`}
                >
                  <FaEdit />
                  <span>ویرایش</span>
                </button>

                {deleteConfirmId === empType.id ? (
                  <div
                    className={`flex items-center gap-1.5 p-1 border rounded-sm ${
                      isDark
                        ? 'bg-tactical-danger/10 border-tactical-danger/40'
                        : 'bg-red-50 border-red-300'
                    }`}
                  >
                    <span
                      className={`text-[11px] px-1.5 font-black ${
                        isDark ? 'text-tactical-danger' : 'text-red-700'
                      }`}
                    >
                      غیرفعال شود؟
                    </span>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleConfirmDelete(empType.id)}
                      className="px-2.5 py-1 bg-tactical-danger text-white text-[11px] font-black rounded-sm"
                    >
                      تأیید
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
                    onClick={() => setDeleteConfirmId(empType.id)}
                    className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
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
      )}
    </div>
  );
};

export default EmploymentTypesSettings;