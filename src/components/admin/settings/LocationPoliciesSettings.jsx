import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  createLocationPolicy,
  updateLocationPolicy,
  deleteLocationPolicy,
  seedDefaultLocationPolicies,
  resetDropdownUpdateStatus,
} from '../../../features/admin/dropdownsSlice';
import {
  FaMapMarkedAlt,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaCheckCircle,
  FaExclamationTriangle,
  FaChevronDown,
  FaMagic,
  FaShieldAlt,
  FaRoute,
  FaEnvelopeOpenText,
  FaBalanceScale,
  FaSatelliteDish,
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

const GEOFENCE_MODES = [
  { value: 'ASSIGNED_PROJECT', label: 'فقط محدوده پروژه ثبت‌شده در شیفت' },
  { value: 'ALL_ACTIVE_PROJECTS', label: 'تمام پروژه‌های فعال شرکت و دفتر مرکزی' },
  { value: 'SELECTED_PROJECTS', label: 'پروژه شیفت + پروژه‌های مجاز انتخابی' },
  { value: 'ROUTE_CORRIDOR', label: 'کریدور مسیر تخصیص‌داده‌شده' },
  { value: 'FREE_FIELD', label: 'میدانی آزاد (خروج از محدوده مجاز است)' },
  { value: 'EXEMPT', label: 'معاف از ارزیابی مکانی' },
];

const GEOFENCE_MODE_BADGES = {
  ASSIGNED_PROJECT: 'تک‌پروژه‌ای',
  ALL_ACTIVE_PROJECTS: 'چندپروژه‌ای / ستاد',
  SELECTED_PROJECTS: 'پروژه‌های منتخب',
  ROUTE_CORRIDOR: 'مسیرمحور',
  FREE_FIELD: 'میدانی آزاد',
  EXEMPT: 'معاف از ارزیابی',
};

const LocationPoliciesSettings = () => {
  const dispatch = useDispatch();
  const formRef = useRef(null);
  const errorAlertRef = useRef(null);

  const {
    locationPolicies = [],
    positions = [],
    skillLevels = [],
    taskTypes = [],
    projectsDropdown = [],
    updateStatus = {},
  } = useSelector((state) => state.admin.dropdowns || {});

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const isOwnDomain = updateStatus?.domain === 'locationPolicy';
  const isSubmitting = Boolean(isOwnDomain && updateStatus?.loading);
  const updateSuccess = Boolean(isOwnDomain && updateStatus?.success);
  const updateError = isOwnDomain ? updateStatus?.error : null;
  const actionType = isOwnDomain ? updateStatus?.actionType : null;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const initialFormState = {
    name: '',
    code: '',
    description: '',
    priority: 50,
    is_default_fallback: false,
    positions: [],
    skill_levels: [],
    target_projects: [],
    geofence_mode: 'ASSIGNED_PROJECT',
    allowed_projects: [],
    central_office_project: '',
    accuracy_buffer_meters: 35,
    use_dynamic_accuracy_buffer: true,
    max_accepted_accuracy_meters: 120,
    route_buffer_meters: 50,
    transit_grace_minutes: 45,
    min_valid_zone_percent: 80,
    max_single_outside_minutes: 30,
    max_total_outside_minutes: 60,
    max_gps_off_percent: 10,
    max_single_gps_off_minutes: 15,
    require_location_data: true,
    require_checkin_inside: true,
    require_checkout_inside: true,
    checkin_checkout_tolerance_meters: 100,
    min_daily_distance_km: '',
    max_daily_distance_km: '',
    max_distance_from_project_meters: '',
    max_stationary_minutes: '',
    max_allowed_speed_kmh: '',
    excuse_outgoing_letter_delivery: true,
    letter_delivery_grace_before_minutes: 15,
    letter_delivery_grace_after_minutes: 240,
    excuse_task_types: [],
    excuse_non_project_tasks: false,
    excuse_other_company_projects: true,
    excuse_central_office_for_requests: true,
    weight_zone: 40,
    weight_gps_integrity: 25,
    weight_checkin_out: 15,
    weight_continuity: 10,
    weight_mobility: 10,
    compliant_min_score: 85,
    warning_min_score: 60,
  };

  const [formData, setFormData] = useState(initialFormState);

  const totalWeights = useMemo(() => {
    return (
      (parseInt(normalizeDigits(formData.weight_zone), 10) || 0) +
      (parseInt(normalizeDigits(formData.weight_gps_integrity), 10) || 0) +
      (parseInt(normalizeDigits(formData.weight_checkin_out), 10) || 0) +
      (parseInt(normalizeDigits(formData.weight_continuity), 10) || 0) +
      (parseInt(normalizeDigits(formData.weight_mobility), 10) || 0)
    );
  }, [
    formData.weight_zone,
    formData.weight_gps_integrity,
    formData.weight_checkin_out,
    formData.weight_continuity,
    formData.weight_mobility,
  ]);

  useEffect(() => {
    if (updateSuccess) {
      const messages = {
        create: 'پالیسی ارزیابی مکانی جدید با موفقیت ثبت شد.',
        update: 'تغییرات پالیسی ارزیابی مکانی ذخیره شد.',
        delete: 'پالیسی ارزیابی مکانی غیرفعال شد.',
        seed: 'الگوهای پیشنهادی اولیه با موفقیت ساخته شدند.',
      };
      toast.success(messages[actionType] || 'عملیات با موفقیت انجام شد.', {
        id: 'location-policy-success',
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
      toast.error(updateError, { id: 'location-policy-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const toggleArrayItem = (field, id) => {
    setFormData((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : [];
      const exists = current.includes(id);
      return {
        ...prev,
        [field]: exists ? current.filter((item) => item !== id) : [...current, id],
      };
    });
  };

  const openCreateForm = () => {
    dispatch(resetDropdownUpdateStatus());
    setFormData(initialFormState);
    setEditingId(null);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleEdit = (policy) => {
    dispatch(resetDropdownUpdateStatus());
    setFormData({
      name: policy.name || '',
      code: policy.code || '',
      description: policy.description || '',
      priority: policy.priority ?? 50,
      is_default_fallback: Boolean(policy.is_default_fallback),
      positions: Array.isArray(policy.positions) ? policy.positions : [],
      skill_levels: Array.isArray(policy.skill_levels) ? policy.skill_levels : [],
      target_projects: Array.isArray(policy.target_projects) ? policy.target_projects : [],
      geofence_mode: policy.geofence_mode || 'ASSIGNED_PROJECT',
      allowed_projects: Array.isArray(policy.allowed_projects) ? policy.allowed_projects : [],
      central_office_project: policy.central_office_project ?? '',
      accuracy_buffer_meters: policy.accuracy_buffer_meters ?? 35,
      use_dynamic_accuracy_buffer: Boolean(policy.use_dynamic_accuracy_buffer),
      max_accepted_accuracy_meters: policy.max_accepted_accuracy_meters ?? 120,
      route_buffer_meters: policy.route_buffer_meters ?? 50,
      transit_grace_minutes: policy.transit_grace_minutes ?? 45,
      min_valid_zone_percent: policy.min_valid_zone_percent ?? 80,
      max_single_outside_minutes: policy.max_single_outside_minutes ?? 30,
      max_total_outside_minutes: policy.max_total_outside_minutes ?? 60,
      max_gps_off_percent: policy.max_gps_off_percent ?? 10,
      max_single_gps_off_minutes: policy.max_single_gps_off_minutes ?? 15,
      require_location_data: Boolean(policy.require_location_data),
      require_checkin_inside: Boolean(policy.require_checkin_inside),
      require_checkout_inside: Boolean(policy.require_checkout_inside),
      checkin_checkout_tolerance_meters: policy.checkin_checkout_tolerance_meters ?? 100,
      min_daily_distance_km: policy.min_daily_distance_km ?? '',
      max_daily_distance_km: policy.max_daily_distance_km ?? '',
      max_distance_from_project_meters: policy.max_distance_from_project_meters ?? '',
      max_stationary_minutes: policy.max_stationary_minutes ?? '',
      max_allowed_speed_kmh: policy.max_allowed_speed_kmh ?? '',
      excuse_outgoing_letter_delivery: Boolean(policy.excuse_outgoing_letter_delivery),
      letter_delivery_grace_before_minutes: policy.letter_delivery_grace_before_minutes ?? 15,
      letter_delivery_grace_after_minutes: policy.letter_delivery_grace_after_minutes ?? 240,
      excuse_task_types: Array.isArray(policy.excuse_task_types) ? policy.excuse_task_types : [],
      excuse_non_project_tasks: Boolean(policy.excuse_non_project_tasks),
      excuse_other_company_projects: Boolean(policy.excuse_other_company_projects),
      excuse_central_office_for_requests: Boolean(policy.excuse_central_office_for_requests),
      weight_zone: policy.weight_zone ?? 40,
      weight_gps_integrity: policy.weight_gps_integrity ?? 25,
      weight_checkin_out: policy.weight_checkin_out ?? 15,
      weight_continuity: policy.weight_continuity ?? 10,
      weight_mobility: policy.weight_mobility ?? 10,
      compliant_min_score: policy.compliant_min_score ?? 85,
      warning_min_score: policy.warning_min_score ?? 60,
    });
    setEditingId(policy.id);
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

  const toNullableFloat = (val) => {
    const cleaned = normalizeDigits(val).trim();
    if (cleaned === '') return null;
    const parsed = parseFloat(cleaned);
    return Number.isNaN(parsed) ? null : Math.max(0, parsed);
  };

  const toNullableInt = (val) => {
    const cleaned = normalizeDigits(val).trim();
    if (cleaned === '') return null;
    const parsed = parseInt(cleaned, 10);
    return Number.isNaN(parsed) ? null : Math.max(0, parsed);
  };

  const toInt = (val, fallback = 0) => {
    const parsed = parseInt(normalizeDigits(val), 10);
    return Number.isNaN(parsed) ? fallback : Math.max(0, parsed);
  };

  const toFloat = (val, fallback = 0) => {
    const parsed = parseFloat(normalizeDigits(val));
    return Number.isNaN(parsed) ? fallback : Math.max(0, parsed);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanCode = normalizeDigits(formData.code)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_-]/g, '');

    if (!formData.name.trim()) {
      toast.error('وارد کردن نام فارسی پالیسی الزامی است.');
      return;
    }
    if (!cleanCode) {
      toast.error('وارد کردن کد یکتای انگلیسی یا عددی الزامی است.');
      return;
    }
    if (totalWeights <= 0) {
      toast.error('مجموع اوزان امتیازدهی باید بزرگ‌تر از صفر باشد.');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      code: cleanCode,
      description: formData.description.trim(),
      priority: toInt(formData.priority, 50),
      is_default_fallback: Boolean(formData.is_default_fallback),
      positions: formData.positions,
      skill_levels: formData.skill_levels,
      target_projects: formData.target_projects,
      geofence_mode: formData.geofence_mode,
      allowed_projects: formData.allowed_projects,
      central_office_project: formData.central_office_project ? Number(formData.central_office_project) : null,
      accuracy_buffer_meters: toInt(formData.accuracy_buffer_meters, 35),
      use_dynamic_accuracy_buffer: Boolean(formData.use_dynamic_accuracy_buffer),
      max_accepted_accuracy_meters: toInt(formData.max_accepted_accuracy_meters, 120),
      route_buffer_meters: toInt(formData.route_buffer_meters, 50),
      transit_grace_minutes: toInt(formData.transit_grace_minutes, 45),
      min_valid_zone_percent: Math.min(100, toFloat(formData.min_valid_zone_percent, 80)),
      max_single_outside_minutes: toInt(formData.max_single_outside_minutes, 30),
      max_total_outside_minutes: toInt(formData.max_total_outside_minutes, 60),
      max_gps_off_percent: Math.min(100, toFloat(formData.max_gps_off_percent, 10)),
      max_single_gps_off_minutes: toInt(formData.max_single_gps_off_minutes, 15),
      require_location_data: Boolean(formData.require_location_data),
      require_checkin_inside: Boolean(formData.require_checkin_inside),
      require_checkout_inside: Boolean(formData.require_checkout_inside),
      checkin_checkout_tolerance_meters: toInt(formData.checkin_checkout_tolerance_meters, 100),
      min_daily_distance_km: toNullableFloat(formData.min_daily_distance_km),
      max_daily_distance_km: toNullableFloat(formData.max_daily_distance_km),
      max_distance_from_project_meters: toNullableInt(formData.max_distance_from_project_meters),
      max_stationary_minutes: toNullableInt(formData.max_stationary_minutes),
      max_allowed_speed_kmh: toNullableFloat(formData.max_allowed_speed_kmh),
      excuse_outgoing_letter_delivery: Boolean(formData.excuse_outgoing_letter_delivery),
      letter_delivery_grace_before_minutes: toInt(formData.letter_delivery_grace_before_minutes, 15),
      letter_delivery_grace_after_minutes: toInt(formData.letter_delivery_grace_after_minutes, 240),
      excuse_task_types: formData.excuse_task_types,
      excuse_non_project_tasks: Boolean(formData.excuse_non_project_tasks),
      excuse_other_company_projects: Boolean(formData.excuse_other_company_projects),
      excuse_central_office_for_requests: Boolean(formData.excuse_central_office_for_requests),
      weight_zone: toInt(formData.weight_zone, 40),
      weight_gps_integrity: toInt(formData.weight_gps_integrity, 25),
      weight_checkin_out: toInt(formData.weight_checkin_out, 15),
      weight_continuity: toInt(formData.weight_continuity, 10),
      weight_mobility: toInt(formData.weight_mobility, 10),
      compliant_min_score: Math.min(100, toInt(formData.compliant_min_score, 85)),
      warning_min_score: Math.min(100, toInt(formData.warning_min_score, 60)),
    };

    if (editingId) {
      dispatch(updateLocationPolicy({ id: editingId, data: payload }));
    } else {
      dispatch(createLocationPolicy(payload));
    }
  };

  const handleConfirmDelete = (id) => {
    dispatch(resetDropdownUpdateStatus());
    dispatch(deleteLocationPolicy(id));
  };

  const handleSeedDefaults = () => {
    dispatch(resetDropdownUpdateStatus());
    dispatch(seedDefaultLocationPolicies());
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

  const sectionHeaderClass = `pb-2 mb-4 border-b text-xs font-bold flex items-center justify-between ${
    isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
  }`;

  const renderChipMultiSelect = (items, selectedIds, field, getLabel) => (
    <div
      className={`p-3 border rounded-sm max-h-44 overflow-y-auto flex flex-wrap gap-2 ${
        isDark ? 'bg-tactical-canvas border-slate-400/20' : 'bg-white border-slate-900/15'
      }`}
    >
      {items.length === 0 ? (
        <span className="text-xs opacity-60">موردی ثبت نشده است</span>
      ) : (
        items.map((item) => {
          const active = selectedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleArrayItem(field, item.id)}
              className={`px-2.5 py-1 border rounded-sm text-xs font-bold transition-colors ${
                active
                  ? isDark
                    ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 text-white border-brand-800'
                  : isDark
                  ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                  : 'bg-tactical-lightCanvas text-slate-700 border-slate-900/15 hover:bg-slate-200/70'
              }`}
            >
              {getLabel(item)}
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div
        className={`pb-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/15'
        }`}
      >
        <div>
          <h2 className="text-base md:text-lg font-black flex items-center gap-2.5">
            <FaMapMarkedAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
            <span>قوانین و پالیسی‌های ارزیابی حضور مکانی</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            تعریف الگوی تردد، تلورانس محیط بسته، کنترل سلامت GPS و توجیه خودکار مأموریت‌ها بر اساس سمت و سطح مهارت ({formatPersianDigits(locationPolicies.length)} پالیسی فعال)
          </p>
        </div>

        {!showForm && (
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSeedDefaults}
              className={`min-h-[40px] px-3.5 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                isDark
                  ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-amber border-tactical-amber/40'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-400'
              }`}
            >
              <FaMagic />
              <span>ایجاد الگوهای پیشنهادی اولیه</span>
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                isDark
                  ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
              }`}
            >
              <FaPlus />
              <span>تعریف پالیسی مکانی جدید</span>
            </button>
          </div>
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
              {editingId ? 'ویرایش پالیسی ارزیابی مکانی' : 'ثبت پالیسی ارزیابی مکانی جدید'}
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

          <form id="location-policy-form" onSubmit={handleSubmit} className="p-5 md:p-6 space-y-7">
            <div>
              <div className={sectionHeaderClass}>
                <span>۰۱ | هویت پالیسی و دامنه شمول پرسنل</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>اولویت و نگاشت</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                <div className="md:col-span-2">
                  <label htmlFor="lp_name" className={labelClass}>
                    عنوان پالیسی <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="lp_name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="مثال: نگهبانی پست ثابت / نیروهای فنی چندپروژه‌ای"
                    required
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="lp_code" className={labelClass}>
                    کد سیستمی یکتا <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="lp_code"
                    type="text"
                    dir="ltr"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="security_guard_fixed"
                    required
                    disabled={Boolean(editingId)}
                    className={`${inputBaseClass} text-left disabled:opacity-55`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_priority" className={labelClass}>
                    اولویت اعمال (عدد بالاتر = مقدم‌تر)
                  </label>
                  <input
                    id="lp_priority"
                    type="number"
                    min="1"
                    max="999"
                    dir="ltr"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div className="md:col-span-3">
                  <label htmlFor="lp_description" className={labelClass}>
                    شرح کاربرد پالیسی
                  </label>
                  <input
                    id="lp_description"
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="توضیح کوتاه درباره نحوه قضاوت سیستم برای مشمولین این قانون..."
                    className={inputBaseClass}
                  />
                </div>

                <div className="flex items-end">
                  <label
                    className={`w-full min-h-[42px] flex items-center gap-2.5 px-3.5 py-2 border rounded-sm cursor-pointer ${
                      formData.is_default_fallback
                        ? isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/50 text-tactical-amber'
                          : 'bg-amber-50 border-amber-400 text-amber-900'
                        : isDark
                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                        : 'bg-white border-slate-900/15 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(formData.is_default_fallback)}
                      onChange={(e) =>
                        setFormData({ ...formData, is_default_fallback: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500"
                    />
                    <span className="text-xs font-black">قانون پیش‌فرض (Fallback)</span>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>
                    سمت‌های سازمانی مشمول ({formatPersianDigits(formData.positions.length)} انتخاب)
                  </label>
                  {renderChipMultiSelect(positions, formData.positions, 'positions', (p) => p.title)}
                </div>

                <div>
                  <label className={labelClass}>
                    سطوح مهارت مشمول ({formatPersianDigits(formData.skill_levels.length)} انتخاب)
                  </label>
                  {renderChipMultiSelect(
                    skillLevels,
                    formData.skill_levels,
                    'skill_levels',
                    (s) => `سطح ${formatPersianDigits(s.level_number)}: ${s.title}`
                  )}
                </div>

                <div>
                  <label className={labelClass}>
                    محدود به پروژه‌های خاص (اختیاری - {formatPersianDigits(formData.target_projects.length)})
                  </label>
                  {renderChipMultiSelect(
                    projectsDropdown,
                    formData.target_projects,
                    'target_projects',
                    (p) => p.name
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className={sectionHeaderClass}>
                <span>۰۲ | الگوی محدوده جغرافیایی و تلورانس محیط بسته</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>Geofence & Indoor</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="lp_geofence_mode" className={labelClass}>
                    الگوی محدوده مجاز
                  </label>
                  <div className="relative">
                    <select
                      id="lp_geofence_mode"
                      value={formData.geofence_mode}
                      onChange={(e) => setFormData({ ...formData, geofence_mode: e.target.value })}
                      className={selectBaseClass}
                    >
                      {GEOFENCE_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="lp_central_office" className={labelClass}>
                    پروژه دفتر مرکزی (برای تشخیص مراجعه اداری)
                  </label>
                  <div className="relative">
                    <select
                      id="lp_central_office"
                      value={formData.central_office_project}
                      onChange={(e) =>
                        setFormData({ ...formData, central_office_project: e.target.value })
                      }
                      className={selectBaseClass}
                    >
                      <option value="">-- انتخاب پروژه دفتر مرکزی --</option>
                      {projectsDropdown.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="lp_transit_grace" className={labelClass}>
                    فرجه تردد بین دو پروژه (دقیقه)
                  </label>
                  <input
                    id="lp_transit_grace"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.transit_grace_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, transit_grace_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_acc_buffer" className={labelClass}>
                    بافر تلورانس محیط بسته (متر)
                  </label>
                  <input
                    id="lp_acc_buffer"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.accuracy_buffer_meters}
                    onChange={(e) =>
                      setFormData({ ...formData, accuracy_buffer_meters: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_acc" className={labelClass}>
                    حداکثر خطای GPS قابل قبول (متر)
                  </label>
                  <input
                    id="lp_max_acc"
                    type="number"
                    min="10"
                    dir="ltr"
                    value={formData.max_accepted_accuracy_meters}
                    onChange={(e) =>
                      setFormData({ ...formData, max_accepted_accuracy_meters: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_route_buffer" className={labelClass}>
                    حاشیه مجاز اطراف مسیر (متر)
                  </label>
                  <input
                    id="lp_route_buffer"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.route_buffer_meters}
                    onChange={(e) =>
                      setFormData({ ...formData, route_buffer_meters: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                {formData.geofence_mode === 'SELECTED_PROJECTS' && (
                  <div className="md:col-span-3">
                    <label className={labelClass}>
                      پروژه‌های مجاز اضافی ({formatPersianDigits(formData.allowed_projects.length)} انتخاب)
                    </label>
                    {renderChipMultiSelect(
                      projectsDropdown,
                      formData.allowed_projects,
                      'allowed_projects',
                      (p) => p.name
                    )}
                  </div>
                )}

                <div className="md:col-span-3">
                  <label
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 border rounded-sm cursor-pointer ${
                      formData.use_dynamic_accuracy_buffer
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
                      checked={Boolean(formData.use_dynamic_accuracy_buffer)}
                      onChange={(e) =>
                        setFormData({ ...formData, use_dynamic_accuracy_buffer: e.target.checked })
                      }
                      className="w-4 h-4 accent-cyan-500"
                    />
                    <span className="text-xs font-bold">
                      اعمال بافر پویا بر اساس دقت لحظه‌ای GPS نقطه (تا سقف بافر محیط بسته)
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <div className={sectionHeaderClass}>
                <span>۰۳ | آستانه‌های حضور، سلامت GPS و ورود/خروج</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>Thresholds & Integrity</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="lp_min_zone" className={labelClass}>
                    حداقل درصد حضور در محدوده مجاز
                  </label>
                  <input
                    id="lp_min_zone"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    dir="ltr"
                    value={formData.min_valid_zone_percent}
                    onChange={(e) =>
                      setFormData({ ...formData, min_valid_zone_percent: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_single_out" className={labelClass}>
                    حداکثر خروج پیوسته مجاز (دقیقه)
                  </label>
                  <input
                    id="lp_max_single_out"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.max_single_outside_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, max_single_outside_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_total_out" className={labelClass}>
                    حداکثر مجموع خروج روزانه (دقیقه)
                  </label>
                  <input
                    id="lp_max_total_out"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.max_total_outside_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, max_total_outside_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_gps_pct" className={labelClass}>
                    حداکثر درصد خاموشی مجاز GPS
                  </label>
                  <input
                    id="lp_max_gps_pct"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    dir="ltr"
                    value={formData.max_gps_off_percent}
                    onChange={(e) =>
                      setFormData({ ...formData, max_gps_off_percent: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_gps_min" className={labelClass}>
                    حداکثر قطع پیوسته مجاز GPS (دقیقه)
                  </label>
                  <input
                    id="lp_max_gps_min"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.max_single_gps_off_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, max_single_gps_off_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_clock_tol" className={labelClass}>
                    تلورانس فاصله ثبت ورود/خروج (متر)
                  </label>
                  <input
                    id="lp_clock_tol"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={formData.checkin_checkout_tolerance_meters}
                    onChange={(e) =>
                      setFormData({ ...formData, checkin_checkout_tolerance_meters: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    { key: 'require_checkin_inside', label: 'الزام ثبت ورود داخل محدوده' },
                    { key: 'require_checkout_inside', label: 'الزام ثبت خروج داخل محدوده' },
                    { key: 'require_location_data', label: 'الزام وجود دیتای مکانی در شیفت' },
                  ].map((item) => {
                    const checked = Boolean(formData[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-center gap-2.5 p-3 border rounded-sm cursor-pointer ${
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
                          className="w-4 h-4 accent-cyan-500"
                        />
                        <span className="text-xs font-bold">{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <div className={sectionHeaderClass}>
                <span>۰۴ | قوانین فیزیک حرکت، گشت‌زنی و ناوگان (اختیاری - خالی = بدون محدودیت)</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>Mobility & Patrol</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label htmlFor="lp_min_km" className={labelClass}>
                    حداقل پیمایش روزانه (km)
                  </label>
                  <input
                    id="lp_min_km"
                    type="number"
                    step="0.1"
                    min="0"
                    dir="ltr"
                    placeholder="مثال: 2.0"
                    value={formData.min_daily_distance_km}
                    onChange={(e) =>
                      setFormData({ ...formData, min_daily_distance_km: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_km" className={labelClass}>
                    حداکثر پیمایش روزانه (km)
                  </label>
                  <input
                    id="lp_max_km"
                    type="number"
                    step="0.1"
                    min="0"
                    dir="ltr"
                    placeholder="مثال: 1.5"
                    value={formData.max_daily_distance_km}
                    onChange={(e) =>
                      setFormData({ ...formData, max_daily_distance_km: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_radius" className={labelClass}>
                    حداکثر شعاع دوری از پروژه (متر)
                  </label>
                  <input
                    id="lp_max_radius"
                    type="number"
                    min="0"
                    dir="ltr"
                    placeholder="مثال: 500"
                    value={formData.max_distance_from_project_meters}
                    onChange={(e) =>
                      setFormData({ ...formData, max_distance_from_project_meters: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_stop" className={labelClass}>
                    حداکثر توقف مطلق (دقیقه)
                  </label>
                  <input
                    id="lp_max_stop"
                    type="number"
                    min="0"
                    dir="ltr"
                    placeholder="مثال: 90"
                    value={formData.max_stationary_minutes}
                    onChange={(e) =>
                      setFormData({ ...formData, max_stationary_minutes: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="lp_max_speed" className={labelClass}>
                    سقف سرعت مجاز (km/h)
                  </label>
                  <input
                    id="lp_max_speed"
                    type="number"
                    step="1"
                    min="0"
                    dir="ltr"
                    placeholder="مثال: 110"
                    value={formData.max_allowed_speed_kmh}
                    onChange={(e) =>
                      setFormData({ ...formData, max_allowed_speed_kmh: e.target.value })
                    }
                    className={`${inputBaseClass} text-left`}
                  />
                </div>
              </div>
            </div>

            <div>
              <div className={sectionHeaderClass}>
                <span>۰۵ | موتور توجیه خودکار خروج و وزن‌دهی امتیاز نهایی</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>Auto-Excuse & Scoring</span>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    { key: 'excuse_outgoing_letter_delivery', label: 'توجیه خودکار با تحویل نامه صادره' },
                    { key: 'excuse_other_company_projects', label: 'تفکیک حضور در سایر پروژه‌ها' },
                    { key: 'excuse_central_office_for_requests', label: 'توجیه دفتر مرکزی (امضای درخواست)' },
                    { key: 'excuse_non_project_tasks', label: 'توجیه با مأموریت‌های غیرپروژه‌ای' },
                  ].map((item) => {
                    const checked = Boolean(formData[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-center gap-2.5 p-3 border rounded-sm cursor-pointer ${
                          checked
                            ? isDark
                              ? 'bg-tactical-emerald/10 border-tactical-emerald/40 text-slate-100'
                              : 'bg-emerald-50 border-emerald-400 text-slate-900'
                            : isDark
                            ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                            : 'bg-white border-slate-900/15 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setFormData({ ...formData, [item.key]: e.target.checked })}
                          className="w-4 h-4 accent-emerald-500"
                        />
                        <span className="text-xs font-bold">{item.label}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="lp_letter_before" className={labelClass}>
                      حاشیه زمانی قبل از ارجاع نامه (دقیقه)
                    </label>
                    <input
                      id="lp_letter_before"
                      type="number"
                      min="0"
                      dir="ltr"
                      value={formData.letter_delivery_grace_before_minutes}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          letter_delivery_grace_before_minutes: e.target.value,
                        })
                      }
                      className={`${inputBaseClass} text-left`}
                    />
                  </div>

                  <div>
                    <label htmlFor="lp_letter_after" className={labelClass}>
                      حاشیه زمانی پس از ارجاع نامه (دقیقه)
                    </label>
                    <input
                      id="lp_letter_after"
                      type="number"
                      min="0"
                      dir="ltr"
                      value={formData.letter_delivery_grace_after_minutes}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          letter_delivery_grace_after_minutes: e.target.value,
                        })
                      }
                      className={`${inputBaseClass} text-left`}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      انواع مأموریت توجیه‌کننده خروج ({formatPersianDigits(formData.excuse_task_types.length)} انتخاب)
                    </label>
                    {renderChipMultiSelect(
                      taskTypes,
                      formData.excuse_task_types,
                      'excuse_task_types',
                      (t) => t.label
                    )}
                  </div>
                </div>

                <div
                  className={`p-4 border space-y-4 ${
                    isDark ? 'bg-tactical-canvas/70 border-slate-400/15' : 'bg-white border-slate-900/15'
                  }`}
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black">اوزان امتیازدهی و حد نصاب وضعیت‌ها</span>
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 border rounded-sm ${
                        totalWeights === 100
                          ? isDark
                            ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                            : 'bg-emerald-50 border-emerald-400 text-emerald-800'
                          : isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                          : 'bg-amber-50 border-amber-400 text-amber-800'
                      }`}
                    >
                      مجموع اوزان: {formatPersianDigits(totalWeights)}٪
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {[
                      { key: 'weight_zone', label: 'وزن محدوده' },
                      { key: 'weight_gps_integrity', label: 'وزن GPS' },
                      { key: 'weight_checkin_out', label: 'وزن ورود/خروج' },
                      { key: 'weight_continuity', label: 'وزن پیوستگی' },
                      { key: 'weight_mobility', label: 'وزن حرکت' },
                      { key: 'compliant_min_score', label: 'حد سبز (منطبق)' },
                      { key: 'warning_min_score', label: 'حد زرد (بررسی)' },
                    ].map((w) => (
                      <div key={w.key}>
                        <label htmlFor={`lp_${w.key}`} className={labelClass}>
                          {w.label}
                        </label>
                        <input
                          id={`lp_${w.key}`}
                          type="number"
                          min="0"
                          max="100"
                          dir="ltr"
                          value={formData[w.key]}
                          onChange={(e) => setFormData({ ...formData, [w.key]: e.target.value })}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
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
                    ? 'تأیید و اعمال تغییرات پالیسی در محاسبات تایم‌شیت'
                    : 'تأیید و ثبت پالیسی ارزیابی مکانی'}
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
                form="location-policy-form"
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
                    : 'ثبت پالیسی'}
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
          <span>فهرست پالیسی‌های ارزیابی مکانی به‌روزرسانی شد.</span>
        </div>
      )}

      {locationPolicies.length === 0 ? (
        <div
          className={`p-10 border border-dashed text-center space-y-3 ${
            isDark
              ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
              : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
          }`}
        >
          <FaMapMarkedAlt className="text-3xl mx-auto opacity-50" />
          <p className="text-sm font-black">هیچ پالیسی ارزیابی مکانی تعریف نشده است</p>
          <p className="text-xs opacity-80">
            می‌توانید با دکمه «ایجاد الگوهای پیشنهادی اولیه» پالیسی‌های استاندارد را بسازید و سپس سفارشی کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {locationPolicies.map((policy) => (
            <article
              key={policy.id}
              className={`p-5 border-r-4 border rounded-sm flex flex-col justify-between gap-4 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-cyan'
                  : 'bg-tactical-lightCanvas border-slate-900/15 border-r-brand-700'
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black truncate">{policy.name}</h3>
                      {policy.is_default_fallback && (
                        <span
                          className={`px-2 py-0.5 border rounded-sm text-[10px] font-black ${
                            isDark
                              ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                              : 'bg-amber-50 border-amber-400 text-amber-800'
                          }`}
                        >
                          پیش‌فرض سامانه
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-bold block mt-0.5 ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      کد: {policy.code} | اولویت: {formatPersianDigits(policy.priority)}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-1 border rounded-sm text-[11px] font-black shrink-0 ${
                      isDark
                        ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                        : 'bg-brand-50 border-brand-600/40 text-brand-700'
                    }`}
                  >
                    {GEOFENCE_MODE_BADGES[policy.geofence_mode] || policy.geofence_mode}
                  </span>
                </div>

                {policy.description && (
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {policy.description}
                  </p>
                )}

                <div
                  className={`grid grid-cols-4 gap-2 p-3 border text-center text-xs ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/15'
                      : 'bg-white border-slate-900/10'
                  }`}
                >
                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      حداقل حضور
                    </span>
                    <strong className="font-black">
                      {formatPersianDigits(policy.min_valid_zone_percent)}٪
                    </strong>
                  </div>

                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      سقف خروج پیوسته
                    </span>
                    <strong className="font-black">
                      {formatPersianDigits(policy.max_single_outside_minutes)} د
                    </strong>
                  </div>

                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      سقف خاموشی GPS
                    </span>
                    <strong className="font-black">
                      {formatPersianDigits(policy.max_gps_off_percent)}٪
                    </strong>
                  </div>

                  <div>
                    <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      بافر محیط بسته
                    </span>
                    <strong className="font-black">
                      {formatPersianDigits(policy.accuracy_buffer_meters)} م
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {policy.excuse_outgoing_letter_delivery && (
                    <span
                      className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      }`}
                    >
                      <FaEnvelopeOpenText />
                      <span>پیک دبیرخانه</span>
                    </span>
                  )}
                  {policy.excuse_other_company_projects && (
                    <span
                      className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                          : 'bg-sky-50 border-sky-300 text-sky-800'
                      }`}
                    >
                      <FaRoute />
                      <span>سایر پروژه‌ها</span>
                    </span>
                  )}
                  {(policy.min_daily_distance_km || policy.max_daily_distance_km) && (
                    <span
                      className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      <FaSatelliteDish />
                      <span>کنترل پیمایش</span>
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    <FaBalanceScale />
                    <span>
                      حد سبز {formatPersianDigits(policy.compliant_min_score)} / زرد {formatPersianDigits(policy.warning_min_score)}
                    </span>
                  </span>
                </div>

                {Array.isArray(policy.positions_details) && policy.positions_details.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {policy.positions_details.map((pos) => (
                      <span
                        key={pos.id}
                        className={`px-2 py-0.5 border rounded-sm text-[10px] font-bold ${
                          isDark
                            ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                            : 'bg-white border-slate-900/15 text-slate-700'
                        }`}
                      >
                        {pos.title}
                      </span>
                    ))}
                  </div>
                )}

                {Array.isArray(policy.skill_levels_details) && policy.skill_levels_details.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {policy.skill_levels_details.map((sl) => (
                      <span
                        key={sl.id}
                        className={`px-2 py-0.5 border rounded-sm text-[10px] font-bold ${
                          isDark
                            ? 'bg-tactical-amber/10 border-tactical-amber/30 text-tactical-amber'
                            : 'bg-amber-50 border-amber-300 text-amber-800'
                        }`}
                      >
                        سطح {formatPersianDigits(sl.level_number)}: {sl.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div
                className={`pt-3 border-t flex flex-wrap items-center justify-end gap-2 ${
                  isDark ? 'border-slate-400/15' : 'border-slate-900/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleEdit(policy)}
                  className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-slate-400/20'
                      : 'bg-white hover:bg-slate-100 text-brand-700 border-slate-900/15'
                  }`}
                >
                  <FaEdit />
                  <span>ویرایش</span>
                </button>

                {deleteConfirmId === policy.id ? (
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
                      onClick={() => handleConfirmDelete(policy.id)}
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
                    onClick={() => setDeleteConfirmId(policy.id)}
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

export default LocationPoliciesSettings;