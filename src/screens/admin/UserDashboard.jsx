import React, { useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchUserDetail } from '../../features/admin/usersSlice';
import { formatJalaliDate } from '../../utils/dateUtils';
import {
  FaUser,
  FaBuilding,
  FaFileContract,
  FaMoneyBillWave,
  FaUmbrellaBeach,
  FaMapMarkerAlt,
  FaSitemap,
  FaArrowRight,
  FaArrowLeft,
  FaUserShield,
  FaHardHat,
  FaIdCard,
  FaClipboardCheck,
  FaExclamationTriangle,
  FaPhoneAlt,
  FaEnvelope,
  FaRoute
} from 'react-icons/fa';

const MARITAL_DICT = {
  SINGLE: 'مجرد',
  MARRIED: 'متأهل',
  OTHER: 'سایر',
};

const MILITARY_DICT = {
  DONE: 'پایان خدمت',
  EXEMPT: 'معاف',
  SERVING: 'در حال خدمت',
  NOT_APPLICABLE: 'مشمول نیست',
};

const EDU_DICT = {
  ELEMENTARY: 'پایان ابتدایی',
  MIDDLE: 'پایان راهنمایی',
  DIPLOMA: 'دیپلم',
  ASSOCIATE: 'فوق‌دیپلم',
  BACHELOR: 'لیسانس',
  MASTER: 'فوق‌لیسانس',
  PHD: 'دکتری',
  OTHER: 'سایر',
};

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const UserDashboard = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { selectedUser, loading = {}, error = {} } = useSelector(
    (state) => state.admin.users || {}
  );
  const userLoading = typeof loading === 'object' ? loading?.userDetail : loading;
  const userError = typeof error === 'object' ? error?.userDetail : null;

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  useEffect(() => {
    if (userId) {
      dispatch(fetchUserDetail(userId));
    }
  }, [userId, dispatch]);

  if (userLoading) {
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
            در حال فراخوانی پرونده جامع پرسنلی...
          </div>
        </div>
      </div>
    );
  }

  if (userError || !selectedUser) {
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
          className={`p-6 border-r-4 border max-w-md w-full space-y-4 ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 border-r-tactical-danger text-slate-200'
              : 'bg-tactical-lightSurface border-slate-900/15 border-r-red-600 text-slate-800'
          }`}
        >
          <div
            className={`flex items-center gap-2.5 text-sm font-black ${
              isDark ? 'text-tactical-danger' : 'text-red-700'
            }`}
          >
            <FaExclamationTriangle />
            <span>{userError || 'پرونده کاربر در سامانه یافت نشد'}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/users')}
            className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به فهرست کاربران</span>
          </button>
        </div>
      </div>
    );
  }

  const emp = selectedUser?.employee_details || {};
  const isStaffAdmin = Boolean(selectedUser?.is_staff || selectedUser?.is_admin);
  const position = emp?.position;
  const positionTitle = position?.title || 'بدون سمت سازمانی';
  const positionColor = position?.color_hex || (isDark ? '#38BDF8' : '#1D4ED8');

  const fullName = `${selectedUser?.first_name || ''} ${selectedUser?.last_name || ''}`.trim();
  const displayName = fullName || emp?.name || 'نام ثبت نشده';
  const avatarText = selectedUser?.first_name?.[0] || selectedUser?.last_name?.[0] || emp?.name?.[0] || '؟';

  const joinedDate = selectedUser?.date_joined
    ? new Date(selectedUser.date_joined).toLocaleDateString('fa-IR')
    : 'نامشخص';

  const birthDate = emp?.birth_date
    ? formatPersianDigits(formatJalaliDate(emp.birth_date))
    : 'ثبت نشده';

  const activeContracts = (emp?.contracts || []).filter((c) => c.is_active);

  const modules = [
    {
      path: `/admin/users/${userId}/personal`,
      label: 'اطلاعات سیستمی',
      description: 'مشخصات حساب، شماره موبایل، ایمیل و مجوز مدیر سیستم',
      icon: <FaUser />,
      accentClass: isDark
        ? 'border-r-tactical-cyan text-tactical-cyan'
        : 'border-r-brand-700 text-brand-700',
    },
    {
      path: `/admin/users/${userId}/organizational`,
      label: 'اطلاعات سازمانی',
      description: 'مشخصات سجلی، سوابق خدمتی، سمت و سطح مهارت',
      icon: <FaBuilding />,
      accentClass: isDark
        ? 'border-r-tactical-emerald text-tactical-emerald'
        : 'border-r-emerald-600 text-emerald-700',
    },
    {
      path: `/admin/users/${userId}/contracts`,
      label: 'قراردادها',
      description: 'مدیریت قراردادهای استخدامی، پیمانکاری و نرخ دستمزد',
      icon: <FaFileContract />,
      accentClass: isDark
        ? 'border-r-tactical-amber text-tactical-amber'
        : 'border-r-amber-600 text-amber-700',
    },
    {
      path: `/admin/users/${userId}/financial`,
      label: 'اطلاعات مالی',
      description: 'شماره شبا، شماره حساب بانکی و کارت‌های ذی‌نفع',
      icon: <FaMoneyBillWave />,
      accentClass: isDark
        ? 'border-r-tactical-emerald text-tactical-emerald'
        : 'border-r-emerald-600 text-emerald-700',
    },
    {
      path: `/admin/users/${userId}/leave`,
      label: 'مدیریت مرخصی',
      description: 'مانده مرخصی سالانه، بررسی درخواست‌ها و سوابق مرخصی',
      icon: <FaUmbrellaBeach />,
      accentClass: isDark
        ? 'border-r-tactical-cyan text-tactical-cyan'
        : 'border-r-brand-700 text-brand-700',
    },
    {
      path: `/admin/users/${userId}/location-history`,
      label: 'تاریخچه موقعیت',
      description: 'پایش مسیرهای تردد و موقعیت‌های جغرافیایی ثبت‌شده',
      icon: <FaMapMarkerAlt />,
      accentClass: isDark
        ? 'border-r-tactical-amber text-tactical-amber'
        : 'border-r-amber-600 text-amber-700',
    },
    {
      path: `/admin/scheme-contracts?employee=${userId}`,
      label: 'طرح طبقه‌بندی مشاغل',
      description: 'حکم شغلی، گروه مزدی، پایه سنوات و مزایای قانونی',
      icon: <FaSitemap />,
      accentClass: isDark
        ? 'border-r-tactical-cyan text-tactical-cyan'
        : 'border-r-brand-700 text-brand-700',
    },
    {
      path: `/admin/users/${userId}/routes`,
      label: 'مسیرهای تردد و ژئوفنس مسیرمحور',
      description: 'استخراج مسیر از تاریخچه تردد و تخصیص روزانه به پرسنل',
      icon: <FaRoute />,
      accentClass: isDark
        ? 'border-r-tactical-emerald text-tactical-emerald'
        : 'border-r-emerald-600 text-emerald-700',
    },
  ];

  const renderInfoItem = (label, value, subValue = null) => (
    <div
      className={`p-3.5 border ${
        isDark
          ? 'bg-tactical-canvas border-slate-400/15'
          : 'bg-tactical-lightCanvas border-slate-900/10'
      }`}
    >
      <span className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        {label}
      </span>
      <div className="text-sm font-black">{value}</div>
      {subValue && (
        <div className={`text-[11px] mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {subValue}
        </div>
      )}
    </div>
  );

  return (
    <div
      dir="rtl"
      className={`min-h-screen py-6 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-4">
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
                emp?.id
                  ? isDark
                    ? 'bg-tactical-emerald'
                    : 'bg-emerald-600'
                  : isDark
                  ? 'bg-tactical-amber'
                  : 'bg-amber-600'
              }`}
            />
            <span className="font-bold">واحد پرونده جامع پرسنلی و منابع انسانی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>شناسه کاربری: {formatPersianDigits(selectedUser.id)}</span>
            <span className="opacity-35">|</span>
            <span>کد پرسنلی: {emp?.id ? formatPersianDigits(emp.id) : 'ثبت نشده'}</span>
            <span className="opacity-35">|</span>
            <span>
              سطح دسترسی:{' '}
              <strong
                className={
                  isStaffAdmin
                    ? isDark
                      ? 'text-tactical-amber'
                      : 'text-amber-700'
                    : isDark
                    ? 'text-tactical-cyan'
                    : 'text-brand-700'
                }
              >
                {isStaffAdmin ? 'مدیر سیستم' : 'پرسنل عملیاتی'}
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
            <li className={`font-black truncate ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              پرونده {displayName}
            </li>
          </ol>

          <button
            type="button"
            onClick={() => navigate('/admin/users')}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به فهرست کاربران</span>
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
            className={`p-6 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/15'
                : 'bg-tactical-lightElevated/60 border-slate-900/15'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 min-w-0">
              <div
                className="w-16 h-16 border-2 rounded-sm flex-shrink-0 flex items-center justify-center overflow-hidden"
                style={{
                  backgroundColor: isDark ? `${positionColor}20` : `${positionColor}12`,
                  borderColor: positionColor,
                }}
              >
                {selectedUser?.profile?.image ? (
                  <img
                    src={selectedUser.profile.image}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-black">{avatarText}</span>
                )}
              </div>

              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl md:text-2xl font-black truncate">{displayName}</h1>

                  <span
                    className="px-2.5 py-0.5 border rounded-sm text-xs font-bold"
                    style={{
                      backgroundColor: isDark ? `${positionColor}25` : `${positionColor}12`,
                      borderColor: positionColor,
                      color: isDark ? '#F8FAFC' : positionColor,
                    }}
                  >
                    {positionTitle}
                  </span>

                  {isStaffAdmin && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 border rounded-sm text-xs font-bold ${
                        isDark
                          ? 'bg-tactical-amber/15 text-tactical-amber border-tactical-amber/40'
                          : 'bg-amber-50 text-amber-800 border-amber-400'
                      }`}
                    >
                      <FaUserShield className="text-[11px]" />
                      <span>مدیر سیستم</span>
                    </span>
                  )}

                  {emp?.is_worker && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 border rounded-sm text-xs font-bold ${
                        isDark
                          ? 'bg-tactical-cyan/15 text-tactical-cyan border-tactical-cyan/40'
                          : 'bg-brand-50 text-brand-700 border-brand-600/40'
                      }`}
                    >
                      <FaHardHat className="text-[11px]" />
                      <span>
                        کارت کارگری:{' '}
                        {emp.worker_code ? formatPersianDigits(emp.worker_code) : 'ثبت‌شده'}
                      </span>
                    </span>
                  )}
                </div>

                <div
                  className={`flex flex-wrap items-center gap-4 text-xs font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <FaPhoneAlt className="text-[11px]" />
                    <span>
                      شماره موبایل:{' '}
                      <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>
                        {selectedUser?.profile?.phone_number
                          ? formatPersianDigits(selectedUser.profile.phone_number)
                          : 'ثبت نشده'}
                      </strong>
                    </span>
                  </span>

                  {selectedUser?.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <FaEnvelope className="text-[11px]" />
                      <span>{selectedUser.email}</span>
                    </span>
                  )}

                  {emp?.skill_level && (
                    <span>
                      سطح مهارت:{' '}
                      <strong className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>
                        سطح {formatPersianDigits(emp.skill_level.level_number)} ({emp.skill_level.title})
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`px-4 py-3 border text-xs shrink-0 ${
                isDark
                  ? 'bg-tactical-canvas border-slate-400/15'
                  : 'bg-white border-slate-900/15'
              }`}
            >
              <span className={`block text-[11px] mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                وضعیت قراردادهای فعال
              </span>
              {activeContracts.length > 0 ? (
                <span className={`font-black ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}>
                  {formatPersianDigits(activeContracts.length)} قرارداد فعال (
                  {activeContracts[0].project_name})
                </span>
              ) : (
                <span className={`font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  بدون قرارداد فعال
                </span>
              )}
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-8">
            {!emp?.id && (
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
                    برای این حساب کاربری هنوز پرونده پرسنلی ایجاد نشده است. برای ثبت قرارداد، مرخصی و اطلاعات مالی ابتدا بخش اطلاعات سازمانی را بررسی کنید.
                  </span>
                </div>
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
                  <span>خلاصه وضعیت هویتی و سوابق پرسنلی</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>نمای کلی پرونده</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {renderInfoItem('تاریخ عضویت در سامانه', joinedDate)}
                {renderInfoItem(
                  'کد ملی',
                  emp?.code_meli ? formatPersianDigits(emp.code_meli) : 'ثبت نشده'
                )}
                {renderInfoItem(
                  'شماره بیمه',
                  emp?.insurance_code ? formatPersianDigits(emp.insurance_code) : 'ثبت نشده'
                )}
                {renderInfoItem('تاریخ تولد', birthDate)}

                {renderInfoItem(
                  'وضعیت تأهل و اولاد',
                  emp?.marital_status ? MARITAL_DICT[emp.marital_status] : 'ثبت نشده',
                  emp?.children_count > 0
                    ? `دارای ${formatPersianDigits(emp.children_count)} فرزند`
                    : null
                )}

                {renderInfoItem(
                  'وضعیت نظام وظیفه',
                  emp?.military_status ? MILITARY_DICT[emp.military_status] : 'ثبت نشده'
                )}

                {renderInfoItem(
                  'مدرک و رشته تحصیلی',
                  emp?.education_level ? EDU_DICT[emp.education_level] : 'ثبت نشده',
                  emp?.education_field || null
                )}

                {renderInfoItem(
                  'سابقه کار داخل سازمان',
                  `${formatPersianDigits(emp?.experience_inside_years || 0)} سال و ${formatPersianDigits(
                    emp?.experience_inside_months || 0
                  )} ماه`,
                  emp?.is_veteran ? 'دارای وضعیت ایثارگری' : 'بدون وضعیت ایثارگری'
                )}
              </div>
            </div>

            <div>
              <div
                className={`flex items-center justify-between pb-2.5 mb-5 border-b text-xs font-bold ${
                  isDark ? 'border-slate-400/15 text-slate-400' : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaClipboardCheck className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'} />
                  <span>بخش‌های عملیاتی و مدیریتی پرونده</span>
                </span>
                <span>انتخاب زیرسیستم</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {modules.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`group text-right p-4 border-r-4 border rounded-sm transition-colors flex flex-col justify-between gap-4 min-h-[126px] ${
                      item.accentClass
                    } ${
                      isDark
                        ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                        : 'bg-tactical-lightCanvas hover:bg-white border-slate-900/15 shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-9 h-9 border flex items-center justify-center text-base shrink-0 ${
                          isDark
                            ? 'bg-tactical-canvas border-slate-400/20'
                            : 'bg-white border-slate-900/15'
                        }`}
                      >
                        {item.icon}
                      </div>

                      <FaArrowLeft
                        className={`text-xs opacity-60 group-hover:opacity-100 group-hover:-translate-x-1 transition-all ${
                          isDark ? 'text-slate-300' : 'text-slate-700'
                        }`}
                      />
                    </div>

                    <div className="space-y-1">
                      <h2
                        className={`text-sm font-black ${
                          isDark ? 'text-slate-100' : 'text-slate-900'
                        }`}
                      >
                        {item.label}
                      </h2>
                      <p
                        className={`text-xs leading-relaxed ${
                          isDark ? 'text-slate-400' : 'text-slate-600'
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default UserDashboard;