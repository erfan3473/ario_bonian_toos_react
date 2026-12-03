import React from 'react';
import { useSelector } from 'react-redux';
import { formatNumberPersian } from '../../utils/numberUtils';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const FormattedInfoField = ({
  label,
  value,
  isNumber = false,
  isCurrency = false,
  isDark: isDarkProp,
}) => {
  const reduxMode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = typeof isDarkProp === 'boolean' ? isDarkProp : reduxMode === 'dark';

  const renderValue = () => {
    if (!value && value !== 0) return '-';

    if (isNumber || isCurrency) {
      const formatted = formatNumberPersian(value);
      return (
        <>
          <span>{formatted}</span>
          {isCurrency && (
            <span className={`text-[11px] mr-1 font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              ریال
            </span>
          )}
        </>
      );
    }

    return formatPersianDigits(value);
  };

  return (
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
      <div className="text-sm font-black">
        {renderValue()}
      </div>
    </div>
  );
};

export default FormattedInfoField;