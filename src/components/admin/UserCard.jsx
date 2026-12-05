import React from 'react';
import {
  FaUserShield,
  FaHardHat,
  FaStar,
  FaFileContract,
  FaMapMarkerAlt,
  FaArrowLeft,
  FaFolderOpen,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const UserCard = ({ user, onClick, isDark }) => {
  const employee = user?.employee_details;
  const isStaffAdmin = Boolean(user?.is_staff || user?.is_admin);

  const contracts = [...(employee?.contracts || [])].sort((a, b) => b.id - a.id);
  const activeContracts = contracts.filter((c) => c.is_active);

  const position = employee?.position;
  const positionTitle = position?.title || 'بدون سمت';
  const positionColor = position?.color_hex || (isDark ? '#64748B' : '#475569');
  const skillLevel = employee?.skill_level;
  const skillLevelDisplay = skillLevel
    ? `سطح مهارت ${formatPersianDigits(skillLevel.level_number)}`
    : null;

  const fullName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim();
  const displayName = fullName || employee?.name || 'نام ثبت نشده';
  const avatarText = (user?.first_name?.[0] || user?.last_name?.[0] || employee?.name?.[0] || '؟');

  const joinedDate = user?.date_joined
    ? new Date(user.date_joined).toLocaleDateString('fa-IR', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'نامشخص';

  return (
    <article
      dir="rtl"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      role="button"
      tabIndex={0}
      className={`group p-4 border rounded-sm transition-colors flex flex-col justify-between w-full min-w-0 cursor-pointer focus:outline-none focus:ring-1 ${
        isDark
          ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15 hover:border-tactical-cyan/50 focus:ring-tactical-cyan'
          : 'bg-tactical-lightSurface hover:bg-slate-50 border-slate-900/15 hover:border-brand-700/60 focus:ring-brand-700 shadow-sm'
      }`}
      style={{
        borderTopWidth: '3px',
        borderTopColor: positionColor,
      }}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div
              className="w-12 h-12 border rounded-sm flex-shrink-0 overflow-hidden flex items-center justify-center"
              style={{
                backgroundColor: isDark ? `${positionColor}20` : `${positionColor}12`,
                borderColor: positionColor,
              }}
            >
              {user?.profile?.image ? (
                <img
                  src={user.profile.image}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className={`text-lg font-black ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                  {avatarText}
                </span>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <h3
                className={`font-black text-sm truncate ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
                title={displayName}
              >
                {displayName}
              </h3>
              <div className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                کد پرسنلی:{' '}
                <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>
                  {employee?.id ? formatPersianDigits(employee.id) : 'ثبت نشده'}
                </strong>
              </div>
            </div>
          </div>

          <span
            className="px-2.5 py-1 border rounded-sm text-[11px] font-bold shrink-0 max-w-[115px] truncate text-center"
            style={{
              backgroundColor: isDark ? `${positionColor}25` : `${positionColor}12`,
              borderColor: positionColor,
              color: isDark ? '#F8FAFC' : positionColor,
            }}
            title={positionTitle}
          >
            {positionTitle}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 min-h-[26px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {isStaffAdmin && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                  isDark
                    ? 'bg-tactical-amber/15 text-tactical-amber border-tactical-amber/40'
                    : 'bg-amber-50 text-amber-800 border-amber-400'
                }`}
              >
                <FaUserShield className="text-[10px]" />
                <span>مدیر سیستم</span>
              </span>
            )}

            {employee?.is_worker && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                  isDark
                    ? 'bg-tactical-cyan/15 text-tactical-cyan border-tactical-cyan/40'
                    : 'bg-brand-50 text-brand-700 border-brand-600/40'
                }`}
              >
                <FaHardHat className="text-[10px]" />
                <span>نیروی سازمان</span>
              </span>
            )}

            {!isStaffAdmin && !employee?.is_worker && (
              <span
                className={`inline-flex items-center px-2 py-0.5 border rounded-sm text-[11px] font-medium ${
                  isDark
                    ? 'bg-tactical-canvas text-slate-400 border-slate-400/15'
                    : 'bg-tactical-lightCanvas text-slate-600 border-slate-900/15'
                }`}
              >
                کاربر سامانه
              </span>
            )}
          </div>

          {skillLevelDisplay && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                isDark
                  ? 'bg-tactical-emerald/10 text-tactical-emerald border-tactical-emerald/30'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300'
              }`}
            >
              <FaStar className="text-[10px]" />
              <span>{skillLevelDisplay}</span>
            </span>
          )}
        </div>

        <div
          className={`grid grid-cols-2 gap-2.5 p-3 border text-xs ${
            isDark
              ? 'bg-tactical-canvas border-slate-400/15'
              : 'bg-tactical-lightCanvas border-slate-900/10'
          }`}
        >
          <div className="min-w-0">
            <span className={`block text-[11px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              کد ملی
            </span>
            <span className="font-bold truncate block">
              {employee?.code_meli ? formatPersianDigits(employee.code_meli) : 'ثبت نشده'}
            </span>
          </div>

          <div className="min-w-0">
            <span className={`block text-[11px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              شماره موبایل
            </span>
            <span className="font-bold truncate block">
              {user?.profile?.phone_number
                ? formatPersianDigits(user.profile.phone_number)
                : 'ثبت نشده'}
            </span>
          </div>

          <div
            className={`col-span-2 pt-2 border-t flex items-center justify-between ${
              isDark ? 'border-slate-400/15' : 'border-slate-900/10'
            }`}
          >
            <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              تاریخ عضویت در سامانه
            </span>
            <span className="font-bold text-[11px]">{joinedDate}</span>
          </div>
        </div>

        <div className="space-y-2">
          {activeContracts.length > 0 ? (
            <>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <FaFileContract className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'} />
                  <span>پروژه‌های فعال</span>
                </span>
                <span
                  className={`px-2 py-0.5 border rounded-sm text-[11px] font-bold ${
                    isDark
                      ? 'bg-tactical-emerald/15 text-tactical-emerald border-tactical-emerald/35'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  }`}
                >
                  {formatPersianDigits(activeContracts.length)} قرارداد فعال
                </span>
              </div>

              <div className="space-y-1.5">
                {activeContracts.slice(0, 2).map((contract) => (
                  <div
                    key={contract.id}
                    className={`px-2.5 py-2 border-r-2 border text-xs flex items-center gap-2 ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/15 border-r-tactical-cyan text-slate-200'
                        : 'bg-white border-slate-900/10 border-r-brand-700 text-slate-800'
                    }`}
                  >
                    <FaMapMarkerAlt
                      className={`shrink-0 text-[11px] ${
                        isDark ? 'text-tactical-cyan' : 'text-brand-700'
                      }`}
                    />
                    <span className="font-bold truncate" title={contract.project_name}>
                      {contract.project_name}
                    </span>
                  </div>
                ))}
                {activeContracts.length > 2 && (
                  <div className={`text-[11px] font-bold px-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    و {formatPersianDigits(activeContracts.length - 2)} پروژه فعال دیگر
                  </div>
                )}
              </div>
            </>
          ) : (
            <div
              className={`py-4 px-3 border border-dashed text-center flex flex-col items-center justify-center gap-1 ${
                isDark
                  ? 'bg-tactical-canvas/50 border-slate-400/15 text-slate-500'
                  : 'bg-tactical-lightCanvas border-slate-900/15 text-slate-500'
              }`}
            >
              <FaFolderOpen className="text-base opacity-60" />
              <span className="text-[11px] font-bold">بدون قرارداد فعال</span>
            </div>
          )}
        </div>
      </div>

      <div
        className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/10'
        }`}
      >
        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
          کل قراردادها:{' '}
          <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>
            {formatPersianDigits(contracts.length)} مورد
          </strong>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 font-black transition-transform group-hover:-translate-x-0.5 ${
            isDark ? 'text-tactical-cyan' : 'text-brand-700'
          }`}
        >
          <span>مشاهده پرونده</span>
          <FaArrowLeft className="text-[10px]" />
        </span>
      </div>
    </article>
  );
};

export default UserCard;