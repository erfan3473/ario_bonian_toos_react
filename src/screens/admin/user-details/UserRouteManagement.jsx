import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import L from '@neshan-maps-platform/leaflet';
import '@neshan-maps-platform/leaflet/dist/leaflet.css';
import JalaliDatePicker from '../../../components/JalaliDatePicker';
import { formatJalaliDate } from '../../../utils/dateUtils';
import {
  fetchUserDetail,
  fetchUserWorkerId,
} from '../../../features/admin/usersSlice';
import { fetchProjectsDropdown } from '../../../features/admin/dropdownsSlice';
import {
  fetchRouteTemplates,
  createRouteTemplate,
  deleteRouteTemplate,
  extractRouteFromHistory,
  fetchRouteAssignments,
  bulkCreateRouteAssignments,
  deleteRouteAssignment,
} from '../../../features/routeMaps/mapRoutesSlice';
import {
  FaArrowRight,
  FaRoute,
  FaDrawPolygon,
  FaMagic,
  FaSave,
  FaTrash,
  FaCalendarCheck,
  FaMapMarkedAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaPlus,
  FaMinus,
  FaLayerGroup,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const normalizeLatLng = (pt) => {
  if (!Array.isArray(pt) || pt.length < 2) return null;
  const a = Number(pt[0]);
  const b = Number(pt[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 42 && Math.abs(b) <= 42) {
    return [b, a];
  }
  return [a, b];
};

const UserRouteManagement = () => {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const { selectedUser, workerInfo, loading: userLoadingState } = useSelector(
    (state) => state.admin.users || {}
  );
  const { projectsDropdown = [] } = useSelector(
    (state) => state.admin.dropdowns || {}
  );
  const { routeTemplates = [], routeAssignments = [] } = useSelector(
    (state) => state.mapRoutes || {}
  );

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const previewLayerRef = useRef(null);
  const markersLayerRef = useRef(null);

  const [extractStartDate, setExtractStartDate] = useState('');
  const [extractEndDate, setExtractEndDate] = useState('');
  const [extractProjectId, setExtractProjectId] = useState('');
  const [geometryType, setGeometryType] = useState('LINE');
  const [bufferMeters, setBufferMeters] = useState(35);
  const [isExtracting, setIsExtracting] = useState(false);

  const [extractedData, setExtractedData] = useState(null);
  const [templateName, setTemplateName] = useState('');
  const [templateProjectId, setTemplateProjectId] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [assignMode, setAssignMode] = useState('ATTENDANCE_DAYS');
  const [assignStartDate, setAssignStartDate] = useState('');
  const [assignEndDate, setAssignEndDate] = useState('');
  const [excludeFridays, setExcludeFridays] = useState(false);
  const [excludeHolidays, setExcludeHolidays] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);

  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(null);
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false);

  const workerId = workerInfo?.worker_id;

  useEffect(() => {
    if (userId) {
      dispatch(fetchUserDetail(userId));
      dispatch(fetchUserWorkerId(userId));
    }
    dispatch(fetchProjectsDropdown());
    dispatch(fetchRouteTemplates());
    dispatch(fetchRouteAssignments());
  }, [dispatch, userId]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = new L.Map(mapContainerRef.current, {
      key: 'web.83d364e4d58e4b1e966567753524cdf8',
      maptype: 'neshan',
      poi: false,
      traffic: false,
      center: [36.2972, 59.6067],
      zoom: 12,
      zoomControl: false,
    });

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const activePreviewGeometry = useMemo(() => {
    if (extractedData) {
      return {
        type: extractedData.geometry_type,
        line: (extractedData.line_coordinates || []).map(normalizeLatLng).filter(Boolean),
        multiLine: [],
        polygon: (extractedData.polygon_coordinates || []).map(normalizeLatLng).filter(Boolean),
        label: 'پیش‌نمایش مسیر استخراج‌شده از تاریخچه',
      };
    }
    if (selectedTemplateId) {
      const tpl = routeTemplates.find((t) => String(t.id) === String(selectedTemplateId));
      if (tpl) {
        if (tpl.polygon_coordinates && tpl.polygon_coordinates.length >= 3) {
          return {
            type: 'POLYGON',
            line: [],
            multiLine: [],
            polygon: tpl.polygon_coordinates.map(normalizeLatLng).filter(Boolean),
            label: `قالب ذخیره‌شده: ${tpl.name}`,
          };
        }
        if (tpl.line_coordinates && tpl.line_coordinates.length >= 2) {
          return {
            type: 'LINE',
            line: tpl.line_coordinates.map(normalizeLatLng).filter(Boolean),
            multiLine: [],
            polygon: [],
            label: `قالب ذخیره‌شده: ${tpl.name}`,
          };
        }
        if (tpl.multi_line_coordinates && tpl.multi_line_coordinates.length > 0) {
          return {
            type: 'MULTI_LINE',
            line: [],
            multiLine: tpl.multi_line_coordinates
              .map((part) => part.map(normalizeLatLng).filter(Boolean))
              .filter((part) => part.length >= 2),
            polygon: [],
            label: `قالب ذخیره‌شده: ${tpl.name}`,
          };
        }
      }
    }
    return null;
  }, [extractedData, selectedTemplateId, routeTemplates]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (previewLayerRef.current) {
      map.removeLayer(previewLayerRef.current);
      previewLayerRef.current = null;
    }
    markersLayerRef.current?.clearLayers();

    if (!activePreviewGeometry) return;

    let coords = [];
    if (activePreviewGeometry.type === 'POLYGON' && activePreviewGeometry.polygon.length >= 3) {
      coords = activePreviewGeometry.polygon;
      previewLayerRef.current = L.polygon(coords, {
        color: '#10B981',
        fillColor: '#10B981',
        fillOpacity: 0.22,
        weight: 3,
      }).addTo(map);
    } else if (activePreviewGeometry.type === 'MULTI_LINE' && activePreviewGeometry.multiLine.length > 0) {
      coords = activePreviewGeometry.multiLine.flat();
      previewLayerRef.current = L.polyline(activePreviewGeometry.multiLine, {
        color: '#F59E0B',
        weight: 4,
        opacity: 0.9,
      }).addTo(map);
    } else if (activePreviewGeometry.line.length >= 2) {
      coords = activePreviewGeometry.line;
      previewLayerRef.current = L.polyline(coords, {
        color: '#38BDF8',
        weight: 4,
        opacity: 0.9,
      }).addTo(map);

      const startPt = coords[0];
      const endPt = coords[coords.length - 1];
      L.circleMarker(startPt, {
        radius: 6,
        color: '#ffffff',
        fillColor: '#10B981',
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip('نقطه شروع', { direction: 'top' })
        .addTo(markersLayerRef.current);

      L.circleMarker(endPt, {
        radius: 6,
        color: '#ffffff',
        fillColor: '#EF4444',
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip('نقطه پایان', { direction: 'top' })
        .addTo(markersLayerRef.current);
    }

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
      }
    }
  }, [activePreviewGeometry]);

  const workerAssignments = useMemo(() => {
    if (!workerId) return [];
    return routeAssignments
      .filter((a) => Number(a.worker) === Number(workerId))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [routeAssignments, workerId]);

  const fullName = selectedUser
    ? `${selectedUser.first_name || ''} ${selectedUser.last_name || ''}`.trim()
    : '';

  const handleExtract = async () => {
    if (!workerId) {
      toast.error('این کاربر فاقد کارت کارگری فعال است.');
      return;
    }
    if (!extractStartDate || !extractEndDate) {
      toast.error('بازه تاریخ شروع و پایان استخراج را انتخاب کنید.');
      return;
    }

    setIsExtracting(true);
    try {
      const res = await dispatch(
        extractRouteFromHistory({
          worker_id: workerId,
          start_date: extractStartDate,
          end_date: extractEndDate,
          geometry_type: geometryType,
          project_id: extractProjectId || null,
          buffer_meters: bufferMeters,
        })
      ).unwrap();

      setExtractedData(res);
      if (res.detected_project_id && !templateProjectId) {
        setTemplateProjectId(String(res.detected_project_id));
      }
      if (!templateName) {
        const shortName = (fullName || 'پرسنل').slice(0, 18);
        setTemplateName(`مسیر ${shortName}`.slice(0, 30));
      }
      setAssignStartDate(extractStartDate);
      setAssignEndDate(extractEndDate);
      toast.success(
        `هندسه با موفقیت از ${formatPersianDigits(res.raw_points_count)} نقطه استخراج شد.`
      );
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در استخراج مسیر از تاریخچه');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!extractedData) return;
    if (!templateName.trim()) {
      toast.error('نام قالب مسیر الزامی است.');
      return;
    }
    if (!templateProjectId) {
      toast.error('انتخاب پروژه مرتبط برای ذخیره قالب الزامی است.');
      return;
    }

    const payload = {
      name: templateName.trim().slice(0, 30),
      project: Number(templateProjectId),
      description: templateDescription.trim(),
    };

    if (extractedData.geometry_type === 'POLYGON') {
      payload.polygon_coordinates = extractedData.polygon_coordinates;
    } else {
      payload.line_coordinates = extractedData.line_coordinates;
    }

    setIsSavingTemplate(true);
    try {
      const created = await dispatch(createRouteTemplate(payload)).unwrap();
      toast.success('قالب مسیر جدید ذخیره شد و آماده تخصیص است.');
      setSelectedTemplateId(String(created.id));
      setExtractedData(null);
      dispatch(fetchRouteTemplates());
    } catch (err) {
      const msg =
        typeof err === 'string'
          ? err
          : err?.non_field_errors?.[0] || err?.name?.[0] || 'خطا در ذخیره قالب مسیر';
      toast.error(msg);
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleBulkAssign = async (e) => {
    e.preventDefault();
    if (!workerId) {
      toast.error('شناسه کارگر یافت نشد.');
      return;
    }
    if (!selectedTemplateId) {
      toast.error('ابتدا یک قالب مسیر انتخاب کنید.');
      return;
    }
    if (!assignStartDate || !assignEndDate) {
      toast.error('بازه تاریخ تخصیص را انتخاب کنید.');
      return;
    }

    setIsAssigning(true);
    try {
      const res = await dispatch(
        bulkCreateRouteAssignments({
          template_id: Number(selectedTemplateId),
          worker_id: Number(workerId),
          assign_mode: assignMode,
          start_date: assignStartDate,
          end_date: assignEndDate,
          exclude_fridays: excludeFridays,
          exclude_holidays: excludeHolidays,
        })
      ).unwrap();

      toast.success(
        `مسیر برای ${formatPersianDigits(res.total_target_dates)} روز کاری با موفقیت تخصیص داده شد.`
      );
      dispatch(fetchRouteAssignments());
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در تخصیص گروهی مسیر');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleDeleteAssignment = async (id) => {
    try {
      await dispatch(deleteRouteAssignment(id)).unwrap();
      toast.success('تخصیص تاریخ انتخاب‌شده حذف شد.');
    } catch {
      toast.error('خطا در حذف تخصیص مسیر');
    }
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!confirmDeleteTemplate) return;
    const targetId = confirmDeleteTemplate.id;
    setIsDeletingTemplate(true);
    try {
      await dispatch(deleteRouteTemplate(targetId)).unwrap();
      if (String(selectedTemplateId) === String(targetId)) {
        setSelectedTemplateId('');
      }
      setConfirmDeleteTemplate(null);
      toast.success('قالب مسیر و تخصیص‌های مرتبط با آن حذف شد.');
    } catch {
      toast.error('خطا در حذف قالب مسیر');
    } finally {
      setIsDeletingTemplate(false);
    }
  };

  const inputClass = `w-full min-h-[40px] px-3 py-2 text-xs border rounded-[2px] focus:outline-none ${
    isDark
      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan'
      : 'bg-white text-slate-900 border-slate-900/20 focus:border-brand-700'
  }`;

  const labelClass = `block mb-1 text-[11px] font-bold ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  return (
    <div
      dir="rtl"
      className={`min-h-screen py-5 px-4 md:px-8 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-5">
        <header
          className={`px-4 py-3 border rounded-[2px] flex flex-wrap items-center justify-between gap-3 text-xs ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/20 text-slate-300'
              : 'bg-white border-slate-900/15 text-slate-700 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 border rounded-[2px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-tactical-canvas border-tactical-cyan/45 text-tactical-cyan'
                  : 'bg-brand-50 border-brand-700/35 text-brand-700'
              }`}
            >
              <FaRoute />
            </div>
            <div className="min-w-0">
              <ol className="flex items-center gap-2 text-[11px] opacity-80">
                <li>
                  <Link to="/admin/users" className="hover:underline">
                    فهرست پرسنل
                  </Link>
                </li>
                <li>/</li>
                <li>
                  <Link to={`/admin/users/${userId}`} className="hover:underline">
                    {fullName || `کاربر ${formatPersianDigits(userId)}`}
                  </Link>
                </li>
                <li>/</li>
                <li className={isDark ? 'text-tactical-cyan font-bold' : 'text-brand-700 font-bold'}>
                  مسیرهای تردد و ژئوفنس مسیرمحور
                </li>
              </ol>
              <h1 className="text-sm md:text-base font-black mt-0.5">
                استخراج خودکار مسیر از تاریخچه و تخصیص روزانه به {fullName || 'پرسنل'}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/admin/users/${userId}`)}
            className={`min-h-[38px] px-4 py-1.5 border rounded-[2px] text-xs font-black inline-flex items-center gap-2 ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-100 border-slate-400/25'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-900/20'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به پرونده کاربر</span>
          </button>
        </header>

        {!userLoadingState?.workerInfo && !workerId && (
          <div
            className={`p-4 border-r-4 border rounded-[2px] text-xs font-bold flex items-center gap-2.5 ${
              isDark
                ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
            }`}
          >
            <FaExclamationTriangle />
            <span>
              این کاربر فاقد «کارت کارگری» است و امکان استخراج یا تخصیص مسیر مکانی برای او وجود ندارد.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-5">
            <section
              className={`p-4 sm:p-5 border rounded-[2px] space-y-4 ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/20'
                  : 'bg-white border-slate-900/15 shadow-sm'
              }`}
            >
              <div
                className={`pb-2.5 border-b flex items-center justify-between text-xs font-black ${
                  isDark ? 'border-slate-400/15 text-tactical-cyan' : 'border-slate-900/15 text-brand-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaMagic />
                  <span>گام ۱ | استخراج هندسه از تاریخچه تردد واقعی</span>
                </span>
                <span className="text-[10px] opacity-75">مبنای مختصات ثبت‌شده</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>از تاریخ (شمسی)</label>
                  <div
                    className={`min-h-[40px] px-2.5 py-1 border rounded-[2px] flex items-center ${
                      isDark ? 'bg-tactical-canvas border-slate-400/20' : 'bg-slate-50 border-slate-900/20'
                    }`}
                  >
                    <JalaliDatePicker
                      name="extractStartDate"
                      value={extractStartDate}
                      onChange={(e) => setExtractStartDate(e.target.value)}
                      label=""
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>تا تاریخ (شمسی)</label>
                  <div
                    className={`min-h-[40px] px-2.5 py-1 border rounded-[2px] flex items-center ${
                      isDark ? 'bg-tactical-canvas border-slate-400/20' : 'bg-slate-50 border-slate-900/20'
                    }`}
                  >
                    <JalaliDatePicker
                      name="extractEndDate"
                      value={extractEndDate}
                      onChange={(e) => setExtractEndDate(e.target.value)}
                      label=""
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>فیلتر پروژه (اختیاری - برای تفکیک شیفت‌ها)</label>
                <select
                  value={extractProjectId}
                  onChange={(e) => setExtractProjectId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">همه پروژه‌های ترددشده در این بازه</option>
                  {projectsDropdown.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>نوع هندسه خروجی</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGeometryType('LINE')}
                    className={`p-2.5 border rounded-[2px] text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                      geometryType === 'LINE'
                        ? isDark
                          ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan font-black'
                          : 'bg-brand-700 text-white border-brand-800 font-black'
                        : isDark
                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                        : 'bg-slate-50 border-slate-900/15 text-slate-700'
                    }`}
                  >
                    <FaRoute />
                    <span>مسیر خطی (گشت و حرکت)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGeometryType('POLYGON')}
                    className={`p-2.5 border rounded-[2px] text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                      geometryType === 'POLYGON'
                        ? isDark
                          ? 'bg-tactical-emerald text-slate-950 border-tactical-emerald font-black'
                          : 'bg-emerald-600 text-white border-emerald-700 font-black'
                        : isDark
                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                        : 'bg-slate-50 border-slate-900/15 text-slate-700'
                    }`}
                  >
                    <FaDrawPolygon />
                    <span>محدوده چندضلعی (ناحیه)</span>
                  </button>
                </div>
              </div>

              {geometryType === 'POLYGON' && (
                <div>
                  <label className={labelClass}>
                    حریم پوششی در صورت کم‌تراکم بودن نقاط (متر)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="300"
                    dir="ltr"
                    value={bufferMeters}
                    onChange={(e) => setBufferMeters(Number(e.target.value) || 35)}
                    className={`${inputClass} text-left tabular-nums`}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={isExtracting || !workerId || !extractStartDate || !extractEndDate}
                onClick={handleExtract}
                className={`w-full min-h-[40px] px-4 py-2 border rounded-[2px] text-xs font-black inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaMagic />
                <span>{isExtracting ? 'در حال پردازش نقاط...' : 'استخراج و نمایش روی نقشه'}</span>
              </button>

              {extractedData && (
                <form
                  onSubmit={handleSaveTemplate}
                  className={`p-3.5 border rounded-[2px] space-y-3 ${
                    isDark
                      ? 'bg-tactical-canvas border-tactical-emerald/45'
                      : 'bg-emerald-50/70 border-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black text-emerald-400">
                    <span className="flex items-center gap-1.5">
                      <FaCheckCircle />
                      <span>
                        استخراج موفق ({formatPersianDigits(extractedData.vertices_count)} رأس)
                      </span>
                    </span>
                    <span className="text-[10px]">
                      {formatPersianDigits(extractedData.attendance_dates?.length || 0)} روز حضور واقعی
                    </span>
                  </div>

                  <div>
                    <label className={labelClass}>
                      عنوان قالب مسیر (حداکثر ۳۰ کاراکتر) *
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      placeholder="مثال: گشت محیطی سایت شماره ۲"
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>پروژه مرتبط *</label>
                    <select
                      value={templateProjectId}
                      onChange={(e) => setTemplateProjectId(e.target.value)}
                      required
                      className={inputClass}
                    >
                      <option value="">-- انتخاب پروژه --</option>
                      {projectsDropdown.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>توضیحات (اختیاری)</label>
                    <input
                      type="text"
                      value={templateDescription}
                      onChange={(e) => setTemplateDescription(e.target.value)}
                      placeholder="شرح مسیر برای گزارش‌های مدیریتی..."
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingTemplate}
                    className={`w-full min-h-[38px] px-4 py-2 border rounded-[2px] text-xs font-black inline-flex items-center justify-center gap-2 ${
                      isDark
                        ? 'bg-tactical-emerald hover:bg-emerald-400 text-slate-950 border-tactical-emerald'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-800'
                    }`}
                  >
                    <FaSave />
                    <span>{isSavingTemplate ? 'در حال ذخیره...' : 'ذخیره به عنوان قالب مسیر'}</span>
                  </button>
                </form>
              )}
            </section>

            <section
              className={`p-4 sm:p-5 border rounded-[2px] space-y-4 ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/20'
                  : 'bg-white border-slate-900/15 shadow-sm'
              }`}
            >
              <div
                className={`pb-2.5 border-b flex items-center justify-between text-xs font-black ${
                  isDark
                    ? 'border-slate-400/15 text-tactical-emerald'
                    : 'border-slate-900/15 text-emerald-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaCalendarCheck />
                  <span>گام ۲ | تخصیص روزانه مسیر به کارگر</span>
                </span>
                <span className="text-[10px] opacity-75">جدول WorkerRouteAssignment</span>
              </div>

              <form onSubmit={handleBulkAssign} className="space-y-3.5">
                <div>
                  <label className={labelClass}>انتخاب قالب مسیر *</label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => {
                      setSelectedTemplateId(e.target.value);
                      setExtractedData(null);
                    }}
                    required
                    className={inputClass}
                  >
                    <option value="">-- انتخاب از قالب‌های مسیر سامانه --</option>
                    {routeTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.polygon_coordinates?.length ? 'چندضلعی' : 'خطی'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>الگوی انتخاب روزها</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAssignMode('ATTENDANCE_DAYS')}
                      className={`p-2 border rounded-[2px] text-[11px] font-bold text-center transition-colors ${
                        assignMode === 'ATTENDANCE_DAYS'
                          ? isDark
                            ? 'bg-tactical-cyan/20 border-tactical-cyan text-tactical-cyan'
                            : 'bg-brand-50 border-brand-700 text-brand-700'
                          : isDark
                          ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                          : 'bg-slate-50 border-slate-900/15 text-slate-600'
                      }`}
                    >
                      فقط روزهای حضور واقعی ثبت‌شده
                    </button>

                    <button
                      type="button"
                      onClick={() => setAssignMode('CALENDAR_RANGE')}
                      className={`p-2 border rounded-[2px] text-[11px] font-bold text-center transition-colors ${
                        assignMode === 'CALENDAR_RANGE'
                          ? isDark
                            ? 'bg-tactical-cyan/20 border-tactical-cyan text-tactical-cyan'
                            : 'bg-brand-50 border-brand-700 text-brand-700'
                          : isDark
                          ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                          : 'bg-slate-50 border-slate-900/15 text-slate-600'
                      }`}
                    >
                      تمام روزهای تقویمی بازه (برنامه‌ریزی)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>از تاریخ (شمسی)</label>
                    <div
                      className={`min-h-[40px] px-2.5 py-1 border rounded-[2px] flex items-center ${
                        isDark ? 'bg-tactical-canvas border-slate-400/20' : 'bg-slate-50 border-slate-900/20'
                      }`}
                    >
                      <JalaliDatePicker
                        name="assignStartDate"
                        value={assignStartDate}
                        onChange={(e) => setAssignStartDate(e.target.value)}
                        label=""
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>تا تاریخ (شمسی)</label>
                    <div
                      className={`min-h-[40px] px-2.5 py-1 border rounded-[2px] flex items-center ${
                        isDark ? 'bg-tactical-canvas border-slate-400/20' : 'bg-slate-50 border-slate-900/20'
                      }`}
                    >
                      <JalaliDatePicker
                        name="assignEndDate"
                        value={assignEndDate}
                        onChange={(e) => setAssignEndDate(e.target.value)}
                        label=""
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excludeFridays}
                      onChange={(e) => setExcludeFridays(e.target.checked)}
                      className="w-4 h-4 accent-cyan-500"
                    />
                    <span className="font-bold">حذف روزهای جمعه</span>
                  </label>

                  {assignMode === 'ATTENDANCE_DAYS' && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={excludeHolidays}
                        onChange={(e) => setExcludeHolidays(e.target.checked)}
                        className="w-4 h-4 accent-cyan-500"
                      />
                      <span className="font-bold">حذف روزهای تعطیل رسمی</span>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isAssigning || !workerId || !selectedTemplateId || !assignStartDate || !assignEndDate}
                  className={`w-full min-h-[40px] px-4 py-2 border rounded-[2px] text-xs font-black inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 ${
                    isDark
                      ? 'bg-tactical-emerald hover:bg-emerald-400 text-slate-950 border-tactical-emerald'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-800'
                  }`}
                >
                  <FaCalendarCheck />
                  <span>{isAssigning ? 'در حال ثبت تخصیص...' : 'اعمال و تخصیص مسیر به کارگر'}</span>
                </button>
              </form>
            </section>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div
              className={`border rounded-[2px] overflow-hidden ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/20'
                  : 'bg-white border-slate-900/15 shadow-sm'
              }`}
            >
              <div
                className={`px-4 py-2.5 border-b flex items-center justify-between text-xs font-black ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/15'
                    : 'bg-slate-50 border-slate-900/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaMapMarkedAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>
                    {activePreviewGeometry
                      ? activePreviewGeometry.label
                      : 'نقشه پیش‌نمایش مسیرها و محدوده‌های عملیاتی'}
                  </span>
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => mapInstanceRef.current?.zoomIn()}
                    className={`w-7 h-7 border rounded-[2px] flex items-center justify-center ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/25 text-slate-200'
                        : 'bg-white border-slate-900/20 text-slate-800'
                    }`}
                  >
                    <FaPlus className="text-[10px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => mapInstanceRef.current?.zoomOut()}
                    className={`w-7 h-7 border rounded-[2px] flex items-center justify-center ${
                      isDark
                        ? 'bg-tactical-canvas border-slate-400/25 text-slate-200'
                        : 'bg-white border-slate-900/20 text-slate-800'
                    }`}
                  >
                    <FaMinus className="text-[10px]" />
                  </button>
                </div>
              </div>

              <div ref={mapContainerRef} className="w-full h-[360px] z-0" />
            </div>

            <div
              className={`p-4 sm:p-5 border rounded-[2px] space-y-3 ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/20'
                  : 'bg-white border-slate-900/15 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black flex items-center gap-2">
                  <FaLayerGroup className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                  <span>
                    سوابق مسیرهای تخصیص‌داده‌شده به {fullName || 'این کارگر'} (
                    {formatPersianDigits(workerAssignments.length)} روز)
                  </span>
                </h2>
              </div>

              {workerAssignments.length === 0 ? (
                <p className={`text-xs py-4 text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  هنوز هیچ مسیری برای این کارگر ثبت نشده است.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto border rounded-[2px] divide-y divide-slate-500/15">
                  {workerAssignments.map((item) => (
                    <div
                      key={item.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 border rounded-[2px] font-black tabular-nums ${
                            isDark
                              ? 'bg-tactical-canvas border-slate-400/20 text-tactical-cyan'
                              : 'bg-brand-50 border-brand-600/30 text-brand-700'
                          }`}
                        >
                          {formatPersianDigits(formatJalaliDate(item.date))}
                        </span>
                        <span className="font-bold">{item.template_name || `قالب #${item.template}`}</span>
                        {item.project_name && (
                          <span className="text-[11px] opacity-70">({item.project_name})</span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAssignment(item.id)}
                        title="لغو تخصیص این روز"
                        className={`p-1.5 border rounded-[2px] transition-colors ${
                          isDark
                            ? 'bg-tactical-danger/10 border-tactical-danger/35 text-tactical-danger hover:bg-tactical-danger/20'
                            : 'bg-red-50 border-red-300 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        <FaTrash className="text-[11px]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {routeTemplates.length > 0 && (
                <div className="pt-3 border-t border-slate-500/15 space-y-2.5">
                  <span className="block text-[11px] font-bold opacity-75">
                    قالب‌های مسیر موجود در سامانه (برای پیش‌نمایش یا حذف):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {routeTemplates.map((tpl) => {
                      const isPendingDelete = confirmDeleteTemplate?.id === tpl.id;
                      const isSelected = String(selectedTemplateId) === String(tpl.id);
                      return (
                        <div
                          key={tpl.id}
                          className={`inline-flex items-center border rounded-[2px] text-[11px] font-bold overflow-hidden transition-colors ${
                            isPendingDelete
                              ? isDark
                                ? 'border-tactical-danger bg-tactical-danger/15 text-tactical-danger'
                                : 'border-red-500 bg-red-50 text-red-700'
                              : isSelected
                              ? isDark
                                ? 'border-tactical-cyan bg-tactical-cyan/15 text-tactical-cyan'
                                : 'border-brand-700 bg-brand-50 text-brand-700'
                              : isDark
                              ? 'border-slate-400/20 bg-tactical-canvas text-slate-300'
                              : 'border-slate-300 bg-slate-50 text-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTemplateId(String(tpl.id));
                              setExtractedData(null);
                            }}
                            className="px-2.5 py-1 hover:opacity-80"
                          >
                            {tpl.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTemplate({ id: tpl.id, name: tpl.name })}
                            title="حذف قالب مسیر"
                            className="px-2 py-1 border-r border-slate-500/20 text-red-400 hover:bg-red-500/15"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {confirmDeleteTemplate && (
                    <div
                      role="alert"
                      className={`p-3 border-r-4 border rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isDark
                          ? 'bg-tactical-danger/10 border-tactical-danger/35 border-r-tactical-danger text-slate-200'
                          : 'bg-red-50 border-red-300 border-r-red-600 text-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <FaExclamationTriangle
                          className={`text-sm shrink-0 mt-0.5 ${
                            isDark ? 'text-tactical-danger' : 'text-red-600'
                          }`}
                        />
                        <span className="font-bold leading-relaxed">
                          آیا از حذف قالب مسیر «{confirmDeleteTemplate.name}» اطمینان دارید؟ با حذف این قالب، تمام سوابق تخصیص روزانه متصل به آن نیز حذف خواهند شد.
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isDeletingTemplate}
                          onClick={handleConfirmDeleteTemplate}
                          className="min-h-[32px] px-3 py-1 bg-tactical-danger hover:bg-red-600 text-white text-[11px] font-black rounded-[2px] inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <FaTrash className="text-[10px]" />
                          <span>{isDeletingTemplate ? 'در حال حذف...' : 'تأیید و حذف'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isDeletingTemplate}
                          onClick={() => setConfirmDeleteTemplate(null)}
                          className={`min-h-[32px] px-3 py-1 text-[11px] font-bold rounded-[2px] border ${
                            isDark
                              ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-300 border-slate-400/25'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserRouteManagement;