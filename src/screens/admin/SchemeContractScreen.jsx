import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams, useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  getSchemeContracts,
  getJobClasses,
  getJobGroups,
  createSchemeContract,
  updateSchemeContract,
  recalculateSchemeContract,
  clearError,
} from '../../features/admin/adminSchemeSlice';
import { fetchContracts, updateContract } from '../../features/admin/contractsSlice';
import { fetchUserDetail } from '../../features/admin/usersSlice';
import { fetchProjects } from '../../features/projects/projectSlice';
import EmployeeInfoSection from '../../components/admin/EmployeeInfoSection';
import ContractorInfoSection from '../../components/admin/ContractorInfoSection';
import FormattedInfoField from '../../components/admin/FormattedInfoField';
import JalaliDatePicker from '../../components/JalaliDatePicker';
import { formatJalaliDate, calculateDuration } from '../../utils/dateUtils';
import { formatNumberPersian } from '../../utils/numberUtils';
import {
  FaFileSignature,
  FaArrowRight,
  FaEdit,
  FaSave,
  FaTimes,
  FaSyncAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaBriefcase,
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaFileAlt,
  FaCalculator,
  FaChevronDown,
} from 'react-icons/fa';

const RATES_1404 = {
  CHILD_ALLOWANCE: 10390968,
  HOUSING_ALLOWANCE: 9000000,
  FOOD_ALLOWANCE: 22000000,
  MARRIAGE_ALLOWANCE: 5000000,
};

