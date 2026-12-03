import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  fetchUserDetail,
  updateEmployee,
  createBeneficiaryCard,
  updateBeneficiaryCard,
  deleteBeneficiaryCard,
  resetUpdateStatus,
} from '../../../features/admin/usersSlice';
import {
  FaMoneyBillWave,
  FaArrowRight,
  FaCreditCard,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaCopy,
  FaCheck,
  FaCheckCircle,
  FaExclamationTriangle,
  FaShieldAlt,
  FaToggleOn,
  FaToggleOff,
  FaWifi,
} from 'react-icons/fa';

const IBAN_BANK_CODES = {
  '010': { name: 'بانک مرکزی', color: '#1E3A8A', accent: '#3B82F6', emblem: 'central' },
  '011': { name: 'بانک صنعت و معدن', color: '#0F766E', accent: '#14B8A6', emblem: 'industry' },
  '012': { name: 'بانک ملت', color: '#BE123C', accent: '#F43F5E', emblem: 'mellat' },
  '013': { name: 'بانک رفاه کارگران', color: '#1D4ED8', accent: '#60A5FA', emblem: 'refah' },
  '014': { name: 'بانک مسکن', color: '#EA580C', accent: '#FB923C', emblem: 'maskan' },
  '015': { name: 'بانک سپه', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '016': { name: 'بانک کشاورزی', color: '#15803D', accent: '#22C55E', emblem: 'keshavarzi' },
  '017': { name: 'بانک ملی ایران', color: '#B45309', accent: '#F59E0B', emblem: 'melli' },
  '018': { name: 'بانک تجارت', color: '#1E40AF', accent: '#38BDF8', emblem: 'tejarat' },
  '019': { name: 'بانک صادرات ایران', color: '#0369A1', accent: '#38BDF8', emblem: 'saderat' },
  '020': { name: 'بانک توسعه صادرات', color: '#0284C7', accent: '#7DD3FC', emblem: 'saderat' },
  '021': { name: 'پست بانک ایران', color: '#047857', accent: '#34D399', emblem: 'post' },
  '022': { name: 'بانک توسعه تعاون', color: '#0D9488', accent: '#2DD4BF', emblem: 'taavon' },
  '051': { name: 'مؤسسه اعتباری توسعه', color: '#4338CA', accent: '#818CF8', emblem: 'default' },
  '052': { name: 'بانک قوامین (سپه)', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '053': { name: 'بانک کارآفرین', color: '#059669', accent: '#34D399', emblem: 'karafarin' },
  '054': { name: 'بانک پارسیان', color: '#9A3412', accent: '#F97316', emblem: 'parsian' },
  '055': { name: 'بانک اقتصاد نوین', color: '#6D28D9', accent: '#A78BFA', emblem: 'enbank' },
  '056': { name: 'بانک سامان', color: '#0284C7', accent: '#38BDF8', emblem: 'saman' },
  '057': { name: 'بانک پاسارگاد', color: '#CA8A04', accent: '#FACC15', emblem: 'pasargad' },
  '058': { name: 'بانک سرمایه', color: '#4F46E5', accent: '#818CF8', emblem: 'sarmayeh' },
  '059': { name: 'بانک سینا', color: '#0369A1', accent: '#38BDF8', emblem: 'sina' },
  '060': { name: 'بانک قرض‌الحسنه مهر ایران', color: '#16A34A', accent: '#4ADE80', emblem: 'mehr' },
  '061': { name: 'بانک شهر', color: '#DC2626', accent: '#F87171', emblem: 'shahr' },
  '062': { name: 'بانک آینده', color: '#92400E', accent: '#D97706', emblem: 'ayandeh' },
  '063': { name: 'بانک انصار (سپه)', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '064': { name: 'بانک گردشگری', color: '#E11D48', accent: '#FB7185', emblem: 'gardeshgari' },
  '065': { name: 'بانک حکمت ایرانیان (سپه)', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '066': { name: 'بانک دی', color: '#0891B2', accent: '#22D3EE', emblem: 'dey' },
  '069': { name: 'بانک ایران زمین', color: '#7C3AED', accent: '#C084FC', emblem: 'iranzamin' },
  '070': { name: 'بانک قرض‌الحسنه رسالت', color: '#0284C7', accent: '#38BDF8', emblem: 'resalat' },
  '073': { name: 'بانک کوثر (سپه)', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '075': { name: 'مؤسسه اعتباری ملل', color: '#0F766E', accent: '#2DD4BF', emblem: 'melal' },
  '078': { name: 'بانک خاورمیانه', color: '#D97706', accent: '#FBBF24', emblem: 'middleeast' },
  '079': { name: 'بانک مهر اقتصاد (سپه)', color: '#B91C1C', accent: '#EF4444', emblem: 'sepah' },
  '080': { name: 'مؤسسه اعتباری نور', color: '#2563EB', accent: '#60A5FA', emblem: 'noor' },
  '090': { name: 'بانک مهر ایران', color: '#16A34A', accent: '#4ADE80', emblem: 'mehr' },
  '095': { name: 'بانک ایران ونزوئلا', color: '#0369A1', accent: '#38BDF8', emblem: 'default' },
};

const CARD_BIN_CODES = {
  '603799': '017',
  '589210': '015',
  '627648': '020',
  '207177': '020',
  '627961': '011',
  '603770': '016',
  '639217': '016',
  '628023': '014',
  '627760': '021',
  '502908': '022',
  '627412': '055',
  '622106': '054',
  '639194': '054',
  '627884': '054',
  '502229': '057',
  '639347': '057',
  '627488': '053',
  '502910': '053',
  '621986': '056',
  '639346': '059',
  '639607': '058',
  '636214': '062',
  '502806': '061',
  '504706': '061',
  '502938': '066',
  '603769': '019',
  '610433': '012',
  '991975': '012',
  '627353': '018',
  '585983': '018',
  '589463': '013',
  '639599': '052',
  '627381': '063',
  '505785': '069',
  '606373': '060',
  '504172': '070',
  '505416': '064',
  '636949': '065',
  '505801': '073',
  '606256': '075',
  '585947': '078',
  '639370': '079',
  '507677': '080',
  '628157': '051',
};

const normalizeDigits = (val) => {
  if (!val) return '';
  return String(val)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const extractCleanIbanDigits = (rawIban) => {
  return normalizeDigits(rawIban)
    .replace(/^ir/i, '')
    .replace(/\D/g, '')
    .slice(0, 24);
};

const detectBankInfo = ({ iban = '', cardNumber = '' }) => {
  const cleanCard = normalizeDigits(cardNumber).replace(/\D/g, '');
  if (cleanCard.length >= 6) {
    const bin = cleanCard.slice(0, 6);
    const bankCodeFromBin = CARD_BIN_CODES[bin];
    if (bankCodeFromBin && IBAN_BANK_CODES[bankCodeFromBin]) {
      return { code: bankCodeFromBin, ...IBAN_BANK_CODES[bankCodeFromBin] };
    }
  }

  const ibanDigits = extractCleanIbanDigits(iban);
  if (ibanDigits.length >= 5) {
    const bankCode = ibanDigits.slice(2, 5);
    if (IBAN_BANK_CODES[bankCode]) {
      return { code: bankCode, ...IBAN_BANK_CODES[bankCode] };
    }
  }

  return {
    code: null,
    name: 'شبکه بانکی شتاب',
    color: '#0284C7',
    accent: '#38BDF8',
    emblem: 'default',
  };
};

const formatCardDisplay = (cardNumber) => {
  const digits = normalizeDigits(cardNumber).replace(/\D/g, '');
  if (!digits) return '';
  const groups = digits.match(/.{1,4}/g) || [];
  return formatPersianDigits(groups.join('  '));
};

const formatIbanDigitsGrouped = (iban) => {
  const digits = extractCleanIbanDigits(iban);
  if (!digits) return '';
  const groups = digits.match(/.{1,4}/g) || [];
  return formatPersianDigits(groups.join(' '));
};

const BankEmblem = ({ bank }) => {
  const renderGlyph = () => {
    switch (bank.emblem) {
      case 'mellat':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4L19 12L12 20L5 12Z" />
            <path d="M12 8.5L15.5 12L12 15.5L8.5 12Z" fill="currentColor" />
          </g>
        );
      case 'melli':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M5 17V9L12 5L19 9V17" />
            <path d="M9 17V11.5H15V17" />
            <line x1="4" y1="19" x2="20" y2="19" />
          </g>
        );
      case 'sepah':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <polygon points="12,3 14.6,9 21,9.5 16,13.8 17.5,20 12,16.7 6.5,20 8,13.8 3,9.5 9.4,9" />
          </g>
        );
      case 'saderat':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="7.5" />
            <path d="M12 4.5V19.5M4.5 12H19.5" />
            <circle cx="12" cy="12" r="2.5" fill="currentColor" />
          </g>
        );
      case 'tejarat':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
            <path d="M5 7H19M12 7V19" />
            <path d="M7.5 12H16.5" />
          </g>
        );
      case 'keshavarzi':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 19V6" />
            <path d="M12 15C8.5 15 6.5 12.5 6.5 9.5C9.5 9.5 12 11.5 12 15Z" />
            <path d="M12 12C15.5 12 17.5 9.5 17.5 6.5C14.5 6.5 12 8.5 12 12Z" />
          </g>
        );
      case 'maskan':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 11L12 4.5L20 11" />
            <path d="M6.5 9.5V19H17.5V9.5" />
            <rect x="10" y="13" width="4" height="6" />
          </g>
        );
      case 'pasargad':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 18H18" />
            <path d="M8 18V8H16V18" />
            <path d="M7 8L12 4.5L17 8" />
          </g>
        );
      case 'parsian':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 17C6 10.5 10 6 16.5 6C16.5 12.5 12.5 17 6 17Z" />
            <circle cx="15.5" cy="15.5" r="2" fill="currentColor" />
          </g>
        );
      case 'saman':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16.5 7.5H9.5L7.5 11.5H16.5L14.5 16.5H7.5" />
          </g>
        );
      case 'shahr':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="5" y="5" width="6" height="6" />
            <rect x="13" y="5" width="6" height="6" />
            <rect x="5" y="13" width="6" height="6" />
            <rect x="13" y="13" width="6" height="6" fill="currentColor" />
          </g>
        );
      case 'mehr':
      case 'resalat':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="7" />
            <path d="M8.5 12.5L11 15L16 9.5" />
          </g>
        );
      case 'post':
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="6" width="16" height="12" />
            <path d="M4 7L12 13L20 7" />
          </g>
        );
      default:
        return (
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <rect x="4" y="6" width="16" height="12" rx="1" />
            <line x1="4" y1="10.5" x2="20" y2="10.5" />
            <line x1="7.5" y1="14.5" x2="12.5" y2="14.5" />
          </g>
        );
    }
  };

  return (
    <div
      className="w-10 h-10 border flex items-center justify-center shrink-0 text-white shadow-sm"
      style={{
        background: `linear-gradient(135deg, ${bank.color} 0%, ${bank.accent} 100%)`,
        borderColor: 'rgba(255,255,255,0.28)',
      }}
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        {renderGlyph()}
      </svg>
    </div>
  );
};

