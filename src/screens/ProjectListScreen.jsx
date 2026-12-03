import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchProjects, deleteProject } from '../features/projects/projectSlice';
import { formatJalaliDate } from '../utils/dateUtils';
import {
  FaBuilding,
  FaPlus,
  FaSyncAlt,
  FaSearch,
  FaTimes,
  FaMapMarkerAlt,
  FaDrawPolygon,
  FaEdit,
  FaUsers,
  FaCalendarAlt,
  FaExclamationTriangle,
  FaFilter,
  FaBan,
  FaRandom,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const createSeededRandom = (seedInput) => {
  let seed = 2166136261;
  const str = String(seedInput || '1');
  for (let i = 0; i < str.length; i += 1) {
    seed ^= str.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed += 0x6d2b79f5;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const ProjectTopologyGraph = ({ project, isDark, layoutVariant = 0, onShuffle }) => {
  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const graph = useMemo(() => {
    const rng = createSeededRandom(`${project.id}-${project.name}-${layoutVariant}`);
    const paletteDark = ['#38BDF8', '#10B981', '#F59E0B', '#818CF8', '#2DD4BF'];
    const paletteLight = ['#1D4ED8', '#047857', '#B45309', '#4338CA', '#0F766E'];
    const palette = isDark ? paletteDark : paletteLight;

    const primaryColor = project.is_active
      ? palette[Math.floor(rng() * palette.length)]
      : isDark
      ? '#64748B'
      : '#475569';
    const secondaryColor = palette[(Math.floor(rng() * (palette.length - 1)) + 1) % palette.length];

    const width = 340;
    const height = 136;
    const topologyType = Math.floor(rng() * 4);
    const nodeCount = 6 + Math.floor(rng() * 4);

    const nodes = [];
    const edges = [];

    if (topologyType === 0) {
      const cx = width * (0.42 + rng() * 0.16);
      const cy = height * (0.44 + rng() * 0.12);
      nodes.push({ id: 0, x: cx, y: cy, r: 9.5, tier: 'core', color: primaryColor });

      for (let i = 1; i < nodeCount; i += 1) {
        const angle = ((i - 1) / (nodeCount - 1)) * Math.PI * 2 + (rng() - 0.5) * 0.45;
        const rx = 68 + rng() * 64;
        const ry = 32 + rng() * 20;
        const x = Math.min(width - 24, Math.max(24, cx + Math.cos(angle) * rx));
        const y = Math.min(height - 20, Math.max(20, cy + Math.sin(angle) * ry));
        const isBranch = i % 3 === 0 && i > 2;
        const parentId = isBranch ? i - 1 : 0;

        nodes.push({
          id: i,
          x,
          y,
          r: isBranch ? 5.2 : 6.8,
          tier: isBranch ? 'leaf' : 'branch',
          color: isBranch ? secondaryColor : primaryColor,
        });
        edges.push({
          id: `e-${parentId}-${i}`,
          from: parentId,
          to: i,
          dashed: isBranch,
          pulse: i === 1 || i === 3,
        });
      }
    } else if (topologyType === 1) {
      const rootX = width * (0.45 + rng() * 0.1);
      nodes.push({ id: 0, x: rootX, y: 24, r: 9, tier: 'core', color: primaryColor });

      const midCount = 3;
      for (let m = 0; m < midCount; m += 1) {
        const mx = 68 + m * 102 + (rng() - 0.5) * 24;
        const my = 66 + (rng() - 0.5) * 12;
        const midId = nodes.length;
        nodes.push({ id: midId, x: mx, y: my, r: 6.8, tier: 'branch', color: primaryColor });
        edges.push({ id: `e-0-${midId}`, from: 0, to: midId, dashed: false, pulse: m === 1 });

        const leavesForThis = m === 1 ? 2 : 1;
        for (let l = 0; l < leavesForThis; l += 1) {
          const lx = Math.min(width - 22, Math.max(22, mx + (l === 0 ? -24 : 24) + (rng() - 0.5) * 18));
          const ly = 110 + (rng() - 0.5) * 10;
          const leafId = nodes.length;
          nodes.push({ id: leafId, x: lx, y: ly, r: 5.2, tier: 'leaf', color: secondaryColor });
          edges.push({ id: `e-${midId}-${leafId}`, from: midId, to: leafId, dashed: true, pulse: false });
        }
      }
    } else if (topologyType === 2) {
      const spineCount = 4;
      let prevSpineId = null;
      for (let s = 0; s < spineCount; s += 1) {
        const sx = 46 + s * 82 + (rng() - 0.5) * 18;
        const sy = height * 0.52 + (s % 2 === 0 ? -16 : 16) + (rng() - 0.5) * 10;
        const spineId = nodes.length;
        const isMain = s === 1;
        nodes.push({
          id: spineId,
          x: sx,
          y: sy,
          r: isMain ? 9.2 : 6.8,
          tier: isMain ? 'core' : 'branch',
          color: primaryColor,
        });
        if (prevSpineId !== null) {
          edges.push({ id: `e-${prevSpineId}-${spineId}`, from: prevSpineId, to: spineId, dashed: false, pulse: s === 2 });
        }
        prevSpineId = spineId;

        const subY = sy > height * 0.5 ? 24 + rng() * 14 : height - 24 - rng() * 14;
        const subX = Math.min(width - 24, Math.max(24, sx + (rng() - 0.5) * 34));
        const subId = nodes.length;
        nodes.push({ id: subId, x: subX, y: subY, r: 5, tier: 'leaf', color: secondaryColor });
        edges.push({ id: `e-${spineId}-${subId}`, from: spineId, to: subId, dashed: true, pulse: false });
      }
    } else {
      const ringCount = 5;
      const cx = width * 0.5;
      const cy = height * 0.52;
      for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
        const angle = (rIdx / ringCount) * Math.PI * 2 - Math.PI / 2 + (rng() - 0.5) * 0.3;
        const rx = 58 + rng() * 24;
        const ry = 32 + rng() * 10;
        nodes.push({
          id: rIdx,
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
          r: rIdx === 0 ? 8.8 : 6.5,
          tier: rIdx === 0 ? 'core' : 'branch',
          color: primaryColor,
        });
        const nextIdx = (rIdx + 1) % ringCount;
        edges.push({
          id: `e-ring-${rIdx}-${nextIdx}`,
          from: rIdx,
          to: nextIdx,
          dashed: false,
          pulse: rIdx === 0,
        });
      }
      for (let extra = 0; extra < 3; extra += 1) {
        const host = nodes[extra];
        const side = host.x < cx ? -1 : 1;
        const ex = Math.min(width - 20, Math.max(20, host.x + side * (42 + rng() * 26)));
        const ey = Math.min(height - 18, Math.max(18, host.y + (rng() - 0.5) * 34));
        const extraId = nodes.length;
        nodes.push({ id: extraId, x: ex, y: ey, r: 5, tier: 'leaf', color: secondaryColor });
        edges.push({ id: `e-ext-${host.id}-${extraId}`, from: host.id, to: extraId, dashed: true, pulse: false });
      }
    }

    return { width, height, nodes, edges, primaryColor };
  }, [project.id, project.name, project.is_active, isDark, layoutVariant]);

  const activeNode = graph.nodes.find((n) => n.id === hoveredNodeId) || null;
  const activeNodeDegree = activeNode
    ? graph.edges.filter((e) => e.from === activeNode.id || e.to === activeNode.id).length
    : 0;

  return (
    <div
      className={`relative border-b overflow-hidden select-none ${
        isDark
          ? 'bg-tactical-canvas border-slate-400/15'
          : 'bg-tactical-lightCanvas border-slate-900/12'
      }`}
    >
      <div
        className={`px-3.5 py-1.5 border-b flex items-center justify-between text-[10px] font-bold ${
          isDark
            ? 'bg-tactical-surface2/70 border-slate-400/10 text-slate-400'
            : 'bg-tactical-lightElevated/60 border-slate-900/10 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: graph.primaryColor }}
          />
          <span>
            {activeNode
              ? `گره ${formatPersianDigits(activeNode.id + 1)} (${formatPersianDigits(
                  activeNodeDegree
                )} اتصال فعال)`
              : `شبکه گره‌های عملیاتی (${formatPersianDigits(graph.nodes.length)} گره | ${formatPersianDigits(
                  graph.edges.length
                )} مسیر)`}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onShuffle();
          }}
          title="بازآرایی چیدمان گره‌های شبکه"
          className={`px-2 py-0.5 border rounded-sm inline-flex items-center gap-1 transition-colors ${
            isDark
              ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
          }`}
        >
          <FaRandom className="text-[9px]" />
          <span>بازچینی</span>
        </button>
      </div>

      <svg
        viewBox={`0 0 ${graph.width} ${graph.height}`}
        className="w-full h-[136px] block"
        role="img"
        aria-label={`توپولوژی شبکه پروژه ${project.name}`}
      >
        <defs>
          <pattern
            id={`grid-${project.id}-${layoutVariant}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={isDark ? 'rgba(148,163,184,0.07)' : 'rgba(15,23,42,0.06)'}
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect
          width={graph.width}
          height={graph.height}
          fill={`url(#grid-${project.id}-${layoutVariant})`}
        />

        {graph.edges.map((edge) => {
          const source = graph.nodes[edge.from];
          const target = graph.nodes[edge.to];
          if (!source || !target) return null;

          const isHighlighted =
            hoveredNodeId !== null &&
            (edge.from === hoveredNodeId || edge.to === hoveredNodeId);

          const midX = (source.x + target.x) / 2;
          const midY = (source.y + target.y) / 2;

          return (
            <g key={edge.id}>
              <line
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke={
                  isHighlighted
                    ? graph.primaryColor
                    : isDark
                    ? 'rgba(148, 163, 184, 0.35)'
                    : 'rgba(51, 65, 85, 0.32)'
                }
                strokeWidth={isHighlighted ? 2.2 : edge.dashed ? 1.2 : 1.7}
                strokeDasharray={edge.dashed ? '4 4' : undefined}
              />
              <circle
                cx={midX}
                cy={midY}
                r={isHighlighted ? 2.6 : 1.7}
                fill={isHighlighted ? graph.primaryColor : isDark ? '#94A3B8' : '#475569'}
              />
            </g>
          );
        })}

        {graph.nodes.map((node) => {
          const isHovered = hoveredNodeId === node.id;
          return (
            <g
              key={node.id}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
            >
              {(node.tier === 'core' || isHovered) && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.r + 5.5}
                  fill="none"
                  stroke={node.color}
                  strokeWidth="1"
                  strokeDasharray="3 2"
                  opacity={isHovered ? 0.95 : 0.55}
                />
              )}

              <circle
                cx={node.x}
                cy={node.y}
                r={isHovered ? node.r + 1.5 : node.r}
                fill={isDark ? '#0B1017' : '#FFFFFF'}
                stroke={node.color}
                strokeWidth={node.tier === 'core' ? 2.5 : 2}
              />

              <circle
                cx={node.x}
                cy={node.y}
                r={node.tier === 'core' ? 3.5 : 2.3}
                fill={node.color}
              />

              <text
                x={node.x}
                y={node.y - node.r - 4}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill={isDark ? '#CBD5E1' : '#334155'}
              >
                {formatPersianDigits(node.id + 1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const ProjectListScreen = () => {
  const dispatch = useDispatch();

  const {
    list: projects = [],
    loading,
    error,
    mutationLoading,
  } = useSelector((state) => state.projects || {});

  const { userInfo } = useSelector((state) => state.userLogin || {});
  const isStaffAdmin = Boolean(userInfo?.is_staff || userInfo?.is_admin || userInfo?.is_superuser);

  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deactivateConfirmId, setDeactivateConfirmId] = useState(null);
  const [layoutVariants, setLayoutVariants] = useState({});

  useEffect(() => {
    dispatch(fetchProjects());
  }, [dispatch]);

  const stats = useMemo(() => {
    const activeCount = projects.filter((p) => p.is_active).length;
    const geofencedCount = projects.filter(
      (p) => Boolean(p.has_geofence) || (p.boundary_coordinates?.length || 0) > 0
    ).length;
    const totalMembers = projects.reduce((sum, p) => sum + (Number(p.member_count) || 0), 0);

    return {
      total: projects.length,
      active: activeCount,
      geofenced: geofencedCount,
      members: totalMembers,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return projects.filter((project) => {
      const hasFence =
        Boolean(project.has_geofence) || (project.boundary_coordinates?.length || 0) > 0;

      if (statusFilter === 'active' && !project.is_active) return false;
      if (statusFilter === 'inactive' && project.is_active) return false;
      if (statusFilter === 'geofenced' && !hasFence) return false;
      if (statusFilter === 'no_geofence' && hasFence) return false;

      if (!query) return true;

      return (
        project.name?.toLowerCase().includes(query) ||
        project.location_text?.toLowerCase().includes(query) ||
        project.cost_center?.name?.toLowerCase().includes(query) ||
        project.cost_center?.code?.toLowerCase().includes(query)
      );
    });
  }, [projects, searchTerm, statusFilter]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await dispatch(fetchProjects()).unwrap();
      toast.success('فهرست پروژه‌ها و وضعیت محدوده‌ها به‌روزرسانی شد.', {
        id: 'projects-refresh-success',
        duration: 3000,
      });
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در به‌روزرسانی فهرست پروژه‌ها.', {
        id: 'projects-refresh-error',
        duration: 4000,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeactivateProject = async (projectId) => {
    try {
      await dispatch(deleteProject(projectId)).unwrap();
      setDeactivateConfirmId(null);
      toast.success('پروژه با موفقیت غیرفعال شد.', {
        id: 'project-deactivate-success',
        duration: 3500,
      });
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'خطا در غیرفعال‌سازی پروژه.', {
        id: 'project-deactivate-error',
        duration: 4500,
      });
    }
  };

  const shuffleProjectTopology = (projectId) => {
    setLayoutVariants((prev) => ({
      ...prev,
      [projectId]: (prev[projectId] || 0) + 1,
    }));
  };

  const hasActiveFilters = searchTerm.trim() !== '' || statusFilter !== 'all';

  if (loading && projects.length === 0) {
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
            در حال فراخوانی فهرست پروژه‌ها و نقشه‌های عملیاتی...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className={`min-h-screen py-6 px-4 md:px-8 transition-colors duration-200 ${
        isDark
          ? 'bg-tactical-canvas tactical-grid-dark text-slate-200'
          : 'bg-tactical-lightCanvas tactical-grid-light text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-4">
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
                error
                  ? 'bg-tactical-danger'
                  : isDark
                  ? 'bg-tactical-cyan'
                  : 'bg-brand-700'
              }`}
            />
            <span className="font-bold">مرکز فرماندهی پروژه‌ها و محدوده‌های عملیاتی</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>کل پروژه‌ها: {formatPersianDigits(stats.total)}</span>
            <span className="opacity-35">|</span>
            <span>پروژه‌های فعال: {formatPersianDigits(stats.active)}</span>
            <span className="opacity-35">|</span>
            <span>
              نمای فعلی:{' '}
              <strong className={isDark ? 'text-tactical-cyan' : 'text-brand-700'}>
                {formatPersianDigits(filteredProjects.length)} پروژه
              </strong>
            </span>
          </div>
        </div>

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
                <FaBuilding className="text-lg" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-black">مدیریت پروژه‌ها و کارگاه‌ها</h1>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  پایش وضعیت کارگاه‌ها، محدوده‌های جغرافیایی، مراکز هزینه و نیروی انسانی مستقر
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading || isRefreshing}
                className={`min-h-[42px] px-4 py-2 border rounded-sm text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                }`}
              >
                <FaSyncAlt className={loading || isRefreshing ? 'animate-spin' : ''} />
                <span>{loading || isRefreshing ? 'در حال بروزرسانی...' : 'بروزرسانی'}</span>
              </button>

              <Link
                to="/admin/projects/create"
                className={`min-h-[42px] px-5 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
                  isDark
                    ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                    : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                }`}
              >
                <FaPlus />
                <span>تعریف پروژه جدید</span>
              </Link>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {error && (
              <div
                role="alert"
                className={`px-4 py-3.5 border-r-4 border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 flex-wrap ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FaExclamationTriangle className="text-base shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className={`px-3 py-1 border rounded-sm text-xs font-black ${
                    isDark
                      ? 'bg-tactical-surface1 border-tactical-danger/50 text-tactical-danger'
                      : 'bg-white border-red-400 text-red-800'
                  }`}
                >
                  تلاش مجدد
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  statusFilter === 'all'
                    ? isDark
                      ? 'bg-tactical-cyan/10 border-tactical-cyan border-r-4'
                      : 'bg-brand-50 border-brand-700 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`}>
                    کل پروژه‌ها
                  </span>
                  <FaBuilding className={`text-sm ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.total)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  تمام پروژه‌های ثبت‌شده
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  statusFilter === 'active'
                    ? isDark
                      ? 'bg-tactical-emerald/10 border-tactical-emerald border-r-4'
                      : 'bg-emerald-50 border-emerald-600 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`}>
                    پروژه‌های فعال
                  </span>
                  <FaCalendarAlt className={`text-sm ${isDark ? 'text-tactical-emerald' : 'text-emerald-700'}`} />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.active)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  آماده ثبت تردد و کارکرد
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('geofenced')}
                className={`text-right p-4 border rounded-sm transition-colors ${
                  statusFilter === 'geofenced'
                    ? isDark
                      ? 'bg-tactical-amber/10 border-tactical-amber border-r-4'
                      : 'bg-amber-50 border-amber-600 border-r-4'
                    : isDark
                    ? 'bg-tactical-surface2 hover:bg-tactical-hover border-slate-400/15'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-tactical-amber' : 'text-amber-700'}`}>
                    دارای محدوده جغرافیایی
                  </span>
                  <FaDrawPolygon className={`text-sm ${isDark ? 'text-tactical-amber' : 'text-amber-700'}`} />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.geofenced)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  دارای فنس نقشه‌ای
                </div>
              </button>

              <div
                className={`p-4 border rounded-sm ${
                  isDark
                    ? 'bg-tactical-surface2 border-slate-400/15'
                    : 'bg-tactical-lightCanvas border-slate-900/15'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    مجموع پرسنل پروژه‌ها
                  </span>
                  <FaUsers className={`text-sm ${isDark ? 'text-tactical-cyan' : 'text-brand-700'}`} />
                </div>
                <div className="text-2xl font-black">{formatPersianDigits(stats.members)}</div>
                <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  نفر متصل به کارگاه‌ها
                </div>
              </div>
            </div>

            <div
              className={`p-4 border space-y-3 ${
                isDark
                  ? 'bg-tactical-surface2 border-slate-400/15'
                  : 'bg-tactical-lightCanvas border-slate-900/15'
              }`}
            >
              <div className="relative">
                <label htmlFor="projects-search-input" className="sr-only">
                  جستجو در پروژه‌ها
                </label>
                <FaSearch
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs pointer-events-none ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                />
                <input
                  id="projects-search-input"
                  type="text"
                  placeholder="جستجو بر اساس نام پروژه، نشانی، یا دفتر فنی..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full min-h-[42px] pr-10 pl-10 py-2.5 text-sm border rounded-sm transition-colors focus:outline-none focus:ring-1 ${
                    isDark
                      ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
                      : 'bg-white text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
                  }`}
                />
                {searchTerm && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => setSearchTerm('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-xs opacity-60 hover:opacity-100"
                  >
                    <FaTimes />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[11px] font-bold flex items-center gap-1.5 ml-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <FaFilter className="text-[10px]" />
                  <span>فیلتر وضعیت:</span>
                </span>

                {[
                  { id: 'all', label: 'همه پروژه‌ها' },
                  { id: 'active', label: 'فعال' },
                  { id: 'inactive', label: 'غیرفعال' },
                  { id: 'geofenced', label: 'دارای فنس' },
                  { id: 'no_geofence', label: 'بدون فنس' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-sm text-xs font-bold border transition-colors ${
                      statusFilter === f.id
                        ? isDark
                          ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                          : 'bg-brand-700 text-white border-brand-900'
                        : isDark
                        ? 'bg-tactical-canvas text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                        : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div
                className={`p-12 border border-dashed text-center space-y-4 ${
                  isDark
                    ? 'bg-tactical-canvas/60 border-slate-400/20 text-slate-400'
                    : 'bg-tactical-lightCanvas border-slate-900/20 text-slate-600'
                }`}
              >
                <FaBuilding className="text-3xl mx-auto opacity-50" />
                <div className="space-y-1">
                  <p className="text-sm font-black">هیچ پروژه‌ای مطابق با فیلترهای فعلی یافت نشد</p>
                  <p className="text-xs opacity-80">
                    {hasActiveFilters
                      ? 'عبارت جستجو را تغییر دهید یا فیلترها را بازنشانی کنید.'
                      : 'برای شروع عملیات، اولین پروژه را تعریف کنید.'}
                  </p>
                </div>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('all');
                    }}
                    className={`inline-flex items-center gap-2 min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black ${
                      isDark
                        ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 text-white border-brand-900'
                    }`}
                  >
                    <FaTimes />
                    <span>نمایش همه پروژه‌ها</span>
                  </button>
                ) : (
                  <Link
                    to="/admin/projects/create"
                    className={`inline-flex items-center gap-2 min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black ${
                      isDark
                        ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                        : 'bg-brand-700 text-white border-brand-900'
                    }`}
                  >
                    <FaPlus />
                    <span>تعریف پروژه جدید</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProjects.map((project) => {
                  const hasFence =
                    Boolean(project.has_geofence) || (project.boundary_coordinates?.length || 0) > 0;
                  const fencePointsCount = project.boundary_coordinates?.length || 0;

                  return (
                    <article
                      key={project.id}
                      className={`border rounded-sm overflow-hidden flex flex-col justify-between transition-colors ${
                        !project.is_active ? 'opacity-80' : ''
                      } ${
                        isDark
                          ? 'bg-tactical-surface2 border-slate-400/20 hover:border-tactical-cyan/50'
                          : 'bg-white border-slate-900/15 hover:border-brand-700/60 shadow-sm'
                      }`}
                      style={{
                        borderTopWidth: '3px',
                        borderTopColor: project.is_active
                          ? isDark
                            ? '#38BDF8'
                            : '#1D4ED8'
                          : '#64748B',
                      }}
                    >
                      <div>
                        <ProjectTopologyGraph
                          project={project}
                          isDark={isDark}
                          layoutVariant={layoutVariants[project.id] || 0}
                          onShuffle={() => shuffleProjectTopology(project.id)}
                        />

                        <div className="p-4 space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <span
                                className={`inline-block px-2 py-0.5 border text-[10px] font-bold mb-1.5 ${
                                  isDark
                                    ? 'bg-tactical-canvas border-slate-400/20 text-slate-400'
                                    : 'bg-tactical-lightCanvas border-slate-900/15 text-slate-600'
                                }`}
                              >
                                کد پروژه: {formatPersianDigits(project.id)}
                              </span>
                              <h2 className="text-base font-black truncate" title={project.name}>
                                {project.name}
                              </h2>
                            </div>

                            <span
                              className={`px-2.5 py-1 border rounded-sm text-[11px] font-bold shrink-0 ${
                                project.is_active
                                  ? isDark
                                    ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                                    : 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                  : isDark
                                  ? 'bg-tactical-danger/15 border-tactical-danger/40 text-tactical-danger'
                                  : 'bg-red-50 border-red-300 text-red-700'
                              }`}
                            >
                              {project.is_active ? 'فعال' : 'غیرفعال'}
                            </span>
                          </div>

                          <div
                            className={`p-3 border space-y-2 text-xs ${
                              isDark
                                ? 'bg-tactical-canvas border-slate-400/15'
                                : 'bg-tactical-lightCanvas border-slate-900/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <FaMapMarkerAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                                <span>موقعیت مکانی:</span>
                              </span>
                              <span className="font-bold truncate" title={project.location_text}>
                                {project.location_text || 'ثبت نشده'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <FaDrawPolygon className={hasFence ? (isDark ? 'text-tactical-emerald' : 'text-emerald-700') : 'opacity-60'} />
                                <span>محدوده جغرافیایی:</span>
                              </span>
                              <span
                                className={`font-black ${
                                  hasFence
                                    ? isDark
                                      ? 'text-tactical-emerald'
                                      : 'text-emerald-700'
                                    : isDark
                                    ? 'text-tactical-amber'
                                    : 'text-amber-700'
                                }`}
                              >
                                {hasFence
                                  ? fencePointsCount > 0
                                    ? `تعریف‌شده (${formatPersianDigits(fencePointsCount)} نقطه)`
                                    : 'تعریف‌شده'
                                  : 'بدون فنس'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <FaUsers className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                                <span>نیروی انسانی:</span>
                              </span>
                              <span className="font-bold">
                                {formatPersianDigits(project.member_count ?? 0)} نفر
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <FaCalendarAlt className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
                                <span>تاریخ شروع:</span>
                              </span>
                              <span className="font-bold">
                                {project.start_date
                                  ? formatPersianDigits(formatJalaliDate(project.start_date))
                                  : 'ثبت نشده'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`px-4 py-3 border-t space-y-2 ${
                          isDark
                            ? 'bg-tactical-canvas/75 border-slate-400/15'
                            : 'bg-tactical-lightCanvas border-slate-900/10'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/admin/projects/${project.id}/geofence`}
                            className={`flex-1 min-h-[38px] px-3 py-1.5 border rounded-sm text-xs font-black inline-flex items-center justify-center gap-1.5 transition-colors ${
                              isDark
                                ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                                : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
                            }`}
                          >
                            <FaDrawPolygon />
                            <span>فنس‌کشی نقشه</span>
                          </Link>

                          <Link
                            to={`/admin/projects/${project.id}/edit`}
                            className={`flex-1 min-h-[38px] px-3 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                              isDark
                                ? 'bg-tactical-surface2 hover:bg-tactical-hover text-slate-200 border-slate-400/20'
                                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-900/15'
                            }`}
                          >
                            <FaEdit />
                            <span>ویرایش</span>
                          </Link>

                          {isStaffAdmin && project.is_active && (
                            <button
                              type="button"
                              aria-label="غیرفعال‌سازی پروژه"
                              onClick={() => setDeactivateConfirmId(project.id)}
                              className={`min-h-[38px] px-3 py-1.5 border rounded-sm text-xs font-bold inline-flex items-center justify-center transition-colors ${
                                isDark
                                  ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                                  : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                              }`}
                            >
                              <FaBan />
                            </button>
                          )}
                        </div>

                        {deactivateConfirmId === project.id && (
                          <div
                            className={`p-2.5 border flex items-center justify-between gap-2 ${
                              isDark
                                ? 'bg-tactical-danger/10 border-tactical-danger/40'
                                : 'bg-red-50 border-red-300'
                            }`}
                          >
                            <span
                              className={`text-[11px] font-black ${
                                isDark ? 'text-tactical-danger' : 'text-red-700'
                              }`}
                            >
                              پروژه غیرفعال شود؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={mutationLoading}
                                onClick={() => handleDeactivateProject(project.id)}
                                className="px-2.5 py-1 bg-tactical-danger text-white text-[11px] font-black rounded-sm"
                              >
                                تأیید
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeactivateConfirmId(null)}
                                className={`px-2 py-1 text-[11px] font-bold rounded-sm border ${
                                  isDark
                                    ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                لغو
                              </button>
                            </div>
                          </div>
                        )}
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

export default ProjectListScreen;