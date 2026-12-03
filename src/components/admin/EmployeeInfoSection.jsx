import React from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import JalaliDatePicker from '../JalaliDatePicker';
import { formatJalaliDate } from '../../utils/dateUtils';
import { FaIdCard, FaChevronDown } from 'react-icons/fa';

const EDUCATION_OPTIONS = [
  { value: '', label: 'انتخاب مقطع تحصیلی' },
  { value: 'ELEMENTARY', label: 'پایان ابتدایی' },
  { value: 'MIDDLE', label: 'پایان راهنمایی (سیکل)' },
  { value: 'DIPLOMA', label: 'دیپلم' },
  { value: 'ASSOCIATE', label: 'فوق‌دیپلم' },
  { value: 'BACHELOR', label: 'لیسانس' },
  { value: 'MASTER', label: 'فوق‌لیسانس' },
  { value: 'PHD', label: 'دکتری' },
  { value: 'OTHER', label: 'سایر' },
];

const MARITAL_OPTIONS = {
  SINGLE: 'مجرد',
  MARRIED: 'متأهل',
  OTHER: 'سایر',
};

const MILITARY_OPTIONS = {
  DONE: 'پایان خدمت',
  EXEMPT: 'معاف',
  SERVING: 'در حال خدمت',
  NOT_APPLICABLE: 'مشمول نیست',
};

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const EmployeeInfoSection = ({
  formData,
  isViewMode,
  handleInputChange,
  handleDateChange,
  isDark: isDarkProp,
}) => {
  const reduxMode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : reduxMode === 'dark';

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

  const readOnlyCell = (label, value) => (
    <div
      className={`p-3 border ${
        isDark
          ? 'bg-tactical-canvas border-slate-400/15'
          : 'bg-white border-slate-900/10'
      }`}
    >
      <span className={`block text-[11px] mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        {label}
      </span>
      <span className="text-sm font-black block">{value || '-'}</span>
    </div>
  );

  const onDateFieldChange = (val) => {
    if (handleDateChange) {
      handleDateChange('birth_date', val);
    } else if (handleInputChange) {
      handleInputChange({
        target: {
          name: 'birth_date',
          value: val && typeof val === 'object' && val.target ? val.target.value : val || '',
        },
      });
    }
  };

  return (
    <section
      className={`border p-5 space-y-4 ${
        isDark
          ? 'bg-tactical-surface2 border-slate-400/15'
          : 'bg-tactical-lightCanvas border-slate-900/15'
      }`}
    >
      <div
        className={`flex items-center justify-between pb-2.5 border-b text-xs font-bold ${
          isDark ? 'border-slate-400/15 text-slate-300' : 'border-slate-900/15 text-slate-700'
        }`}
      >
        <span className="flex items-center gap-2">
          <FaIdCard className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
          <span>بخش اول | مشخصات هویتی و سجلی کارگر</span>
        </span>
        <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>طرف دوم قرارداد</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {readOnlyCell('نام', formData.first_name)}
        {readOnlyCell('نام خانوادگی', formData.last_name)}
        {readOnlyCell('نام پدر', formData.father_name)}
        {readOnlyCell('کد ملی', formatPersianDigits(formData.code_meli))}

        <div>
          {isViewMode ? (
            readOnlyCell(
              'تاریخ تولد',
              formData.birth_date ? formatPersianDigits(formatJalaliDate(formData.birth_date)) : '-'
            )
          ) : (
            <div>
              <label className={labelClass}>تاریخ تولد</label>
              <div
                className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                  isDark
                    ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                    : 'bg-white border-slate-900/20 focus-within:border-brand-700'
                }`}
              >
                <JalaliDatePicker
                  name="birth_date"
                  value={formData.birth_date}
                  onChange={onDateFieldChange}
                  label=""
                />
              </div>
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('محل تولد', formData.birth_place)
          ) : (
            <div>
              <label htmlFor="scheme_birth_place" className={labelClass}>
                محل تولد
              </label>
              <input
                id="scheme_birth_place"
                type="text"
                name="birth_place"
                value={formData.birth_place || ''}
                onChange={handleInputChange}
                placeholder="شهر محل تولد"
                className={inputBaseClass}
              />
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('محل صدور شناسنامه', formData.issuance_place)
          ) : (
            <div>
              <label htmlFor="scheme_issuance_place" className={labelClass}>
                محل صدور شناسنامه
              </label>
              <input
                id="scheme_issuance_place"
                type="text"
                name="issuance_place"
                value={formData.issuance_place || ''}
                onChange={handleInputChange}
                placeholder="شهر محل صدور"
                className={inputBaseClass}
              />
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('وضعیت تأهل', MARITAL_OPTIONS[formData.marital_status])
          ) : (
            <div>
              <label htmlFor="scheme_marital_status" className={labelClass}>
                وضعیت تأهل
              </label>
              <div className="relative">
                <select
                  id="scheme_marital_status"
                  name="marital_status"
                  value={formData.marital_status || ''}
                  onChange={handleInputChange}
                  className={selectBaseClass}
                >
                  <option value="">انتخاب وضعیت تأهل</option>
                  {Object.entries(MARITAL_OPTIONS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
              </div>
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('تعداد اولاد مشمول', formatPersianDigits(formData.children_count ?? 0))
          ) : (
            <div>
              <label htmlFor="scheme_children_count" className={labelClass}>
                تعداد اولاد مشمول
              </label>
              <input
                id="scheme_children_count"
                type="number"
                min="0"
                dir="ltr"
                name="children_count"
                value={formData.children_count ?? 0}
                onChange={handleInputChange}
                className={`${inputBaseClass} text-left`}
              />
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('وضعیت نظام وظیفه', MILITARY_OPTIONS[formData.military_status])
          ) : (
            <div>
              <label htmlFor="scheme_military_status" className={labelClass}>
                وضعیت نظام وظیفه
              </label>
              <div className="relative">
                <select
                  id="scheme_military_status"
                  name="military_status"
                  value={formData.military_status || ''}
                  onChange={handleInputChange}
                  className={selectBaseClass}
                >
                  <option value="">انتخاب وضعیت سربازی</option>
                  {Object.entries(MILITARY_OPTIONS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
              </div>
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell(
              'آخرین مدرک تحصیلی',
              EDUCATION_OPTIONS.find((opt) => opt.value === formData.education_level)?.label
            )
          ) : (
            <div>
              <label htmlFor="scheme_education_level" className={labelClass}>
                آخرین مدرک تحصیلی
              </label>
              <div className="relative">
                <select
                  id="scheme_education_level"
                  name="education_level"
                  value={formData.education_level || ''}
                  onChange={handleInputChange}
                  className={selectBaseClass}
                >
                  {EDUCATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
              </div>
            </div>
          )}
        </div>

        <div>
          {isViewMode ? (
            readOnlyCell('رشته تحصیلی', formData.education_field)
          ) : (
            <div>
              <label htmlFor="scheme_education_field" className={labelClass}>
                رشته تحصیلی
              </label>
              <input
                id="scheme_education_field"
                type="text"
                name="education_field"
                value={formData.education_field || ''}
                onChange={handleInputChange}
                placeholder="عنوان رشته تحصیلی"
                className={inputBaseClass}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

EmployeeInfoSection.propTypes = {
  formData: PropTypes.object.isRequired,
  isViewMode: PropTypes.bool,
  handleInputChange: PropTypes.func,
  handleDateChange: PropTypes.func,
  isDark: PropTypes.bool,
};

export default EmployeeInfoSection;