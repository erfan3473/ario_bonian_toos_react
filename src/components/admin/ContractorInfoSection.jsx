import React from 'react';
import { useSelector } from 'react-redux';
import { FaBuilding, FaInfoCircle } from 'react-icons/fa';

const ContractorInfoSection = ({ isViewMode = true, isDark: isDarkProp }) => {
  const reduxMode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : reduxMode === 'dark';

  const contractorInfo = {
    company_name: 'شرکت آریو بنیان توس',
    ceo_name: 'کوهزاد صادقی',
    legal_address: 'مشهد، خیابان فلسطین ۱۴',
    registration_number: '۵۴۱۲۳',
  };

  const renderField = (label, value) => (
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
          <FaBuilding className={isDark ? 'text-tactical-amber' : 'text-amber-700'} />
          <span>بخش دوم | مشخصات حقوقی پیمانکار (طرف اول قرارداد)</span>
        </span>
        <span className={isDark ? 'text-tactical-amber' : 'text-amber-700'}>ثابت سازمانی</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {renderField('نام شرکت پیمانکار', contractorInfo.company_name)}
        {renderField('نام و نام خانوادگی مدیرعامل', contractorInfo.ceo_name)}
        {renderField('شماره ثبت', contractorInfo.registration_number)}
        {renderField('نشانی قانونی شرکت', contractorInfo.legal_address)}
      </div>

      {!isViewMode && (
        <div
          className={`px-3.5 py-2.5 border-r-4 border flex items-center gap-2.5 text-xs ${
            isDark
              ? 'bg-tactical-amber/10 border-tactical-amber/30 border-r-tactical-amber text-tactical-amber'
              : 'bg-amber-50 border-amber-300 border-r-amber-600 text-amber-900'
          }`}
        >
          <FaInfoCircle className="shrink-0" />
          <span>مشخصات حقوقی شرکت پیمانکار به‌صورت سیستمی قفل شده و غیرقابل تغییر است.</span>
        </div>
      )}
    </section>
  );
};

export default ContractorInfoSection;