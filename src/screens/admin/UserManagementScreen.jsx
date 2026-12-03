import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchUsers } from '../../features/admin/usersSlice';
import {
  fetchPositions,
  fetchSkillLevels,
  fetchEmploymentTypes,
  fetchLeaveTypes,
} from '../../features/admin/dropdownsSlice';
import { fetchProjects } from '../../features/projects/projectSlice';
import UserCard from '../../components/admin/UserCard';
import {
  FaUsers,
  FaSyncAlt,
  FaSearch,
  FaTimes,
  FaUserShield,
  FaUserTie,
  FaUserClock,
  FaExclamationTriangle,
  FaFilter,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const normalizeDigitsToEnglish = (value) => {
  if (!value) return '';
  return String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};

const isStaffAdmin = (user) => Boolean(user?.is_staff || user?.is_admin);

const UserManagementScreen = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilters, setSelectedFilters] = useState(['all']);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { list: users = [], loading = {}, error = {} } = useSelector(
    (state) => state.admin.users || {}
  );
  const positions = useSelector((state) => state.admin.dropdowns?.positions || []);

  const listLoading = Boolean(loading?.list);
  const listError = error?.list || null;

  useEffect(() => {
    dispatch(fetchUsers());
    dispatch(fetchPositions());
    dispatch(fetchSkillLevels());
    dispatch(fetchEmploymentTypes());
    dispatch(fetchLeaveTypes());
    dispatch(fetchProjects());
  }, [dispatch]);

  const stats = useMemo(() => {
    const counts = {
      total: users.length,
      admins: users.filter(isStaffAdmin).length,
      withPosition: users.filter((u) => Boolean(u.employee_details?.position)).length,
      withoutPosition: users.filter(
        (u) => !u.employee_details?.position && !isStaffAdmin(u)
      ).length,
      positions: {},
    };

    positions.forEach((pos) => {
      counts.positions[pos.id] = users.filter((u) => {
        const userPosId = u.employee_details?.position?.id || u.employee_details?.position;
        return Number(userPosId) === Number(pos.id);
      }).length;
    });

    return counts;
  }, [users, positions]);

  const toggleFilter = (filterKey) => {
    if (filterKey === 'all') {
      setSelectedFilters(['all']);
      return;
    }

    let newFilters = selectedFilters.filter((f) => f !== 'all');

    if (newFilters.includes(filterKey)) {
      newFilters = newFilters.filter((f) => f !== filterKey);
    } else {
      newFilters.push(filterKey);
    }

    if (newFilters.length === 0) {
      newFilters = ['all'];
    }

    setSelectedFilters(newFilters);
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedFilters(['all']);
  };

  const filteredUsers = useMemo(() => {
    const rawSearch = searchTerm.trim().toLowerCase();
    const normalizedSearch = normalizeDigitsToEnglish(rawSearch);

    return users.filter((user) => {
      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim().toLowerCase();
      const employeeName = (user.employee_details?.name || '').toLowerCase();
      const email = (user.email || '').toLowerCase();
      const codeMeli = normalizeDigitsToEnglish(user.employee_details?.code_meli || '');
      const phone = normalizeDigitsToEnglish(user.profile?.phone_number || '');
      const employeeId = user.employee_details?.id ? String(user.employee_details.id) : '';

      const matchesSearch =
        !rawSearch ||
        fullName.includes(rawSearch) ||
        employeeName.includes(rawSearch) ||
        email.includes(rawSearch) ||
        (normalizedSearch && codeMeli.includes(normalizedSearch)) ||
        (normalizedSearch && phone.includes(normalizedSearch)) ||
        (normalizedSearch && employeeId === normalizedSearch);

      let matchesCategory = false;

      if (selectedFilters.includes('all')) {
        matchesCategory = true;
      } else {
        if (selectedFilters.includes('admin') && isStaffAdmin(user)) {
          matchesCategory = true;
        }
        if (
          selectedFilters.includes('no_position') &&
          !user.employee_details?.position &&
          !isStaffAdmin(user)
        ) {
          matchesCategory = true;
        }
        if (selectedFilters.includes('with_position') && Boolean(user.employee_details?.position)) {
          matchesCategory = true;
        }

        const userPosId = user.employee_details?.position?.id || user.employee_details?.position;
        if (userPosId && selectedFilters.includes(userPosId)) {
          matchesCategory = true;
        }
      }

      return matchesSearch && matchesCategory;
    });
  }, [users, searchTerm, selectedFilters]);

  const handleUserClick = (userId) => navigate(`/admin/users/${userId}`);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        dispatch(fetchUsers()).unwrap(),
        dispatch(fetchProjects()),
        dispatch(fetchPositions()),
        dispatch(fetchSkillLevels()),
        dispatch(fetchEmploymentTypes()),
        dispatch(fetchLeaveTypes()),
      ]);
      toast.success('فهرست کاربران و اطلاعات سازمانی به‌روزرسانی شد.', {
        id: 'users-list-refresh-success',
        duration: 3000,
      });
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در به‌روزرسانی اطلاعات کاربران.', {
        id: 'users-list-refresh-error',
        duration: 4000,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const hasActiveFilters = searchTerm.trim() !== '' || !selectedFilters.includes('all');

  if (listLoading && users.length === 0) {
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
            در حال فراخوانی فهرست کاربران و پرونده‌های پرسنلی...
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
                listError
                  ? 'bg-tactical-danger'
                  : isDark
                  ? 'bg-tactical-cyan'
                  : 'bg-brand-700'
              }`}
            />
            <span className="font-bold">واحد مدیریت کاربران و سازماندهی نیروی انسانی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>کل افراد: {formatPersianDigits(stats.total)} نفر</span>
            <span className="opacity-35">|</span>
            <span>مدیران سیستم: {formatPersianDigits(stats.admins)} نفر</span>
            <span className="opacity-35">|</span>
            <span>
              نمای فعلی:{' '}
              <strong className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>
                {formatPersianDigits(filteredUsers.length)} نفر
              </strong>
            </span>
          </div>
        </div>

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
                <FaUsers className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">
                  مدیریت کاربران و پرونده‌های پرسنلی
                </h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  پایش اطلاعات هویتی، سمت‌های سازمانی، سطوح دسترسی مدیریتی و وضعیت قراردادها
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-center">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className={`min-h-[42px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                    isDark
                      ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/30'
                      : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                  }`}
                >
                  <FaTimes />
                  <span>پاک‌سازی فیلترها</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRefresh}
                disabled={listLoading || isRefreshing}
                className={`min-h-[42px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
                    : 'bg-white hover:bg-slate-100 text-brand-700 border-brand-700/40'
                }`}
              >
                <FaSyncAlt className={listLoading || isRefreshing ? 'animate-spin' : ''} />
                <span>{listLoading || isRefreshing ? 'در حال بروزرسانی...' : 'بروزرسانی فهرست'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {listError && (
              <div
                role="alert"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FaExclamationTriangle className="text-base shrink-0" />
                  <span>{listError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className={`px-3 py-1 border rounded-sm text-xs font-black ${
                    isDark
                      ? 'bg-tactical-surface1 border-tactical-danger/50 text-tactical-danger'
                      : 'bg-white border-red-400 text-red-800'
                  }`}
                >
                  تلاش مجدد
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => toggleFilter('all')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  selectedFilters.includes('all')
                    ? isDark
                      ? 'bg-tactical-cyan/10 border-tactical-cyan border-r-4'
                      : 'bg-brand-50 border-brand-700 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-xs font-bold ${
                      isDark ? 'text-tactical-cyan' : 'text-brand-700'
                    }`}
                  >
                    کل کاربران سامانه
                  </span>
                  <FaUsers className={`text-sm ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.total)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  تمامی حساب‌های ثبت‌شده
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleFilter('admin')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  selectedFilters.includes('admin')
                    ? isDark
                      ? 'bg-tactical-amber/10 border-tactical-amber border-r-4'
                      : 'bg-amber-50 border-amber-600 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-xs font-bold ${
                      isDark ? 'text-tactical-amber' : 'text-amber-700'
                    }`}
                  >
                    مدیران سیستم
                  </span>
                  <FaUserShield
                    className={`text-sm ${isDark ? 'text-tactical-amber' : 'text-amber-700'}`}
                  />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.admins)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  دارای مجوز پنل مدیریت
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleFilter('with_position')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  selectedFilters.includes('with_position')
                    ? isDark
                      ? 'bg-tactical-emerald/10 border-tactical-emerald border-r-4'
                      : 'bg-emerald-50 border-emerald-600 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-xs font-bold ${
                      isDark ? 'text-tactical-emerald' : 'text-emerald-700'
                    }`}
                  >
                    دارای سمت سازمانی
                  </span>
                  <FaUserTie
                    className={`text-sm ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}
                  />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.withPosition)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  تخصیص‌یافته در چارت سازمانی
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleFilter('no_position')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  selectedFilters.includes('no_position')
                    ? isDark
                      ? 'bg-tactical-danger/10 border-tactical-danger border-r-4'
                      : 'bg-red-50 border-red-600 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-xs font-bold ${
                      isDark ? 'text-tactical-danger' : 'text-red-700'
                    }`}
                  >
                    بدون سمت سازمانی
                  </span>
                  <FaUserClock
                    className={`text-sm ${isDark ? 'text-tactical-danger' : 'text-red-700'}`}
                  />
                </div>
                <div className="text-2xl font-black">
                  {formatPersianDigits(stats.withoutPosition)}
                </div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  در انتظار تعیین جایگاه
                </div>
              </button>
            </div>

            <div
              className={`p-4 border space-y-4 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/15'
                  : 'bg-tactical-lightCanvas border-slate-900/15'
              }`}
            >
              <div className="relative">
                <label htmlFor="users-search-input" className="sr-only">
                  جستجو در فهرست کاربران
                </label>
                <FaSearch
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs pointer-events-none ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                />
                <input
                  id="users-search-input"
                  type="text"
                  placeholder="جستجو بر اساس نام، نام خانوادگی، کد ملی، شماره موبایل یا کد پرسنلی..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full min-h-[42px] pr-10 pl-10 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 ${
                    isDark
                      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
                      : 'bg-white text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
                  }`}
                />
                {searchTerm && (
                  <button
                    type="button"
                    aria-label="پاک کردن متن جستجو"
                    onClick={() => setSearchTerm('')}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 p-1 text-xs ${
                      isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FaTimes />
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-bold ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  <FaFilter className="text-[10px]" />
                  <span>فیلتر ترکیبی بر اساس نقش و سمت سازمانی:</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFilter('all')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                      selectedFilters.includes('all')
                        ? isDark
                          ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                          : 'bg-brand-700 text-white border-brand-900'
                        : isDark
                        ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                        : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                    }`}
                  >
                    همه ({formatPersianDigits(stats.total)})
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFilter('admin')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                      selectedFilters.includes('admin')
                        ? isDark
                          ? 'bg-tactical-amber text-slate-950 border-tactical-amber'
                          : 'bg-amber-600 text-white border-amber-700'
                        : isDark
                        ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                        : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                    }`}
                  >
                    مدیران سیستم ({formatPersianDigits(stats.admins)})
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFilter('no_position')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                      selectedFilters.includes('no_position')
                        ? 'bg-tactical-danger text-white border-tactical-danger'
                        : isDark
                        ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                        : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                    }`}
                  >
                    بدون سمت ({formatPersianDigits(stats.withoutPosition)})
                  </button>

                  {positions.map((pos) => {
                    const isSelected = selectedFilters.includes(pos.id);
                    const count = stats.positions[pos.id] || 0;
                    const posColor = pos.color_hex || '#10B981';

                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => toggleFilter(pos.id)}
                        className={`min-h-[34px] px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors inline-flex items-center gap-2 ${
                          isSelected
                            ? 'text-white'
                            : isDark
                            ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                            : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                        }`}
                        style={
                          isSelected
                            ? { backgroundColor: posColor, borderColor: posColor }
                            : {}
                        }
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: isSelected ? '#FFFFFF' : posColor }}
                        />
                        <span>
                          {pos.title} ({formatPersianDigits(count)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div
                className={`p-12 border border-dashed text-center space-y-4 ${
                  isDark
                    ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                    : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                }`}
              >
                <FaSearch className="text-3xl mx-auto opacity-50" />
                <div className="space-y-1">
                  <p className="text-sm font-black">هیچ کاربری مطابق با جستجو یا فیلترهای انتخابی یافت نشد</p>
                  <p className="text-xs opacity-80">
                    عبارت جستجو را تغییر دهید یا فیلترهای فعال را بازنشانی کنید.
                  </p>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className={`inline-flex items-center gap-2 min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black transition-colors ${
                      isDark
                        ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                    }`}
                  >
                    <FaTimes />
                    <span>نمایش همه کاربران</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredUsers.map((user) => (
                  <UserCard
                    key={user.id}
                    user={user}
                    onClick={() => handleUserClick(user.id)}
                    isDark={isDark}
                  />
                ))}
              </div>
            )}

            {filteredUsers.length > 0 && (
              <div
                className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                  isDark
                    ? 'border-slate-400/15 text-slate-400'
                    : 'border-slate-900/15 text-slate-600'
                }`}
              >
                <span>
                  نمایش {formatPersianDigits(filteredUsers.length)} کاربر از مجموع{' '}
                  {formatPersianDigits(users.length)} کاربر ثبت‌شده در سامانه
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className={`underline font-black ${
                      isDark ? 'text-tactical-cyan' : 'text-brand-700'
                    }`}
                  >
                    بازنشانی فیلترها
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default UserManagementScreen;