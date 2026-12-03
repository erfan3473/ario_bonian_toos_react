import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import L from '@neshan-maps-platform/leaflet';
import '@neshan-maps-platform/leaflet/dist/leaflet.css';
import JalaliDatePicker from '../../../components/JalaliDatePicker';
import {
  fetchUserDetail,
  fetchUserLocationHistory,
  clearWorkerInfo,
} from '../../../features/admin/usersSlice';
import {
  FaArrowRight,
  FaMapMarkerAlt,
  FaPlay,
  FaPause,
  FaSatellite,
  FaMap,
  FaSearch,
  FaEraser,
  FaPlus,
  FaMinus,
  FaExclamationTriangle,
  FaStepBackward,
  FaStepForward,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const formatHistoryTime = (isoTs) => {
  if (!isoTs) return '—';
  const d = new Date(isoTs);
  const date = d.toLocaleDateString('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const time = d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `${date} | ${time}`;
};

const formatClockOnly = (isoTs) => {
  if (!isoTs) return '—';
  return new Date(isoTs).toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const formatDurationFa = (seconds) => {
  if (!seconds || seconds < 1) return '';
  if (seconds < 60) return `${formatPersianDigits(Math.round(seconds))} ثانیه`;
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 60) return `${formatPersianDigits(totalMins)} دقیقه`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0
    ? `${formatPersianDigits(hrs)} ساعت و ${formatPersianDigits(mins)} دقیقه`
    : `${formatPersianDigits(hrs)} ساعت`;
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const isValidCoordPair = (lat, lng) =>
  typeof lat === 'number' &&
  typeof lng === 'number' &&
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat !== 0 &&
  lng !== 0 &&
  Math.abs(lat) > 1 &&
  Math.abs(lng) > 1;

const resolveEventMeta = (item, hasCoords) => {
  const code = item.status_code;
  const gpsOff = item.gps_enabled === false;
  const locOff = item.location_enabled === false;
  const permDenied = item.permission_granted === false;

  if (code === 'SILENT_GAP') {
    return {
      code: 'SILENT_GAP',
      label: 'توقف ارسال داده (خاموشی گوشی یا قطعی شبکه)',
      color: '#64748B',
      bgClass: 'bg-slate-900/95 border-slate-500/60 text-slate-200',
      icon: '🔌',
      isIssue: true,
    };
  }
  if (code === 'NO_PERMISSION' || (!hasCoords && permDenied)) {
    return {
      code: 'NO_PERMISSION',
      label: 'دسترسی موقعیت مکانی رد شده',
      color: '#EF4444',
      bgClass: 'bg-red-950/95 border-red-500/60 text-red-200',
      icon: '🚫',
      isIssue: true,
    };
  }
  if (code === 'GPS_AND_LOCATION_OFF' || (!hasCoords && gpsOff && locOff)) {
    return {
      code: 'GPS_AND_LOCATION_OFF',
      label: 'سامانه موقعیت‌یاب و ماهواره گوشی خاموش',
      color: '#F59E0B',
      bgClass: 'bg-amber-950/95 border-amber-500/60 text-amber-200',
      icon: '📵',
      isIssue: true,
    };
  }
  if (code === 'GPS_OFF' || (!hasCoords && gpsOff)) {
    return {
      code: 'GPS_OFF',
      label: 'موقعیت‌یاب ماهواره‌ای خاموش بوده است',
      color: '#F59E0B',
      bgClass: 'bg-amber-950/95 border-amber-500/60 text-amber-200',
      icon: '📵',
      isIssue: true,
    };
  }
  if (code === 'LOCATION_OFF' || (!hasCoords && locOff)) {
    return {
      code: 'LOCATION_OFF',
      label: 'سرویس موقعیت‌یاب گوشی خاموش',
      color: '#F59E0B',
      bgClass: 'bg-amber-950/95 border-amber-500/60 text-amber-200',
      icon: '📍',
      isIssue: true,
    };
  }
  if (code === 'NO_SIGNAL' || !hasCoords) {
    return {
      code: 'NO_SIGNAL',
      label: 'عدم دریافت سیگنال ماهواره',
      color: '#A855F7',
      bgClass: 'bg-purple-950/95 border-purple-500/60 text-purple-200',
      icon: '📡',
      isIssue: true,
    };
  }
  if (code === 'NO_PERMISSION_WITH_LOC' || permDenied) {
    return {
      code: 'NO_PERMISSION_WITH_LOC',
      label: 'موقعیت ثبت‌شده (هشدار مجوز دسترسی)',
      color: '#EF4444',
      bgClass: 'bg-red-950/90 border-red-500/50 text-red-200',
      icon: '⚠️',
      isIssue: true,
    };
  }
  if (code === 'GPS_OFF_WITH_LOC' || gpsOff) {
    return {
      code: 'GPS_OFF_WITH_LOC',
      label: 'موقعیت تقریبی شبکه (ماهواره خاموش)',
      color: '#F59E0B',
      bgClass: 'bg-amber-950/90 border-amber-500/50 text-amber-200',
      icon: '⚠️',
      isIssue: true,
    };
  }
  if (code === 'LOCATION_OFF_WITH_LOC' || locOff) {
    return {
      code: 'LOCATION_OFF_WITH_LOC',
      label: 'موقعیت ثبت‌شده (هشدار سرویس مکان‌یاب)',
      color: '#F59E0B',
      bgClass: 'bg-amber-950/90 border-amber-500/50 text-amber-200',
      icon: '⚠️',
      isIssue: true,
    };
  }
  return {
    code: 'OK',
    label: 'موقعیت معتبر',
    color: '#10B981',
    bgClass: 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200',
    icon: '●',
    isIssue: false,
  };
};

const historyNormalIcon = L.divIcon({
  className: '',
  html: `<div style="background-color:#EF4444;width:16px;height:16px;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.4);border-radius:50%;"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const createHistoryIssueIcon = (color, symbol) =>
  L.divIcon({
    className: '',
    html: `<div style="background-color:${color};width:28px;height:28px;border:2.5px solid white;box-shadow:0 0 14px ${color};border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;animation:pulse 1.5s infinite;">${symbol}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const GAP_THRESHOLD_MS = 10 * 60 * 1000;
const MAX_SPEED_KMH = 150;

const UserLocationHistory = () => {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const { selectedUser, workerInfo, loading } = useSelector((state) => state.admin.users);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const historyLineRef = useRef(null);
  const outageLineRef = useRef(null);
  const historyMarkerRef = useRef(null);
  const historyMarkerIconKeyRef = useRef(null);
  const satelliteLayerRef = useRef(null);
  const hasFittedBoundsRef = useRef(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [historyIndex, setHistoryIndex] = useState(0);
  const [currentZoom, setCurrentZoom] = useState(10);
  const [isSatelliteEnabled, setIsSatelliteEnabled] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleBack = useCallback(() => {
    if (userId) {
      navigate(`/admin/users/${userId}`);
      return;
    }
    if (window.history.length > 2) {
      navigate(-1);
      return;
    }
    navigate('/admin/users');
  }, [userId, navigate]);

  useEffect(() => {
    if (userId && (!selectedUser || Number(selectedUser.id) !== Number(userId))) {
      dispatch(fetchUserDetail(userId));
    }
  }, [dispatch, userId, selectedUser]);

  const fetchHistory = async () => {
    if (!startDate || !endDate) {
      const msg = 'لطفاً بازه زمانی شروع و پایان را انتخاب کنید.';
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    try {
      setErrorMessage('');
      setIsPlaying(false);
      hasFittedBoundsRef.current = false;
      await dispatch(
        fetchUserLocationHistory({
          userId,
          startDate,
          endDate,
        })
      ).unwrap();

      setHistoryIndex(0);
    } catch (err) {
      const msg = err?.error || err?.detail || (typeof err === 'string' ? err : 'خطا در دریافت تاریخچه موقعیت');
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = new L.Map(mapContainerRef.current, {
      key: 'web.83d364e4d58e4b1e966567753524cdf8',
      maptype: 'neshan',
      poi: false,
      traffic: false,
      center: [35.6892, 51.389],
      zoom: 10,
      zoomControl: false,
    });

    const googleOfflineLayer = L.tileLayer('/media/tiles/{z}/{x}/{y}.png', {
      minZoom: 10,
      maxZoom: 19,
      attribution: 'نقشه ماهواره‌ای آفلاین',
      errorTileUrl:
        'data:application/octet-stream;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    });
    satelliteLayerRef.current = googleOfflineLayer;

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !satelliteLayerRef.current) return;

    if (isSatelliteEnabled) {
      if (!map.hasLayer(satelliteLayerRef.current)) {
        map.addLayer(satelliteLayerRef.current);
      }
    } else {
      if (map.hasLayer(satelliteLayerRef.current)) {
        map.removeLayer(satelliteLayerRef.current);
      }
    }
  }, [isSatelliteEnabled]);

  const locations = workerInfo?.locations || [];

  const { timelineItems, cumulativeDistances, issueIndices } = useMemo(() => {
    if (!workerInfo || loading?.workerInfo || !Array.isArray(locations) || locations.length === 0) {
      return { timelineItems: [], cumulativeDistances: [], issueIndices: [] };
    }

    const baseItems = locations.map((loc) => {
      const hasCoords = isValidCoordPair(loc.latitude, loc.longitude);
      const startMs = loc.timestamp ? new Date(loc.timestamp).getTime() : 0;
      const endMs = loc.end_timestamp ? new Date(loc.end_timestamp).getTime() : startMs;
      return {
        ...loc,
        hasCoords,
        startMs,
        endMs,
        meta: resolveEventMeta(loc, hasCoords),
      };
    });

    const withGaps = [];
    for (let i = 0; i < baseItems.length; i++) {
      const item = baseItems[i];
      if (i > 0) {
        const prev = baseItems[i - 1];
        const gapMs = item.startMs - prev.endMs;
        if (gapMs > GAP_THRESHOLD_MS) {
          withGaps.push({
            id: `gap-${prev.id}-${item.id}`,
            latitude: null,
            longitude: null,
            speed: null,
            timestamp: new Date(prev.endMs).toISOString(),
            end_timestamp: new Date(item.startMs).toISOString(),
            duration_seconds: Math.round(gapMs / 1000),
            records_count: 0,
            status_code: 'SILENT_GAP',
            hasCoords: false,
            startMs: prev.endMs,
            endMs: item.startMs,
            meta: resolveEventMeta({ status_code: 'SILENT_GAP' }, false),
          });
        }
      }
      withGaps.push(item);
    }

    const firstValidCoord = withGaps.find((x) => x.hasCoords);
    let lastLat = firstValidCoord ? firstValidCoord.latitude : null;
    let lastLng = firstValidCoord ? firstValidCoord.longitude : null;
    let lastCoordPoint = null;
    let totalDist = 0;
    const dists = [];
    const issues = [];

    const enriched = withGaps.map((item, idx) => {
      if (item.hasCoords) {
        if (lastCoordPoint) {
          const timeDiff = item.startMs - lastCoordPoint.startMs;
          const d = calculateDistance(
            lastCoordPoint.latitude,
            lastCoordPoint.longitude,
            item.latitude,
            item.longitude
          );
          const speedKmh = timeDiff > 0 ? (d / (timeDiff / 1000)) * 3.6 : 0;
          if (timeDiff <= GAP_THRESHOLD_MS && speedKmh <= MAX_SPEED_KMH) {
            totalDist += d;
          }
        }
        lastLat = item.latitude;
        lastLng = item.longitude;
        lastCoordPoint = item;
      }

      dists.push(totalDist);
      if (item.meta.isIssue) {
        issues.push(idx);
      }

      return {
        ...item,
        anchorLat: item.hasCoords ? item.latitude : lastLat,
        anchorLng: item.hasCoords ? item.longitude : lastLng,
      };
    });

    return {
      timelineItems: enriched,
      cumulativeDistances: dists,
      issueIndices: issues,
    };
  }, [locations, workerInfo, loading?.workerInfo]);

  const maxIndex = timelineItems.length > 0 ? timelineItems.length - 1 : 0;
  const clampedIndex = Math.min(historyIndex, maxIndex);
  const progressPercent = maxIndex > 0 ? (clampedIndex / maxIndex) * 100 : 100;
  const totalDistanceMeters = cumulativeDistances[cumulativeDistances.length - 1] || 0;
  const currentDistanceMeters = cumulativeDistances[clampedIndex] || 0;
  const currentItem = timelineItems[clampedIndex] || null;
  const currentPoint =
    currentItem && currentItem.anchorLat !== null && currentItem.anchorLng !== null
      ? [currentItem.anchorLat, currentItem.anchorLng]
      : null;

  const { visibleSegments, visibleOutageConnectors, allValidCoords } = useMemo(() => {
    if (timelineItems.length === 0) {
      return { visibleSegments: [], visibleOutageConnectors: [], allValidCoords: [] };
    }

    const segments = [];
    const connectors = [];
    const allCoords = [];
    let currentSeg = [];
    let lastValid = null;
    let hadGapSinceLastValid = false;

    for (let i = 0; i < timelineItems.length; i++) {
      if (timelineItems[i].hasCoords) {
        allCoords.push([timelineItems[i].latitude, timelineItems[i].longitude]);
      }
    }

    for (let i = 0; i <= clampedIndex; i++) {
      const item = timelineItems[i];
      if (!item.hasCoords) {
        hadGapSinceLastValid = true;
        continue;
      }

      const pt = [item.latitude, item.longitude];
      if (lastValid) {
        const timeDiff = item.startMs - lastValid.startMs;
        const d = calculateDistance(lastValid.latitude, lastValid.longitude, item.latitude, item.longitude);
        const speedKmh = timeDiff > 0 ? (d / (timeDiff / 1000)) * 3.6 : 0;

        if (hadGapSinceLastValid || timeDiff > GAP_THRESHOLD_MS || speedKmh > MAX_SPEED_KMH) {
          if (currentSeg.length > 0) segments.push(currentSeg);
          currentSeg = [pt];
          connectors.push([[lastValid.latitude, lastValid.longitude], pt]);
        } else {
          currentSeg.push(pt);
        }
      } else {
        currentSeg = [pt];
      }

      lastValid = item;
      hadGapSinceLastValid = false;
    }

    if (currentSeg.length > 0) segments.push(currentSeg);
    return { visibleSegments: segments, visibleOutageConnectors: connectors, allValidCoords: allCoords };
  }, [timelineItems, clampedIndex]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (visibleSegments.length === 0) {
      if (historyLineRef.current) {
        map.removeLayer(historyLineRef.current);
        historyLineRef.current = null;
      }
    } else if (!historyLineRef.current) {
      historyLineRef.current = L.polyline(visibleSegments, {
        color: '#EF4444',
        weight: 4,
        opacity: 0.85,
      }).addTo(map);
    } else {
      historyLineRef.current.setLatLngs(visibleSegments);
    }

    if (visibleOutageConnectors.length === 0) {
      if (outageLineRef.current) {
        map.removeLayer(outageLineRef.current);
        outageLineRef.current = null;
      }
    } else if (!outageLineRef.current) {
      outageLineRef.current = L.polyline(visibleOutageConnectors, {
        color: '#F59E0B',
        weight: 2.5,
        opacity: 0.75,
        dashArray: '6, 8',
      }).addTo(map);
    } else {
      outageLineRef.current.setLatLngs(visibleOutageConnectors);
    }
  }, [visibleSegments, visibleOutageConnectors]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!currentPoint || !currentItem) {
      if (historyMarkerRef.current) {
        map.removeLayer(historyMarkerRef.current);
        historyMarkerRef.current = null;
        historyMarkerIconKeyRef.current = null;
      }
      return;
    }

    const meta = currentItem.meta;
    const isIssueStep = meta.isIssue;
    const iconKey = isIssueStep ? `${meta.code}-${meta.color}` : 'OK';
    const markerIcon = isIssueStep
      ? createHistoryIssueIcon(meta.color, meta.icon)
      : historyNormalIcon;

    const durationStr = formatDurationFa(currentItem.duration_seconds);
    const hasRange = currentItem.end_timestamp && currentItem.end_timestamp !== currentItem.timestamp;

    let popupContent = '';
    if (!currentItem.hasCoords) {
      popupContent = `
        <div style="font-family:Vazirmatn,Tahoma,sans-serif;font-size:12px;min-width:200px;direction:rtl;">
          <div style="font-weight:bold;color:${meta.color};border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:6px;text-align:center;">
            ${meta.icon} ${meta.label}
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;">
            <span>شروع:</span>
            <b>${formatHistoryTime(currentItem.timestamp)}</b>
          </div>
          ${
            hasRange
              ? `<div style="display:flex;justify-content:space-between;margin-top:4px;">
                  <span>پایان:</span>
                  <b>${formatHistoryTime(currentItem.end_timestamp)}</b>
                </div>`
              : ''
          }
          ${
            durationStr
              ? `<div style="display:flex;justify-content:space-between;margin-top:4px;">
                  <span>مدت توقف:</span>
                  <b style="color:${meta.color};">${durationStr}</b>
                </div>`
              : ''
          }
          <div style="margin-top:6px;padding:4px 6px;background:#F8FAFC;border:1px solid #E2E8F0;color:#475569;font-size:10px;text-align:center;">
            نشانگر روی آخرین موقعیت ثبت‌شده قرار دارد
          </div>
        </div>
      `;
    } else {
      const histSpeed = formatPersianDigits(Math.round((currentItem.speed || 0) * 3.6));
      const steps = formatPersianDigits(Math.round(currentDistanceMeters / 0.75));
      const distText = formatPersianDigits(Math.round(currentDistanceMeters));
      const issueBanner = isIssueStep
        ? `<div style="margin-top:6px;padding:4px 6px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-size:10px;font-weight:bold;text-align:center;">${meta.icon} ${meta.label}</div>`
        : '';

      popupContent = `
        <div style="font-family:Vazirmatn,Tahoma,sans-serif;font-size:12px;min-width:185px;direction:rtl;">
          <div style="font-weight:bold;color:#DC2626;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:4px;text-align:center;">وضعیت مکانی در این لحظه</div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>زمان ثبت:</span> <b>${formatHistoryTime(currentItem.timestamp)}</b></div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>سرعت حرکت:</span> <b style="color:#2563EB;">${histSpeed} کیلومتر بر ساعت</b></div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>مسافت طی‌شده:</span> <b style="color:#059669;">${distText} متر</b></div>
          <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>تعداد گام تقریبی:</span> <b style="color:#D97706;">${steps} گام</b></div>
          ${issueBanner}
        </div>
      `;
    }

    if (!historyMarkerRef.current) {
      historyMarkerRef.current = L.marker(currentPoint, { icon: markerIcon, zIndexOffset: 2000 })
        .bindPopup(L.popup({ className: 'sharp-popup', autoPan: false }).setContent(popupContent))
        .addTo(map);
      historyMarkerIconKeyRef.current = iconKey;
    } else {
      historyMarkerRef.current.setLatLng(currentPoint);
      if (historyMarkerIconKeyRef.current !== iconKey) {
        historyMarkerRef.current.setIcon(markerIcon);
        historyMarkerIconKeyRef.current = iconKey;
      }
      const popup = historyMarkerRef.current.getPopup();
      if (popup) popup.setContent(popupContent);
    }

    if (hasFittedBoundsRef.current) {
      map.panTo(currentPoint, { animate: !isPlaying, duration: 0.2 });
    }
  }, [currentPoint, currentItem, currentDistanceMeters, isPlaying]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || allValidCoords.length === 0 || hasFittedBoundsRef.current) return;

    const bounds = L.latLngBounds(allValidCoords);
    if (bounds.isValid()) {
      hasFittedBoundsRef.current = true;
      setTimeout(() => {
        const m = mapInstanceRef.current;
        if (m) {
          m.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
        }
      }, 100);
      setTimeout(() => {
        const m = mapInstanceRef.current;
        if (m) m.invalidateSize(true);
      }, 400);
    }
  }, [allValidCoords]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setHistoryIndex((prev) => {
        if (prev >= maxIndex) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 150);
    return () => clearInterval(interval);
  }, [isPlaying, maxIndex]);

  const jumpToIssue = useCallback(
    (direction) => {
      if (issueIndices.length === 0) return;
      setIsPlaying(false);
      if (direction === 'next') {
        const nextIdx = issueIndices.find((idx) => idx > clampedIndex);
        setHistoryIndex(nextIdx !== undefined ? nextIdx : issueIndices[0]);
      } else {
        const prevIdx = [...issueIndices].reverse().find((idx) => idx < clampedIndex);
        setHistoryIndex(prevIdx !== undefined ? prevIdx : issueIndices[issueIndices.length - 1]);
      }
    },
    [issueIndices, clampedIndex]
  );

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setHistoryIndex(0);
    setIsPlaying(false);
    setErrorMessage('');
    hasFittedBoundsRef.current = false;
    if (historyLineRef.current) mapInstanceRef.current?.removeLayer(historyLineRef.current);
    if (outageLineRef.current) mapInstanceRef.current?.removeLayer(outageLineRef.current);
    if (historyMarkerRef.current) mapInstanceRef.current?.removeLayer(historyMarkerRef.current);
    historyLineRef.current = null;
    outageLineRef.current = null;
    historyMarkerRef.current = null;
    historyMarkerIconKeyRef.current = null;
    dispatch(clearWorkerInfo());
  };

  const fullName = selectedUser
    ? `${selectedUser.first_name || ''} ${selectedUser.last_name || ''}`.trim()
    : '';

  if (errorMessage && !workerInfo) {
    return (
      <div
        dir="rtl"
        className={`flex items-center justify-center min-h-[85vh] p-4 ${
          isDark
            ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
            : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
        }`}
      >
        <div
          className={`p-6 border-r-4 border max-w-md w-full space-y-5 ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 border-r-tactical-danger'
              : 'bg-tactical-lightSurface border-slate-900/15 border-r-red-600 shadow-sm'
          }`}
        >
          <div
            className={`flex items-center gap-2.5 text-sm font-black ${
              isDark ? 'text-tactical-danger' : 'text-red-700'
            }`}
          >
            <FaExclamationTriangle className="text-base shrink-0" />
            <span>{errorMessage}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black ${
                isDark
                  ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 text-white border-brand-900'
              }`}
            >
              تلاش مجدد با بازه دیگر
            </button>

            <button
              type="button"
              onClick={handleBack}
              className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 ${
                isDark
                  ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                  : 'bg-tactical-lightElevated hover:bg-slate-200 text-slate-800 border-slate-900/15'
              }`}
            >
              <FaArrowRight className="text-[11px]" />
              <span>بازگشت به پرونده کاربر</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentDurationText = currentItem ? formatDurationFa(currentItem.duration_seconds) : '';
  const currentHasRange =
    currentItem && currentItem.end_timestamp && currentItem.end_timestamp !== currentItem.timestamp;

  return (
    <div
      dir="rtl"
      className={`flex flex-col h-[calc(100vh-56px)] w-full relative overflow-hidden ${
        isDark ? 'bg-tactical-canvas text-slate-200' : 'bg-tactical-lightCanvas text-slate-900'
      }`}
    >
      <style>{`
        @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.12); } }
        .sharp-popup .leaflet-popup-content-wrapper {
          border-radius: 2px !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }
        .sharp-popup .leaflet-popup-tip { display: none; }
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
            <FaMapMarkerAlt />
          </div>

          <nav aria-label="مسیر صفحه" className="min-w-0">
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
                  {fullName ? `پرونده ${fullName}` : `پرونده کاربر ${formatPersianDigits(userId)}`}
                </Link>
              </li>
              <li className="opacity-40">/</li>
              <li className={`font-black shrink-0 ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                تاریخچه موقعیت مکانی
              </li>
            </ol>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {workerInfo && (
            <div
              className={`hidden sm:flex items-center gap-2 px-3 py-1.5 border text-xs font-bold ${
                isDark
                  ? 'bg-tactical-canvas border-tactical-cyan/30 text-tactical-cyan'
                  : 'bg-brand-50 border-brand-600/30 text-brand-700'
              }`}
            >
              <span>کد کارگری: {formatPersianDigits(workerInfo.worker_code)}</span>
              {currentItem && (
                <>
                  <span className="opacity-40">|</span>
                  <span>ساعت: {formatClockOnly(currentItem.timestamp)}</span>
                </>
              )}
            </div>
          )}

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
            <span>بازگشت به پرونده کاربر</span>
          </button>
        </div>
      </header>

      {loading?.workerInfo && (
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
            <p className="text-xs font-black">در حال پردازش مختصات و بازسازی مسیر...</p>
          </div>
        </div>
      )}

      <div className="relative flex-1 w-full z-0 isolate">
        <div
          className={`absolute top-4 right-4 z-[400] p-4 border rounded-sm shadow-lg max-w-xs w-full ${
            isDark
              ? 'bg-tactical-surface1/95 border-slate-400/20 text-slate-200 backdrop-blur'
              : 'bg-tactical-lightSurface/95 border-slate-900/20 text-slate-900 backdrop-blur'
          }`}
        >
          <div
            className={`pb-2 mb-3 border-b text-xs font-black flex items-center justify-between ${
              isDark ? 'border-slate-400/15 text-tactical-cyan' : 'border-slate-900/15 text-brand-700'
            }`}
          >
            <span>فیلتر بازه زمانی ردیابی</span>
            <span>پایش مسیر</span>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <label className={`block mb-1 text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                از تاریخ
              </label>
              <div
                className={`w-full min-h-[40px] px-3 py-1.5 border rounded-sm flex items-center ${
                  isDark
                    ? 'bg-tactical-canvas border-slate-400/20'
                    : 'bg-tactical-lightCanvas border-slate-900/20'
                }`}
              >
                <JalaliDatePicker
                  name="startDate"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  label=""
                />
              </div>
            </div>

            <div>
              <label className={`block mb-1 text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                تا تاریخ
              </label>
              <div
                className={`w-full min-h-[40px] px-3 py-1.5 border rounded-sm flex items-center ${
                  isDark
                    ? 'bg-tactical-canvas border-slate-400/20'
                    : 'bg-tactical-lightCanvas border-slate-900/20'
                }`}
              >
                <JalaliDatePicker
                  name="endDate"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  label=""
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={fetchHistory}
                disabled={!startDate || !endDate}
                className={`flex-1 min-h-[40px] px-3 py-2 border rounded-sm text-xs font-black inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaSearch className="text-[11px]" />
                <span>نمایش مسیر</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className={`min-h-[40px] px-3.5 py-2 border rounded-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-tactical-danger/15 hover:bg-tactical-danger/25 text-tactical-danger border-tactical-danger/40'
                    : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                }`}
              >
                <FaEraser className="text-[11px]" />
                <span>پاک‌سازی</span>
              </button>
            </div>
          </div>

          {errorMessage && (
            <p className={`text-xs mt-2.5 font-bold ${isDark ? 'text-tactical-danger' : 'text-red-700'}`}>
              {errorMessage}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsSatelliteEnabled((prev) => !prev)}
          className={`absolute bottom-36 left-4 z-[400] min-h-[40px] px-3.5 py-2 border rounded-sm shadow-lg font-bold text-xs inline-flex items-center gap-2 transition-colors ${
            isSatelliteEnabled
              ? isDark
                ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                : 'bg-brand-700 text-white border-brand-900'
              : isDark
              ? 'bg-tactical-surface1 text-slate-200 border-slate-400/25 hover:bg-tactical-hover'
              : 'bg-white text-slate-800 border-slate-900/20 hover:bg-slate-100'
          }`}
        >
          {isSatelliteEnabled ? <FaMap /> : <FaSatellite />}
          <span>{isSatelliteEnabled ? 'نمای نقشه معابر' : 'نمای ماهواره‌ای'}</span>
        </button>

        <div
          className={`absolute bottom-36 right-4 z-[400] px-2.5 py-1.5 border rounded-sm text-xs font-bold shadow-md ${
            isDark
              ? 'bg-tactical-surface1/95 text-slate-200 border-slate-400/20'
              : 'bg-white/95 text-slate-800 border-slate-900/20'
          }`}
        >
          بزرگ‌نمایی: {formatPersianDigits(currentZoom)}
        </div>

        <div
          className={`absolute bottom-48 right-4 z-[400] flex flex-col shadow-lg rounded-sm overflow-hidden border ${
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
            className={`w-9 h-9 flex justify-center items-center text-xs transition-colors ${
              isDark
                ? 'bg-tactical-surface1 hover:bg-tactical-hover text-slate-200'
                : 'bg-white hover:bg-slate-100 text-slate-800'
            }`}
          >
            <FaMinus />
          </button>
        </div>

        <div
          ref={mapContainerRef}
          style={{
            height: '100%',
            width: '100%',
            zIndex: 0,
            backgroundColor: isDark ? '#05070A' : '#F3F5F8',
          }}
        />

        {workerInfo && timelineItems.length === 0 && !loading?.workerInfo && (
          <div
            className={`absolute bottom-0 left-0 w-full z-[400] border-t py-3 px-4 text-center text-xs font-bold ${
              isDark
                ? 'bg-tactical-surface1/95 border-tactical-danger/40 text-tactical-danger'
                : 'bg-white/95 border-red-300 text-red-700'
            }`}
          >
            در بازه زمانی انتخاب‌شده هیچ موقعیت مکانی یا رویدادی ثبت نشده است.
          </div>
        )}

        {timelineItems.length > 0 && currentItem && (
          <div
            className={`absolute bottom-0 left-0 w-full z-[400] backdrop-blur border-t px-4 py-3 ${
              isDark
                ? 'bg-tactical-surface1/95 border-slate-400/20 text-slate-200'
                : 'bg-tactical-lightSurface/95 border-slate-900/20 text-slate-900'
            }`}
          >
            <div className="max-w-5xl mx-auto w-full flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`flex flex-wrap items-center gap-2 px-3 py-1 rounded-sm border text-xs font-bold ${currentItem.meta.bgClass}`}
                >
                  <span>{currentItem.meta.icon}</span>
                  <span>{currentItem.meta.label}</span>
                  <span className="opacity-50">|</span>
                  <span className="text-[11px]">
                    {currentHasRange
                      ? `از ${formatClockOnly(currentItem.timestamp)} تا ${formatClockOnly(
                          currentItem.end_timestamp
                        )}`
                      : formatHistoryTime(currentItem.timestamp)}
                  </span>
                  {currentDurationText && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-sm bg-black/30">
                      {currentDurationText}
                    </span>
                  )}
                </div>

                {issueIndices.length > 0 && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => jumpToIssue('prev')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-sm border font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-tactical-surface2 hover:bg-tactical-hover text-tactical-amber border-slate-400/20'
                          : 'bg-white hover:bg-slate-100 text-amber-800 border-slate-300'
                      }`}
                    >
                      <FaStepForward className="text-[10px]" />
                      <span>رویداد قبلی</span>
                    </button>

                    <span
                      className={`min-h-[32px] px-2.5 py-1 rounded-sm border font-black inline-flex items-center ${
                        isDark
                          ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                          : 'bg-amber-50 border-amber-400 text-amber-800'
                      }`}
                    >
                      {formatPersianDigits(issueIndices.length)} رویداد ثبت‌شده
                    </span>

                    <button
                      type="button"
                      onClick={() => jumpToIssue('next')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-sm border font-bold inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-tactical-surface2 hover:bg-tactical-hover text-tactical-amber border-slate-400/20'
                          : 'bg-white hover:bg-slate-100 text-amber-800 border-slate-300'
                      }`}
                    >
                      <span>رویداد بعدی</span>
                      <FaStepBackward className="text-[10px]" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 px-1 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={isPlaying ? 'توقف پخش مسیر' : 'پخش خودکار مسیر'}
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`w-8 h-8 flex items-center justify-center rounded-sm border text-xs transition-colors ${
                      isPlaying
                        ? isDark
                          ? 'bg-tactical-amber text-slate-950 border-tactical-amber'
                          : 'bg-amber-600 text-white border-amber-700'
                        : isDark
                        ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 text-white border-brand-900'
                    }`}
                  >
                    {isPlaying ? <FaPause /> : <FaPlay />}
                  </button>

                  <span>
                    مسافت پیموده‌شده:{' '}
                    <strong className={isDark ? 'text-tactical-emerald' : 'text-emerald-700'}>
                      {formatPersianDigits(Math.round(currentDistanceMeters))} از{' '}
                      {formatPersianDigits(Math.round(totalDistanceMeters))} متر
                    </strong>
                  </span>
                </div>

                <div>
                  گام‌های تقریبی:{' '}
                  <strong className={isDark ? 'text-tactical-amber' : 'text-amber-700'}>
                    {formatPersianDigits(Math.round(currentDistanceMeters / 0.75))} گام
                  </strong>
                </div>
              </div>

              <div className="relative flex items-center w-full h-4 cursor-pointer" dir="ltr">
                <input
                  type="range"
                  aria-label="خط زمانی موقعیت‌های ثبت‌شده"
                  min={0}
                  max={maxIndex}
                  value={clampedIndex}
                  onChange={(e) => {
                    setHistoryIndex(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-30 m-0"
                />
                <div
                  className={`absolute w-full h-1.5 rounded-sm overflow-hidden pointer-events-none z-0 ${
                    isDark ? 'bg-slate-700' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className="h-full bg-gradient-to-r from-red-500 to-amber-400 transition-all duration-75"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                {maxIndex > 0 &&
                  issueIndices.map((idx) => {
                    const pos = (idx / maxIndex) * 100;
                    const color = timelineItems[idx]?.meta?.color || '#F59E0B';
                    return (
                      <div
                        key={idx}
                        className="absolute w-1.5 h-2.5 rounded-sm pointer-events-none z-10 -translate-x-1/2"
                        style={{ left: `${pos}%`, backgroundColor: color }}
                      />
                    );
                  })}
                <div
                  className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow pointer-events-none transform -translate-x-1/2 z-20"
                  style={{
                    left: `${maxIndex > 0 ? (clampedIndex / maxIndex) * 100 : 0}%`,
                    backgroundColor: currentItem.meta.isIssue ? currentItem.meta.color : '#EF4444',
                  }}
                />
              </div>

              <div
                className={`flex justify-between text-[11px] font-bold ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span>شروع: {formatClockOnly(timelineItems[0]?.timestamp)}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-sm border ${
                    isDark
                      ? 'bg-tactical-canvas text-slate-200 border-slate-400/20'
                      : 'bg-white text-slate-800 border-slate-300'
                  }`}
                >
                  نقطه {formatPersianDigits(clampedIndex + 1)} از{' '}
                  {formatPersianDigits(timelineItems.length)}
                </span>
                <span>
                  پایان:{' '}
                  {formatClockOnly(
                    timelineItems[maxIndex]?.end_timestamp || timelineItems[maxIndex]?.timestamp
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserLocationHistory;