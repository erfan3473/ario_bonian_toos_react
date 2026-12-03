import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { createProject, clearError } from '../features/projects/projectSlice';
import JalaliDatePicker from '../components/common/JalaliDatePicker';
import {
  FaPlus,
  FaArrowRight,
  FaSave,
  FaCheckCircle,
  FaExclamationTriangle,
  FaBuilding,
} from 'react-icons/fa';

function ProjectCreateScreen() {
  const [name, setName] = useState('');
  const [locationText, setLocationText] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [localError, setLocalError] = useState(null);
  const [localSuccess, setLocalSuccess] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const errorAlertRef = useRef(null);

  const { mutationLoading, mutationError } = useSelector((state) => state.projects || {});
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  useEffect(() => {
    setLocalError(null);
    setLocalSuccess(false);
    dispatch(clearError());
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  useEffect(() => {
    if (localSuccess) {
      const timer = setTimeout(() => {
        navigate('/projects');
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [localSuccess, navigate]);

  const submitHandler = async (e) => {
    e.preventDefault();
    setLocalError(null);
    dispatch(clearError());

    if (!name.trim()) {
      const msg = 'وارد کردن نام پروژه الزامی است.';
      setLocalError(msg);
      toast.error(msg);
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (!startDate) {
      const msg = 'انتخاب تاریخ شروع پروژه الزامی است.';
      setLocalError(msg);
      toast.error(msg);
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (endDate && new Date(endDate) < new Date(startDate)) {
      const msg = 'تاریخ پایان پروژه نمی‌تواند قبل از تاریخ شروع باشد.';
      setLocalError(msg);
      toast.error(msg);
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const projectData = {
      name: name.trim(),
      location_text: locationText.trim() || '',
      start_date: startDate,
      end_date: endDate || null,
      is_active: isActive,
    };

    try {
      await dispatch(createProject(projectData)).unwrap();
      setLocalSuccess(true);
      toast.success('پروژه جدید با موفقیت ایجاد شد.', {
        id: 'project-create-success',
        duration: 3500,
      });
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'خطا در ایجاد پروژه جدید';
      setLocalError(msg);
      toast.error(msg, { id: 'project-create-error', duration: 5000 });
      errorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const inputBaseClass = `w-full min-h-[42px] px-3.5 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
      : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
  }`;

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  const combinedError = localError || mutationError;

  return (
    <div
      dir="rtl"
      className={`min-h-screen pt-6 pb-24 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-4xl mx-auto space-y-4">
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
                isDark ? 'bg-tactical-cyan' : 'bg-brand-700'
              }`}
            />
            <span className="font-bold">واحد تعریف و راه‌اندازی پروژه‌های عمرانی و خدماتی</span>
          </div>
          <span className="font-medium">ایجاد دفتر فنی خودکار پس از ثبت</span>
        </div>

        <nav
          aria-label="مسیر صفحه"
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border text-xs ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 text-slate-400'
              : 'bg-tactical-lightSurface border-slate-900/15 text-slate-600'
          }`}
        >
          <ol className="flex items-center gap-2 min-w-0">
            <li className="shrink-0">
              <Link
                to="/projects"
                className={`font-bold transition-colors ${
                  isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                }`}
              >
                مدیریت پروژه‌ها
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              تعریف پروژه جدید
            </li>
          </ol>

          <button
            type="button"
            onClick={() => navigate('/projects')}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به فهرست پروژه‌ها</span>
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
            className={`px-6 py-5 border-b flex items-center gap-3.5 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/15'
                : 'bg-tactical-lightElevated/60 border-slate-900/15'
            }`}
          >
            <div
              className={`w-10 h-10 border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-tactical-canvas border-tactical-cyan/40 text-tactical-cyan'
                  : 'bg-white border-brand-700/30 text-brand-700'
              }`}
            >
              <FaBuilding className="text-lg" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-black">ایجاد پروژه جدید در سامانه</h1>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                تعیین عنوان کارگاه، نشانی استقرار و بازه زمانی اجرای پروژه
              </p>
            </div>
          </div>

          <form id="project-create-form" onSubmit={submitHandler} className="p-6 md:p-8 space-y-6">
            {combinedError && (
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
                <span>{combinedError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label htmlFor="project_name" className={labelClass}>
                  عنوان پروژه <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="project_name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputBaseClass}
                  placeholder="مثال: نگهداری فضای سبز منطقه ۳"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="project_location" className={labelClass}>
                  موقعیت مکانی و نشانی پروژه
                </label>
                <input
                  id="project_location"
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  className={inputBaseClass}
                  placeholder="مثال: مشهد، بلوار سجاد، محدوده پارک ملت"
                />
              </div>

              <div className="relative z-20">
                <label className={labelClass}>
                  تاریخ شروع پروژه <span className="text-tactical-danger">*</span>
                </label>
                <div
                  className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                      : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700'
                  }`}
                >
                  <JalaliDatePicker
                    name="startDate"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    placeholder="انتخاب تاریخ شروع"
                    inputClassName={`w-full outline-none bg-transparent text-sm pl-6 ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="relative z-10">
                <label className={labelClass}>تاریخ پایان (اختیاری)</label>
                <div
                  className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                      : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700'
                  }`}
                >
                  <JalaliDatePicker
                    name="endDate"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    placeholder="انتخاب تاریخ پایان"
                    inputClassName={`w-full outline-none bg-transparent text-sm pl-6 ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  />
                </div>
              </div>
            </div>

            <label
              className={`flex items-center gap-3.5 p-4 border rounded-sm cursor-pointer transition-colors ${
                isActive
                  ? isDark
                    ? 'bg-tactical-emerald/10 border-tactical-emerald/40'
                    : 'bg-emerald-50 border-emerald-400'
                  : isDark
                  ? 'bg-tactical-surface2 border-slate-400/20'
                  : 'bg-tactical-lightCanvas border-slate-900/15'
              }`}
            >
              <input
                type="checkbox"
                id="isActive"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
              />
              <div>
                <span className="font-black text-sm block">پروژه بلافاصله پس از ثبت فعال باشد</span>
                <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  پروژه‌های فعال در فهرست حضور و غیاب و اتصال کارگران نمایش داده می‌شوند.
                </span>
              </div>
            </label>
          </form>

          <div
            className={`sticky bottom-0 z-20 px-6 py-4 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[36px]">
              {localSuccess ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                  }`}
                >
                  <FaCheckCircle className="shrink-0 text-sm" />
                  <span>پروژه با موفقیت ایجاد شد؛ در حال انتقال به فهرست پروژه‌ها...</span>
                </div>
              ) : combinedError ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                      : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                  }`}
                >
                  <FaExclamationTriangle className="shrink-0 text-sm" />
                  <span>{combinedError}</span>
                </div>
              ) : (
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  تأیید و ایجاد پروژه جدید در سامانه مرکزی
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                disabled={mutationLoading}
                className={`min-h-[42px] px-5 py-2.5 text-xs font-bold border rounded-sm transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                    : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
                }`}
              >
                انصراف
              </button>

              <button
                type="submit"
                form="project-create-form"
                disabled={mutationLoading || localSuccess}
                className={`min-h-[42px] px-7 py-2.5 text-sm font-black rounded-sm border inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                {mutationLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>در حال ایجاد پروژه...</span>
                  </>
                ) : (
                  <>
                    <FaSave />
                    <span>ثبت نهایی پروژه</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default ProjectCreateScreen;