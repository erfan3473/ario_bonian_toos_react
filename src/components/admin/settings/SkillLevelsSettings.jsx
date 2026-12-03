import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  createSkillLevel,
  updateSkillLevel,
  deleteSkillLevel,
  resetDropdownUpdateStatus,
} from '../../../features/admin/dropdownsSlice';
import {
  FaStar,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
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

const SkillLevelsSettings = () => {
  const dispatch = useDispatch();
  const formRef = useRef(null);
  const errorAlertRef = useRef(null);

  const { skillLevels = [], updateStatus = {} } = useSelector(
    (state) => state.admin.dropdowns || {}
  );
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const isOwnDomain = updateStatus?.domain === 'skillLevel';
  const isSubmitting = Boolean(isOwnDomain && updateStatus?.loading);
  const updateSuccess = Boolean(isOwnDomain && updateStatus?.success);
  const updateError = isOwnDomain ? updateStatus?.error : null;
  const actionType = isOwnDomain ? updateStatus?.actionType : null;

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const sortedSkillLevels = useMemo(() => {
    return [...skillLevels].sort((a, b) => a.level_number - b.level_number);
  }, [skillLevels]);

  const maxMultiplier = useMemo(() => {
    return sortedSkillLevels.reduce((max, s) => Math.max(max, Number(s.wage_multiplier) || 1), 1.5);
  }, [sortedSkillLevels]);

  const initialFormState = {
    level_number: sortedSkillLevels.length + 1,
    title: '',
    wage_multiplier: 1.0,
    description: '',
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    if (updateSuccess) {
      const messages = {
        create: 'سطح مهارت جدید با موفقیت ثبت شد.',
        update: 'تغییرات سطح مهارت با موفقیت ذخیره شد.',
        delete: 'سطح مهارت با موفقیت حذف شد.',
      };
      toast.success(messages[actionType] || 'عملیات با موفقیت انجام شد.', {
        id: 'skill-level-success',
        duration: 4000,
      });

      if (actionType === 'create' || actionType === 'update') {
        setShowForm(false);
        setEditingId(null);
      }
      setDeleteConfirmId(null);
    }
  }, [updateSuccess, actionType]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, { id: 'skill-level-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const openCreateForm = () => {
    dispatch(resetDropdownUpdateStatus());
    const nextLevel =
      sortedSkillLevels.length > 0
        ? Math.max(...sortedSkillLevels.map((s) => Number(s.level_number) || 0)) + 1
        : 1;
    setFormData({
      level_number: nextLevel,
      title: '',
      wage_multiplier: 1.0,
      description: '',
    });
    setEditingId(null);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleEdit = (skill) => {
    dispatch(resetDropdownUpdateStatus());
    setFormData({
      level_number: skill.level_number,
      title: skill.title || '',
      wage_multiplier: skill.wage_multiplier ?? 1.0,
      description: skill.description || '',
    });
    setEditingId(skill.id);
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const closeForm = () => {
    dispatch(resetDropdownUpdateStatus());
    setShowForm(false);
    setEditingId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const levelNumber = parseInt(normalizeDigits(formData.level_number), 10);
    const wageMultiplier = parseFloat(normalizeDigits(formData.wage_multiplier));

    if (!levelNumber || levelNumber < 1) {
      toast.error('شماره سطح مهارت باید عدد صحیح بزرگ‌تر از صفر باشد.');
      return;
    }
    if (!formData.title.trim()) {
      toast.error('وارد کردن عنوان سطح مهارت الزامی است.');
      return;
    }
    if (Number.isNaN(wageMultiplier) || wageMultiplier <= 0) {
      toast.error('ضریب دستمزد باید عددی بزرگ‌تر از صفر باشد.');
      return;
    }

    const payload = {
      level_number: levelNumber,
      title: formData.title.trim(),
      wage_multiplier: wageMultiplier,
      description: formData.description.trim(),
    };

    if (editingId) {
      dispatch(updateSkillLevel({ id: editingId, data: payload }));
    } else {
      dispatch(createSkillLevel(payload));
    }
  };

  const handleConfirmDelete = (id) => {
    dispatch(resetDropdownUpdateStatus());
    dispatch(deleteSkillLevel(id));
  };

  const inputBaseClass = `w-full min-h-[42px] px-3.5 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
      : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
  }`;

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  return (
    <div className="space-y-6">
      <div
        className={`pb-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/15'
        }`}
      >
        <div>
          <h2 className="text-base md:text-lg font-black flex items-center gap-2.5">
            <FaStar className={isDark ? 'text-tactical-amber' : 'text-amber-600'} />
            <span>سطوح مهارت و ضرایب رتبه‌بندی فنی</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            مدیریت رده‌های مهارتی پرسنل و ضریب محاسبه دستمزد هر سطح ({formatPersianDigits(sortedSkillLevels.length)} سطح فعال)
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openCreateForm}
            className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors self-start sm:self-center ${
              isDark
                ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
            }`}
          >
            <FaPlus />
            <span>تعریف سطح مهارت جدید</span>
          </button>
        )}
      </div>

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

      {showForm && (
        <div
          ref={formRef}
          className={`border ${
            isDark
              ? 'bg-tactical-surface2 border-slate-400/20'
              : 'bg-tactical-lightCanvas border-slate-900/20'
          }`}
        >
          <div
            className={`px-5 py-3.5 border-b flex items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/15'
                : 'bg-tactical-lightElevated border-slate-900/15'
            }`}
          >
            <span className="text-sm font-black">
              {editingId ? 'ویرایش مشخصات سطح مهارت' : 'ثبت سطح مهارت جدید'}
            </span>
            <button
              type="button"
              onClick={closeForm}
              className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
              }`}
            >
              <FaTimes />
              <span>بستن فرم</span>
            </button>
          </div>

          <form id="skill-level-form" onSubmit={handleSubmit} className="p-5 md:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label htmlFor="skill_level_number" className={labelClass}>
                  شماره سطح <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="skill_level_number"
                  type="number"
                  min="1"
                  dir="ltr"
                  value={formData.level_number}
                  onChange={(e) => setFormData({ ...formData, level_number: e.target.value })}
                  required
                  className={`${inputBaseClass} text-left`}
                />
              </div>

              <div>
                <label htmlFor="skill_title" className={labelClass}>
                  عنوان سطح مهارت <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="skill_title"
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="مثال: نیروی متخصص"
                  required
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label htmlFor="skill_multiplier" className={labelClass}>
                  ضریب دستمزد <span className="text-tactical-danger">*</span>
                </label>
                <input
                  id="skill_multiplier"
                  type="number"
                  step="0.05"
                  min="0.1"
                  dir="ltr"
                  value={formData.wage_multiplier}
                  onChange={(e) => setFormData({ ...formData, wage_multiplier: e.target.value })}
                  required
                  className={`${inputBaseClass} text-left`}
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="skill_description" className={labelClass}>
                  شرح معیارهای احراز این سطح
                </label>
                <textarea
                  id="skill_description"
                  rows="2"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="توضیحات درباره شرایط و مهارت‌های لازم برای این رده..."
                  className={`${inputBaseClass} resize-none`}
                />
              </div>
            </div>
          </form>

          <div
            className={`sticky bottom-0 z-20 px-5 py-3.5 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[34px]">
              {updateError ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                      : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                  }`}
                >
                  <FaExclamationTriangle className="shrink-0" />
                  <span>{updateError}</span>
                </div>
              ) : (
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {editingId
                    ? 'تأیید و ذخیره تغییرات سطح مهارت'
                    : 'تأیید و ثبت سطح مهارت جدید'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={closeForm}
                disabled={isSubmitting}
                className={`min-h-[40px] px-4 py-2 text-xs font-bold border rounded-sm ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                }`}
              >
                انصراف
              </button>
              <button
                type="submit"
                form="skill-level-form"
                disabled={isSubmitting}
                className={`min-h-[40px] px-6 py-2 text-xs font-black rounded-sm border inline-flex items-center gap-2 disabled:opacity-50 ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaSave />
                <span>
                  {isSubmitting
                    ? 'در حال ثبت...'
                    : editingId
                    ? 'ذخیره تغییرات'
                    : 'ثبت سطح مهارت'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {updateSuccess && !showForm && (
        <div
          aria-live="polite"
          className={`px-4 py-3 border-r-4 border text-xs font-bold flex items-center gap-2.5 ${
            isDark
              ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
              : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
          }`}
        >
          <FaCheckCircle />
          <span>جدول سطوح مهارت با موفقیت به‌روزرسانی شد.</span>
        </div>
      )}

      {sortedSkillLevels.length === 0 ? (
        <div
          className={`p-10 border border-dashed text-center space-y-3 ${
            isDark
              ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
              : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
          }`}
        >
          <FaStar className="text-3xl mx-auto opacity-50" />
          <p className="text-sm font-black">هیچ سطح مهارتی در سامانه تعریف نشده است</p>
          <p className="text-xs opacity-80">
            برای رتبه‌بندی فنی پرسنل، اولین سطح مهارت را تعریف کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedSkillLevels.map((skill) => {
            const fillPercent = Math.min(
              100,
              Math.max(10, Math.round(((Number(skill.wage_multiplier) || 1) / maxMultiplier) * 100))
            );

            return (
              <article
                key={skill.id}
                className={`p-5 border-r-4 border rounded-sm flex flex-col justify-between gap-4 ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-amber'
                    : 'bg-tactical-lightCanvas border-slate-900/15 border-r-amber-600'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 border rounded-sm flex items-center justify-center font-black text-lg shrink-0 ${
                          isDark
                            ? 'bg-tactical-amber/15 border-tactical-amber/50 text-tactical-amber'
                            : 'bg-amber-50 border-amber-400 text-amber-800'
                        }`}
                      >
                        {formatPersianDigits(skill.level_number)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-black text-base truncate">{skill.title}</h3>
                        <span
                          className={`text-xs font-bold ${
                            isDark ? 'text-slate-400' : 'text-slate-600'
                          }`}
                        >
                          رده مهارتی شماره {formatPersianDigits(skill.level_number)}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`px-3 py-1.5 border rounded-sm text-center shrink-0 ${
                        isDark
                          ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      }`}
                    >
                      <div className="text-base font-black">
                        ×{formatPersianDigits(skill.wage_multiplier)}
                      </div>
                      <div className="text-[10px] font-bold opacity-85">ضریب دستمزد</div>
                    </div>
                  </div>

                  {skill.description && (
                    <div
                      className={`p-3 border text-xs leading-relaxed ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/15 text-slate-300'
                          : 'bg-white border-slate-900/10 text-slate-700'
                      }`}
                    >
                      {skill.description}
                    </div>
                  )}

                  <div
                    className={`w-full h-1.5 overflow-hidden ${
                      isDark ? 'bg-tactical-canvas' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`h-full transition-all duration-300 ${
                        isDark ? 'bg-tactical-amber' : 'bg-amber-600'
                      }`}
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>

                <div
                  className={`pt-3 border-t flex flex-wrap items-center justify-end gap-2 ${
                    isDark ? 'border-slate-400/15' : 'border-slate-900/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleEdit(skill)}
                    className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      isDark
                        ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-slate-400/20'
                        : 'bg-white hover:bg-slate-100 text-brand-700 border-slate-900/15'
                    }`}
                  >
                    <FaEdit />
                    <span>ویرایش</span>
                  </button>

                  {deleteConfirmId === skill.id ? (
                    <div
                      className={`flex items-center gap-1.5 p-1 border rounded-sm ${
                        isDark
                          ? 'bg-tactical-danger/10 border-tactical-danger/40'
                          : 'bg-red-50 border-red-300'
                      }`}
                    >
                      <span
                        className={`text-[11px] px-1.5 font-black ${
                          isDark ? 'text-tactical-danger' : 'text-red-700'
                        }`}
                      >
                        حذف شود؟
                      </span>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleConfirmDelete(skill.id)}
                        className="px-2.5 py-1 bg-tactical-danger text-white text-[11px] font-black rounded-sm"
                      >
                        تأیید
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className={`px-2 py-1 text-[11px] font-bold rounded-sm border ${
                          isDark
                            ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        لغو
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(skill.id)}
                      className={`min-h-[36px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                        isDark
                          ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                          : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                      }`}
                    >
                      <FaTrash />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div
        className={`px-4 py-3.5 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
          isDark
            ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
            : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
        }`}
      >
        <FaInfoCircle className={`text-base shrink-0 mt-0.5 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
        <p>
          <strong className="font-black">کاربرد سطوح مهارت:</strong> رده مهارتی هر کارمند در پرونده سازمانی او ثبت می‌شود و مبنای دسته‌بندی فنی و اعمال ضرایب دستمزد در محاسبات کارگزینی قرار می‌گیرد.
        </p>
      </div>
    </div>
  );
};

export default SkillLevelsSettings;