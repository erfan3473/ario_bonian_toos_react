import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import L from '@neshan-maps-platform/leaflet';
import '@neshan-maps-platform/leaflet/dist/leaflet.css';
import { fetchProjectGeofence, updateProjectGeofence } from '../features/projects/projectSlice';
import { fetchRouteTemplates, fetchProjectFeatures } from '../features/routeMaps/mapRoutesSlice';
import {
  FaArrowRight,
  FaDrawPolygon,
  FaCheck,
  FaTrash,
  FaSave,
  FaPlus,
  FaMinus,
  FaCrosshairs,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const vertexIcon = L.divIcon({
  className: 'custom-vertex',
  html: '<div style="width:16px;height:16px;background:#38BDF8;border:2px solid #05070A;border-radius:50%;box-shadow:0 0 8px rgba(56,189,248,0.8);"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const midpointIcon = L.divIcon({
  className: 'custom-midpoint',
  html: '<div style="width:12px;height:12px;background:#10B981;border:2px solid #FFFFFF;border-radius:50%;opacity:0.95;box-shadow:0 0 4px rgba(0,0,0,0.4);cursor:pointer;"></div>',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

const createFeatureIcon = (svgString) => {
  return L.divIcon({
    className: 'custom-feature-icon',
    html: `
      <div style="
        background-color: white;
        width: 28px;
        height: 28px;
        border: 2px solid #1D4ED8;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        border-radius: 50%;
        display: flex;
        justify-content: center;
        align-items: center;
      ">
        ${
          svgString
            ? `<div style="width: 16px; height: 16px; display:flex; justify-content:center; align-items:center;">${svgString}</div>`
            : `<span style="font-size: 14px;">📍</span>`
        }
      </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
};

const ProjectGeofenceScreen = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { geofence, loading } = useSelector((state) => state.projects || {});
  const geofenceData = geofence?.data;

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const { routeTemplates = [], projectFeatures = [] } = useSelector(
    (state) => state.mapRoutes || {}
  );

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const shapeLayerRef = useRef(null);
  const routesFeaturesGroupRef = useRef(null);

  const isDrawingRef = useRef(false);
  const pointsRef = useRef([]);

  const [points, setPoints] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleBack = useCallback(() => {
    navigate('/projects');
  }, [navigate]);

  useEffect(() => {
    dispatch(fetchProjectGeofence(id));
    dispatch(fetchRouteTemplates());
    dispatch(fetchProjectFeatures());
  }, [dispatch, id]);

  const drawLayers = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || !layerGroupRef.current) return;

    layerGroupRef.current.clearLayers();
    const pts = pointsRef.current;

    if (pts.length === 0) {
      shapeLayerRef.current = null;
      return;
    }

    if (pts.length >= 3) {
      shapeLayerRef.current = L.polygon(pts, {
        color: '#38BDF8',
        fillColor: '#38BDF8',
        fillOpacity: 0.2,
        weight: 3,
      }).addTo(layerGroupRef.current);
    } else if (pts.length === 2) {
      shapeLayerRef.current = L.polyline(pts, {
        color: '#38BDF8',
        weight: 3,
      }).addTo(layerGroupRef.current);
    }

    pts.forEach((p, index) => {
      const marker = L.marker(p, { icon: vertexIcon, draggable: true }).addTo(layerGroupRef.current);

      marker.on('drag', (e) => {
        const { lat, lng } = e.target.getLatLng();
        pointsRef.current[index] = [lat, lng];
        if (shapeLayerRef.current) {
          shapeLayerRef.current.setLatLngs(pointsRef.current);
        }
      });

      marker.on('dragend', () => {
        setPoints([...pointsRef.current]);
        drawLayers();
      });
    });

    if (pts.length >= 2) {
      for (let i = 0; i < pts.length; i += 1) {
        if (pts.length === 2 && i === 1) break;

        const nextI = (i + 1) % pts.length;
        const p1 = pts[i];
        const p2 = pts[nextI];

        const midLat = (p1[0] + p2[0]) / 2;
        const midLng = (p1[1] + p2[1]) / 2;

        const midMarker = L.marker([midLat, midLng], { icon: midpointIcon }).addTo(
          layerGroupRef.current
        );

        midMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          pointsRef.current.splice(i + 1, 0, [midLat, midLng]);
          setPoints([...pointsRef.current]);
          drawLayers();
        });
      }
    }
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = new L.Map(mapContainerRef.current, {
      key: 'web.83d364e4d58e4b1e966567753524cdf8',
      maptype: 'neshan',
      poi: false,
      traffic: false,
      center: [35.6892, 51.389],
      zoom: 13,
      zoomControl: false,
    });

    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);
    routesFeaturesGroupRef.current = L.featureGroup().addTo(map);

    map.on('click', (e) => {
      if (!isDrawingRef.current) return;
      const { lat, lng } = e.latlng;
      pointsRef.current.push([lat, lng]);
      setPoints([...pointsRef.current]);
      drawLayers();
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [drawLayers]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || geofence?.loading || !geofenceData?.boundary_coordinates?.length) return;

    const coords = geofenceData.boundary_coordinates;
    pointsRef.current = [...coords];
    setPoints([...coords]);

    drawLayers();

    try {
      const bounds = L.latLngBounds(coords);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [60, 60] });
      }
    } catch {
      return;
    }
  }, [geofenceData, geofence?.loading, drawLayers]);

  useEffect(() => {
    const layerGroup = routesFeaturesGroupRef.current;
    if (!layerGroup || !mapInstanceRef.current) return;

    layerGroup.clearLayers();
    const targetId = String(id);

    const filteredTemplates = routeTemplates.filter((rt) => {
      const pId = rt.project && typeof rt.project === 'object' ? rt.project.id : rt.project;
      return String(pId) === targetId;
    });

    const filteredFeatures = projectFeatures.filter((pf) => {
      const pId = pf.project && typeof pf.project === 'object' ? pf.project.id : pf.project;
      return String(pId) === targetId;
    });

    filteredTemplates.forEach((template) => {
      const popupContent = `
        <div style="font-family: Vazirmatn, Tahoma, sans-serif; font-size: 12px; text-align: right; direction: rtl; min-width: 140px;">
          <strong style="color: #1D4ED8;">${template.name}</strong>
          ${
            template.description
              ? `<div style="margin-top: 4px; font-size: 11px; color: #475569;">${template.description}</div>`
              : ''
          }
        </div>
      `;

      if (template.polygon_coordinates && template.polygon_coordinates.length > 0) {
        const correctedPolygon = template.polygon_coordinates.map((pt) => [pt[1], pt[0]]);
        L.polygon(correctedPolygon, { color: '#8B5CF6', weight: 2, fillOpacity: 0.2 })
          .bindPopup(L.popup({ className: 'sharp-popup' }).setContent(popupContent))
          .addTo(layerGroup);
      } else if (template.line_coordinates && template.line_coordinates.length > 0) {
        const correctedLine = template.line_coordinates.map((pt) => [pt[1], pt[0]]);
        L.polyline(correctedLine, { color: '#10B981', weight: 3 })
          .bindPopup(L.popup({ className: 'sharp-popup' }).setContent(popupContent))
          .addTo(layerGroup);
      } else if (template.multi_line_coordinates && template.multi_line_coordinates.length > 0) {
        const correctedMultiLine = template.multi_line_coordinates.map((line) =>
          line.map((pt) => [pt[1], pt[0]])
        );
        L.polyline(correctedMultiLine, { color: '#F59E0B', weight: 3 })
          .bindPopup(L.popup({ className: 'sharp-popup' }).setContent(popupContent))
          .addTo(layerGroup);
      }
    });

    filteredFeatures.forEach((feature) => {
      if (feature.location_coordinates && feature.location_coordinates.length === 2) {
        const svgIcon = feature.icon_detail?.icon_svg || null;
        const popupContent = `
          <div style="font-family: Vazirmatn, Tahoma, sans-serif; font-size: 12px; text-align: right; direction: rtl; min-width: 140px;">
            <strong style="color: #DC2626;">${feature.name}</strong>
            ${
              feature.icon_detail?.name
                ? `<div style="color: #059669; margin-top: 2px; font-size: 11px;">نوع عارضه: ${feature.icon_detail.name}</div>`
                : ''
            }
            ${
              feature.description
                ? `<div style="margin-top: 4px; font-size: 11px; color: #475569;">${feature.description}</div>`
                : ''
            }
          </div>
        `;

        L.marker(feature.location_coordinates, { icon: createFeatureIcon(svgIcon) })
          .bindPopup(L.popup({ className: 'sharp-popup' }).setContent(popupContent))
          .addTo(layerGroup);
      }
    });
  }, [routeTemplates, projectFeatures, id]);

  const handleStart = () => {
    pointsRef.current = [];
    setPoints([]);
    if (layerGroupRef.current) layerGroupRef.current.clearLayers();
    isDrawingRef.current = true;
    setIsDrawing(true);
    toast('حالت ترسیم فعال شد؛ نقاط مرزی محدوده را روی نقشه انتخاب کنید.', {
      id: 'geofence-draw-start',
      duration: 3000,
    });
  };

  const handleFinish = () => {
    if (pointsRef.current.length < 3) {
      toast.error('حداقل ۳ نقطه برای بستن محدوده چندضلعی الزامی است.');
      return;
    }
    isDrawingRef.current = false;
    setIsDrawing(false);
    drawLayers();
  };

  const handleClear = () => {
    pointsRef.current = [];
    setPoints([]);
    if (layerGroupRef.current) layerGroupRef.current.clearLayers();
    isDrawingRef.current = false;
    setIsDrawing(false);
  };

  const handleFitBounds = () => {
    const map = mapInstanceRef.current;
    if (!map || pointsRef.current.length === 0) return;
    const bounds = L.latLngBounds(pointsRef.current);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [60, 60] });
    }
  };

  const handleSave = async () => {
    if (pointsRef.current.length < 3) {
      toast.error('حداقل ۳ نقطه برای ثبت محدوده جغرافیایی الزامی است.');
      return;
    }
    try {
      setSaving(true);
      await dispatch(
        updateProjectGeofence({
          projectId: id,
          coordinates: pointsRef.current,
        })
      ).unwrap();
      toast.success('محدوده جغرافیایی پروژه با موفقیت ذخیره شد.', {
        id: 'geofence-save-success',
        duration: 3500,
      });
      navigate('/projects');
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در ذخیره‌سازی محدوده جغرافیایی.', {
        id: 'geofence-save-error',
        duration: 5000,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      dir="rtl"
      className={`flex flex-col h-[calc(100vh-56px)] w-full relative overflow-hidden ${
        isDark ? 'bg-tactical-canvas text-slate-200' : 'bg-tactical-lightCanvas text-slate-900'
      }`}
    >
      <style>{`
        .sharp-popup .leaflet-popup-content-wrapper { border-radius: 2px !important; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
        .sharp-popup .leaflet-popup-tip { display: none; }
        .custom-feature-icon svg { width: 100%; height: 100%; }
      `}</style>

      <header
        className={`shrink-0 z-[500] px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs ${
          isDark
            ? 'bg-tactical-surface1 border-slate-400/20 text-slate-300'
            : 'bg-tactical-lightSurface border-slate-900/15 text-slate-700 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 border flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-tactical-canvas border-tactical-cyan/40 text-tactical-cyan'
                : 'bg-brand-50 border-brand-700/30 text-brand-700'
            }`}
          >
            <FaDrawPolygon />
          </div>

          <nav aria-label="مسیر صفحه" className="min-w-0">
            <ol className="flex items-center gap-2 min-w-0 overflow-hidden">
              <li className="shrink-0">
                <Link
                  to="/projects"
                  className={`font-bold transition-colors ${
                    isDark ? 'hover:text-tactical-cyan' : 'hover:text-brand-700'
                  }`}
                >
                  مدیریت پروژه‌ها
                </Link>
              </li>
              <li className="opacity-40">/</li>
              <li className="truncate font-bold">
                {geofenceData?.name || `پروژه شماره ${formatPersianDigits(id)}`}
              </li>
              <li className="opacity-40">/</li>
              <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                فنس‌کشی و محدوده جغرافیایی
              </li>
            </ol>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`px-3 py-1.5 border text-xs font-bold ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                : 'bg-tactical-lightCanvas border-slate-900/15 text-slate-700'
            }`}
          >
            نقاط ثبت‌شده: {formatPersianDigits(points.length)} نقطه
          </span>

          <button
            type="button"
            onClick={handleBack}
            className={`inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 border rounded-sm text-xs font-black transition-colors ${
              isDark
                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-100 border-slate-400/25'
                : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-900 border-slate-900/20'
            }`}
          >
            <FaArrowRight className="text-[11px]" />
            <span>بازگشت به فهرست پروژه‌ها</span>
          </button>
        </div>
      </header>

      <div className="relative flex-1 w-full z-0 isolate">
        {(loading?.geofence || geofence?.loading) && (
          <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-tactical-canvas/80 backdrop-blur-sm">
            <div
              className={`px-8 py-6 border flex flex-col items-center gap-4 ${
                isDark
                  ? 'bg-tactical-surface1 border-slate-400/20 text-slate-100'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <div
                className={`w-9 h-9 border-2 border-t-transparent rounded-full animate-spin ${
                  isDark ? 'border-tactical-cyan' : 'border-brand-700'
                }`}
              />
              <p className="text-xs font-black">در حال بارگذاری لایه‌های نقشه و محدوده پروژه...</p>
            </div>
          </div>
        )}

        <div ref={mapContainerRef} className="w-full h-full" />

        {isDrawing && (
          <div
            className={`absolute top-4 left-1/2 -translate-x-1/2 z-[500] px-5 py-2.5 border-r-4 border text-xs font-black shadow-lg ${
              isDark
                ? 'bg-tactical-surface1/95 border-tactical-emerald/50 border-r-tactical-emerald text-tactical-emerald'
                : 'bg-white/95 border-emerald-400 border-r-emerald-600 text-emerald-800'
            }`}
          >
            حالت ترسیم فعال است — روی نقاط مرزی کارگاه کلیک کنید ({formatPersianDigits(points.length)} نقطه ثبت شده)
          </div>
        )}

        <div
          className={`absolute top-4 right-4 z-[500] flex flex-col shadow-lg rounded-sm overflow-hidden border ${
            isDark ? 'border-slate-400/25' : 'border-slate-900/20'
          }`}
        >
          <button
            type="button"
            aria-label="بزرگ‌نمایی نقشه"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            className={`w-9 h-9 border-b flex justify-center items-center text-xs transition-colors ${
              isDark
                ? 'bg-tactical-surface1 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <FaPlus />
          </button>
          <button
            type="button"
            aria-label="کوچک‌نمایی نقشه"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            className={`w-9 h-9 border-b flex justify-center items-center text-xs transition-colors ${
              isDark
                ? 'bg-tactical-surface1 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <FaMinus />
          </button>
          <button
            type="button"
            aria-label="تمرکز روی محدوده"
            disabled={points.length === 0}
            onClick={handleFitBounds}
            className={`w-9 h-9 flex justify-center items-center text-xs transition-colors disabled:opacity-40 ${
              isDark
                ? 'bg-tactical-surface1 hover:bg-tactical-hover text-tactical-cyan'
                : 'bg-white hover:bg-slate-100 text-brand-700'
            }`}
          >
            <FaCrosshairs />
          </button>
        </div>

        <div
          className={`absolute bottom-5 left-4 right-4 z-[500] max-w-3xl mx-auto p-3 border backdrop-blur-md flex flex-wrap items-center justify-center gap-2.5 shadow-xl ${
            isDark
              ? 'bg-tactical-surface1/95 border-slate-400/25'
              : 'bg-tactical-lightSurface/95 border-slate-900/20'
          }`}
        >
          {!isDrawing ? (
            <button
              type="button"
              onClick={handleStart}
              className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                isDark
                  ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
              }`}
            >
              <FaDrawPolygon />
              <span>{points.length > 0 ? 'ترسیم مجدد محدوده' : 'شروع ترسیم محدوده'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                isDark
                  ? 'bg-tactical-emerald hover:bg-emerald-400 text-slate-950 border-tactical-emerald'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
              }`}
            >
              <FaCheck />
              <span>تکمیل چندضلعی</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleClear}
            disabled={points.length === 0}
            className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-45 ${
              isDark
                ? 'bg-tactical-danger/15 hover:bg-tactical-danger/25 text-tactical-danger border-tactical-danger/40'
                : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
            }`}
          >
            <FaTrash />
            <span>پاک‌سازی نقاط</span>
          </button>

          {!isDrawing && points.length >= 3 && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={`min-h-[40px] px-6 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                isDark
                  ? 'bg-tactical-emerald hover:bg-emerald-400 text-slate-950 border-tactical-emerald'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
              }`}
            >
              <FaSave />
              <span>
                {saving
                  ? 'در حال ذخیره‌سازی...'
                  : `ذخیره نهایی محدوده (${formatPersianDigits(points.length)} نقطه)`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectGeofenceScreen;