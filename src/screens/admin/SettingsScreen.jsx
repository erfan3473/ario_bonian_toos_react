import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FaCog,
  FaSyncAlt,
  FaUserTie,
  FaSitemap,
  FaStar,
  FaUmbrellaBeach,
  FaBell,
  FaMapMarkedAlt,
  FaExclamationTriangle,
  FaInfoCircle,
} from 'react-icons/fa';

import { fetchDropdowns, resetDropdownUpdateStatus } from '../../features/admin/dropdownsSlice';
import { fetchProjects } from '../../features/projects/projectSlice';

import EmploymentTypesSettings from '../../components/admin/settings/EmploymentTypesSettings';
import PositionsSettings from '../../components/admin/settings/PositionsSettings';
import SkillLevelsSettings from '../../components/admin/settings/SkillLevelsSettings';
import LeaveTypesSettings from '../../components/admin/settings/LeaveTypesSettings';
import ReminderSettings from '../../components/admin/settings/ReminderSettings';
import LocationPoliciesSettings from '../../components/admin/settings/LocationPoliciesSettings';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const TABS_CONFIG = [
  { id: 'employment-types', label: 'انواع حقوق و استخدام', icon: <FaUserTie /> },
  { id: 'positions', label: 'سمت‌ها و چارت سازمانی', icon: <FaSitemap /> },
  { id: 'skill-levels', label: 'سطوح مهارت فنی', icon: <FaStar /> },
  { id: 'leave-types', label: 'انواع مرخصی', icon: <FaUmbrellaBeach /> },
  { id: 'location-policies', label: 'قوانین حضور مکانی', icon: <FaMapMarkedAlt /> },
  { id: 'reminders', label: 'قوانین یادآوری پیامکی', icon: <FaBell /> },
];

const SettingsScreen = () => {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const rawTab = searchParams.get('tab');
  const activeTab = TABS_CONFIG.some((t) => t.id === rawTab) ? rawTab : 'employment-types';

  const handleTabChange = (tabId) => {
    dispatch(resetDropdownUpdateStatus());
    setSearchParams({ tab: tabId });
  };

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const {
    positions = [],
    skillLevels = [],
    employmentTypes = [],
    leaveTypes = [],
    locationPolicies = [],
    loading: dropdownsLoading,
    error: dropdownsError,
  } = useSelector((state) => state.admin.dropdowns || {});

  useEffect(() => {
    dispatch(fetchDropdowns());
    dispatch(fetchProjects());
  }, [dispatch]);

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    dispatch(resetDropdownUpdateStatus());
    try {
      await Promise.all([dispatch(fetchDropdowns()).unwrap(), dispatch(fetchProjects())]);
      toast.success('اطلاعات پایه و تنظیمات سامانه به‌روزرسانی شد.', {
        id: 'settings-refresh-success',
        duration: 3000,
      });
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در به‌روزرسانی اطلاعات تنظیمات.', {
        id: 'settings-refresh-error',
        duration: 4000,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const hasAnyCachedData =
    positions.length > 0 ||
    skillLevels.length > 0 ||
    employmentTypes.length > 0 ||
    leaveTypes.length > 0 ||
    locationPolicies.length > 0;

  if (dropdownsLoading && !hasAnyCachedData) {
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
            در حال فراخوانی تنظیمات پایه و پیکربندی سامانه...
          </div>
        </div>
      </div>
    );
  }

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
                dropdownsError
                  ? 'bg-tactical-danger'
                  : isDark
                  ? 'bg-tactical-cyan'
                  : 'bg-brand-700'
              }`}
            />
            <span className="font-bold">مرکز پیکربندی و تنظیمات زیرساخت سامانه</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>انواع استخدام: {formatPersianDigits(employmentTypes.length)}</span>
            <span className="opacity-35">|</span>
            <span>سمت‌های سازمانی: {formatPersianDigits(positions.length)}</span>
            <span className="opacity-35">|</span>
            <span>سطوح مهارت: {formatPersianDigits(skillLevels.length)}</span>
            <span className="opacity-35">|</span>
            <span>انواع مرخصی: {formatPersianDigits(leaveTypes.length)}</span>
            <span className="opacity-35">|</span>
            <span>پالیسی‌های مکانی: {formatPersianDigits(locationPolicies.length)}</span>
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
          <ol className="flex items-center gap-2 min-w-0">
            <li className="shrink-0">
              <Link
                to="/"
                className={`font-bold transition-colors ${
                  isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                }`}
              >
                صفحه اصلی
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              تنظیمات سیستم
            </li>
          </ol>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={dropdownsLoading || isRefreshing}
            className={`min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
              isDark
                ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
                : 'bg-white hover:bg-slate-100 text-brand-700 border-brand-700/40'
            }`}
          >
            <FaSyncAlt className={dropdownsLoading || isRefreshing ? 'animate-spin' : ''} />
            <span>{dropdownsLoading || isRefreshing ? 'در حال بروزرسانی...' : 'بروزرسانی اطلاعات پایه'}</span>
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
                <FaCog className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">تنظیمات و پیکربندی سامانه</h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  مدیریت پارامترهای پایه منابع انسانی، ساختار سازمانی، قوانین حضور مکانی و هشدارهای پیامکی
                </p>
              </div>
            </div>
          </div>

          {dropdownsError && (
            <div
              role="alert"
              className={`mx-6 mt-6 px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
                isDark
                  ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                  : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FaExclamationTriangle className="text-base shrink-0" />
                <span>{dropdownsError}</span>
              </div>
              <button
                type="button"
                onClick={handleRefreshAll}
                className={`px-3.5 py-1.5 border rounded-sm text-xs font-black ${
                  isDark
                    ? 'bg-tactical-surface1 border-tactical-danger/50 text-tactical-danger'
                    : 'bg-white border-red-400 text-red-800'
                }`}
              >
                تلاش مجدد
              </button>
            </div>
          )}

          <div
            role="tablist"
            aria-label="بخش‌های تنظیمات سیستم"
            className={`px-6 pt-4 border-b overflow-x-auto no-scrollbar ${
              isDark
                ? 'bg-tactical-canvas/60 border-slate-400/15'
                : 'bg-tactical-lightCanvas/70 border-slate-900/15'
            }`}
          >
            <div className="flex flex-nowrap gap-2 min-w-max">
              {TABS_CONFIG.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleTabChange(tab.id)}
                    className={`min-h-[42px] px-4 py-2.5 text-xs font-black border-t border-x rounded-t-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap -mb-[1px] ${
                      isSelected
                        ? isDark
                          ? 'bg-tactical-surface1 text-tactical-cyan border-slate-400/25 border-t-2 border-t-tactical-cyan'
                          : 'bg-white text-brand-700 border-slate-900/20 border-t-2 border-t-brand-700'
                        : isDark
                        ? 'bg-tactical-surface2/60 text-slate-400 border-transparent hover:text-slate-200 hover:bg-tactical-hover'
                        : 'bg-tactical-lightElevated/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                  >
                    <span className="text-sm">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6 md:p-8">
            {activeTab === 'employment-types' && <EmploymentTypesSettings />}
            {activeTab === 'positions' && <PositionsSettings />}
            {activeTab === 'skill-levels' && <SkillLevelsSettings />}
            {activeTab === 'leave-types' && <LeaveTypesSettings />}
            {activeTab === 'location-policies' && <LocationPoliciesSettings />}
            {activeTab === 'reminders' && <ReminderSettings />}
          </div>

          <div
            className={`px-6 py-3.5 border-t flex items-center gap-2.5 text-xs font-medium ${
              isDark
                ? 'bg-tactical-surface2/70 border-slate-400/15 text-slate-400'
                : 'bg-tactical-lightElevated/50 border-slate-900/15 text-slate-600'
            }`}
          >
            <FaInfoCircle className={`shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
            <span>
              تغییرات اعمال‌شده در این بخش به‌صورت آنی در تمام ماژول‌های پرسنلی، قراردادها و محاسبات حقوقی اعمال می‌شود.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SettingsScreen;