const CardChipSvg = () => (
  <svg
    viewBox="0 0 42 30"
    className="w-9 h-6 shrink-0"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="emvChipGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="50%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <rect
      x="1"
      y="1"
      width="40"
      height="28"
      rx="3"
      fill="url(#emvChipGrad)"
      stroke="#92400E"
      strokeWidth="1.2"
    />
    <line x1="14" y1="1" x2="14" y2="29" stroke="#78350F" strokeWidth="1" />
    <line x1="28" y1="1" x2="28" y2="29" stroke="#78350F" strokeWidth="1" />
    <line x1="1" y1="10" x2="14" y2="10" stroke="#78350F" strokeWidth="1" />
    <line x1="1" y1="20" x2="14" y2="20" stroke="#78350F" strokeWidth="1" />
    <line x1="28" y1="10" x2="41" y2="10" stroke="#78350F" strokeWidth="1" />
    <line x1="28" y1="20" x2="41" y2="20" stroke="#78350F" strokeWidth="1" />
    <rect x="16" y="8" width="10" height="14" rx="1.5" fill="none" stroke="#78350F" strokeWidth="1" />
  </svg>
);

const ShabaBadgeDisplay = ({ iban, isDark, size = 'md' }) => {
  const grouped = formatIbanDigitsGrouped(iban);
  if (!grouped) {
    return (
      <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        شماره شبا ثبت نشده
      </span>
    );
  }

  return (
    <div dir="ltr" className="inline-flex items-center gap-2 max-w-full">
      <span
        className={`px-2 py-0.5 border text-[11px] font-black tracking-wider shrink-0 ${
          isDark
            ? 'bg-tactical-cyan/15 border-tactical-cyan/50 text-tactical-cyan'
            : 'bg-brand-700 border-brand-900 text-white'
        }`}
      >
        IR
      </span>
      <span
        className={`font-black tracking-wider break-all text-left ${
          size === 'lg' ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
        }`}
      >
        {grouped}
      </span>
    </div>
  );
};

