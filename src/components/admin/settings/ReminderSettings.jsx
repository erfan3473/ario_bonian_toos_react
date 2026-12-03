import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  fetchReminderSettings,
  updateReminderSettings,
  clearReminderStatus,
} from '../../../features/task/taskSlice';
import {
  FaSave,
  FaBell,
  FaInfoCircle,
  FaSyncAlt,
  FaCheckCircle,
  FaExclamationTriangle,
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

const URGENCY_LABELS = {
  CRITICAL: 'اولویت بحرانی',
  HIGH: 'اولویت بالا',
  MEDIUM: 'اولویت متوسط',
  LOW: 'اولویت پایین',
};

const URGENCY_ACCENTS = {
  CRITICAL: '#EF4444',
  HIGH: '#F59E0B',
  MEDIUM: '#38BDF8',
  LOW: '#64748B',
};

const ReminderSettings = () => {
  const dispatch = useDispatch();
  const errorAlertRef = useRef(null);

  const {
    reminderSettings = [],
    loadingReminderSettings,
    updatingReminderSettings,
    reminderError,
    reminderUpdateSuccess,
  } = useSelector((state) => state.task || {});

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const [localSettings, setLocalSettings] = useState([]);

  const handleRefresh = () => {
    dispatch(clearReminderStatus());
    dispatch(fetchReminderSettings());
  };

  useEffect(() => {
    dispatch(clearReminderStatus());
    dispatch(fetchReminderSettings());
    return () => {
      dispatch(clearReminderStatus());
    };
  }, [dispatch]);

  useEffect(() => {
    if (Array.isArray(reminderSettings) && reminderSettings.length > 0) {
      setLocalSettings(reminderSettings);
    }
  }, [reminderSettings]);

  const handleInputChange = (index, field, value) => {
    if (reminderUpdateSuccess || reminderError) {
      dispatch(clearReminderStatus());
    }
    const updated = [...localSettings];
    updated[index] = { ...updated[index], [field]: value };
    setLocalSettings(updated);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    dispatch(clearReminderStatus());

    const sanitizedPayload = localSettings.map((item) => ({
      ...item,
      start_before_hours: Math.max(0, parseInt(normalizeDigits(item.start_before_hours), 10) || 0),
      interval_hours: Math.max(0, parseInt(normalizeDigits(item.interval_hours), 10) || 0),
      is_active: Boolean(item.is_active),
    }));

    try {
      await dispatch(updateReminderSettings(sanitizedPayload)).unwrap();
      toast.success('قوانین یادآوری پیامکی با موفقیت ثبت و ذخیره شد.', {
        id: 'reminder-settings-success',
        duration: 4000,
      });
    } catch (err) {
      const errorMsg =
        typeof err === 'string'
          ? err
          : err?.detail || 'خطا در ذخیره‌سازی قوانین یادآوری پیامکی.';
      toast.error(errorMsg, { id: 'reminder-settings-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  if (loadingReminderSettings && localSettings.length === 0) {
    return (
      <div className="py-12 flex flex-col justify-center items-center gap-3">
        <div
          className={`w-8 h-8 border-2 border-t-transparent rounded-full animate-spin ${
            isDark ? 'border-tactical-cyan' : 'border-brand-700'
          }`}
        />
        <p className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          در حال فراخوانی قوانین یادآوری پیامکی از سامانه...
        </p>
      </div>
    );
  }

  const inputBaseClass = `w-full min-h-[42px] pl-14 pr-3.5 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 disabled:opacity-50 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40'
      : 'bg-white text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30'
  }`;

  return (
    <div dir="rtl" className="space-y-6">
      <div
        className={`pb-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/15'
        }`}
      >
        <div>
          <h2 className="text-base md:text-lg font-black flex items-center gap-2.5">
            <FaBell className={isDark ? 'text-tactical-amber' : 'text-amber-600'} />
            <span>قوانین یادآوری پیامکی مأموریت‌ها و وظایف</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            تنظیم زمان شروع هشدار و دوره تکرار ارسال پیامک خودکار بر اساس سطح فوریت هر مأموریت
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loadingReminderSettings || updatingReminderSettings}
          className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors self-start sm:self-center disabled:opacity-50 ${
            isDark
              ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
              : 'bg-white hover:bg-slate-100 text-brand-700 border-brand-700/40'
          }`}
        >
          <FaSyncAlt className={loadingReminderSettings ? 'animate-spin' : ''} />
          <span>بارگذاری مجدد</span>
        </button>
      </div>

      {reminderError && (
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
          <span>{reminderError}</span>
        </div>
      )}

      {localSettings.length === 0 ? (
        <div
          className={`p-10 border border-dashed text-center space-y-3 ${
            isDark
              ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
              : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
          }`}
        >
          <FaBell className="text-3xl mx-auto opacity-50" />
          <p className="text-sm font-black">قانون یادآوری پیامکی در پایگاه داده یافت نشد</p>
        </div>
      ) : (
        <form id="reminder-settings-form" onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {localSettings.map((setting, index) => {
              const accentColor = URGENCY_ACCENTS[setting.urgency] || '#38BDF8';
              const displayTitle =
                URGENCY_LABELS[setting.urgency] ||
                (setting.urgency_display
                  ? String(setting.urgency_display).replace(/\s*\([^)]*\)/g, '').trim()
                  : setting.urgency);

              return (
                <article
                  key={setting.id || setting.urgency}
                  className={`p-5 border-r-4 border rounded-sm space-y-5 transition-opacity ${
                    !setting.is_active ? 'opacity-75' : ''
                  } ${
                    isDark
                      ? 'bg-tactical-surface2 border-slate-400/15'
                      : 'bg-tactical-lightCanvas border-slate-900/15'
                  }`}
                  style={{ borderRightColor: accentColor }}
                >
                  <div
                    className={`pb-3 border-b flex items-center justify-between gap-3 ${
                      isDark ? 'border-slate-400/15' : 'border-slate-900/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <h3 className="font-black text-sm sm:text-base">{displayTitle}</h3>
                    </div>

                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(setting.is_active)}
                        onChange={(e) => handleInputChange(index, 'is_active', e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                      <span
                        className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                          setting.is_active
                            ? isDark
                              ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                              : 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : isDark
                            ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                            : 'bg-white border-slate-300 text-slate-600'
                        }`}
                      >
                        {setting.is_active ? 'فعال' : 'غیرفعال'}
                      </span>
                    </label>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor={`start-before-${index}`}
                        className={`block text-xs font-bold mb-1.5 ${
                          isDark ? 'text-slate-300' : 'text-slate-700'
                        }`}
                      >
                        زمان شروع یادآوری (چند ساعت پیش از سررسید)
                      </label>
                      <div className="relative">
                        <input
                          id={`start-before-${index}`}
                          type="number"
                          min="0"
                          dir="ltr"
                          value={setting.start_before_hours}
                          onChange={(e) =>
                            handleInputChange(index, 'start_before_hours', e.target.value)
                          }
                          className={`${inputBaseClass} text-left`}
                          disabled={!setting.is_active}
                        />
                        <span
                          className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          ساعت
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`interval-hours-${index}`}
                        className={`block text-xs font-bold mb-1.5 ${
                          isDark ? 'text-slate-300' : 'text-slate-700'
                        }`}
                      >
                        دوره تکرار یادآوری (هر چند ساعت یک‌بار)
                      </label>
                      <div className="relative">
                        <input
                          id={`interval-hours-${index}`}
                          type="number"
                          min="0"
                          dir="ltr"
                          value={setting.interval_hours}
                          onChange={(e) =>
                            handleInputChange(index, 'interval_hours', e.target.value)
                          }
                          className={`${inputBaseClass} text-left`}
                          disabled={!setting.is_active}
                        />
                        <span
                          className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold pointer-events-none ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          ساعت
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div
            className={`px-4 py-3.5 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
              isDark
                ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
                : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
            }`}
          >
            <FaInfoCircle className={`text-base shrink-0 mt-0.5 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
            <div className="space-y-1">
              <p className="font-black">نحوه عملکرد موتور یادآوری پیامکی:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>
                  یادآوری پیامکی تنها برای مأموریت‌هایی ارسال می‌شود که در وضعیت{' '}
                  <strong>«در حال انجام»</strong> قرار دارند.
                </li>
                <li>
                  در صورتی که مقدار «دوره تکرار یادآوری» برابر{' '}
                  <strong>{formatPersianDigits(0)}</strong> تنظیم شود، پیامک یادآوری فقط یک‌بار ارسال می‌گردد.
                </li>
              </ul>
            </div>
          </div>

          <div
            className={`sticky bottom-0 z-20 px-5 py-3.5 border backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[34px]">
              {reminderUpdateSuccess ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                  }`}
                >
                  <FaCheckCircle className="shrink-0" />
                  <span>قوانین یادآوری پیامکی با موفقیت ثبت و ذخیره شد.</span>
                </div>
              ) : reminderError ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                      : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                  }`}
                >
                  <FaExclamationTriangle className="shrink-0" />
                  <span>{reminderError}</span>
                </div>
              ) : (
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  تأیید و اعمال قوانین زمان‌بندی پیامک در سامانه
                </span>
              )}
            </div>

            <button
              type="submit"
              form="reminder-settings-form"
              disabled={updatingReminderSettings || loadingReminderSettings}
              className={`min-h-[42px] px-7 py-2.5 text-sm font-black rounded-sm border inline-flex items-center justify-center gap-2.5 shrink-0 disabled:opacity-50 ${
                isDark
                  ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
              }`}
            >
              {updatingReminderSettings ? (
                <>
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>در حال ثبت تنظیمات...</span>
                </>
              ) : (
                <>
                  <FaSave />
                  <span>ذخیره قوانین یادآوری</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ReminderSettings;