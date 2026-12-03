import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchUserDetail } from '../../../features/admin/usersSlice';
import { fetchEmploymentTypes } from '../../../features/admin/dropdownsSlice';
import {
  createContract,
  updateContract,
  deleteContract,
  resetContractUpdateStatus,
} from '../../../features/admin/contractsSlice';
import { fetchProjects } from '../../../features/projects/projectSlice';
import { getSchemeContracts } from '../../../features/admin/adminSchemeSlice';
import JalaliDatePicker from '../../../components/JalaliDatePicker';
import { formatJalaliDate } from '../../../utils/dateUtils';
import {
  FaFileContract,
  FaArrowRight,
  FaPlus,
  FaEdit,
  FaBan,
  FaSave,
  FaTimes,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaLayerGroup,
  FaShieldAlt,
  FaChevronDown,
  FaClipboardList,
} from 'react-icons/fa';

const ContractsPage = () => {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const errorAlertRef = useRef(null);

  const selectedUser = useSelector((state) => state.admin.users.selectedUser);
  const usersLoading = useSelector((state) => state.admin.users.loading);
  const employmentTypes = useSelector((state) => state.admin.dropdowns?.employmentTypes || []);
  const updateStatus = useSelector((state) => state.admin.contracts?.updateStatus || {});
  const projects = useSelector((state) => state.projects?.list || []);
  const schemeContracts = useSelector((state) => state.adminScheme?.contracts || []);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const userLoading = typeof usersLoading === 'object' ? usersLoading?.userDetail : usersLoading;
  const isSubmitting = updateStatus?.loading || false;
  const updateSuccess = updateStatus?.success || false;
  const updateError = updateStatus?.error || null;
  const actionType = updateStatus?.actionType || null;

  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deactivateConfirmId, setDeactivateConfirmId] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const employee = selectedUser?.employee_details;
  const contractsList = employee?.contracts || [];

  const initialFormState = {
    project_id: '',
    employment_type_id: '',
    contract_type: 'EMPLOYMENT',
    start_date: '',
    end_date: '',
    daily_wage: '',
    monthly_salary: '',
    contract_value: '',
    retention_percent: '10',
    insurance_deposit_percent: '5',
    tax_withholding_percent: '3',
    payment_terms: '',
    insurance_clearance_received: false,
    insurance_clearance_date: '',
    is_active: true,
  };

  const [formData, setFormData] = useState(initialFormState);

  const formatPersianDigits = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
  };

  const formatCurrency = (amount) => {
    if (!amount || Number(amount) <= 0) return '۰';
    return Number(amount).toLocaleString('fa-IR');
  };

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    setIsInitializing(true);
    dispatch(resetContractUpdateStatus());

    const fetchAllData = async () => {
      try {
        await Promise.all([
          dispatch(fetchUserDetail(userId)),
          dispatch(fetchProjects()),
          dispatch(fetchEmploymentTypes()),
        ]);
      } finally {
        if (isMounted) setIsInitializing(false);
      }
    };

    fetchAllData();
    return () => {
      isMounted = false;
    };
  }, [dispatch, userId]);

  useEffect(() => {
    if (employee?.id) {
      dispatch(getSchemeContracts({ employeeId: employee.id }));
    }
  }, [dispatch, employee?.id]);

  useEffect(() => {
    if (updateSuccess) {
      const successMessages = {
        create: 'قرارداد جدید با موفقیت ثبت شد.',
        update: 'تغییرات قرارداد با موفقیت ذخیره شد.',
        deactivate: 'قرارداد با موفقیت غیرفعال شد.',
      };
      toast.success(successMessages[actionType] || 'عملیات با موفقیت انجام شد.', {
        id: 'contract-action-success',
        duration: 4000,
      });

      if (actionType === 'create' || actionType === 'update') {
        setFormData(initialFormState);
        setShowNewForm(false);
        setEditingId(null);
      }
      setDeactivateConfirmId(null);
    }
  }, [updateSuccess, actionType]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, {
        id: 'contract-action-error',
        duration: 5000,
      });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const selectedEmploymentType = useMemo(() => {
    return employmentTypes.find((et) => Number(et.id) === Number(formData.employment_type_id));
  }, [employmentTypes, formData.employment_type_id]);

  const showDailyWage =
    selectedEmploymentType?.payment_type === 'daily' ||
    selectedEmploymentType?.payment_type === 'hourly';
  const showMonthlySalary = selectedEmploymentType?.payment_type === 'monthly';
  const showContractValue = selectedEmploymentType?.payment_type === 'contract';
  const canHaveScheme =
    formData.contract_type === 'EMPLOYMENT' && selectedEmploymentType?.payment_type === 'monthly';

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (updateSuccess || updateError) {
      dispatch(resetContractUpdateStatus());
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleDateChange = (fieldName, eventOrValue) => {
    const extractedValue =
      eventOrValue && typeof eventOrValue === 'object' && eventOrValue.target
        ? eventOrValue.target.value
        : eventOrValue || '';
    if (updateSuccess || updateError) {
      dispatch(resetContractUpdateStatus());
    }
    setFormData((prev) => ({ ...prev, [fieldName]: extractedValue }));
  };

  const openNewForm = () => {
    dispatch(resetContractUpdateStatus());
    setFormData(initialFormState);
    setEditingId(null);
    setShowNewForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const startEdit = (contract) => {
    dispatch(resetContractUpdateStatus());
    setEditingId(contract.id);
    setFormData({
      project_id: contract.project_id ? String(contract.project_id) : contract.project ? String(contract.project) : '',
      employment_type_id: contract.employment_type_id
        ? String(contract.employment_type_id)
        : contract.employment_type
        ? String(contract.employment_type)
        : '',
      contract_type: contract.contract_type || 'EMPLOYMENT',
      start_date: contract.start_date || '',
      end_date: contract.end_date || '',
      daily_wage: contract.daily_wage && Number(contract.daily_wage) > 0 ? String(parseInt(contract.daily_wage, 10)) : '',
      monthly_salary:
        contract.monthly_salary && Number(contract.monthly_salary) > 0
          ? String(parseInt(contract.monthly_salary, 10))
          : '',
      contract_value:
        contract.contract_value && Number(contract.contract_value) > 0
          ? String(parseInt(contract.contract_value, 10))
          : '',
      retention_percent: contract.retention_percent ?? '10',
      insurance_deposit_percent: contract.insurance_deposit_percent ?? '5',
      tax_withholding_percent: contract.tax_withholding_percent ?? '3',
      payment_terms: contract.payment_terms || '',
      insurance_clearance_received: Boolean(contract.insurance_clearance_received),
      insurance_clearance_date: contract.insurance_clearance_date || '',
      is_active: contract.is_active ?? true,
    });
    setShowNewForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const cancelForm = () => {
    dispatch(resetContractUpdateStatus());
    setFormData(initialFormState);
    setShowNewForm(false);
    setEditingId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!employee?.id) {
      toast.error('پرونده کارمندی برای این کاربر ثبت نشده است. ابتدا اطلاعات سازمانی را تکمیل کنید.');
      return;
    }

    if (!formData.project_id || !formData.employment_type_id || !formData.start_date) {
      toast.error('انتخاب پروژه، قالب استخدامی و تاریخ شروع قرارداد الزامی است.');
      return;
    }

    if (
      formData.contract_type === 'EMPLOYMENT' &&
      formData.insurance_clearance_received &&
      !formData.insurance_clearance_date
    ) {
      toast.error('در صورت دریافت مفاصا حساب بیمه، ثبت تاریخ دریافت الزامی است.');
      return;
    }

    if (showDailyWage && (!formData.daily_wage || Number(formData.daily_wage) <= 0)) {
      toast.error('وارد کردن مبلغ دستمزد روزانه الزامی است.');
      return;
    }
    if (showMonthlySalary && (!formData.monthly_salary || Number(formData.monthly_salary) <= 0)) {
      toast.error('وارد کردن مبلغ حقوق پایه ماهانه الزامی است.');
      return;
    }
    if (showContractValue && (!formData.contract_value || Number(formData.contract_value) <= 0)) {
      toast.error('وارد کردن مبلغ کل قرارداد پیمانکاری الزامی است.');
      return;
    }

    const payload = {
      employee: employee.id,
      project: Number(formData.project_id),
      employment_type: Number(formData.employment_type_id),
      contract_type: formData.contract_type,
      start_date: formData.start_date,
      end_date: formData.end_date || null,
      daily_wage: showDailyWage && formData.daily_wage ? Number(formData.daily_wage) : 0,
      monthly_salary: showMonthlySalary && formData.monthly_salary ? Number(formData.monthly_salary) : 0,
      contract_value: showContractValue && formData.contract_value ? Number(formData.contract_value) : 0,
      retention_percent: formData.retention_percent !== '' ? Number(formData.retention_percent) : 10,
      insurance_deposit_percent:
        formData.insurance_deposit_percent !== '' ? Number(formData.insurance_deposit_percent) : 5,
      tax_withholding_percent:
        formData.tax_withholding_percent !== '' ? Number(formData.tax_withholding_percent) : 3,
      payment_terms: formData.payment_terms || '',
      insurance_clearance_received: Boolean(formData.insurance_clearance_received),
      insurance_clearance_date: formData.insurance_clearance_received
        ? formData.insurance_clearance_date
        : null,
      is_active: Boolean(formData.is_active),
    };

    if (editingId) {
      dispatch(updateContract({ contractId: editingId, data: payload }));
    } else {
      dispatch(createContract(payload));
    }
  };

  const handleDeactivate = (contractId) => {
    dispatch(deleteContract(contractId));
  };

  const handleGoToScheme = (contract) => {
    navigate(`/admin/scheme-contracts?employee=${selectedUser.id}&contract=${contract.id}`);
  };

  const calculateDuration = (startDate, endDate) => {
    if (!startDate) return 'نامشخص';
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : new Date();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'نامشخص';
    const diffDays = Math.max(0, Math.floor((end - start) / (1000 * 60 * 60 * 24)));
    const months = Math.floor(diffDays / 30);
    const remainingDays = diffDays % 30;
    if (months === 0) return `${formatPersianDigits(remainingDays)} روز`;
    return `${formatPersianDigits(months)} ماه${
      remainingDays > 0 ? ` و ${formatPersianDigits(remainingDays)} روز` : ''
    }`;
  };

  if (isInitializing || userLoading) {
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
            در حال فراخوانی پرونده قراردادهای پرسنلی...
          </div>
        </div>
      </div>
    );
  }

  if (!selectedUser) {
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

  const selectBaseClass = `w-full min-h-[42px] pl-9 pr-3.5 py-2.5 text-sm border rounded-sm appearance-none transition-colors focus:outline-none focus:ring-1 ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40'
      : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30'
  }`;

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  const activeContractsCount = contractsList.filter((c) => c.is_active).length;

  return (
    <div
      dir="rtl"
      className={`min-h-screen pt-6 pb-24 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto space-y-4">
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
                activeContractsCount > 0
                  ? isDark
                    ? 'bg-tactical-emerald'
                    : 'bg-emerald-600'
                  : isDark
                  ? 'bg-tactical-amber'
                  : 'bg-amber-600'
              }`}
            />
            <span className="font-bold">واحد امور قراردادها و احکام کارگزینی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>کل قراردادها: {formatPersianDigits(contractsList.length)}</span>
            <span className="opacity-35">|</span>
            <span>
              قراردادهای فعال:{' '}
              <strong className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>
                {formatPersianDigits(activeContractsCount)} مورد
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
                پرونده {selectedUser.first_name} {selectedUser.last_name}
              </Link>
            </li>
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              مدیریت قراردادها
            </li>
          </ol>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!showNewForm && employee?.id && (
              <button
                type="button"
                onClick={openNewForm}
                className={`inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-black transition-colors ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaPlus className="text-[11px]" />
                <span>ثبت قرارداد جدید</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate(`/admin/users/${userId}`)}
              className={`inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
                isDark
                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                  : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
              }`}
            >
              <FaArrowRight className="text-[11px]" />
              <span>بازگشت به پرونده</span>
            </button>
          </div>
        </nav>

        {!employee && (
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
                برای این حساب کاربری هنوز پرونده پرسنلی ثبت نشده است. پیش از ثبت قرارداد، مشخصات سازمانی را تکمیل کنید.
              </span>
            </div>
            <Link
              to={`/admin/users/${userId}/organizational`}
              className={`px-3 py-1.5 border rounded-sm text-xs font-black ${
                isDark
                  ? 'bg-tactical-surface1 border-tactical-amber/50 text-tactical-amber hover:bg-tactical-hover'
                  : 'bg-white border-amber-500 text-amber-900 hover:bg-amber-100'
              }`}
            >
              تکمیل اطلاعات سازمانی
            </Link>
          </div>
        )}

        {updateError && !showNewForm && (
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

        {showNewForm && (
          <section
            ref={formRef}
            className={`relative border ${
              isDark
                ? 'bg-tactical-surface1 border-slate-400/20'
                : 'bg-tactical-lightSurface border-slate-900/20 shadow-sm'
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
              className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/15'
                  : 'bg-tactical-lightElevated/60 border-slate-900/15'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 border flex items-center justify-center shrink-0 ${
                    isDark
                      ? 'bg-tactical-canvas border-tactical-cyan/40 text-tactical-cyan'
                      : 'bg-white border-brand-700/30 text-brand-700'
                  }`}
                >
                  {editingId ? <FaEdit /> : <FaPlus />}
                </div>
                <div>
                  <h2 className="text-base md:text-lg font-black">
                    {editingId
                      ? `ویرایش قرارداد شماره ${formatPersianDigits(editingId)}`
                      : 'ثبت قرارداد جدید پرسنلی'}
                  </h2>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    تعیین پروژه محل خدمت، الگوی پرداخت، نرخ دستمزد و شرایط حقوقی
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={cancelForm}
                className={`min-h-[36px] px-3 py-1.5 border rounded-sm text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
                }`}
              >
                <FaTimes />
                <span>بستن فرم</span>
              </button>
            </div>

            <form id="contract-editor-form" onSubmit={handleSubmit} className="p-6 md:p-8 space-y-7">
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
                  <span>۰۱ | مشخصات پایه و محل خدمت قرارداد</span>
                  <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>الزامات قراردادی</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="contract_type" className={labelClass}>
                      ماهیت قرارداد <span className="text-tactical-danger">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="contract_type"
                        name="contract_type"
                        value={formData.contract_type}
                        onChange={handleChange}
                        className={selectBaseClass}
                      >
                        <option value="EMPLOYMENT">استخدامی رسمی (مشمول قانون کار و بیمه)</option>
                        <option value="SUBCONTRACT">پیمانکاری / غیررسمی</option>
                      </select>
                      <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="project_id" className={labelClass}>
                      پروژه محل خدمت <span className="text-tactical-danger">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="project_id"
                        name="project_id"
                        value={formData.project_id}
                        onChange={handleChange}
                        required
                        className={selectBaseClass}
                      >
                        <option value="">انتخاب پروژه...</option>
                        {projects.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="employment_type_id" className={labelClass}>
                      قالب استخدامی و پرداخت <span className="text-tactical-danger">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="employment_type_id"
                        name="employment_type_id"
                        value={formData.employment_type_id}
                        onChange={handleChange}
                        required
                        className={selectBaseClass}
                      >
                        <option value="">انتخاب قالب استخدامی...</option>
                        {employmentTypes.map((et) => (
                          <option key={et.id} value={String(et.id)}>
                            {et.description} (
                            {et.payment_type === 'daily'
                              ? 'روزمزد'
                              : et.payment_type === 'monthly'
                              ? 'ماهانه'
                              : et.payment_type === 'contract'
                              ? 'قراردادی'
                              : 'ساعتی'}
                            )
                          </option>
                        ))}
                      </select>
                      <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>
                      تاریخ شروع همکاری <span className="text-tactical-danger">*</span>
                    </label>
                    <div
                      className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700'
                      }`}
                    >
                      <JalaliDatePicker
                        name="start_date"
                        value={formData.start_date}
                        onChange={(val) => handleDateChange('start_date', val)}
                        label=""
                      />
                    </div>
                    {formData.start_date && (
                      <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                        شروع: {formatPersianDigits(formatJalaliDate(formData.start_date))}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>تاریخ پایان (اختیاری)</label>
                    <div
                      className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                          : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700'
                      }`}
                    >
                      <JalaliDatePicker
                        name="end_date"
                        value={formData.end_date}
                        onChange={(val) => handleDateChange('end_date', val)}
                        label=""
                      />
                    </div>
                    {formData.end_date && (
                      <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        پایان: {formatPersianDigits(formatJalaliDate(formData.end_date))}
                      </p>
                    )}
                  </div>

                  {showDailyWage && (
                    <div>
                      <label htmlFor="daily_wage" className={labelClass}>
                        نرخ دستمزد روزانه (تومان) <span className="text-tactical-danger">*</span>
                      </label>
                      <input
                        id="daily_wage"
                        type="number"
                        min="0"
                        name="daily_wage"
                        dir="ltr"
                        value={formData.daily_wage}
                        onChange={handleChange}
                        required
                        placeholder="مثال: 850000"
                        className={`${inputBaseClass} text-left`}
                      />
                      {Number(formData.daily_wage) > 0 && (
                        <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}>
                          معادل {formatCurrency(formData.daily_wage)} تومان در روز
                        </p>
                      )}
                    </div>
                  )}

                  {showMonthlySalary && (
                    <div>
                      <label htmlFor="monthly_salary" className={labelClass}>
                        حقوق پایه ماهانه (تومان) <span className="text-tactical-danger">*</span>
                      </label>
                      <input
                        id="monthly_salary"
                        type="number"
                        min="0"
                        name="monthly_salary"
                        dir="ltr"
                        value={formData.monthly_salary}
                        onChange={handleChange}
                        required
                        placeholder="مثال: 18000000"
                        className={`${inputBaseClass} text-left`}
                      />
                      {Number(formData.monthly_salary) > 0 && (
                        <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}>
                          معادل {formatCurrency(formData.monthly_salary)} تومان در ماه
                        </p>
                      )}
                    </div>
                  )}

                  {showContractValue && (
                    <div>
                      <label htmlFor="contract_value" className={labelClass}>
                        مبلغ کل قرارداد پیمانکاری (تومان) <span className="text-tactical-danger">*</span>
                      </label>
                      <input
                        id="contract_value"
                        type="number"
                        min="0"
                        name="contract_value"
                        dir="ltr"
                        value={formData.contract_value}
                        onChange={handleChange}
                        required
                        placeholder="مبلغ کل قرارداد"
                        className={`${inputBaseClass} text-left`}
                      />
                      {Number(formData.contract_value) > 0 && (
                        <p className={`text-[11px] mt-1 font-bold ${isDark ? 'text-tactical-amber' : 'text-amber-700'}`}>
                          معادل {formatCurrency(formData.contract_value)} تومان
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {canHaveScheme && (
                  <div
                    className={`mt-5 px-4 py-3 border-r-4 border flex items-start gap-3 text-xs leading-relaxed ${
                      isDark
                        ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
                        : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
                    }`}
                  >
                    <FaInfoCircle className={`text-base shrink-0 mt-0.5 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
                    <span>
                      این قرارداد مشمول <strong>طرح طبقه‌بندی مشاغل</strong> است. پس از ثبت نهایی، می‌توانید حکم طرح طبقه‌بندی را از کارت قرارداد تنظیم کنید.
                    </span>
                  </div>
                )}

                <div className="mt-5">
                  <label
                    className={`flex items-center gap-3.5 p-3.5 border rounded-sm cursor-pointer transition-colors ${
                      formData.is_active
                        ? isDark
                          ? 'bg-tactical-emerald/10 border-tactical-emerald/40'
                          : 'bg-emerald-50 border-emerald-400'
                        : isDark
                        ? 'bg-tactical-surface2 border-slate-400/20'
                        : 'bg-tactical-lightCanvas border-slate-900/15'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="is_active"
                      checked={formData.is_active}
                      onChange={handleChange}
                      className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
                    />
                    <div>
                      <span className="font-black text-sm block">وضعیت قرارداد فعال باشد</span>
                      <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        در هر پروژه، برای هر کارمند هم‌زمان تنها یک قرارداد فعال مجاز است.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {showContractValue && (
                <div
                  className={`border p-5 space-y-5 ${
                    isDark
                      ? 'bg-tactical-surface2 border-tactical-amber/30'
                      : 'bg-amber-50/50 border-amber-300'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between pb-2 border-b text-xs font-bold ${
                      isDark ? 'border-slate-400/15 text-tactical-amber' : 'border-amber-300 text-amber-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FaLayerGroup />
                      <span>۰۲ | کسورات قانونی و شرایط پرداخت پیمانکاری</span>
                    </span>
                    <span>ضرایب پیمان</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                      <label htmlFor="retention_percent" className={labelClass}>
                        سپرده حسن انجام کار (درصد)
                      </label>
                      <input
                        id="retention_percent"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        name="retention_percent"
                        dir="ltr"
                        value={formData.retention_percent}
                        onChange={handleChange}
                        className={`${inputBaseClass} text-left`}
                      />
                    </div>

                    <div>
                      <label htmlFor="insurance_deposit_percent" className={labelClass}>
                        سپرده بیمه پیمانکاری (درصد)
                      </label>
                      <input
                        id="insurance_deposit_percent"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        name="insurance_deposit_percent"
                        dir="ltr"
                        value={formData.insurance_deposit_percent}
                        onChange={handleChange}
                        className={`${inputBaseClass} text-left`}
                      />
                    </div>

                    <div>
                      <label htmlFor="tax_withholding_percent" className={labelClass}>
                        مالیات تکلیفی (درصد)
                      </label>
                      <input
                        id="tax_withholding_percent"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        name="tax_withholding_percent"
                        dir="ltr"
                        value={formData.tax_withholding_percent}
                        onChange={handleChange}
                        className={`${inputBaseClass} text-left`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="payment_terms" className={labelClass}>
                      شرایط پرداخت و توضیحات تکمیلی پیمان
                    </label>
                    <textarea
                      id="payment_terms"
                      name="payment_terms"
                      value={formData.payment_terms}
                      onChange={handleChange}
                      rows="2"
                      placeholder="نحوه تسویه صورت‌وضعیت‌ها و تعهدات طرفین..."
                      className={inputBaseClass}
                    />
                  </div>
                </div>
              )}

              {formData.contract_type === 'EMPLOYMENT' && (
                <div
                  className={`border p-5 space-y-4 ${
                    isDark
                      ? 'bg-tactical-surface2 border-slate-400/15'
                      : 'bg-tactical-lightCanvas border-slate-900/15'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between pb-2 border-b text-xs font-bold ${
                      isDark ? 'border-slate-400/15 text-slate-300' : 'border-slate-900/15 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FaShieldAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                      <span>وضعیت مفاصا حساب بیمه</span>
                    </span>
                    <span>کنترل تسویه بیمه</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                    <label
                      className={`flex items-center gap-3 p-3.5 border rounded-sm cursor-pointer transition-colors ${
                        isDark
                          ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/20'
                          : 'bg-white hover:bg-slate-50 border-slate-900/15'
                      }`}
                    >
                      <input
                        type="checkbox"
                        name="insurance_clearance_received"
                        checked={formData.insurance_clearance_received}
                        onChange={handleChange}
                        className="w-5 h-5 accent-cyan-500 cursor-pointer shrink-0"
                      />
                      <span className="font-bold text-sm">مفاصا حساب بیمه دریافت شده است</span>
                    </label>

                    {formData.insurance_clearance_received && (
                      <div>
                        <label className={labelClass}>
                          تاریخ دریافت مفاصا حساب <span className="text-tactical-danger">*</span>
                        </label>
                        <div
                          className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                            isDark
                              ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                              : 'bg-white border-slate-900/20 focus-within:border-brand-700'
                          }`}
                        >
                          <JalaliDatePicker
                            name="insurance_clearance_date"
                            value={formData.insurance_clearance_date}
                            onChange={(val) => handleDateChange('insurance_clearance_date', val)}
                            label=""
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </form>

            <div
              className={`sticky bottom-0 z-20 px-6 py-4 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
                isDark
                  ? 'bg-tactical-surface2/95 border-slate-400/20'
                  : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
              }`}
            >
              <div aria-live="polite" className="flex items-center min-h-[36px]">
                {updateError ? (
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
                    {editingId
                      ? 'تأیید و ثبت تغییرات قرارداد در پرونده پرسنلی'
                      : 'تأیید و ایجاد قرارداد جدید در سامانه'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={cancelForm}
                  disabled={isSubmitting}
                  className={`min-h-[42px] px-5 py-2.5 text-xs font-bold border rounded-sm transition-colors disabled:opacity-50 ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                      : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
                  }`}
                >
                  انصراف
                </button>

                <button
                  type="submit"
                  form="contract-editor-form"
                  disabled={isSubmitting || !employee?.id}
                  className={`min-h-[42px] px-7 py-2.5 text-sm font-black rounded-sm transition-colors flex items-center justify-center gap-2.5 border disabled:opacity-50 disabled:cursor-not-allowed ${
                    isDark
                      ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                      : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>در حال ثبت قرارداد...</span>
                    </>
                  ) : (
                    <>
                      <FaSave />
                      <span>{editingId ? 'ذخیره تغییرات قرارداد' : 'ثبت نهایی قرارداد'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        <section
          className={`border ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15'
              : 'bg-tactical-lightSurface border-slate-900/15 shadow-sm'
          }`}
        >
          <div
            className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/15'
                : 'bg-tactical-lightElevated/60 border-slate-900/15'
            }`}
          >
            <div className="flex items-center gap-3">
              <FaFileContract className={isDark ? 'text-tactical-cyan text-lg' : 'text-brand-700 text-lg'} />
              <h2 className="text-base md:text-lg font-black">
                سوابق و قراردادهای ثبت‌شده ({formatPersianDigits(contractsList.length)})
              </h2>
            </div>

            {updateSuccess && !showNewForm && (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-2 px-3 py-1 border-r-4 border text-xs font-bold ${
                  isDark
                    ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                    : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                }`}
              >
                <FaCheckCircle />
                <span>وضعیت قراردادها با موفقیت به‌روزرسانی شد.</span>
              </div>
            )}
          </div>

          <div className="p-6">
            {contractsList.length === 0 ? (
              <div
                className={`p-10 border border-dashed text-center space-y-4 ${
                  isDark
                    ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                    : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                }`}
              >
                <FaFileContract className="text-3xl mx-auto opacity-50" />
                <div className="space-y-1">
                  <p className="text-sm font-black">هیچ قراردادی برای این پرسنل ثبت نشده است</p>
                  <p className="text-xs opacity-80">
                    برای آغاز محاسبه کارکرد، حضور و غیاب و حقوق و دستمزد، یک قرارداد جدید ثبت کنید.
                  </p>
                </div>
                {employee?.id && !showNewForm && (
                  <button
                    type="button"
                    onClick={openNewForm}
                    className={`inline-flex items-center gap-2 min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black transition-colors ${
                      isDark
                        ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                    }`}
                  >
                    <FaPlus />
                    <span>ثبت اولین قرارداد</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {contractsList.map((contract) => {
                  const hasScheme = schemeContracts.some((sc) => Number(sc.contract) === Number(contract.id));
                  const canAddScheme =
                    contract.contract_type === 'EMPLOYMENT' && Number(contract.monthly_salary) > 0;

                  return (
                    <article
                      key={contract.id}
                      className={`border-r-4 border p-5 transition-colors ${
                        contract.is_active
                          ? isDark
                            ? 'bg-tactical-surface2 border-slate-400/15 border-r-tactical-emerald'
                            : 'bg-white border-slate-900/15 border-r-emerald-600 shadow-sm'
                          : isDark
                          ? 'bg-tactical-canvas/80 border-slate-400/10 border-r-slate-600 opacity-80'
                          : 'bg-tactical-lightCanvas border-slate-900/10 border-r-slate-400 opacity-85'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row justify-between lg:items-start gap-4">
                        <div className="space-y-4 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span
                              className={`px-2 py-0.5 border text-[11px] font-bold ${
                                isDark
                                  ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                                  : 'bg-tactical-lightElevated border-slate-900/15 text-slate-600'
                              }`}
                            >
                              شماره {formatPersianDigits(contract.id)}
                            </span>

                            <h3 className="text-base md:text-lg font-black truncate">
                              {contract.project_name || 'پروژه نامشخص'}
                            </h3>

                            <span
                              className={`text-xs px-2.5 py-0.5 border font-bold ${
                                contract.contract_type === 'EMPLOYMENT'
                                  ? isDark
                                    ? 'bg-tactical-cyan/10 border-tactical-cyan/30 text-tactical-cyan'
                                    : 'bg-brand-50 border-brand-600/30 text-brand-700'
                                  : isDark
                                  ? 'bg-tactical-amber/10 border-tactical-amber/30 text-tactical-amber'
                                  : 'bg-amber-50 border-amber-400 text-amber-800'
                              }`}
                            >
                              {contract.contract_type === 'EMPLOYMENT' ? 'استخدامی رسمی' : 'پیمانکاری'}
                            </span>

                            <span
                              className={`text-xs px-2.5 py-0.5 border font-bold ${
                                contract.is_active
                                  ? isDark
                                    ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                                    : 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                  : isDark
                                  ? 'bg-slate-800 border-slate-700 text-slate-400'
                                  : 'bg-slate-200 border-slate-300 text-slate-700'
                              }`}
                            >
                              {contract.is_active ? 'فعال' : 'غیرفعال'}
                            </span>

                            {hasScheme && (
                              <span
                                className={`text-xs px-2.5 py-0.5 border font-bold ${
                                  isDark
                                    ? 'bg-tactical-cyan/15 border-tactical-cyan/40 text-tactical-cyan'
                                    : 'bg-sky-50 border-sky-400 text-sky-800'
                                }`}
                              >
                                دارای حکم طرح طبقه‌بندی
                              </span>
                            )}
                          </div>

                          <div
                            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-3.5 border text-xs ${
                              isDark
                                ? 'bg-tactical-canvas border-slate-400/15'
                                : 'bg-tactical-lightCanvas border-slate-900/10'
                            }`}
                          >
                            <div>
                              <span className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                قالب استخدامی
                              </span>
                              <span className="font-black text-sm">
                                {contract.employment_type_description || 'ثبت نشده'}
                              </span>
                            </div>

                            <div>
                              <span className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                بازه زمانی و مدت همکاری
                              </span>
                              <span className="font-black text-sm block">
                                {calculateDuration(contract.start_date, contract.end_date)}
                              </span>
                              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                از {formatPersianDigits(formatJalaliDate(contract.start_date))}
                                {contract.end_date
                                  ? ` تا ${formatPersianDigits(formatJalaliDate(contract.end_date))}`
                                  : ' (بدون تاریخ پایان)'}
                              </span>
                            </div>

                            <div className="sm:col-span-2">
                              <span className={`block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                مبلغ و نرخ قرارداد
                              </span>
                              {Number(contract.daily_wage) > 0 && (
                                <span
                                  className={`font-black text-sm block ${
                                    isDark ? 'text-tactical-emerald' : 'text-emerald-700'
                                  }`}
                                >
                                  {formatCurrency(contract.daily_wage)} تومان (دستمزد روزانه)
                                </span>
                              )}
                              {Number(contract.monthly_salary) > 0 && (
                                <span
                                  className={`font-black text-sm block ${
                                    isDark ? 'text-tactical-cyan' : 'text-brand-700'
                                  }`}
                                >
                                  {formatCurrency(contract.monthly_salary)} تومان (حقوق پایه ماهانه)
                                </span>
                              )}
                              {Number(contract.contract_value) > 0 && (
                                <span
                                  className={`font-black text-sm block ${
                                    isDark ? 'text-tactical-amber' : 'text-amber-700'
                                  }`}
                                >
                                  {formatCurrency(contract.contract_value)} تومان (مبلغ کل پیمان)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {canAddScheme && (
                            <button
                              type="button"
                              onClick={() => handleGoToScheme(contract)}
                              className={`min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                hasScheme
                                  ? isDark
                                    ? 'bg-tactical-cyan/10 border-tactical-cyan/40 text-tactical-cyan hover:bg-tactical-cyan/20'
                                    : 'bg-brand-50 border-brand-600/40 text-brand-700 hover:bg-brand-100'
                                  : isDark
                                  ? 'bg-tactical-emerald/10 border-tactical-emerald/40 text-tactical-emerald hover:bg-tactical-emerald/20'
                                  : 'bg-emerald-50 border-emerald-400 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <FaClipboardList />
                              <span>{hasScheme ? 'مشاهده طرح طبقه‌بندی' : 'تنظیم طرح طبقه‌بندی'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => startEdit(contract)}
                            className={`min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                              isDark
                                ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                            }`}
                          >
                            <FaEdit />
                            <span>ویرایش</span>
                          </button>

                          {contract.is_active && (
                            <>
                              {deactivateConfirmId === contract.id ? (
                                <div
                                  className={`flex items-center gap-1.5 p-1 border rounded-sm ${
                                    isDark
                                      ? 'bg-tactical-danger/10 border-tactical-danger/40'
                                      : 'bg-red-50 border-red-300'
                                  }`}
                                >
                                  <span
                                    className={`text-[11px] px-2 font-black ${
                                      isDark ? 'text-tactical-danger' : 'text-red-700'
                                    }`}
                                  >
                                    غیرفعال شود؟
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => handleDeactivate(contract.id)}
                                    className="min-h-[30px] px-2.5 py-1 bg-tactical-danger text-white text-xs font-bold rounded-sm hover:opacity-90 disabled:opacity-50"
                                  >
                                    تأیید
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeactivateConfirmId(null)}
                                    className={`min-h-[30px] px-2.5 py-1 text-xs font-bold rounded-sm border ${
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
                                  onClick={() => setDeactivateConfirmId(contract.id)}
                                  className={`min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                    isDark
                                      ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/30'
                                      : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                                  }`}
                                >
                                  <FaBan />
                                  <span>غیرفعال‌سازی</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ContractsPage;