const SchemeContractScreen = () => {
  const [searchParams] = useSearchParams();
  const { id: routeSchemeId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const errorAlertRef = useRef(null);

  const employeeParamId = searchParams.get('employee');
  const contractParamId = searchParams.get('contract');

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const {
    contracts = [],
    jobClasses = [],
    jobGroups = [],
    loading: schemeLoading,
    error,
  } = useSelector((state) => state.adminScheme || {});

  const { selectedUser = null } = useSelector((state) => state.admin.users || {});

  const { contracts: stateContracts = [], list: stateList = [] } = useSelector(
    (state) => state.admin.contracts || {}
  );
  const adminContracts = stateContracts.length > 0 ? stateContracts : stateList;

  const { list: projects = [] } = useSelector((state) => state.projects || {});

  const [selectedContractId, setSelectedContractId] = useState(contractParamId || '');
  const [isViewMode, setIsViewMode] = useState(true);
  const [loadingForm, setLoadingForm] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [actionFeedback, setActionFeedback] = useState({ type: null, message: '' });

  const initialFormState = {
    id: null,
    contract: contractParamId || '',
    job_class: '',
    job_group: '',
    scheme_year: 1404,
    service_unit_name: '',
    service_address: '',
    job_wage_monthly: 0,
    seniority_wage_monthly: 0,
    base_difference_wage_monthly: 0,
    base_wage_total_monthly: 0,
    housing_allowance: 0,
    food_allowance: 0,
    child_allowance: 0,
    marriage_allowance: 0,
    shift_allowance: 0,
    other_allowances: 0,
    total_monthly_wage_benefits: 0,
    clause_24_text:
      'انجام کلیه وظایف محوله طبق دستور مافوق و رعایت آیین‌نامه‌های انضباطی و ایمنی کارگاه.',
    marital_status: 'SINGLE',
    children_count: 0,
    military_status: 'NOT_APPLICABLE',
    education_level: '',
    education_field: '',
    birth_date: '',
    birth_place: '',
    issuance_place: '',
    first_name: '',
    last_name: '',
    father_name: '',
    code_meli: '',
    experience_inside_years: 0,
    experience_inside_months: 0,
    experience_outside_years: 0,
    experience_outside_months: 0,
    contract_start_date: '',
    contract_end_date: '',
  };

  const [formData, setFormData] = useState(initialFormState);

  const formatPersianDigits = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
  };

  useEffect(() => {
    if (contractParamId) {
      setSelectedContractId(String(contractParamId));
    }
  }, [contractParamId]);

  const userProfile = selectedUser?.employee_details || {};

  const employeeEmploymentContracts = useMemo(() => {
    const userContracts = userProfile?.contracts || [];
    const merged = userContracts.length > 0 ? userContracts : adminContracts.filter(
      (c) => Number(c.employee) === Number(userProfile?.id)
    );
    return merged.filter((c) => c.contract_type === 'EMPLOYMENT');
  }, [userProfile, adminContracts]);

  useEffect(() => {
    if (!contractParamId && !selectedContractId && employeeEmploymentContracts.length > 0) {
      const preferred =
        employeeEmploymentContracts.find((c) => c.is_active) || employeeEmploymentContracts[0];
      if (preferred) {
        setSelectedContractId(String(preferred.id));
      }
    }
  }, [contractParamId, selectedContractId, employeeEmploymentContracts]);

  const activeContractId = selectedContractId || contractParamId || '';

  const baseContract = useMemo(() => {
    if (!activeContractId) return null;
    return (
      adminContracts.find((c) => Number(c.id) === Number(activeContractId)) ||
      (userProfile?.contracts || []).find((c) => Number(c.id) === Number(activeContractId)) ||
      null
    );
  }, [adminContracts, userProfile, activeContractId]);

  const existingScheme = useMemo(() => {
    if (routeSchemeId) {
      return contracts.find((c) => Number(c.id) === Number(routeSchemeId)) || null;
    }
    if (activeContractId) {
      return contracts.find((c) => Number(c.contract) === Number(activeContractId)) || null;
    }
    return null;
  }, [contracts, routeSchemeId, activeContractId]);

  const hasExistingScheme = Boolean(existingScheme?.id || formData.id);

  const handleBack = useCallback(() => {
    if (employeeParamId && contractParamId) {
      navigate(`/admin/users/${employeeParamId}/contracts`);
      return;
    }
    if (employeeParamId) {
      navigate(`/admin/users/${employeeParamId}`);
      return;
    }
    if (window.history.length > 2) {
      navigate(-1);
      return;
    }
    navigate('/admin/users');
  }, [employeeParamId, contractParamId, navigate]);

  const populateFormFromSources = useCallback(
    (schemeObj) => {
      const profile = selectedUser?.employee_details || {};
      const getValue = (schemeKey, profileKey, defaultValue) => {
        if (
          schemeObj &&
          schemeObj[schemeKey] !== undefined &&
          schemeObj[schemeKey] !== null &&
          schemeObj[schemeKey] !== ''
        ) {
          return schemeObj[schemeKey];
        }
        if (profile && profile[profileKey] !== undefined && profile[profileKey] !== null) {
          return profile[profileKey];
        }
        return defaultValue;
      };

      if (schemeObj) {
        setFormData((prev) => ({
          ...prev,
          ...schemeObj,
          contract: schemeObj.contract || activeContractId,
          first_name: selectedUser?.first_name || '',
          last_name: selectedUser?.last_name || '',
          father_name: profile.father_name || '',
          code_meli: profile.code_meli || '',
          marital_status: getValue('employee_marital_status', 'marital_status', 'SINGLE'),
          children_count: getValue('employee_children_count', 'children_count', 0),
          military_status: getValue('employee_military_status', 'military_status', 'NOT_APPLICABLE'),
          education_level: getValue('employee_education', 'education_level', ''),
          education_field: getValue('employee_field', 'education_field', ''),
          birth_date: getValue('employee_birth_date', 'birth_date', ''),
          birth_place: getValue('employee_birth_place', 'birth_place', ''),
          issuance_place: getValue('employee_issuance_place', 'issuance_place', ''),
          experience_inside_years: getValue('exp_in_years', 'experience_inside_years', 0),
          experience_inside_months: getValue('exp_in_months', 'experience_inside_months', 0),
          experience_outside_years: getValue('exp_out_years', 'experience_outside_years', 0),
          experience_outside_months: getValue('exp_out_months', 'experience_outside_months', 0),
          contract_start_date: baseContract?.start_date || '',
          contract_end_date: baseContract?.end_date || '',
        }));
      } else {
        const defaultProject = baseContract
          ? projects.find((p) => Number(p.id) === Number(baseContract.project_id || baseContract.project))
          : null;

        setFormData((prev) => ({
          ...initialFormState,
          contract: activeContractId,
          first_name: selectedUser?.first_name || '',
          last_name: selectedUser?.last_name || '',
          father_name: profile.father_name || '',
          code_meli: profile.code_meli || '',
          marital_status: profile.marital_status || 'SINGLE',
          children_count: profile.children_count || 0,
          military_status: profile.military_status || 'NOT_APPLICABLE',
          education_level: profile.education_level || '',
          education_field: profile.education_field || '',
          birth_date: profile.birth_date || '',
          birth_place: profile.birth_place || '',
          issuance_place: profile.issuance_place || '',
          experience_inside_years: profile.experience_inside_years || 0,
          experience_inside_months: profile.experience_inside_months || 0,
          experience_outside_years: profile.experience_outside_years || 0,
          experience_outside_months: profile.experience_outside_months || 0,
          service_unit_name: defaultProject?.name || baseContract?.project_name || '',
          service_address: defaultProject?.location_text || '',
          contract_start_date: baseContract?.start_date || '',
          contract_end_date: baseContract?.end_date || '',
          housing_allowance: RATES_1404.HOUSING_ALLOWANCE,
          food_allowance: RATES_1404.FOOD_ALLOWANCE,
        }));
      }
    },
    [selectedUser, activeContractId, baseContract, projects]
  );

  useEffect(() => {
    const loadData = async () => {
      setIsPageLoading(true);
      dispatch(clearError());
      setActionFeedback({ type: null, message: '' });
      try {
        await Promise.all([
          dispatch(getJobClasses()),
          dispatch(getJobGroups({ year: 1404 })),
          dispatch(fetchContracts()),
          dispatch(fetchProjects()),
          contractParamId ? dispatch(getSchemeContracts({ contractId: contractParamId })) : Promise.resolve(),
          employeeParamId ? dispatch(fetchUserDetail(employeeParamId)) : Promise.resolve(),
        ]);
      } finally {
        setDataLoaded(true);
        setIsPageLoading(false);
      }
    };
    loadData();
  }, [dispatch, employeeParamId, contractParamId]);

  useEffect(() => {
    if (dataLoaded && activeContractId && !contractParamId) {
      dispatch(getSchemeContracts({ contractId: activeContractId }));
    }
  }, [dispatch, dataLoaded, activeContractId, contractParamId]);

  useEffect(() => {
    if (!dataLoaded) return;
    if (existingScheme) {
      setIsViewMode(true);
      populateFormFromSources(existingScheme);
    } else {
      setIsViewMode(false);
      populateFormFromSources(null);
    }
  }, [existingScheme, selectedUser, activeContractId, dataLoaded, populateFormFromSources]);

  const handleCancelEdit = () => {
    dispatch(clearError());
    setActionFeedback({ type: null, message: '' });
    if (hasExistingScheme && existingScheme) {
      populateFormFromSources(existingScheme);
      setIsViewMode(true);
      return;
    }
    handleBack();
  };

  const handleJobClassChange = (e) => {
    const jobId = e.target.value;
    const job = jobClasses.find((j) => Number(j.id) === Number(jobId));
    let newGroup = formData.job_group;
    let newWage = formData.job_wage_monthly;
    if (job && job.default_group_number) {
      const targetGroup = jobGroups.find(
        (g) => Number(g.group_number) === Number(job.default_group_number)
      );
      if (targetGroup) {
        newGroup = targetGroup.id;
        newWage = Number(targetGroup.base_monthly_wage);
      }
    }
    setFormData((prev) => ({
      ...prev,
      job_class: jobId,
      job_group: newGroup,
      job_wage_monthly: newWage,
    }));
  };

  const handleJobGroupChange = (e) => {
    const groupId = e.target.value;
    const group = jobGroups.find((g) => Number(g.id) === Number(groupId));
    if (group) {
      setFormData((prev) => ({
        ...prev,
        job_group: groupId,
        job_wage_monthly: Number(group.base_monthly_wage),
      }));
    } else {
      setFormData((prev) => ({ ...prev, job_group: groupId }));
    }
  };

  const handleProjectSelect = (e) => {
    const selectedProjectId = e.target.value;
    const project = projects.find((p) => Number(p.id) === Number(selectedProjectId));
    if (project) {
      setFormData((prev) => ({
        ...prev,
        service_unit_name: project.name,
        service_address: project.location_text || '-',
      }));
    }
  };

  useEffect(() => {
    if (isViewMode) return;
    const count = Number(formData.children_count) || 0;
    const allowance = RATES_1404.CHILD_ALLOWANCE * count;
    setFormData((prev) => ({ ...prev, child_allowance: allowance }));
  }, [formData.children_count, isViewMode]);

  useEffect(() => {
    if (isViewMode) return;
    const isMarried = formData.marital_status === 'MARRIED';
    const allowance = isMarried ? RATES_1404.MARRIAGE_ALLOWANCE : 0;
    setFormData((prev) => ({ ...prev, marriage_allowance: allowance }));
  }, [formData.marital_status, isViewMode]);

  useEffect(() => {
    if (isViewMode) return;
    setFormData((prev) => {
      const updates = {};
      if (!prev.housing_allowance || prev.housing_allowance === 0) {
        updates.housing_allowance = RATES_1404.HOUSING_ALLOWANCE;
      }
      if (!prev.food_allowance || prev.food_allowance === 0) {
        updates.food_allowance = RATES_1404.FOOD_ALLOWANCE;
      }
      if (Object.keys(updates).length > 0) {
        return { ...prev, ...updates };
      }
      return prev;
    });
  }, [isViewMode, formData.housing_allowance, formData.food_allowance]);

  useEffect(() => {
    if (isViewMode) return;
    const jobWage = Number(formData.job_wage_monthly) || 0;
    const seniority = Number(formData.seniority_wage_monthly) || 0;
    const difference = Number(formData.base_difference_wage_monthly) || 0;
    const baseTotal = jobWage + seniority + difference;

    const housing = Number(formData.housing_allowance) || 0;
    const food = Number(formData.food_allowance) || 0;
    const child = Number(formData.child_allowance) || 0;
    const marriage = Number(formData.marriage_allowance) || 0;
    const shift = Number(formData.shift_allowance) || 0;
    const other = Number(formData.other_allowances) || 0;
    const grandTotal = baseTotal + housing + food + child + marriage + shift + other;

    if (
      baseTotal !== formData.base_wage_total_monthly ||
      grandTotal !== formData.total_monthly_wage_benefits
    ) {
      setFormData((prev) => ({
        ...prev,
        base_wage_total_monthly: baseTotal,
        total_monthly_wage_benefits: grandTotal,
      }));
    }
  }, [
    formData.job_wage_monthly,
    formData.seniority_wage_monthly,
    formData.base_difference_wage_monthly,
    formData.housing_allowance,
    formData.food_allowance,
    formData.child_allowance,
    formData.marriage_allowance,
    formData.shift_allowance,
    formData.other_allowances,
    formData.base_wage_total_monthly,
    formData.total_monthly_wage_benefits,
    isViewMode,
  ]);

  const handleInputChange = useCallback((e) => {
    const { name, value, type } = e.target;
    setActionFeedback((prev) => (prev.type ? { type: null, message: '' } : prev));
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  }, []);

  const handleDateChange = useCallback((fieldName, eventOrValue) => {
    const extractedValue =
      eventOrValue && typeof eventOrValue === 'object' && eventOrValue.target
        ? eventOrValue.target.value
        : eventOrValue || '';
    setActionFeedback((prev) => (prev.type ? { type: null, message: '' } : prev));
    setFormData((prev) => ({ ...prev, [fieldName]: extractedValue }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeContractId) {
      const msg = 'شناسه قرارداد پایه برای ثبت حکم طرح طبقه‌بندی مشخص نیست.';
      setActionFeedback({ type: 'error', message: msg });
      toast.error(msg);
      return;
    }

    if (!formData.job_class || !formData.job_group) {
      const msg = 'انتخاب عنوان شغل و گروه شغلی در طرح طبقه‌بندی الزامی است.';
      setActionFeedback({ type: 'error', message: msg });
      toast.error(msg);
      return;
    }

    setLoadingForm(true);
    dispatch(clearError());
    setActionFeedback({ type: null, message: '' });

    try {
      const contractDatesChanged =
        Boolean(baseContract) &&
        (formData.contract_start_date !== (baseContract.start_date || '') ||
          (formData.contract_end_date || '') !== (baseContract.end_date || ''));

      if (contractDatesChanged) {
        await dispatch(
          updateContract({
            contractId: Number(activeContractId),
            data: {
              start_date: formData.contract_start_date,
              end_date: formData.contract_end_date || null,
            },
          })
        ).unwrap();
      }

      const payload = {
        ...formData,
        contract: Number(activeContractId),
        job_class: Number(formData.job_class),
        job_group: Number(formData.job_group),
        scheme_year: Number(formData.scheme_year) || 1404,
        marital_status: formData.marital_status,
        children_count: Number(formData.children_count) || 0,
        military_status: formData.military_status,
        education_level: formData.education_level,
        education_field: formData.education_field,
        birth_date: formData.birth_date || null,
        birth_place: formData.birth_place,
        issuance_place: formData.issuance_place,
        service_address: formData.service_address || '-',
        service_unit_name: formData.service_unit_name || '-',
        clause_24_text: formData.clause_24_text,
      };

      const fieldsToRemove = [
        'first_name',
        'last_name',
        'father_name',
        'code_meli',
        'experience_inside_years',
        'experience_inside_months',
        'experience_outside_years',
        'experience_outside_months',
        'employee_name',
        'employee_code_meli',
        'employee_marital_status',
        'employee_children_count',
        'employee_military_status',
        'employee_education',
        'employee_field',
        'employee_birth_date',
        'employee_birth_place',
        'employee_issuance_place',
        'exp_in_years',
        'exp_in_months',
        'exp_out_years',
        'exp_out_months',
        'job_class_title',
        'job_class_code',
        'job_group_number',
        'contract_start_date',
        'contract_end_date',
      ];
      fieldsToRemove.forEach((f) => delete payload[f]);

      const schemeId = formData.id || existingScheme?.id || null;

      if (schemeId) {
        await dispatch(updateSchemeContract({ id: schemeId, data: payload })).unwrap();
      } else {
        await dispatch(createSchemeContract(payload)).unwrap();
      }

      const successText = contractDatesChanged
        ? 'حکم طرح طبقه‌بندی و تاریخ‌های قرارداد پایه با موفقیت ثبت شد.'
        : 'حکم طرح طبقه‌بندی مشاغل با موفقیت ثبت و ذخیره شد.';

      setActionFeedback({ type: 'success', message: successText });
      toast.success(successText, { id: 'scheme-contract-save-success', duration: 4000 });

      if (employeeParamId) await dispatch(fetchUserDetail(employeeParamId));
      if (activeContractId) {
        await dispatch(getSchemeContracts({ contractId: activeContractId }));
        await dispatch(fetchContracts());
      }

      setIsViewMode(true);
    } catch (err) {
      const errorMessage =
        err?.detail ||
        (typeof err === 'string' ? err : 'خطا در ذخیره‌سازی حکم طرح طبقه‌بندی مشاغل.');
      setActionFeedback({ type: 'error', message: errorMessage });
      toast.error(errorMessage, { id: 'scheme-contract-save-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } finally {
      setLoadingForm(false);
    }
  };

  const handleRecalculate = async () => {
    const schemeId = formData.id || existingScheme?.id;
    if (!schemeId) {
      const msg = 'ابتدا حکم طرح طبقه‌بندی را ذخیره کنید تا محاسبه خودکار فعال شود.';
      setActionFeedback({ type: 'error', message: msg });
      toast.error(msg);
      return;
    }

    setLoadingForm(true);
    try {
      await dispatch(recalculateSchemeContract(schemeId)).unwrap();
      const msg = 'محاسبات مزدی بر اساس جدول گروه شغلی به‌روزرسانی شد.';
      setActionFeedback({ type: 'success', message: msg });
      toast.success(msg);
      if (activeContractId) await dispatch(getSchemeContracts({ contractId: activeContractId }));
    } catch (err) {
      const msg = err?.detail || 'خطا در محاسبه مجدد مبالغ طرح طبقه‌بندی.';
      setActionFeedback({ type: 'error', message: msg });
      toast.error(msg);
    } finally {
      setLoadingForm(false);
    }
  };

  const rawDuration = calculateDuration(
    formData.contract_start_date || baseContract?.start_date,
    formData.contract_end_date || baseContract?.end_date
  );
  const contractDuration = {
    text: rawDuration?.text || 'تعیین نشده',
    days: typeof rawDuration?.days === 'number' ? rawDuration.days : 0,
  };

  if (isPageLoading) {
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
            در حال فراخوانی پرونده طرح طبقه‌بندی مشاغل...
          </div>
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

  const selectedJobClassObj = jobClasses.find((j) => Number(j.id) === Number(formData.job_class));
  const selectedJobGroupObj = jobGroups.find((g) => Number(g.id) === Number(formData.job_group));

  const formattedErrorText =
    actionFeedback.type === 'error'
      ? actionFeedback.message
      : error
      ? typeof error === 'object'
        ? error.detail || 'خطا در پردازش اطلاعات طرح طبقه‌بندی'
        : error
      : null;

  return (
    <div
      dir="rtl"
      className={`min-h-screen pt-6 pb-24 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto space-y-4">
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
                hasExistingScheme
                  ? isDark
                    ? 'bg-tactical-emerald'
                    : 'bg-emerald-600'
                  : isDark
                  ? 'bg-tactical-amber animate-pulse'
                  : 'bg-amber-600 animate-pulse'
              }`}
            />
            <span className="font-bold">واحد طبقه‌بندی مشاغل و احکام مزدی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>شناسه فرم: ۳۳۲۵-۱۲/۸۰-۷۷</span>
            <span className="opacity-35">|</span>
            <span>سال طرح: {formatPersianDigits(formData.scheme_year || 1404)}</span>
            <span className="opacity-35">|</span>
            <span>
              وضعیت حکم:{' '}
              <strong
                className={
                  hasExistingScheme
                    ? isDark
                      ? 'text-tactical-emerald'
                      : 'text-emerald-700'
                    : isDark
                    ? 'text-tactical-amber'
                    : 'text-amber-700'
                }
              >
                {hasExistingScheme ? 'ثبت‌شده در سامانه' : 'در انتظار ثبت اولیه'}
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
          <ol className="flex flex-wrap items-center gap-2 min-w-0">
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
            {employeeParamId && (
              <>
                <li className="opacity-40">/</li>
                <li className="truncate">
                  <Link
                    to={`/admin/users/${employeeParamId}`}
                    className={`font-bold truncate block transition-colors ${
                      isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                    }`}
                  >
                    پرونده {selectedUser?.first_name} {selectedUser?.last_name}
                  </Link>
                </li>
                {contractParamId && (
                  <>
                    <li className="opacity-40">/</li>
                    <li className="shrink-0">
                      <Link
                        to={`/admin/users/${employeeParamId}/contracts`}
                        className={`font-bold transition-colors ${
                          isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                        }`}
                      >
                        قراردادها
                      </Link>
                    </li>
                  </>
                )}
              </>
            )}
            <li className="opacity-40">/</li>
            <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
              قرارداد طرح طبقه‌بندی مشاغل
            </li>
          </ol>

          <button
            type="button"
            onClick={handleBack}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به صفحه قبل</span>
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
                <FaFileSignature className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">
                  قرارداد طرح طبقه‌بندی مشاغل
                </h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {selectedUser
                    ? `پرونده پرسنلی: ${selectedUser.first_name || ''} ${selectedUser.last_name || ''} (کد ملی: ${formatPersianDigits(
                        userProfile.code_meli || 'ثبت نشده'
                      )})`
                    : 'تنظیم حکم شغلی، گروه مزدی و مزایای قانونی'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
              {isViewMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setActionFeedback({ type: null, message: '' });
                    setIsViewMode(false);
                  }}
                  className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                    isDark
                      ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                      : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                  }`}
                >
                  <FaEdit />
                  <span>ویرایش حکم طرح</span>
                </button>
              ) : (
                hasExistingScheme && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                      isDark
                        ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/30'
                        : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                    }`}
                  >
                    <FaTimes />
                    <span>انصراف از ویرایش</span>
                  </button>
                )
              )}
            </div>
          </div>

          {!contractParamId && employeeEmploymentContracts.length > 0 && (
            <div
              className={`px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isDark
                  ? 'bg-tactical-canvas border-slate-400/15'
                  : 'bg-slate-50 border-slate-900/10'
              }`}
            >
              <div className="text-xs">
                <span className="font-black block">انتخاب قرارداد پایه استخدامی</span>
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                  حکم طرح طبقه‌بندی به یکی از قراردادهای رسمی این پرسنل متصل می‌شود
                </span>
              </div>
              <div className="relative sm:w-80">
                <select
                  aria-label="انتخاب قرارداد پایه"
                  value={activeContractId}
                  onChange={(e) => setSelectedContractId(e.target.value)}
                  className={selectBaseClass}
                >
                  {employeeEmploymentContracts.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      قرارداد شماره {formatPersianDigits(c.id)} — {c.project_name}
                    </option>
                  ))}
                </select>
                <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
              </div>
            </div>
          )}

          {!activeContractId && (
            <div
              role="alert"
              className={`mx-6 mt-6 px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
                isDark
                  ? 'bg-tactical-amber/10 border-tactical-amber/30 border-r-tactical-amber text-tactical-amber'
                  : 'bg-amber-50 border-amber-300 border-r-amber-600 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FaExclamationTriangle className="text-base shrink-0" />
                <span>
                  قرارداد پایه رسمی برای این کاربر یافت نشد. ابتدا در بخش قراردادها یک قرارداد استخدامی ثبت کنید.
                </span>
              </div>
              {employeeParamId && (
                <Link
                  to={`/admin/users/${employeeParamId}/contracts`}
                  className={`px-3.5 py-1.5 border rounded-sm text-xs font-black ${
                    isDark
                      ? 'bg-tactical-surface1 border-tactical-amber/50 text-tactical-amber hover:bg-tactical-hover'
                      : 'bg-white border-amber-500 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  ورود به بخش قراردادها
                </Link>
              )}
            </div>
          )}

          <form id="scheme-contract-form" onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
            {formattedErrorText && (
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
                <span>{formattedErrorText}</span>
              </div>
            )}

            <EmployeeInfoSection
              formData={formData}
              isViewMode={isViewMode}
              handleInputChange={handleInputChange}
              handleDateChange={handleDateChange}
              isDark={isDark}
            />

            <ContractorInfoSection isViewMode={isViewMode} isDark={isDark} />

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
                  <FaBriefcase className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>بخش سوم | طبقه‌بندی شغلی و گروه مزدی</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>بندهای ۱۶ تا ۱۸</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="عنوان شغل طرح"
                      value={selectedJobClassObj?.title || formData.job_class_title || '-'}
                      isDark={isDark}
                    />
                  ) : (
                    <>
                      <label htmlFor="job_class" className={labelClass}>
                        عنوان شغل طرح <span className="text-tactical-danger">*</span>
                      </label>
                      <div className="relative">
                        <select
                          id="job_class"
                          name="job_class"
                          value={formData.job_class || ''}
                          onChange={handleJobClassChange}
                          required
                          className={selectBaseClass}
                        >
                          <option value="">انتخاب عنوان شغل...</option>
                          {jobClasses.map((job) => (
                            <option key={job.id} value={job.id}>
                              {formatPersianDigits(job.code)} - {job.title}
                            </option>
                          ))}
                        </select>
                        <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                      </div>
                    </>
                  )}
                </div>

                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="کد شغل"
                      value={formatPersianDigits(
                        selectedJobClassObj?.code || formData.job_class_code || '-'
                      )}
                      isDark={isDark}
                    />
                  ) : (
                    <div>
                      <label className={labelClass}>کد شغل (خودکار)</label>
                      <div
                        className={`w-full min-h-[42px] px-3.5 py-2.5 text-sm border rounded-sm flex items-center font-bold ${
                          isDark
                            ? 'bg-tactical-surface1 border-slate-400/15 text-slate-300'
                            : 'bg-tactical-lightElevated border-slate-900/15 text-slate-700'
                        }`}
                      >
                        {formatPersianDigits(selectedJobClassObj?.code || 'تعیین نشده')}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="گروه شغلی"
                      value={`گروه ${formatPersianDigits(
                        selectedJobGroupObj?.group_number || formData.job_group_number || '-'
                      )}`}
                      isDark={isDark}
                    />
                  ) : (
                    <>
                      <label htmlFor="job_group" className={labelClass}>
                        گروه شغلی <span className="text-tactical-danger">*</span>
                      </label>
                      <div className="relative">
                        <select
                          id="job_group"
                          name="job_group"
                          value={formData.job_group || ''}
                          onChange={handleJobGroupChange}
                          required
                          className={selectBaseClass}
                        >
                          <option value="">انتخاب گروه شغلی...</option>
                          {jobGroups.map((group) => (
                            <option key={group.id} value={group.id}>
                              سال {formatPersianDigits(group.year)} — گروه{' '}
                              {formatPersianDigits(group.group_number)}
                            </option>
                          ))}
                        </select>
                        <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>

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
                  <FaMapMarkerAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>بخش چهارم | محل خدمت و واحد پیمان</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>بند ۱۹</span>
              </div>

              {!isViewMode && (
                <div
                  className={`pb-4 border-b border-dashed ${
                    isDark ? 'border-slate-400/20' : 'border-slate-900/20'
                  }`}
                >
                  <label htmlFor="quick_project_select" className={labelClass}>
                    بارگذاری سریع نشانی از فهرست پروژه‌ها
                  </label>
                  <div className="relative">
                    <select
                      id="quick_project_select"
                      onChange={handleProjectSelect}
                      defaultValue=""
                      className={selectBaseClass}
                    >
                      <option value="">انتخاب پروژه جهت تکمیل خودکار واحد و نشانی...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="نام واحد یا پروژه محل خدمت"
                      value={formData.service_unit_name}
                      isDark={isDark}
                    />
                  ) : (
                    <>
                      <label htmlFor="service_unit_name" className={labelClass}>
                        نام واحد یا پروژه محل خدمت <span className="text-tactical-danger">*</span>
                      </label>
                      <input
                        id="service_unit_name"
                        name="service_unit_name"
                        value={formData.service_unit_name || ''}
                        onChange={handleInputChange}
                        required
                        placeholder="نام پروژه یا کارگاه محل خدمت"
                        className={inputBaseClass}
                      />
                    </>
                  )}
                </div>

                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="نشانی کامل محل خدمت"
                      value={formData.service_address}
                      isDark={isDark}
                    />
                  ) : (
                    <>
                      <label htmlFor="service_address" className={labelClass}>
                        نشانی کامل محل خدمت <span className="text-tactical-danger">*</span>
                      </label>
                      <textarea
                        id="service_address"
                        name="service_address"
                        rows={2}
                        value={formData.service_address || ''}
                        onChange={handleInputChange}
                        required
                        placeholder="نشانی دقیق محل انجام کار"
                        className={inputBaseClass}
                      />
                    </>
                  )}
                </div>
              </div>
            </section>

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
                  <FaCalendarAlt className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'} />
                  <span>بخش پنجم | مدت و بازه زمانی قرارداد</span>
                </span>
                <span className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>
                  همگام با قرارداد پایه
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-5 items-start">
                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="تاریخ شروع قرارداد"
                      value={
                        baseContract?.start_date
                          ? formatPersianDigits(formatJalaliDate(baseContract.start_date))
                          : '-'
                      }
                      isDark={isDark}
                    />
                  ) : (
                    <div>
                      <label className={labelClass}>تاریخ شروع قرارداد</label>
                      <div
                        className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                          isDark
                            ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                            : 'bg-white border-slate-900/20 focus-within:border-brand-700'
                        }`}
                      >
                        <JalaliDatePicker
                          name="contract_start_date"
                          value={formData.contract_start_date}
                          onChange={(val) => handleDateChange('contract_start_date', val)}
                          label=""
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  {isViewMode ? (
                    <FormattedInfoField
                      label="تاریخ پایان قرارداد"
                      value={
                        baseContract?.end_date
                          ? formatPersianDigits(formatJalaliDate(baseContract.end_date))
                          : 'بدون تاریخ پایان (نامحدود)'
                      }
                      isDark={isDark}
                    />
                  ) : (
                    <div>
                      <label className={labelClass}>تاریخ پایان قرارداد</label>
                      <div
                        className={`w-full min-h-[42px] px-3 py-2 border rounded-sm transition-colors flex items-center ${
                          isDark
                            ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan'
                            : 'bg-white border-slate-900/20 focus-within:border-brand-700'
                        }`}
                      >
                        <JalaliDatePicker
                          name="contract_end_date"
                          value={formData.contract_end_date}
                          onChange={(val) => handleDateChange('contract_end_date', val)}
                          label=""
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div
                  className={`md:col-span-2 p-3.5 border-r-4 border ${
                    isDark
                      ? 'bg-tactical-emerald/10 border-tactical-emerald/30 border-r-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-300 border-r-emerald-600'
                  }`}
                >
                  <span
                    className={`block text-xs font-bold mb-1 ${
                      isDark ? 'text-tactical-emerald' : 'text-emerald-800'
                    }`}
                  >
                    مدت کل همکاری در این قرارداد
                  </span>
                  <div className="text-base font-black">
                    {formatPersianDigits(contractDuration.text)}
                  </div>
                  <div className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    مجموع روزهای قرارداد: {formatPersianDigits(contractDuration.days.toLocaleString())} روز
                  </div>
                </div>
              </div>

              {!isViewMode && (
                <div
                  className={`px-3.5 py-2.5 border-r-4 border flex items-center gap-2.5 text-xs ${
                    isDark
                      ? 'bg-tactical-cyan/5 border-slate-400/15 border-r-tactical-cyan text-slate-300'
                      : 'bg-brand-50 border-slate-900/15 border-r-brand-700 text-slate-700'
                  }`}
                >
                  <FaInfoCircle className={isDark ? 'text-tactical-cyan shrink-0' : 'text-brand-700 shrink-0'} />
                  <span>تغییر تاریخ‌های شروع یا پایان در این بخش، روی قرارداد اصلی نیز اعمال می‌شود.</span>
                </div>
              )}
            </section>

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
                  <FaFileAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>بخش ششم | شرح قرارداد و شرح وظایف کلی کارگر</span>
                </span>
                <span className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>بند ۲۴</span>
              </div>

              {isViewMode ? (
                <div
                  className={`text-sm leading-7 p-4 border ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/15 text-slate-200'
                      : 'bg-white border-slate-900/15 text-slate-800'
                  }`}
                >
                  {formData.clause_24_text || '-'}
                </div>
              ) : (
                <div>
                  <label htmlFor="clause_24_text" className={labelClass}>
                    متن شرح وظایف و تعهدات کارگر
                  </label>
                  <textarea
                    id="clause_24_text"
                    name="clause_24_text"
                    rows={3}
                    value={formData.clause_24_text || ''}
                    onChange={handleInputChange}
                    placeholder="شرح وظایف محوله و تعهدات انضباطی..."
                    className={`${inputBaseClass} leading-6`}
                  />
                </div>
              )}
            </section>

            <section
              className={`border p-5 space-y-6 ${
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
                  <FaCalculator className={isDark ? 'text-tactical-amber' : 'text-amber-700'} />
                  <span>بخش هفتم | اقلام مزد مبنا و مزایای ماهانه (ریال)</span>
                </span>
                <span className={isDark ? 'text-tactical-amber' : 'text-amber-700'}>بندهای ۲۲ و ۲۳</span>
              </div>

              {isViewMode ? (
                <div className="space-y-6">
                  <div>
                    <h3 className={`text-xs font-black mb-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      ۱. اقلام مزد مبنا ماهانه
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      <FormattedInfoField
                        label="مزد شغل ماهانه"
                        value={formData.job_wage_monthly}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="پایه سنوات ماهانه"
                        value={formData.seniority_wage_monthly}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="تفاوت مزد مبنا"
                        value={formData.base_difference_wage_monthly}
                        isCurrency
                        isDark={isDark}
                      />
                      <div
                        className={`p-3 border ${
                          isDark
                            ? 'bg-tactical-canvas border-tactical-cyan/30'
                            : 'bg-brand-50 border-brand-600/30'
                        }`}
                      >
                        <FormattedInfoField
                          label="جمع مزد مبنا ماهانه"
                          value={formData.base_wage_total_monthly}
                          isCurrency
                          isDark={isDark}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className={`text-xs font-black mb-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      ۲. مزایای مستمر و رفاهی ماهانه
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                      <FormattedInfoField
                        label="کمک‌هزینه مسکن"
                        value={formData.housing_allowance}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="بن خواروبار"
                        value={formData.food_allowance}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="حق اولاد"
                        value={formData.child_allowance}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="حق تأهل"
                        value={formData.marriage_allowance}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="فوق‌العاده نوبت‌کاری"
                        value={formData.shift_allowance}
                        isCurrency
                        isDark={isDark}
                      />
                      <FormattedInfoField
                        label="سایر مزایا"
                        value={formData.other_allowances}
                        isCurrency
                        isDark={isDark}
                      />
                    </div>
                  </div>

                  <div
                    className={`p-4 border-r-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/20 border-r-tactical-emerald'
                        : 'bg-white border-slate-900/15 border-r-emerald-600'
                    }`}
                  >
                    <span className="text-xs font-black">
                      جمع کل مزد و مزایای ناخالص ماهانه (بند ۲۳):
                    </span>
                    <span
                      className={`text-lg md:text-xl font-black ${
                        isDark ? 'text-tactical-emerald' : 'text-emerald-700'
                      }`}
                    >
                      {formatNumberPersian(formData.total_monthly_wage_benefits)}{' '}
                      <span className="text-xs font-bold opacity-80">ریال</span>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className={`text-xs font-black mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      ۱. اقلام مزد مبنا ماهانه (ریال)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <label htmlFor="job_wage_monthly" className={labelClass}>
                          مزد شغل ماهانه
                        </label>
                        <input
                          id="job_wage_monthly"
                          type="number"
                          dir="ltr"
                          name="job_wage_monthly"
                          value={formData.job_wage_monthly || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label htmlFor="seniority_wage_monthly" className={labelClass}>
                          پایه سنوات ماهانه
                        </label>
                        <input
                          id="seniority_wage_monthly"
                          type="number"
                          dir="ltr"
                          name="seniority_wage_monthly"
                          value={formData.seniority_wage_monthly || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label htmlFor="base_difference_wage_monthly" className={labelClass}>
                          تفاوت مزد مبنا
                        </label>
                        <input
                          id="base_difference_wage_monthly"
                          type="number"
                          dir="ltr"
                          name="base_difference_wage_monthly"
                          value={formData.base_difference_wage_monthly || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>جمع مزد مبنا (محاسبه خودکار)</label>
                        <div
                          className={`w-full min-h-[42px] px-3.5 py-2.5 text-sm border rounded-sm flex items-center justify-between font-black ${
                            isDark
                              ? 'bg-tactical-surface1 border-tactical-cyan/40 text-tactical-cyan'
                              : 'bg-brand-50 border-brand-600/40 text-brand-700'
                          }`}
                        >
                          <span>{formatNumberPersian(formData.base_wage_total_monthly || 0)}</span>
                          <span className="text-[11px] font-bold opacity-80">ریال</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className={`text-xs font-black mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      ۲. مزایای ماهانه بر اساس مصوبات سال ۱۴۰۴ (ریال)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="housing_allowance" className={labelClass}>
                          کمک‌هزینه مسکن
                        </label>
                        <input
                          id="housing_allowance"
                          type="number"
                          dir="ltr"
                          name="housing_allowance"
                          value={formData.housing_allowance || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label htmlFor="food_allowance" className={labelClass}>
                          کمک‌هزینه اقلام مصرفی (بن)
                        </label>
                        <input
                          id="food_allowance"
                          type="number"
                          dir="ltr"
                          name="food_allowance"
                          value={formData.food_allowance || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label htmlFor="child_allowance" className={labelClass}>
                          حق اولاد (محاسبه خودکار)
                        </label>
                        <input
                          id="child_allowance"
                          type="number"
                          dir="ltr"
                          name="child_allowance"
                          value={formData.child_allowance || 0}
                          readOnly
                          className={`${inputBaseClass} text-left opacity-80 cursor-not-allowed`}
                        />
                      </div>

                      <div>
                        <label htmlFor="marriage_allowance" className={labelClass}>
                          حق تأهل (محاسبه خودکار)
                        </label>
                        <input
                          id="marriage_allowance"
                          type="number"
                          dir="ltr"
                          name="marriage_allowance"
                          value={formData.marriage_allowance || 0}
                          readOnly
                          className={`${inputBaseClass} text-left opacity-80 cursor-not-allowed`}
                        />
                      </div>

                      <div>
                        <label htmlFor="shift_allowance" className={labelClass}>
                          فوق‌العاده نوبت‌کاری
                        </label>
                        <input
                          id="shift_allowance"
                          type="number"
                          dir="ltr"
                          name="shift_allowance"
                          value={formData.shift_allowance || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>

                      <div>
                        <label htmlFor="other_allowances" className={labelClass}>
                          سایر مزایای مستمر
                        </label>
                        <input
                          id="other_allowances"
                          type="number"
                          dir="ltr"
                          name="other_allowances"
                          value={formData.other_allowances || 0}
                          onChange={handleInputChange}
                          className={`${inputBaseClass} text-left`}
                        />
                      </div>
                    </div>
                  </div>

                  <div
                    className={`p-4 border-r-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/20 border-r-tactical-emerald'
                        : 'bg-white border-slate-900/15 border-r-emerald-600'
                    }`}
                  >
                    <span className="text-xs font-black">
                      جمع کل مزد و مزایای ناخالص ماهانه (بند ۲۳):
                    </span>
                    <span
                      className={`text-lg md:text-xl font-black ${
                        isDark ? 'text-tactical-emerald' : 'text-emerald-700'
                      }`}
                    >
                      {formatNumberPersian(formData.total_monthly_wage_benefits)}{' '}
                      <span className="text-xs font-bold opacity-80">ریال</span>
                    </span>
                  </div>
                </div>
              )}
            </section>
          </form>

          {(!isViewMode || actionFeedback.type) && (
            <div
              className={`sticky bottom-0 z-20 px-6 py-4 border-t backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
                isDark
                  ? 'bg-tactical-surface2/95 border-slate-400/20'
                  : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
              }`}
            >
              <div aria-live="polite" className="flex items-center min-h-[36px]">
                {actionFeedback.type === 'success' ? (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                      isDark
                        ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                        : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                    }`}
                  >
                    <FaCheckCircle className="shrink-0 text-sm" />
                    <span>{actionFeedback.message}</span>
                  </div>
                ) : actionFeedback.type === 'error' ? (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                      isDark
                        ? 'bg-tactical-danger/15 border-tactical-danger/40 border-r-tactical-danger text-tactical-danger'
                        : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                    }`}
                  >
                    <FaExclamationTriangle className="shrink-0 text-sm" />
                    <span>{actionFeedback.message}</span>
                  </div>
                ) : (
                  <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    تأیید و ثبت نهایی حکم طرح طبقه‌بندی مشاغل در سامانه
                  </span>
                )}
              </div>

              {!isViewMode && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={loadingForm || schemeLoading}
                    className={`min-h-[42px] px-4 py-2.5 text-xs font-bold border rounded-sm transition-colors disabled:opacity-50 ${
                      isDark
                        ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                        : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
                    }`}
                  >
                    انصراف
                  </button>

                  <button
                    type="button"
                    onClick={handleRecalculate}
                    disabled={!hasExistingScheme || loadingForm || schemeLoading}
                    title={
                      !hasExistingScheme
                        ? 'ابتدا حکم را ذخیره کنید تا محاسبه مجدد فعال شود'
                        : 'محاسبه مجدد بر اساس گروه شغلی'
                    }
                    className={`min-h-[42px] px-4 py-2.5 text-xs font-bold border rounded-sm transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                      isDark
                        ? 'bg-tactical-surface1 hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
                        : 'bg-brand-50 hover:bg-brand-100 text-brand-700 border-brand-600/40'
                    }`}
                  >
                    <FaSyncAlt />
                    <span>محاسبه خودکار جدول</span>
                  </button>

                  <button
                    type="submit"
                    form="scheme-contract-form"
                    disabled={loadingForm || schemeLoading || !activeContractId}
                    className={`min-h-[42px] px-6 py-2.5 text-sm font-black rounded-sm transition-colors inline-flex items-center justify-center gap-2 border disabled:opacity-50 disabled:cursor-not-allowed ${
                      isDark
                        ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                    }`}
                  >
                    {loadingForm || schemeLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        <span>در حال ثبت حکم...</span>
                      </>
                    ) : (
                      <>
                        <FaSave />
                        <span>ذخیره نهایی حکم طرح</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default SchemeContractScreen;