const FinancialPage = () => {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cardFormRef = useRef(null);
  const errorAlertRef = useRef(null);

  const selectedUser = useSelector((state) => state.admin.users.selectedUser);
  const usersLoading = useSelector((state) => state.admin.users.loading);
  const updateStatus = useSelector((state) => state.admin.users.updateStatus);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const userLoading = typeof usersLoading === 'object' ? usersLoading?.userDetail : usersLoading;
  const isSubmitting = Boolean(updateStatus?.loading);
  const updateSuccess = Boolean(updateStatus?.success);
  const updateError = updateStatus?.error || null;
  const actionType = updateStatus?.actionType || null;

  const [isInitializing, setIsInitializing] = useState(true);
  const [copiedKey, setCopiedKey] = useState('');

  const [isEditingPrimary, setIsEditingPrimary] = useState(false);
  const [primaryForm, setPrimaryForm] = useState({
    shaba_number: '',
    bank_account_number: '',
    insurance_code: '',
  });

  const initialCardForm = {
    owner_name: '',
    iban: '',
    card_number: '',
    bank_account_number: '',
    is_active: true,
  };

  const [showCardForm, setShowCardForm] = useState(false);
  const [editingCardId, setEditingCardId] = useState(null);
  const [cardForm, setCardForm] = useState(initialCardForm);
  const [deleteConfirmCardId, setDeleteConfirmCardId] = useState(null);

  const employee = selectedUser?.employee_details;
  const beneficiaryCards = employee?.beneficiary_cards || [];

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    setIsInitializing(true);
    dispatch(resetUpdateStatus());

    const fetchUserData = async () => {
      try {
        await dispatch(fetchUserDetail(userId));
      } finally {
        if (isMounted) setIsInitializing(false);
      }
    };

    fetchUserData();
    return () => {
      isMounted = false;
    };
  }, [dispatch, userId]);

  useEffect(() => {
    if (employee) {
      setPrimaryForm({
        shaba_number: extractCleanIbanDigits(employee.shaba_number),
        bank_account_number: employee.bank_account_number || '',
        insurance_code: employee.insurance_code || '',
      });
    }
  }, [employee]);

  useEffect(() => {
    if (updateSuccess) {
      const messages = {
        updateEmployee: 'مشخصات بانکی و بیمه اصلی با موفقیت ذخیره شد.',
        createCard: 'کارت ذی‌نفع جدید با موفقیت ثبت شد.',
        updateCard: 'اطلاعات کارت ذی‌نفع با موفقیت به‌روزرسانی شد.',
        deleteCard: 'کارت ذی‌نفع با موفقیت حذف شد.',
      };
      toast.success(messages[actionType] || 'تغییرات با موفقیت ثبت شد.', {
        id: 'financial-action-success',
        duration: 4000,
      });

      if (actionType === 'updateEmployee') {
        setIsEditingPrimary(false);
      }
      if (actionType === 'createCard' || actionType === 'updateCard') {
        setShowCardForm(false);
        setEditingCardId(null);
        setCardForm(initialCardForm);
      }
      if (actionType === 'deleteCard') {
        setDeleteConfirmCardId(null);
      }
    }
  }, [updateSuccess, actionType]);

  useEffect(() => {
    if (updateError) {
      toast.error(updateError, { id: 'financial-action-error', duration: 5000 });
      if (errorAlertRef.current) {
        errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [updateError]);

  const handleCopy = async (text, keyLabel, keyId) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(keyId);
      toast.success(`${keyLabel} در حافظه کپی شد.`, { duration: 2000 });
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      toast.error('امکان کپی در حافظه وجود ندارد.');
    }
  };

  const handlePrimaryChange = (e) => {
    const { name, value } = e.target;
    if (updateSuccess || updateError) dispatch(resetUpdateStatus());
    if (name === 'shaba_number') {
      setPrimaryForm((prev) => ({
        ...prev,
        shaba_number: extractCleanIbanDigits(value),
      }));
      return;
    }
    setPrimaryForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrimarySubmit = (e) => {
    e.preventDefault();
    if (!employee?.id) return;

    const cleanShaba = extractCleanIbanDigits(primaryForm.shaba_number);

    if (cleanShaba && cleanShaba.length !== 24) {
      toast.error('شماره شبا اصلی باید دقیقاً ۲۴ رقم عددی بعد از IR باشد.');
      return;
    }

    dispatch(
      updateEmployee({
        employeeId: employee.id,
        data: {
          shaba_number: cleanShaba || null,
          bank_account_number: normalizeDigits(primaryForm.bank_account_number).trim() || null,
          insurance_code: normalizeDigits(primaryForm.insurance_code).trim() || null,
        },
      })
    );
  };

  const openAddCardForm = () => {
    dispatch(resetUpdateStatus());
    setIsEditingPrimary(false);
    setEditingCardId(null);
    const defaultOwner =
      `${selectedUser?.first_name || ''} ${selectedUser?.last_name || ''}`.trim() ||
      employee?.name ||
      '';
    setCardForm({
      ...initialCardForm,
      owner_name: defaultOwner,
    });
    setShowCardForm(true);
    setTimeout(() => {
      cardFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const openEditCardForm = (card) => {
    dispatch(resetUpdateStatus());
    setIsEditingPrimary(false);
    setEditingCardId(card.id);
    setCardForm({
      owner_name: card.owner_name || '',
      iban: extractCleanIbanDigits(card.iban),
      card_number: card.card_number || '',
      bank_account_number: card.bank_account_number || '',
      is_active: Boolean(card.is_active),
    });
    setShowCardForm(true);
    setTimeout(() => {
      cardFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const closeCardForm = () => {
    dispatch(resetUpdateStatus());
    setShowCardForm(false);
    setEditingCardId(null);
    setCardForm(initialCardForm);
  };

  const handleCardInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (updateSuccess || updateError) dispatch(resetUpdateStatus());
    if (name === 'iban') {
      setCardForm((prev) => ({
        ...prev,
        iban: extractCleanIbanDigits(value),
      }));
      return;
    }
    if (name === 'card_number') {
      setCardForm((prev) => ({
        ...prev,
        card_number: normalizeDigits(value).replace(/\D/g, '').slice(0, 16),
      }));
      return;
    }
    setCardForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleCardSubmit = (e) => {
    e.preventDefault();
    if (!employee?.id) return;

    const ownerName = cardForm.owner_name.trim();
    const cleanIbanDigits = extractCleanIbanDigits(cardForm.iban);
    const cleanCardDigits = normalizeDigits(cardForm.card_number).replace(/\D/g, '');
    const cleanAccount = normalizeDigits(cardForm.bank_account_number).trim();

    if (!ownerName) {
      toast.error('وارد کردن نام صاحب حساب الزامی است.');
      return;
    }
    if (cleanIbanDigits.length !== 24) {
      toast.error('شماره شبا باید دقیقاً ۲۴ رقم عددی بعد از IR باشد.');
      return;
    }
    if (cleanCardDigits && cleanCardDigits.length !== 16) {
      toast.error('شماره کارت بانکی باید دقیقاً ۱۶ رقم عددی باشد.');
      return;
    }

    const payload = {
      owner_name: ownerName,
      iban: `IR${cleanIbanDigits}`,
      card_number: cleanCardDigits || null,
      bank_account_number: cleanAccount || null,
      is_active: Boolean(cardForm.is_active),
    };

    if (editingCardId) {
      dispatch(updateBeneficiaryCard({ cardId: editingCardId, data: payload }));
    } else {
      dispatch(createBeneficiaryCard({ employeeId: employee.id, data: payload }));
    }
  };

  const handleToggleCardStatus = (card) => {
    dispatch(resetUpdateStatus());
    dispatch(
      updateBeneficiaryCard({
        cardId: card.id,
        data: { is_active: !card.is_active },
      })
    );
  };

  const handleDeleteCard = (cardId) => {
    dispatch(resetUpdateStatus());
    dispatch(deleteBeneficiaryCard(cardId));
  };

  const primaryBankInfo = useMemo(
    () =>
      detectBankInfo({
        iban: isEditingPrimary ? primaryForm.shaba_number : employee?.shaba_number,
      }),
    [isEditingPrimary, primaryForm.shaba_number, employee?.shaba_number]
  );

  const liveFormBankInfo = useMemo(
    () => detectBankInfo({ iban: cardForm.iban, cardNumber: cardForm.card_number }),
    [cardForm.iban, cardForm.card_number]
  );

  if (isInitializing || userLoading) {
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
            در حال فراخوانی پرونده مالی و کارت‌های بانکی...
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
          isDark
            ? 'bg-tactical-canvas tactical-grid-dark'
            : 'bg-tactical-lightCanvas tactical-grid-light'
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

  const labelClass = `block mb-1.5 text-xs font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  const activeCardsCount = beneficiaryCards.filter((c) => c.is_active).length;

  const renderBankCardShell = ({
    bank,
    ownerName,
    cardNumber,
    iban,
    accountNumber,
    isActive,
    cardKeyPrefix,
    footerActions = null,
    isPreview = false,
  }) => {
    const cleanCard = normalizeDigits(cardNumber).replace(/\D/g, '');
    const cleanIban = extractCleanIbanDigits(iban);

    return (
      <article
        className={`relative border rounded-sm overflow-hidden flex flex-col justify-between transition-opacity ${
          !isActive ? 'opacity-65' : ''
        } ${
          isDark
            ? 'bg-tactical-surface2 border-slate-400/25'
            : 'bg-white border-slate-900/20 shadow-sm'
        }`}
        style={{
          borderTopWidth: '4px',
          borderTopColor: bank.color,
        }}
      >
        <div
          className="relative px-5 py-4 border-b overflow-hidden"
          style={{
            background: isDark
              ? `linear-gradient(125deg, ${bank.color}42 0%, #0B1017 72%, ${bank.accent}24 100%)`
              : `linear-gradient(125deg, ${bank.color}22 0%, #FFFFFF 70%, ${bank.accent}18 100%)`,
            borderColor: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.12)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <BankEmblem bank={bank} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black truncate">{bank.name}</h3>
                  {bank.code && (
                    <span
                      className={`px-1.5 py-0.5 border text-[10px] font-bold shrink-0 ${
                        isDark
                          ? 'bg-tactical-canvas/80 border-slate-400/25 text-slate-300'
                          : 'bg-white/90 border-slate-900/15 text-slate-700'
                      }`}
                    >
                      کد {formatPersianDigits(bank.code)}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] block mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isPreview ? 'پیش‌نمایش کارت بانکی ذی‌نفع' : 'کارت بانکی عضو شبکه شتاب'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <FaWifi
                className={`rotate-90 text-sm ${
                  isDark ? 'text-slate-300/75' : 'text-slate-600/75'
                }`}
                aria-hidden="true"
              />
              <span
                className={`px-2.5 py-0.5 border rounded-sm text-[11px] font-bold ${
                  isActive
                    ? isDark
                      ? 'bg-tactical-emerald/20 border-tactical-emerald/50 text-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-500 text-emerald-800'
                    : isDark
                    ? 'bg-slate-800/90 border-slate-600 text-slate-400'
                    : 'bg-slate-200 border-slate-400 text-slate-700'
                }`}
              >
                {isActive ? 'فعال' : 'غیرفعال'}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-dashed border-slate-400/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <CardChipSvg />
              <div className="min-w-0">
                <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  شماره کارت ۱۶ رقمی
                </span>
                <div
                  dir="ltr"
                  className="text-sm sm:text-base font-black tracking-widest text-left truncate"
                >
                  {cleanCard
                    ? formatCardDisplay(cleanCard)
                    : '••••  ••••  ••••  ••••'}
                </div>
              </div>
            </div>

            {!isPreview && cleanCard && (
              <button
                type="button"
                onClick={() => handleCopy(cleanCard, 'شماره کارت', `${cardKeyPrefix}-card`)}
                className={`min-h-[34px] px-2.5 py-1 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  isDark
                    ? 'bg-tactical-canvas/90 hover:bg-tactical-hover text-slate-200 border-slate-400/25'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/20'
                }`}
              >
                {copiedKey === `${cardKeyPrefix}-card` ? (
                  <FaCheck className="text-tactical-emerald" />
                ) : (
                  <FaCopy />
                )}
                <span>{copiedKey === `${cardKeyPrefix}-card` ? 'کپی شد' : 'کپی کارت'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div
            className={`p-3 border flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/15'
                : 'bg-tactical-lightCanvas border-slate-900/10'
            }`}
          >
            <div className="min-w-0 space-y-1">
              <span className={`block text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                شماره شبا بانکی
              </span>
              <ShabaBadgeDisplay iban={cleanIban} isDark={isDark} />
            </div>

            {!isPreview && cleanIban && (
              <button
                type="button"
                onClick={() => handleCopy(`IR${cleanIban}`, 'شماره شبا', `${cardKeyPrefix}-iban`)}
                className={`min-h-[34px] px-2.5 py-1 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                }`}
              >
                {copiedKey === `${cardKeyPrefix}-iban` ? (
                  <FaCheck className="text-tactical-emerald" />
                ) : (
                  <FaCopy />
                )}
                <span>{copiedKey === `${cardKeyPrefix}-iban` ? 'کپی شد' : 'کپی شبا'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div
              className={`px-3 py-2 border ${
                isDark
                  ? 'bg-tactical-canvas/70 border-slate-400/15'
                  : 'bg-tactical-lightCanvas border-slate-900/10'
              }`}
            >
              <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                نام صاحب حساب
              </span>
              <span className="font-black truncate block">
                {ownerName || 'نام صاحب حساب'}
              </span>
            </div>

            <div
              className={`px-3 py-2 border ${
                isDark
                  ? 'bg-tactical-canvas/70 border-slate-400/15'
                  : 'bg-tactical-lightCanvas border-slate-900/10'
              }`}
            >
              <span className={`block text-[10px] mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                شماره حساب بانکی
              </span>
              <span dir="ltr" className="font-black text-left block truncate">
                {accountNumber ? formatPersianDigits(accountNumber) : 'ثبت نشده'}
              </span>
            </div>
          </div>
        </div>

        {footerActions && (
          <div
            className={`px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? 'bg-tactical-canvas/80 border-slate-400/15'
                : 'bg-tactical-lightCanvas border-slate-900/10'
            }`}
          >
            {footerActions}
          </div>
        )}
      </article>
    );
  };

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
                employee?.shaba_number
                  ? isDark
                    ? 'bg-tactical-emerald'
                    : 'bg-emerald-600'
                  : isDark
                  ? 'bg-tactical-amber'
                  : 'bg-amber-600'
              }`}
            />
            <span className="font-bold">واحد امور مالی، حساب‌های بانکی و کارت‌های ذی‌نفع</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>کارت‌های ذی‌نفع: {formatPersianDigits(beneficiaryCards.length)} کارت</span>
            <span className="opacity-35">|</span>
            <span>
              کارت‌های فعال:{' '}
              <strong className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>
                {formatPersianDigits(activeCardsCount)} مورد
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
              اطلاعات مالی و کارت‌های ذی‌نفع
            </li>
          </ol>

          <button
            type="button"
            onClick={() => navigate(`/admin/users/${userId}`)}
            className={`shrink-0 inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-bold transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به پرونده</span>
          </button>
        </nav>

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

        {!employee ? (
          <div
            role="alert"
            className={`px-4 py-4 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
              isDark
                ? 'bg-tactical-amber/10 border-tactical-amber/30 border-r-tactical-amber text-tactical-amber'
                : 'bg-amber-50 border-amber-300 border-r-amber-600 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <FaExclamationTriangle className="text-base shrink-0" />
              <span>
                برای این حساب کاربری هنوز پرونده پرسنلی ثبت نشده است و امکان مدیریت حساب‌های مالی وجود ندارد.
              </span>
            </div>
            <Link
              to={`/admin/users/${userId}/organizational`}
              className={`px-3.5 py-1.5 border rounded-sm text-xs font-black ${
                isDark
                  ? 'bg-tactical-surface1 border-tactical-amber/50 text-tactical-amber hover:bg-tactical-hover'
                  : 'bg-white border-amber-500 text-amber-900 hover:bg-amber-100'
              }`}
            >
              تکمیل اطلاعات سازمانی
            </Link>
          </div>
        ) : (
          <>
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
                className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4 ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/15'
                    : 'bg-tactical-lightElevated/60 border-slate-900/15'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 border flex items-center justify-center shrink-0 ${
                      isDark
                        ? 'bg-tactical-canvas border-tactical-cyan/40 text-tactical-cyan'
                        : 'bg-white border-brand-700/30 text-brand-700'
                    }`}
                  >
                    <FaMoneyBillWave className="text-lg" />
                  </div>
                  <div>
                    <h1 className="text-base md:text-lg font-black">
                      حساب بانکی اصلی و کد بیمه پرسنل
                    </h1>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      حساب پیش‌فرض واریز حقوق و مزایای {selectedUser.first_name} {selectedUser.last_name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {primaryBankInfo.code && (
                    <div
                      className="px-3 py-1 border rounded-sm text-xs font-black inline-flex items-center gap-2"
                      style={{
                        backgroundColor: `${primaryBankInfo.color}20`,
                        borderColor: primaryBankInfo.color,
                        color: isDark ? '#F8FAFC' : primaryBankInfo.color,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: primaryBankInfo.color }}
                      />
                      <span>{primaryBankInfo.name}</span>
                    </div>
                  )}

                  {!isEditingPrimary ? (
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(resetUpdateStatus());
                        setShowCardForm(false);
                        setIsEditingPrimary(true);
                      }}
                      className={`min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                        isDark
                          ? 'bg-tactical-canvas hover:bg-tactical-hover text-tactical-cyan border-tactical-cyan/40'
                          : 'bg-white hover:bg-slate-100 text-brand-700 border-brand-700/40'
                      }`}
                    >
                      <FaEdit />
                      <span>ویرایش حساب اصلی</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(resetUpdateStatus());
                        setPrimaryForm({
                          shaba_number: extractCleanIbanDigits(employee.shaba_number),
                          bank_account_number: employee.bank_account_number || '',
                          insurance_code: employee.insurance_code || '',
                        });
                        setIsEditingPrimary(false);
                      }}
                      className={`min-h-[38px] px-3.5 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                        isDark
                          ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                          : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                      }`}
                    >
                      <FaTimes />
                      <span>انصراف</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="p-6">
                {isEditingPrimary ? (
                  <form id="primary-financial-form" onSubmit={handlePrimarySubmit} className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      <div>
                        <label htmlFor="primary_shaba" className={labelClass}>
                          شماره شبا اصلی (۲۴ رقم)
                        </label>
                        <div
                          dir="ltr"
                          className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                            isDark
                              ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                              : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                          }`}
                        >
                          <span
                            className={`px-3 flex items-center text-xs font-black border-r select-none shrink-0 ${
                              isDark
                                ? 'bg-tactical-surface2 text-tactical-cyan border-slate-400/20'
                                : 'bg-brand-700 text-white border-brand-900'
                            }`}
                          >
                            IR
                          </span>
                          <input
                            id="primary_shaba"
                            type="text"
                            name="shaba_number"
                            dir="ltr"
                            maxLength={24}
                            value={primaryForm.shaba_number}
                            onChange={handlePrimaryChange}
                            placeholder="060170000000123456789012"
                            className={`w-full min-h-[42px] px-3 py-2.5 text-sm bg-transparent outline-none text-left tracking-wider ${
                              isDark ? 'text-slate-100 placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                            }`}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                            {formatPersianDigits(primaryForm.shaba_number.length)} از ۲۴ رقم
                          </span>
                          {primaryBankInfo.code && (
                            <span
                              className="px-2 py-0.5 border font-bold"
                              style={{
                                backgroundColor: `${primaryBankInfo.color}20`,
                                borderColor: primaryBankInfo.color,
                                color: isDark ? '#F8FAFC' : primaryBankInfo.color,
                              }}
                            >
                              {primaryBankInfo.name}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="primary_account" className={labelClass}>
                          شماره حساب بانکی
                        </label>
                        <input
                          id="primary_account"
                          type="text"
                          name="bank_account_number"
                          dir="ltr"
                          value={primaryForm.bank_account_number}
                          onChange={handlePrimaryChange}
                          placeholder="شماره حساب بانکی"
                          className={`${inputBaseClass} text-left tracking-wider`}
                        />
                      </div>

                      <div>
                        <label htmlFor="primary_insurance" className={labelClass}>
                          کد بیمه تأمین اجتماعی
                        </label>
                        <input
                          id="primary_insurance"
                          type="text"
                          name="insurance_code"
                          dir="ltr"
                          value={primaryForm.insurance_code}
                          onChange={handlePrimaryChange}
                          placeholder="کد بیمه پرسنل"
                          className={`${inputBaseClass} text-left tracking-wider`}
                        />
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div
                      className="lg:col-span-6 p-4 border-r-4 border flex flex-col justify-between gap-3"
                      style={{
                        background: isDark
                          ? `linear-gradient(125deg, ${primaryBankInfo.color}2E 0%, #05070A 75%)`
                          : `linear-gradient(125deg, ${primaryBankInfo.color}16 0%, #F3F5F8 75%)`,
                        borderColor: isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.14)',
                        borderRightColor: primaryBankInfo.color,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <BankEmblem bank={primaryBankInfo} />
                          <div>
                            <span className={`block text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              شماره شبا اصلی حقوق
                            </span>
                            <span className="text-xs font-black">{primaryBankInfo.name}</span>
                          </div>
                        </div>

                        {employee?.shaba_number && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `IR${extractCleanIbanDigits(employee.shaba_number)}`,
                                'شماره شبا',
                                'primary-shaba'
                              )
                            }
                            className={`min-h-[34px] px-2.5 py-1 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                              isDark
                                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                            }`}
                          >
                            {copiedKey === 'primary-shaba' ? (
                              <FaCheck className="text-tactical-emerald" />
                            ) : (
                              <FaCopy />
                            )}
                            <span>{copiedKey === 'primary-shaba' ? 'کپی شد' : 'کپی شبا'}</span>
                          </button>
                        )}
                      </div>

                      <div className="pt-1">
                        <ShabaBadgeDisplay
                          iban={employee?.shaba_number}
                          isDark={isDark}
                          size="lg"
                        />
                      </div>
                    </div>

                    <div
                      className={`lg:col-span-3 p-4 border flex flex-col justify-between gap-3 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/15'
                          : 'bg-tactical-lightCanvas border-slate-900/12'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          شماره حساب بانکی
                        </span>
                        {employee?.bank_account_number && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(employee.bank_account_number, 'شماره حساب', 'primary-account')
                            }
                            className={`px-2 py-1 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                              isDark
                                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
                            }`}
                          >
                            {copiedKey === 'primary-account' ? <FaCheck className="text-tactical-emerald" /> : <FaCopy />}
                            <span>{copiedKey === 'primary-account' ? 'کپی شد' : 'کپی'}</span>
                          </button>
                        )}
                      </div>
                      <div dir="ltr" className="text-left text-sm font-black tracking-wider">
                        {employee?.bank_account_number
                          ? formatPersianDigits(employee.bank_account_number)
                          : 'ثبت نشده'}
                      </div>
                    </div>

                    <div
                      className={`lg:col-span-3 p-4 border flex flex-col justify-between gap-3 ${
                        isDark
                          ? 'bg-tactical-canvas border-slate-400/15'
                          : 'bg-tactical-lightCanvas border-slate-900/12'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <FaShieldAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                          <span>کد بیمه تأمین اجتماعی</span>
                        </span>
                        {employee?.insurance_code && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(employee.insurance_code, 'کد بیمه', 'primary-insurance')
                            }
                            className={`px-2 py-1 border rounded-sm text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                              isDark
                                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
                            }`}
                          >
                            {copiedKey === 'primary-insurance' ? <FaCheck className="text-tactical-emerald" /> : <FaCopy />}
                            <span>{copiedKey === 'primary-insurance' ? 'کپی شد' : 'کپی'}</span>
                          </button>
                        )}
                      </div>
                      <div dir="ltr" className="text-left text-sm font-black tracking-wider">
                        {employee?.insurance_code
                          ? formatPersianDigits(employee.insurance_code)
                          : 'ثبت نشده'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section
              className={`border ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/15'
                  : 'bg-tactical-lightSurface border-slate-900/15 shadow-sm'
              }`}
            >
              <div
                className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4 ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/15'
                    : 'bg-tactical-lightElevated/60 border-slate-900/15'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 border flex items-center justify-center shrink-0 ${
                      isDark
                        ? 'bg-tactical-canvas border-tactical-amber/40 text-tactical-amber'
                        : 'bg-white border-amber-600/30 text-amber-700'
                    }`}
                  >
                    <FaCreditCard className="text-lg" />
                  </div>
                  <div>
                    <h2 className="text-base md:text-lg font-black">
                      کارت‌ها و حساب‌های بانکی ذی‌نفع ({formatPersianDigits(beneficiaryCards.length)})
                    </h2>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      تشخیص خودکار نام بانک، نشان اختصاصی و رنگ هر کارت از روی شماره کارت و شبا
                    </p>
                  </div>
                </div>

                {!showCardForm && (
                  <button
                    type="button"
                    onClick={openAddCardForm}
                    className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                      isDark
                        ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                    }`}
                  >
                    <FaPlus />
                    <span>افزودن کارت ذی‌نفع</span>
                  </button>
                )}
              </div>

              <div className="p-6 space-y-6">
                {showCardForm && (
                  <div
                    ref={cardFormRef}
                    className="border p-5 space-y-6 transition-colors"
                    style={{
                      backgroundColor: isDark ? '#111822' : '#F3F5F8',
                      borderColor: liveFormBankInfo.color,
                      borderRightWidth: '4px',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dashed border-slate-500/30">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-black">
                          {editingCardId ? 'ویرایش مشخصات کارت ذی‌نفع' : 'ثبت کارت بانکی ذی‌نفع جدید'}
                        </span>
                        <span
                          className="px-2.5 py-0.5 border rounded-sm text-xs font-black inline-flex items-center gap-1.5"
                          style={{
                            backgroundColor: `${liveFormBankInfo.color}22`,
                            borderColor: liveFormBankInfo.color,
                            color: isDark ? '#F8FAFC' : liveFormBankInfo.color,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: liveFormBankInfo.color }}
                          />
                          <span>{liveFormBankInfo.name}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={closeCardForm}
                        className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 ${
                          isDark
                            ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
                        }`}
                      >
                        <FaTimes />
                        <span>بستن فرم</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <form
                        id="beneficiary-card-form"
                        onSubmit={handleCardSubmit}
                        className="lg:col-span-7 space-y-4"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="card_owner_name" className={labelClass}>
                              نام و نام خانوادگی صاحب حساب <span className="text-tactical-danger">*</span>
                            </label>
                            <input
                              id="card_owner_name"
                              type="text"
                              name="owner_name"
                              value={cardForm.owner_name}
                              onChange={handleCardInputChange}
                              required
                              placeholder="نام کامل صاحب کارت یا حساب"
                              className={inputBaseClass}
                            />
                          </div>

                          <div>
                            <label htmlFor="card_number_input" className={labelClass}>
                              شماره کارت بانکی (۱۶ رقم)
                            </label>
                            <input
                              id="card_number_input"
                              type="text"
                              name="card_number"
                              dir="ltr"
                              maxLength={16}
                              value={cardForm.card_number}
                              onChange={handleCardInputChange}
                              placeholder="6104337912345678"
                              className={`${inputBaseClass} text-left tracking-widest`}
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label htmlFor="card_iban" className={labelClass}>
                              شماره شبا بانکی (۲۴ رقم) <span className="text-tactical-danger">*</span>
                            </label>
                            <div
                              dir="ltr"
                              className={`flex items-stretch border rounded-sm overflow-hidden transition-colors focus-within:ring-1 ${
                                isDark
                                  ? 'bg-tactical-canvas border-slate-400/20 focus-within:border-tactical-cyan focus-within:ring-tactical-cyan/40'
                                  : 'bg-tactical-lightCanvas border-slate-900/20 focus-within:border-brand-700 focus-within:ring-brand-700/30'
                              }`}
                            >
                              <span
                                className={`px-3.5 flex items-center text-xs font-black border-r select-none shrink-0 ${
                                  isDark
                                    ? 'bg-tactical-surface2 text-tactical-cyan border-slate-400/20'
                                    : 'bg-brand-700 text-white border-brand-900'
                                }`}
                              >
                                IR
                              </span>
                              <input
                                id="card_iban"
                                type="text"
                                name="iban"
                                dir="ltr"
                                maxLength={24}
                                value={cardForm.iban}
                                onChange={handleCardInputChange}
                                required
                                placeholder="060120000000123456789012"
                                className={`w-full min-h-[42px] px-3.5 py-2.5 text-sm bg-transparent outline-none text-left tracking-wider ${
                                  isDark ? 'text-slate-100 placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                                }`}
                              />
                            </div>
                            <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              وارد شده: {formatPersianDigits(cardForm.iban.length)} از ۲۴ رقم بعد از IR
                            </p>
                          </div>

                          <div className="md:col-span-2">
                            <label htmlFor="card_account_number" className={labelClass}>
                              شماره حساب بانکی (اختیاری)
                            </label>
                            <input
                              id="card_account_number"
                              type="text"
                              name="bank_account_number"
                              dir="ltr"
                              value={cardForm.bank_account_number}
                              onChange={handleCardInputChange}
                              placeholder="شماره حساب مرتبط"
                              className={`${inputBaseClass} text-left tracking-wider`}
                            />
                          </div>
                        </div>

                        <label
                          className={`flex items-center gap-3 p-3.5 border rounded-sm cursor-pointer ${
                            isDark
                              ? 'bg-tactical-canvas border-slate-400/20'
                              : 'bg-white border-slate-900/15'
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="is_active"
                            checked={cardForm.is_active}
                            onChange={handleCardInputChange}
                            className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
                          />
                          <span className="text-xs sm:text-sm font-bold">
                            این کارت ذی‌نفع فعال و مجاز برای واریز وجه باشد
                          </span>
                        </label>
                      </form>

                      <div className="lg:col-span-5">
                        {renderBankCardShell({
                          bank: liveFormBankInfo,
                          ownerName: cardForm.owner_name,
                          cardNumber: cardForm.card_number,
                          iban: cardForm.iban,
                          accountNumber: cardForm.bank_account_number,
                          isActive: cardForm.is_active,
                          cardKeyPrefix: 'preview',
                          isPreview: true,
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {beneficiaryCards.length === 0 ? (
                  <div
                    className={`p-10 border border-dashed text-center space-y-4 ${
                      isDark
                        ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                        : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                    }`}
                  >
                    <FaCreditCard className="text-3xl mx-auto opacity-50" />
                    <div className="space-y-1">
                      <p className="text-sm font-black">هیچ کارت بانکی ذی‌نفعی ثبت نشده است</p>
                      <p className="text-xs opacity-80">
                        با ثبت شماره شبا یا شماره کارت ۱۶ رقمی، بانک صادرکننده به‌صورت خودکار شناسایی و کارت بانکی صادر می‌شود.
                      </p>
                    </div>
                    {!showCardForm && (
                      <button
                        type="button"
                        onClick={openAddCardForm}
                        className={`inline-flex items-center gap-2 min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black transition-colors ${
                          isDark
                            ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                            : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                        }`}
                      >
                        <FaPlus />
                        <span>ثبت اولین کارت ذی‌نفع</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {beneficiaryCards.map((card) => {
                      const bank = detectBankInfo({
                        iban: card.iban,
                        cardNumber: card.card_number,
                      });

                      const footerActions = (
                        <>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleToggleCardStatus(card)}
                            className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                              card.is_active
                                ? isDark
                                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
                                : isDark
                                ? 'bg-tactical-emerald/15 text-tactical-emerald border-tactical-emerald/40'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            {card.is_active ? (
                              <FaToggleOn className="text-sm" />
                            ) : (
                              <FaToggleOff className="text-sm" />
                            )}
                            <span>{card.is_active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCardForm(card)}
                              className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                                isDark
                                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-tactical-cyan border-slate-400/20'
                                  : 'bg-white hover:bg-slate-100 text-brand-700 border-slate-900/15'
                              }`}
                            >
                              <FaEdit />
                              <span>ویرایش</span>
                            </button>

                            {deleteConfirmCardId === card.id ? (
                              <div
                                className={`flex items-center gap-1 p-1 border rounded-sm ${
                                  isDark
                                    ? 'bg-tactical-danger/10 border-tactical-danger/40'
                                    : 'bg-red-50 border-red-300'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => handleDeleteCard(card.id)}
                                  className="px-2.5 py-1 bg-tactical-danger text-white text-[11px] font-black rounded-sm"
                                >
                                  حذف شود
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmCardId(null)}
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
                                onClick={() => setDeleteConfirmCardId(card.id)}
                                className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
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
                        </>
                      );

                      return (
                        <React.Fragment key={card.id}>
                          {renderBankCardShell({
                            bank,
                            ownerName: card.owner_name,
                            cardNumber: card.card_number,
                            iban: card.iban,
                            accountNumber: card.bank_account_number,
                            isActive: card.is_active,
                            cardKeyPrefix: `item-${card.id}`,
                            footerActions,
                          })}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {(isEditingPrimary || showCardForm || updateSuccess) && (
          <div
            className={`sticky bottom-0 z-20 px-6 py-4 border backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
              isDark
                ? 'bg-tactical-surface2/95 border-slate-400/20'
                : 'bg-tactical-lightSurface/95 border-slate-900/15 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]'
            }`}
          >
            <div aria-live="polite" className="flex items-center min-h-[36px]">
              {updateSuccess ? (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 border-r-4 border text-xs font-bold ${
                    isDark
                      ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
                      : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
                  }`}
                >
                  <FaCheckCircle className="shrink-0 text-sm" />
                  <span>تغییرات اطلاعات مالی با موفقیت در سامانه ثبت شد.</span>
                </div>
              ) : updateError ? (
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
                  {isEditingPrimary
                    ? 'تأیید و ثبت تغییرات حساب بانکی و بیمه اصلی'
                    : editingCardId
                    ? 'تأیید و ذخیره ویرایش کارت ذی‌نفع'
                    : 'تأیید و ثبت کارت بانکی ذی‌نفع جدید'}
                </span>
              )}
            </div>

            {isEditingPrimary && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    dispatch(resetUpdateStatus());
                    setIsEditingPrimary(false);
                  }}
                  className={`min-h-[42px] px-4 py-2 text-xs font-bold border rounded-sm ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                      : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
                  }`}
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  form="primary-financial-form"
                  disabled={isSubmitting}
                  className={`min-h-[42px] px-6 py-2 text-sm font-black rounded-sm border inline-flex items-center gap-2 disabled:opacity-50 ${
                    isDark
                      ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                      : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                  }`}
                >
                  <FaSave />
                  <span>{isSubmitting ? 'در حال ثبت...' : 'ذخیره حساب اصلی'}</span>
                </button>
              </div>
            )}

            {showCardForm && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={closeCardForm}
                  className={`min-h-[42px] px-4 py-2 text-xs font-bold border rounded-sm ${
                    isDark
                      ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                      : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
                  }`}
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  form="beneficiary-card-form"
                  disabled={isSubmitting}
                  className={`min-h-[42px] px-6 py-2 text-sm font-black rounded-sm border inline-flex items-center gap-2 disabled:opacity-50 ${
                    isDark
                      ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                      : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                  }`}
                >
                  <FaSave />
                  <span>
                    {isSubmitting
                      ? 'در حال ثبت...'
                      : editingCardId
                      ? 'ذخیره تغییرات کارت'
                      : 'ثبت کارت ذی‌نفع'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default FinancialPage;