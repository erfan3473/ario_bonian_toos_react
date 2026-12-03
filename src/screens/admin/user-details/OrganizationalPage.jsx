import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { fetchUserDetail, updateEmployee, resetUpdateStatus } from '../../../features/admin/usersSlice';
import { fetchPositions, fetchSkillLevels } from '../../../features/admin/dropdownsSlice';
import JalaliDatePicker from '../../../components/JalaliDatePicker';
import { formatJalaliDate } from '../../../utils/dateUtils';
import {
  FaUserTie,
  FaArrowRight,
  FaIdCard,
  FaHome,
  FaGraduationCap,
  FaBuilding,
  FaSave,
  FaCheckCircle,
  FaExclamationTriangle,
  FaChevronDown,
} from 'react-icons/fa';

const OrganizationalPage = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const errorAlertRef = useRef(null);

  const selectedUser = useSelector((state) => state.admin.users.selectedUser);
  const loading = useSelector((state) => state.admin.users.loading);
  const updateStatus = useSelector((state) => state.admin.users.updateStatus);

  const positions = useSelector((state) => state.admin.dropdowns?.positions || []);
  const skillLevels = useSelector((state) => state.admin.dropdowns?.skillLevels || []);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const userLoading = typeof loading === 'object' ? loading?.userDetail : loading;
  const isUpdating = updateStatus?.loading || false;
  const updateSuccess = updateStatus?.success || false;
  const updateError = updateStatus?.error || null;

  const employee = selectedUser?.employee_details;

  const [formData, setFormData] = useState({
    code_meli: '',
    father_name: '',
    birth_date: '',
    birth_place: '',
    issuance_place: '',
    insurance_code: '',
    marital_status: '',
    children_count: 0,
    military_status: '',
    education_level: '',
    education_field: '',
    experience_inside_years: 0,
    experience_inside_months: 0,
    experience_outside_years: 0,
    experience_outside_months: 0,
    is_veteran: false,
    position_id: '',
    skill_level_id: '',
  });

  const [isFormInitialized, setIsFormInitialized] = useState(false);

  const sortedSkillLevels = useMemo(() => {
    return [...(skillLevels || [])].sort((a, b) => a.level_number - b.level_number);
  }, [skillLevels]);

  const formatPersianDigits = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
  };

  useEffect(() => {
    setIsFormInitialized(false);
    dispatch(resetUpdateStatus());
  }, [userId, dispatch]);

  useEffect(() => {
    if (!selectedUser || selectedUser.id !== parseInt(userId, 10)) {
      dispatch(fetchUserDetail(userId));
    }
  }, [dispatch, userId, selectedUser]);

  useEffect(() => {
    if (positions.length === 0) {
      dispatch(fetchPositions());
    }
    if (skillLevels.length === 0) {
      dispatch(fetchSkillLevels());
    }
  }, [dispatch]);

  useEffect(() => {
    if (selectedUser && selectedUser.id === parseInt(userId, 10) && employee && !isFormInitialized) {
      setFormData({
        code_meli: employee.code_meli || '',
        father_name: employee.father_name || '',
        birth_date: employee.birth_date || '',
        birth_place: employee.birth_place || '',
        issuance_place: employee.issuance_place || '',
        insurance_code: employee.insurance_code || '',
        marital_status: employee.marital_status || '',
        children_count: employee.children_count ?? 0,
        military_status: employee.military_status || '',
        education_level: employee.education_level || '',
        education_field: employee.education_field || '',
        experience_inside_years: employee.experience_inside_years ?? 0,
        experience_inside_months: employee.experience_inside_months ?? 0,
        experience_outside_years: employee.experience_outside_years ?? 0,
        experience_outside_months: employee.experience_outside_months ?? 0,
        is_veteran: Boolean(employee.is_veteran),
        position_id: employee.position?.id ? String(employee.position.id) : '',
        skill_level_id: employee.skill_level?.id ? String(employee.skill_level.id) : '',
      });
      setIsFormInitialized(true);
    }
  }, [selectedUser, userId, employee, isFormInitialized]);

  useEffect(() => {
    if (updateSuccess) {
      toast.success('تغییرات اطلاعات سازمانی و پرسنلی با موفقیت ثبت و ذخیره شد.', {
        id: 'org-info-update-success',
        duration: 4000,
      });
    }
  }, [updateSuccess]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, {
        id: 'org-info-update-error',
        duration: 5000,
      });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (updateSuccess || updateError) {
      dispatch(resetUpdateStatus());
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!employee?.id) {
      toast.error('پرونده کارمندی برای این کاربر یافت نشد.');
      return;
    }

    const payload = {
      ...formData,
      skill_level_id: formData.skill_level_id ? Number(formData.skill_level_id) : null,
      position_id: formData.position_id ? Number(formData.position_id) : null,
      children_count: Math.max(0, Number(formData.children_count) || 0),
      experience_inside_years: Math.max(0, Number(formData.experience_inside_years) || 0),
      experience_inside_months: Math.min(11, Math.max(0, Number(formData.experience_inside_months) || 0)),
      experience_outside_years: Math.max(0, Number(formData.experience_outside_years) || 0),
      experience_outside_months: Math.min(11, Math.max(0, Number(formData.experience_outside_months) || 0)),
      birth_date: formData.birth_date || null,
    };

    dispatch(updateEmployee({ employeeId: employee.id, data: payload }));
  };

  if (userLoading) {
    return (
      <div
        dir="rtl"
        className={`min-h-[75vh] flex items-center justify-center p-4 ${
          isDark ? 'bg-tactical-canvas tactical-grid-dark' : 'bg-tactical-lightCanvas tactical-grid-light'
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
            در حال فراخوانی پرونده سازمانی و پرسنلی...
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
          isDark ? 'bg-tactical-canvas tactical-grid-dark' : 'bg-tactical-lightCanvas tactical-grid-light'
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

  const selectedPositionObj = positions.find((p) => String(p.id) === String(formData.position_id));

  return (
    <div
      dir="rtl"
      className={`min-h-screen pt-6 pb-24 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto space-y-4">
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
                employee?.id
                  ? isDark
                    ? 'bg-tactical-emerald'
                    : 'bg-emerald-600'
                  : isDark
                  ? 'bg-tactical-danger'
                  : 'bg-red-600'
              }`}
            />
            <span className="font-bold">واحد مدیریت منابع انسانی و جایگاه سازمانی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>کد پرسنلی: {employee?.id ? formatPersianDigits(employee.id) : 'ثبت نشده'}</span>
            <span className="opacity-35">|</span>
            <span>
              سمت سازمانی:{' '}
              <strong className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>
                {selectedPositionObj?.title || employee?.position?.title || 'تعیین نشده'}
              </strong>
            </span>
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
              اطلاعات سازمانی و پرسنلی
            </li>
          </ol>

          <button
            type="button"
            onClick={() => navigate(`/admin/users/${userId}`)}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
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
                <FaUserTie className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">
                  فرم اطلاعات سازمانی و پرسنلی
                </h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  مدیریت مشخصات سجلی، سوابق خدمتی، مدارک تحصیلی و جایگاه سازمانی
                </p>
              </div>
            </div>

            <div
              className={`px-3 py-1.5 border text-xs font-bold self-start sm:self-center ${
                isDark
                  ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                  : 'bg-white border-slate-900/15 text-slate-700'
              }`}
            >
              شماره پرونده: {formatPersianDigits(selectedUser.id)}
            </div>
          </div>

          <form id="organizational-info-form" onSubmit={handleSubmit} className="p-6 md:p-8 space-y-8">
            {!employee?.id && (
              <div
                role="alert"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center gap-3 ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <FaExclamationTriangle className="text-base shrink-0" />
                <span>پرونده کارمندی برای این حساب کاربری ثبت نشده است و امکان ویرایش اطلاعات سازمانی وجود ندارد.</span>
              </div>
            )}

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

            <div>
              <div
                className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaIdCard className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>۰۱ | مشخصات سجلی و هویتی</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>اطلاعات شناسنامه‌ای</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="code_meli" className={labelClass}>
                    کد ملی <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="code_meli"
                    type="text"
                    name="code_meli"
                    dir="ltr"
                    value={formData.code_meli}
                    onChange={handleChange}
                    required
                    maxLength={10}
                    pattern="[0-9]{10}"
                    placeholder="0123456789"
                    className={`${inputBaseClass} text-left tracking-widest`}
                  />
                  <p className={`text-[11px] mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    الگوی صحیح: ۱۰ رقم بدون خط تیره
                  </p>
                </div>

                <div>
                  <label htmlFor="father_name" className={labelClass}>
                    نام پدر <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="father_name"
                    type="text"
                    name="father_name"
                    value={formData.father_name}
                    onChange={handleChange}
                    required
                    placeholder="نام پدر را وارد کنید"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="insurance_code" className={labelClass}>
                    شماره بیمه <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="insurance_code"
                    type="text"
                    name="insurance_code"
                    dir="ltr"
                    value={formData.insurance_code}
                    onChange={handleChange}
                    required
                    placeholder="شماره بیمه تأمین اجتماعی"
                    className={`${inputBaseClass} text-left tracking-wider`}
                  />
                </div>

                <div>
                  <label className={labelClass}>تاریخ تولد</label>
                  <div
                    className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                        : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700'
                    }`}
                  >
                    <JalaliDatePicker
                      name="birth_date"
                      value={formData.birth_date}
                      onChange={handleChange}
                      label=""
                    />
                  </div>
                  {formData.birth_date && (
                    <p className={`text-[11px] mt-1.5 font-bold ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                      تاریخ ثبت‌شده: {formatPersianDigits(formatJalaliDate(formData.birth_date))}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="birth_place" className={labelClass}>
                    محل تولد
                  </label>
                  <input
                    id="birth_place"
                    type="text"
                    name="birth_place"
                    value={formData.birth_place}
                    onChange={handleChange}
                    placeholder="شهر محل تولد"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="issuance_place" className={labelClass}>
                    محل صدور شناسنامه
                  </label>
                  <input
                    id="issuance_place"
                    type="text"
                    name="issuance_place"
                    value={formData.issuance_place}
                    onChange={handleChange}
                    placeholder="شهر محل صدور"
                    className={inputBaseClass}
                  />
                </div>
              </div>
            </div>

            <div>
              <div
                className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaHome className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'} />
                  <span>۰۲ | وضعیت تأهل، نظام وظیفه و ایثارگری</span>
                </span>
                <span className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>اطلاعات فردی</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label htmlFor="marital_status" className={labelClass}>
                    وضعیت تأهل
                  </label>
                  <div className="relative">
                    <select
                      id="marital_status"
                      name="marital_status"
                      value={formData.marital_status}
                      onChange={handleChange}
                      className={selectBaseClass}
                    >
                      <option value="">انتخاب وضعیت تأهل</option>
                      <option value="SINGLE">مجرد</option>
                      <option value="MARRIED">متأهل</option>
                      <option value="OTHER">سایر</option>
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="children_count" className={labelClass}>
                    تعداد اولاد
                  </label>
                  <input
                    id="children_count"
                    type="number"
                    min="0"
                    name="children_count"
                    dir="ltr"
                    value={formData.children_count}
                    onChange={handleChange}
                    className={`${inputBaseClass} text-left`}
                  />
                </div>

                <div>
                  <label htmlFor="military_status" className={labelClass}>
                    وضعیت نظام وظیفه
                  </label>
                  <div className="relative">
                    <select
                      id="military_status"
                      name="military_status"
                      value={formData.military_status}
                      onChange={handleChange}
                      className={selectBaseClass}
                    >
                      <option value="">انتخاب وضعیت سربازی</option>
                      <option value="DONE">پایان خدمت</option>
                      <option value="EXEMPT">معاف</option>
                      <option value="SERVING">در حال خدمت</option>
                      <option value="NOT_APPLICABLE">مشمول نیست</option>
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div className="md:col-span-3">
                  <label
                    className={`flex items-center gap-3.5 p-3.5 border rounded-sm cursor-pointer transition-colors ${
                      formData.is_veteran
                        ? isDark
                          ? 'bg-tactical-emerald/10 border-tactical-emerald/40'
                          : 'bg-emerald-50 border-emerald-400'
                        : isDark
                        ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/20'
                        : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="is_veteran"
                      checked={formData.is_veteran}
                      onChange={handleChange}
                      className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
                    />
                    <div>
                      <span className="font-black text-sm block">دارای وضعیت ایثارگری</span>
                      <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        ثبت سابقه ایثارگری جهت اعمال امتیازات قانونی در احکام و طرح طبقه‌بندی مشاغل
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <div
                className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaGraduationCap className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>۰۳ | تحصیلات و سوابق خدمتی</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>سوابق و مدارک</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="education_level" className={labelClass}>
                    آخرین مدرک تحصیلی
                  </label>
                  <div className="relative">
                    <select
                      id="education_level"
                      name="education_level"
                      value={formData.education_level}
                      onChange={handleChange}
                      className={selectBaseClass}
                    >
                      <option value="">انتخاب مقطع تحصیلی</option>
                      <option value="ELEMENTARY">پایان ابتدایی</option>
                      <option value="MIDDLE">پایان راهنمایی</option>
                      <option value="DIPLOMA">دیپلم</option>
                      <option value="ASSOCIATE">فوق‌دیپلم</option>
                      <option value="BACHELOR">لیسانس</option>
                      <option value="MASTER">فوق‌لیسانس</option>
                      <option value="PHD">دکتری</option>
                      <option value="OTHER">سایر</option>
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="education_field" className={labelClass}>
                    رشته تحصیلی
                  </label>
                  <input
                    id="education_field"
                    type="text"
                    name="education_field"
                    value={formData.education_field}
                    onChange={handleChange}
                    placeholder="عنوان رشته تحصیلی"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>سابقه کار داخل سازمان (طرح تطبیق)</label>
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                      }`}
                    >
                      <input
                        type="number"
                        min="0"
                        name="experience_inside_years"
                        dir="ltr"
                        aria-label="سابقه داخل سازمان به سال"
                        value={formData.experience_inside_years}
                        onChange={handleChange}
                        className="w-full min-h-[42px] bg-transparent px-3 text-sm text-center outline-none"
                      />
                      <span
                        className={`flex items-center px-3.5 text-xs font-bold border-r shrink-0 ${
                          isDark
                            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20'
                            : 'bg-tactical-lightElevated text-slate-700 border-slate-900/15'
                        }`}
                      >
                        سال
                      </span>
                    </div>

                    <div
                      className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                      }`}
                    >
                      <input
                        type="number"
                        min="0"
                        max="11"
                        name="experience_inside_months"
                        dir="ltr"
                        aria-label="سابقه داخل سازمان به ماه"
                        value={formData.experience_inside_months}
                        onChange={handleChange}
                        className="w-full min-h-[42px] bg-transparent px-3 text-sm text-center outline-none"
                      />
                      <span
                        className={`flex items-center px-3.5 text-xs font-bold border-r shrink-0 ${
                          isDark
                            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20'
                            : 'bg-tactical-lightElevated text-slate-700 border-slate-900/15'
                        }`}
                      >
                        ماه
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>سابقه کار خارج از سازمان</label>
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                      }`}
                    >
                      <input
                        type="number"
                        min="0"
                        name="experience_outside_years"
                        dir="ltr"
                        aria-label="سابقه خارج سازمان به سال"
                        value={formData.experience_outside_years}
                        onChange={handleChange}
                        className="w-full min-h-[42px] bg-transparent px-3 text-sm text-center outline-none"
                      />
                      <span
                        className={`flex items-center px-3.5 text-xs font-bold border-r shrink-0 ${
                          isDark
                            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20'
                            : 'bg-tactical-lightElevated text-slate-700 border-slate-900/15'
                        }`}
                      >
                        سال
                      </span>
                    </div>

                    <div
                      className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                      }`}
                    >
                      <input
                        type="number"
                        min="0"
                        max="11"
                        name="experience_outside_months"
                        dir="ltr"
                        aria-label="سابقه خارج سازمان به ماه"
                        value={formData.experience_outside_months}
                        onChange={handleChange}
                        className="w-full min-h-[42px] bg-transparent px-3 text-sm text-center outline-none"
                      />
                      <span
                        className={`flex items-center px-3.5 text-xs font-bold border-r shrink-0 ${
                          isDark
                            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20'
                            : 'bg-tactical-lightElevated text-slate-700 border-slate-900/15'
                        }`}
                      >
                        ماه
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div
                className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaBuilding className={isDark ? 'text-tactical-amber' : 'text-amber-700'} />
                  <span>۰۴ | جایگاه سازمانی و رتبه‌بندی مهارت</span>
                </span>
                <span className={isDark ? 'text-tactical-amber' : 'text-amber-700'}>ساختار سازمانی</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="position_id" className={labelClass}>
                    سمت سازمانی <span className="text-tactical-danger">*</span>
                  </label>
                  <div className="relative">
                    <select
                      id="position_id"
                      name="position_id"
                      value={formData.position_id}
                      onChange={handleChange}
                      required
                      className={selectBaseClass}
                    >
                      <option value="">انتخاب سمت سازمانی</option>
                      {positions.map((pos) => (
                        <option key={pos.id} value={String(pos.id)}>
                          {pos.title} (کد سمت: {formatPersianDigits(pos.code)})
                        </option>
                      ))}
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>

                <div>
                  <label htmlFor="skill_level_id" className={labelClass}>
                    سطح مهارت (رتبه‌بندی فنی)
                  </label>
                  <div className="relative">
                    <select
                      id="skill_level_id"
                      name="skill_level_id"
                      value={formData.skill_level_id}
                      onChange={handleChange}
                      className={selectBaseClass}
                    >
                      <option value="">بدون سطح مهارت (اختیاری)</option>
                      {sortedSkillLevels.map((skill) => (
                        <option key={skill.id} value={String(skill.id)}>
                          سطح {formatPersianDigits(skill.level_number)}: {skill.title} (ضریب حقوق: {formatPersianDigits(skill.wage_multiplier)})
                        </option>
                      ))}
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>
              </div>
            </div>
          </form>

          <div
            className={`sticky bottom-0 z-20 px-6 py-4 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[36px]">
              {updateSuccess ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                  }`}
                >
                  <FaCheckCircle className="shrink-0 text-sm" />
                  <span>تغییرات اطلاعات سازمانی و پرسنلی با موفقیت ثبت و ذخیره شد.</span>
                </div>
              ) : updateError ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                      : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                  }`}
                >
                  <FaExclamationTriangle className="shrink-0 text-sm" />
                  <span>{updateError}</span>
                </div>
              ) : (
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  تأیید و ثبت نهایی تغییرات پرونده پرسنلی در سامانه
                </span>
              )}
            </div>

            <button
              type="submit"
              form="organizational-info-form"
              disabled={isUpdating || !employee?.id}
              className={`w-full sm:w-auto min-h-[42px] px-7 py-2.5 text-sm font-black rounded-sm transition-colors flex items-center justify-center gap-2.5 border shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                isDark
                  ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
              }`}
            >
              {isUpdating ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>در حال ثبت تغییرات...</span>
                </>
              ) : (
                <>
                  <FaSave />
                  <span>ذخیره اطلاعات سازمانی</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default OrganizationalPage;