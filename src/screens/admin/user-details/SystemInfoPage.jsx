import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { updateUser, fetchUserDetail, resetUpdateStatus } from '../../../features/admin/usersSlice';
import {
  FaUserShield,
  FaSave,
  FaArrowRight,
  FaInfoCircle,
  FaExclamationTriangle,
  FaCheckCircle,
  FaShieldAlt,
  FaLock,
  FaUnlockAlt,
  FaIdCard,
} from 'react-icons/fa';

const SystemInfoPage = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const errorAlertRef = useRef(null);

  const user = useSelector((state) => state.admin.users.selectedUser);
  const loading = useSelector((state) => state.admin.users.loading);
  const updateStatus = useSelector((state) => state.admin.users.updateStatus);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const userLoading = typeof loading === 'object' ? loading?.userDetail : loading;
  const isUpdating = updateStatus?.loading || false;
  const updateSuccess = updateStatus?.success || false;
  const updateError = updateStatus?.error || null;

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    is_admin: false,
  });

  const [isFormInitialized, setIsFormInitialized] = useState(false);

  useEffect(() => {
    setIsFormInitialized(false);
    dispatch(resetUpdateStatus());
  }, [userId, dispatch]);

  useEffect(() => {
    if (!user || user.id !== parseInt(userId, 10)) {
      dispatch(fetchUserDetail(userId));
    }
  }, [dispatch, userId, user]);

  useEffect(() => {
    if (user && user.id === parseInt(userId, 10) && !isFormInitialized) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone_number: user.profile?.phone_number || '',
        is_admin: Boolean(user.is_admin ?? user.is_staff),
      });
      setIsFormInitialized(true);
    }
  }, [user, userId, isFormInitialized]);

  useEffect(() => {
    if (updateSuccess) {
      toast.success('تغییرات اطلاعات سیستمی با موفقیت ثبت و ذخیره شد.', {
        id: 'system-info-update-success',
        duration: 4000,
      });
    }
  }, [updateSuccess]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, {
        id: 'system-info-update-error',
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
    const payload = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      email: formData.email,
      phone_number: formData.phone_number,
      is_admin: formData.is_admin,
    };
    dispatch(updateUser({ userId: user.id, data: payload }));
  };

  const formatPersianDigits = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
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
            در حال فراخوانی پرونده سیستمی کاربر...
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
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

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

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
                formData.is_admin
                  ? isDark
                    ? 'bg-tactical-amber animate-pulse'
                    : 'bg-amber-600 animate-pulse'
                  : isDark
                  ? 'bg-tactical-cyan'
                  : 'bg-brand-700'
              }`}
            />
            <span className="font-bold">واحد کنترل هویت و سطوح دسترسی سامانه</span>
          </div>

          <div className="flex items-center gap-3 font-medium">
            <span>شناسه سیستمی: {formatPersianDigits(user.id)}</span>
            <span className="opacity-35">|</span>
            <span>
              وضعیت مجوز:{' '}
              <strong
                className={
                  formData.is_admin
                    ? isDark
                      ? 'text-tactical-amber'
                      : 'text-amber-700'
                    : isDark
                    ? 'text-tactical-cyan'
                    : 'text-brand-700'
                }
              >
                {formData.is_admin ? 'مدیر سیستم (دسترسی پنل مدیریت)' : 'کاربر عملیاتی (عادی)'}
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
                پرونده {user.first_name} {user.last_name}
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              اطلاعات سیستمی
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
                <FaIdCard className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">
                  اطلاعات سیستمی و اعتبارسنجی حساب
                </h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  مدیریت مشخصات هویتی، راه‌های ارتباطی و مجوز دسترسی مدیر سیستم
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
              شماره پرونده: {formatPersianDigits(user.id)}
            </div>
          </div>

          <form id="system-info-form" onSubmit={handleSubmit} className="p-6 md:p-8 space-y-8">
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
                <span>۰۱ | مشخصات هویتی و راه‌های ارتباطی</span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>بخش اطلاعات پایه</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="first_name" className={labelClass}>
                    نام
                  </label>
                  <input
                    id="first_name"
                    type="text"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleChange}
                    placeholder="نام فرد را وارد کنید"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="last_name" className={labelClass}>
                    نام خانوادگی
                  </label>
                  <input
                    id="last_name"
                    type="text"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleChange}
                    placeholder="نام خانوادگی را وارد کنید"
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="phone_number" className={labelClass}>
                    شماره موبایل (احراز پیامکی) <span className="text-tactical-danger">*</span>
                  </label>
                  <input
                    id="phone_number"
                    type="tel"
                    name="phone_number"
                    dir="ltr"
                    value={formData.phone_number}
                    onChange={handleChange}
                    required
                    maxLength={11}
                    pattern="09[0-9]{9}"
                    placeholder="09123456789"
                    className={`${inputBaseClass} text-left`}
                  />
                  <p className={`text-[11px] mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    الگوی صحیح: ۱۱ رقم با شروع ۰۹
                  </p>
                </div>

                <div>
                  <label htmlFor="email" className={labelClass}>
                    پست الکترونیک
                  </label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    dir="ltr"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="نشانی ایمیل (اختیاری)"
                    className={`${inputBaseClass} text-left`}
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
                <span>۰۲ | سطح دسترسی و مجوزهای امنیتی</span>
                <span className={isDark ? 'text-tactical-amber' : 'text-amber-700'}>ماتریس مجوزها</span>
              </div>

              <div
                className={`border p-5 transition-colors ${
                  formData.is_admin
                    ? isDark
                      ? 'bg-tactical-amber/5 border-tactical-amber/40'
                      : 'bg-amber-50/80 border-amber-400'
                    : isDark
                    ? 'bg-tactical-surface2 border-slate-400/15'
                    : 'bg-tactical-lightCanvas border-slate-900/15'
                }`}
              >
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-dashed ${
                    isDark ? 'border-slate-400/20' : 'border-slate-900/20'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 border flex items-center justify-center shrink-0 ${
                        formData.is_admin
                          ? isDark
                            ? 'bg-tactical-amber/15 border-tactical-amber/50 text-tactical-amber'
                            : 'bg-amber-100 border-amber-400 text-amber-700'
                          : isDark
                          ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                          : 'bg-white border-slate-900/15 text-slate-600'
                      }`}
                    >
                      <FaShieldAlt />
                    </div>
                    <div>
                      <h2 className="font-black text-sm sm:text-base">
                        سطح دسترسی مدیریتی
                      </h2>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        دسترسی به پنل مدیریت کاربران و تنظیمات سیستم
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 border text-[11px] font-bold self-start sm:self-center ${
                      formData.is_admin
                        ? isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/50 text-tactical-amber'
                          : 'bg-amber-100 border-amber-400 text-amber-800'
                        : isDark
                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                        : 'bg-white border-slate-900/15 text-slate-600'
                    }`}
                  >
                    {formData.is_admin ? 'وضعیت فعلی: دسترسی مدیر فعال' : 'وضعیت فعلی: کاربر عادی'}
                  </span>
                </div>

                <label
                  className={`flex items-start gap-4 p-4 border cursor-pointer transition-colors ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/20'
                      : 'bg-white hover:bg-slate-50 border-slate-900/15'
                  }`}
                >
                  <input
                    type="checkbox"
                    name="is_admin"
                    checked={formData.is_admin}
                    onChange={handleChange}
                    className="mt-1 w-5 h-5 accent-amber-500 cursor-pointer shrink-0"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 font-black text-sm sm:text-base">
                      {formData.is_admin ? (
                        <FaUnlockAlt className={isDark ? 'text-tactical-amber text-sm' : 'text-amber-600 text-sm'} />
                      ) : (
                        <FaLock className="text-slate-400 text-sm" />
                      )}
                      <FaUserShield className={isDark ? 'text-tactical-cyan text-sm' : 'text-brand-700 text-sm'} />
                      <span>دسترسی مدیر سیستم</span>
                    </div>
                    <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      امکان مدیریت کاربران، تخصیص سمت، مشاهده گزارش‌ها و دسترسی کامل به همه بخش‌های ادمین
                    </p>
                  </div>
                </label>

                {formData.is_admin && (
                  <div
                    className={`mt-4 px-4 py-3 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
                      isDark
                        ? 'bg-tactical-amber/10 border-tactical-amber/30 border-r-tactical-amber text-tactical-amber'
                        : 'bg-amber-50 border-amber-300 border-r-amber-600 text-amber-900'
                    }`}
                  >
                    <FaExclamationTriangle className="text-sm shrink-0 mt-0.5" />
                    <span className="font-bold">
                      مجوز دسترسی به پنل مدیریت برای این کاربر فعال است. لطفاً در اعطای این سطح دسترسی دقت فرمایید.
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div
              className={`px-4 py-3.5 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
                isDark
                  ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
                  : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
              }`}
            >
              <FaInfoCircle className={`text-base shrink-0 mt-0.5 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
              <p>
                <strong className="font-black">پروتکل دسترسی:</strong> همه افراد ثبت‌شده در سیستم به‌صورت پیش‌فرض در نقش پرسنل عملیاتی قرار دارند. با فعال‌سازی گزینه «دسترسی مدیر سیستم»، مجوز ورود به پنل مدیریت برای این حساب باز می‌شود.
              </p>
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
                  <span>تغییرات اطلاعات سیستمی با موفقیت ثبت و ذخیره شد.</span>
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
                  تأیید و ثبت نهایی تغییرات در پایگاه داده سامانه
                </span>
              )}
            </div>

            <button
              type="submit"
              form="system-info-form"
              disabled={isUpdating}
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
                  <span>ذخیره تغییرات سیستمی</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SystemInfoPage;