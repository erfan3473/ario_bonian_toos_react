import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  applyNodeChanges,
  applyEdgeChanges,
  Handle,
  Position as FlowPosition,
  EdgeLabelRenderer,
  BaseEdge,
  getBezierPath,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  createPosition,
  updatePosition,
  deletePosition,
  resetDropdownUpdateStatus,
} from '../../../features/admin/dropdownsSlice';
import {
  FaSitemap,
  FaPlus,
  FaEdit,
  FaTrash,
  FaSave,
  FaTimes,
  FaSearch,
  FaArrowDown,
  FaArrowUp,
  FaExclamationTriangle,
  FaCheckCircle,
  FaChevronDown,
  FaInfoCircle,
} from 'react-icons/fa';

const formatPersianDigits = (value) => {
  if (value === null || value === undefined || value === '') return '';
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[digit]);
};

const REPORT_TYPE_OPTIONS = [
  { value: 'PROJECT_MANAGER', label: 'مدیر پروژه' },
  { value: 'WORKSHOP_SUPERVISOR', label: 'سرپرست کارگاه' },
  { value: 'FOREMAN', label: 'سرکارگر' },
  { value: 'WORKER', label: 'کارگر' },
  { value: 'FACILITIES_STAFF', label: 'پرسنل تأسیسات' },
  { value: 'SECURITY_GUARD', label: 'نگهبان' },
  { value: 'ACCOUNTANT', label: 'حسابدار' },
  { value: 'TECHNICAL_OFFICE', label: 'دفتر فنی' },
  { value: 'HR_MANAGER', label: 'مدیر منابع انسانی' },
  { value: 'STORE_KEEPER', label: 'انباردار' },
];

const DeletableEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  selected,
  data,
}) => {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const handleClick = useCallback(() => {
    data?.onDelete(id);
  }, [id, data]);

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={style} />
      {selected && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              zIndex: 1000,
            }}
            className="nodrag nopan"
          >
            <button
              type="button"
              onClick={handleClick}
              className="w-7 h-7 rounded-sm bg-tactical-danger hover:opacity-90 border border-white text-white flex items-center justify-center text-sm font-black shadow-lg"
              title="حذف اتصال سلسله‌مراتبی"
            >
              ×
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

const edgeTypes = { deletable: DeletableEdge };

const CustomPositionNode = ({ data }) => {
  const isDark = data.isDark !== false;
  const posColor = data.color_hex || '#38BDF8';

  return (
    <div
      dir="rtl"
      className={`relative w-64 border rounded-sm transition-all duration-200 ${
        data.isMatched === false ? 'opacity-30 grayscale scale-95' : 'opacity-100'
      }`}
      style={{
        backgroundColor: isDark ? '#111822' : '#FFFFFF',
        borderColor:
          data.isMatched === false
            ? isDark
              ? 'rgba(148,163,184,0.15)'
              : 'rgba(15,23,42,0.15)'
            : posColor,
        borderTopWidth: '4px',
        borderTopColor: posColor,
      }}
    >
      <Handle
        id="top"
        type="target"
        position={FlowPosition.Top}
        className={`w-3.5 h-3.5 bg-tactical-cyan border-2 z-50 ${
          isDark ? 'border-tactical-canvas' : 'border-white'
        }`}
      />

      <div className="p-3.5 space-y-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 border rounded-sm flex items-center justify-center text-white font-black text-sm shrink-0"
            style={{
              backgroundColor: posColor,
              borderColor: 'rgba(255,255,255,0.25)',
            }}
          >
            {data.title?.[0] || 'س'}
          </div>
          <div className="min-w-0 flex-1">
            <h5
              className={`font-black text-xs sm:text-sm truncate ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
            >
              {data.title}
            </h5>
            <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              کد: {data.code}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="text-[11px] px-2 py-0.5 border rounded-sm font-bold"
            style={{
              backgroundColor: `${posColor}20`,
              borderColor: `${posColor}60`,
              color: isDark ? '#F8FAFC' : posColor,
            }}
          >
            سطح {formatPersianDigits(data.hierarchy_level)}
          </span>
          {data.can_enter_boq_items && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 border rounded-sm ${
                isDark
                  ? 'bg-tactical-emerald/15 border-tactical-emerald/40 text-tactical-emerald'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-800'
              }`}
            >
              ثبت فهرست‌بها
            </span>
          )}
          {data.can_archive_letters && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 border rounded-sm ${
                isDark
                  ? 'bg-tactical-amber/15 border-tactical-amber/40 text-tactical-amber'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
              }`}
            >
              بایگانی دبیرخانه
            </span>
          )}
        </div>

        <div
          className={`flex justify-between items-center pt-2.5 border-t ${
            isDark ? 'border-slate-400/15' : 'border-slate-900/10'
          }`}
        >
          <span className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {data.report_type_display || data.report_type}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onEdit(data.id);
            }}
            className={`text-xs font-black inline-flex items-center gap-1 ${
              isDark ? 'text-tactical-cyan hover:text-sky-300' : 'text-brand-700 hover:text-brand-900'
            }`}
          >
            <FaEdit className="text-[11px]" />
            <span>ویرایش</span>
          </button>
        </div>
      </div>

      <Handle
        id="bottom"
        type="source"
        position={FlowPosition.Bottom}
        className={`w-3.5 h-3.5 bg-tactical-emerald border-2 z-50 ${
          isDark ? 'border-tactical-canvas' : 'border-white'
        }`}
      />
    </div>
  );
};

const nodeTypes = { customPosition: CustomPositionNode };

const PositionsSettings = () => {
  const dispatch = useDispatch();
  const { positions = [], updateStatus = {} } = useSelector(
    (state) => state.admin.dropdowns || {}
  );
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';

  const isOwnDomain = updateStatus?.domain === 'position';
  const isSubmitting = Boolean(isOwnDomain && updateStatus?.loading);
  const updateSuccess = Boolean(isOwnDomain && updateStatus?.success);
  const updateError = isOwnDomain ? updateStatus?.error : null;
  const actionType = isOwnDomain ? updateStatus?.actionType : null;

  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSidebar, setShowSidebar] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [flowMode, setFlowMode] = useState('mission');
  const [pendingLevelChange, setPendingLevelChange] = useState(null);

  const initialFormState = {
    title: '',
    code: '',
    hierarchy_level: 3,
    parent_positions: [],
    report_type: 'WORKER',
    color_hex: '#38BDF8',
    can_enter_boq_items: false,
    can_archive_letters: false,
    description: '',
  };

  const [formData, setFormData] = useState(initialFormState);

  const maxLevel = positions.reduce((max, p) => Math.max(max, p.hierarchy_level || 0), 3);
  const dynamicLevelOptions = Array.from({ length: maxLevel + 2 }, (_, i) => i);

  const edgesRef = useRef(edges);
  const positionsRef = useRef(positions);

  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);

  const handleEditClick = useCallback(
    (id) => {
      dispatch(resetDropdownUpdateStatus());
      setDeleteConfirmOpen(false);
      const position = positionsRef.current.find((p) => p.id === id);
      if (position) {
        setFormData({
          title: position.title || '',
          code: position.code || '',
          hierarchy_level: position.hierarchy_level ?? 3,
          parent_positions: Array.isArray(position.parent_positions)
            ? position.parent_positions
            : [],
          report_type: position.report_type || 'WORKER',
          color_hex: position.color_hex || '#38BDF8',
          can_enter_boq_items: Boolean(position.can_enter_boq_items),
          can_archive_letters: Boolean(position.can_archive_letters),
          description: position.description || '',
        });
        setEditingId(position.id);
        setShowSidebar(true);
      }
    },
    [dispatch]
  );

  const handleDeleteEdge = useCallback(
    (edgeId) => {
      const edge = edgesRef.current.find((e) => e.id === edgeId);
      if (!edge) return;

      const parentId = parseInt(edge.source, 10);
      const childId = parseInt(edge.target, 10);

      const childData = positionsRef.current.find((p) => p.id === childId);
      if (!childData) return;

      const currentParents = Array.isArray(childData.parent_positions)
        ? childData.parent_positions
        : [];
      const newParents = currentParents.filter((pid) => pid !== parentId);

      dispatch(
        updatePosition({
          id: childData.id,
          data: {
            parent_positions: newParents,
          },
        })
      );
    },
    [dispatch]
  );

  useEffect(() => {
    const newNodes = positions.map((pos) => {
      const sameLevelPositions = positions.filter(
        (p) => p.hierarchy_level === pos.hierarchy_level
      );
      const indexInLevel = sameLevelPositions.findIndex((p) => p.id === pos.id);
      const isMatched =
        searchTerm.trim() === '' ||
        pos.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pos.code?.toLowerCase().includes(searchTerm.toLowerCase());

      const effectiveLevel =
        pendingLevelChange?.id === pos.id
          ? pendingLevelChange.level
          : pos.hierarchy_level ?? 0;

      return {
        id: pos.id.toString(),
        type: 'customPosition',
        position: {
          x: indexInLevel * 300 - (sameLevelPositions.length * 300) / 2 + 420,
          y: effectiveLevel * 210,
        },
        data: { ...pos, onEdit: handleEditClick, isMatched, isDark },
      };
    });

    const newEdges = positions.flatMap((pos) => {
      const parents = Array.isArray(pos.parent_positions) ? pos.parent_positions : [];
      return parents.map((pid) => ({
        id: `e${pid}-${pos.id}`,
        source: pid.toString(),
        target: pos.id.toString(),
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'deletable',
        animated: true,
        interactionWidth: 20,
        data: { onDelete: handleDeleteEdge },
        className: flowMode === 'approval' ? 'edge-report' : '',
        style: {
          stroke: flowMode === 'mission' ? '#38BDF8' : '#10B981',
          strokeWidth: 3,
        },
      }));
    });

    setNodes(newNodes);
    setEdges(newEdges);
  }, [positions, searchTerm, flowMode, pendingLevelChange, handleDeleteEdge, handleEditClick, isDark]);

  const onNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange = useCallback(
    (changes) => {
      const removeChanges = changes.filter((c) => c.type === 'remove');
      const otherChanges = changes.filter((c) => c.type !== 'remove');
      if (otherChanges.length > 0) setEdges((eds) => applyEdgeChanges(otherChanges, eds));
      removeChanges.forEach((change) => handleDeleteEdge(change.id));
    },
    [handleDeleteEdge]
  );

  const onConnect = useCallback(
    (params) => {
      const parentId = parseInt(params.source, 10);
      const childId = parseInt(params.target, 10);
      const childData = positionsRef.current.find((p) => p.id === childId);
      if (!childData) return;

      const currentParents = Array.isArray(childData.parent_positions)
        ? childData.parent_positions
        : [];
      if (currentParents.includes(parentId)) return;

      dispatch(
        updatePosition({
          id: childData.id,
          data: { parent_positions: [...currentParents, parentId] },
        })
      );
    },
    [dispatch]
  );

  const isValidConnection = useCallback((connection) => {
    if (connection.source === connection.target) return false;
    if (connection.sourceHandle !== 'bottom' || connection.targetHandle !== 'top') return false;
    return true;
  }, []);

  const onNodeDragStop = useCallback(
    (event, node) => {
      const newLevel = Math.max(0, Math.round(node.position.y / 210));
      const posData = positionsRef.current.find((p) => p.id.toString() === node.id);
      if (posData && posData.hierarchy_level !== newLevel) {
        setPendingLevelChange({ id: posData.id, level: newLevel });
        dispatch(
          updatePosition({
            id: posData.id,
            data: { hierarchy_level: newLevel },
          })
        );
      }
    },
    [dispatch]
  );

  const openNewSidebar = () => {
    dispatch(resetDropdownUpdateStatus());
    setDeleteConfirmOpen(false);
    setFormData(initialFormState);
    setEditingId(null);
    setShowSidebar(true);
  };

  const resetForm = useCallback(() => {
    setFormData(initialFormState);
    setEditingId(null);
    setDeleteConfirmOpen(false);
    setShowSidebar(false);
  }, []);

  const toggleParentPosition = (parentId) => {
    setFormData((prev) => {
      const exists = prev.parent_positions.includes(parentId);
      return {
        ...prev,
        parent_positions: exists
          ? prev.parent_positions.filter((id) => id !== parentId)
          : [...prev.parent_positions, parentId],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.code.trim()) {
      toast.error('وارد کردن عنوان سمت و کد سمت الزامی است.');
      return;
    }

    const payload = {
      title: formData.title.trim(),
      code: formData.code.trim().toUpperCase(),
      hierarchy_level: Number(formData.hierarchy_level),
      parent_positions: formData.parent_positions,
      report_type: formData.report_type,
      color_hex: formData.color_hex,
      can_enter_boq_items: Boolean(formData.can_enter_boq_items),
      can_archive_letters: Boolean(formData.can_archive_letters),
      description: formData.description.trim(),
    };

    if (editingId) {
      dispatch(updatePosition({ id: editingId, data: payload }));
    } else {
      dispatch(createPosition(payload));
    }
  };

  const handleConfirmDeletePosition = () => {
    if (!editingId) return;
    dispatch(deletePosition(editingId));
  };

  useEffect(() => {
    if (updateSuccess) {
      setPendingLevelChange(null);
      const messages = {
        create: 'سمت سازمانی جدید با موفقیت ایجاد شد.',
        update: 'ساختار و مشخصات سمت سازمانی به‌روزرسانی شد.',
        delete: 'سمت سازمانی با موفقیت غیرفعال شد.',
      };
      toast.success(messages[actionType] || 'تغییرات با موفقیت ثبت شد.', {
        id: 'position-action-success',
        duration: 3500,
      });

      if (showSidebar) {
        resetForm();
      }
    }
  }, [updateSuccess, actionType, showSidebar, resetForm]);

  useEffect(() => {
    if (updateError) {
      setPendingLevelChange(null);
      toast.error(updateError, { id: 'position-action-error', duration: 5000 });
    }
  }, [updateError]);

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

  const availableParents = positions.filter((p) => p.id !== editingId);

  return (
    <div className="space-y-4">
      <div
        className={`pb-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isDark ? 'border-slate-400/15' : 'border-slate-900/15'
        }`}
      >
        <div>
          <h2 className="text-base md:text-lg font-black flex items-center gap-2.5">
            <FaSitemap className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
            <span>نقشه سلسله‌مراتب و سمت‌های سازمانی</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            مدیریت سطوح سازمانی، ارتباطات مافوق و زیرمجموعه و دسترسی‌های عملیاتی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`p-1 border rounded-sm flex items-center gap-1 ${
              isDark
                ? 'bg-tactical-canvas border-slate-400/20'
                : 'bg-tactical-lightCanvas border-slate-900/15'
            }`}
          >
            <button
              type="button"
              onClick={() => setFlowMode('mission')}
              className={`min-h-[34px] px-3 py-1 rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                flowMode === 'mission'
                  ? isDark
                    ? 'bg-tactical-cyan text-slate-950'
                    : 'bg-brand-700 text-white'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FaArrowDown className="text-[10px]" />
              <span>جریان ابلاغ مأموریت</span>
            </button>

            <button
              type="button"
              onClick={() => setFlowMode('approval')}
              className={`min-h-[34px] px-3 py-1 rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                flowMode === 'approval'
                  ? isDark
                    ? 'bg-tactical-emerald text-slate-950'
                    : 'bg-emerald-600 text-white'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FaArrowUp className="text-[10px]" />
              <span>مسیر تأیید گزارش</span>
            </button>
          </div>

          <div className="relative">
            <label htmlFor="position-search-input" className="sr-only">
              جستجوی سمت سازمانی
            </label>
            <FaSearch
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            />
            <input
              id="position-search-input"
              type="text"
              placeholder="جستجوی سمت یا کد..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`min-h-[40px] w-44 sm:w-52 pr-9 pl-7 py-2 text-xs border rounded-sm focus:outline-none focus:ring-1 ${
                isDark
                  ? 'bg-tactical-canvas text-slate-100 border-slate-400/20 focus:border-tactical-cyan focus:ring-tactical-cyan/40 placeholder-slate-500'
                  : 'bg-tactical-lightCanvas text-slate-900 border-slate-900/20 focus:border-brand-700 focus:ring-brand-700/30 placeholder-slate-400'
              }`}
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="پاک کردن جستجو"
                onClick={() => setSearchTerm('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-60 hover:opacity-100"
              >
                <FaTimes />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openNewSidebar}
            className={`min-h-[40px] px-4 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 transition-colors ${
              isDark
                ? 'bg-tactical-cyan hover:bg-sky-300 text-slate-950 border-tactical-cyan'
                : 'bg-brand-700 hover:bg-brand-900 text-white border-brand-900'
            }`}
          >
            <FaPlus />
            <span>ایجاد سمت جدید</span>
          </button>
        </div>
      </div>

      {updateError && !showSidebar && (
        <div
          role="alert"
          className={`px-4 py-3 border-r-4 border text-xs font-bold flex items-center gap-2.5 ${
            isDark
              ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
              : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
          }`}
        >
          <FaExclamationTriangle className="shrink-0" />
          <span>{updateError}</span>
        </div>
      )}

      {updateSuccess && !showSidebar && (
        <div
          aria-live="polite"
          className={`px-4 py-3 border-r-4 border text-xs font-bold flex items-center gap-2.5 ${
            isDark
              ? 'bg-tactical-emerald/15 border-tactical-emerald/40 border-r-tactical-emerald text-tactical-emerald'
              : 'bg-emerald-50 border-emerald-300 border-r-emerald-600 text-emerald-800'
          }`}
        >
          <FaCheckCircle className="shrink-0" />
          <span>ساختار سازمانی با موفقیت به‌روزرسانی شد.</span>
        </div>
      )}

      <div
        className={`h-[720px] flex flex-col relative rounded-sm overflow-hidden border transition-colors ${
          isDark
            ? 'bg-tactical-canvas border-slate-400/20'
            : 'bg-tactical-lightCanvas border-slate-900/20'
        }`}
      >
        <style>{`
          .react-flow__edge.selected .react-flow__edge-path { stroke: #EF4444 !important; stroke-width: 4; }
          .react-flow__edge:hover .react-flow__edge-path { stroke-width: 4; cursor: pointer; }
          .react-flow__edge.edge-report.animated path { animation-direction: reverse; }
        `}</style>

        {positions.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <FaSitemap className="text-4xl opacity-40" />
            <div className="space-y-1">
              <p className="text-sm font-black">هنوز هیچ سمت سازمانی تعریف نشده است</p>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                اولین سمت سازمانی را ایجاد کنید تا چارت درختی سازمان شکل بگیرد.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewSidebar}
              className={`min-h-[40px] px-5 py-2 border rounded-sm text-xs font-black inline-flex items-center gap-2 ${
                isDark
                  ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                  : 'bg-brand-700 text-white border-brand-900'
              }`}
            >
              <FaPlus />
              <span>ایجاد اولین سمت</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 w-full h-full">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDragStop={onNodeDragStop}
              isValidConnection={isValidConnection}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              fitViewOptions={{ padding: 0.2 }}
            >
              <Background color={isDark ? '#1E293B' : '#CBD5E1'} gap={20} size={1.2} />
              <Controls
                className={`border rounded-sm overflow-hidden shadow-md ${
                  isDark
                    ? 'bg-tactical-surface1 border-slate-400/20 [&>button]:bg-tactical-surface2 [&>button]:text-slate-200 [&>button>svg]:fill-slate-200 hover:[&>button]:bg-tactical-hover'
                    : 'bg-white border-slate-900/15 [&>button]:bg-white [&>button]:text-slate-800 [&>button>svg]:fill-slate-800 hover:[&>button]:bg-slate-100'
                }`}
              />
              <MiniMap
                nodeColor={(node) => node.data?.color_hex || '#38BDF8'}
                maskColor={isDark ? 'rgba(5, 7, 10, 0.8)' : 'rgba(243, 245, 248, 0.8)'}
                className={`rounded-sm border ${
                  isDark
                    ? 'bg-tactical-surface1 border-slate-400/20'
                    : 'bg-white border-slate-900/15'
                }`}
              />
            </ReactFlow>
          </div>
        )}

        <div
          className={`px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/15 text-slate-400'
              : 'bg-tactical-lightSurface border-slate-900/15 text-slate-600'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <FaInfoCircle className={isDark ? 'text-tactical-cyan' : 'text-brand-700'} />
            <span>
              راهنمای نقشه: برای اتصال مافوق به زیرمجموعه، نقطه سبز پایین را به نقطه آبی بالای کارت بعدی بکشید؛ برای تغییر سطح، کارت را عمودی جابه‌جا کنید.
            </span>
          </span>
          <span>تعداد کل سمت‌ها: {formatPersianDigits(positions.length)}</span>
        </div>

        <aside
          aria-hidden={!showSidebar}
          className={`absolute top-0 right-0 h-full w-full sm:w-[420px] border-l shadow-2xl transform transition-transform duration-200 z-50 flex flex-col ${
            showSidebar ? 'translate-x-0' : 'translate-x-full'
          } ${
            isDark
              ? 'bg-tactical-surface1 border-slate-400/25 text-slate-200'
              : 'bg-tactical-lightSurface border-slate-900/20 text-slate-900'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/15'
                : 'bg-tactical-lightElevated border-slate-900/15'
            }`}
          >
            <h3 className="font-black text-base">
              {editingId ? 'ویرایش سمت سازمانی' : 'ایجاد سمت سازمانی جدید'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className={`min-h-[34px] px-3 py-1 border rounded-sm text-xs font-bold inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-tactical-canvas hover:bg-tactical-hover text-slate-300 border-slate-400/20'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-900/15'
              }`}
            >
              <FaTimes />
              <span>بستن</span>
            </button>
          </div>

          <form
            id="position-sidebar-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-5"
          >
            {updateError && (
              <div
                role="alert"
                className={`px-3.5 py-3 border-r-4 border text-xs font-bold flex items-center gap-2 ${
                  isDark
                    ? 'bg-tactical-danger/10 border-tactical-danger/30 border-r-tactical-danger text-tactical-danger'
                    : 'bg-red-50 border-red-300 border-r-red-600 text-red-800'
                }`}
              >
                <FaExclamationTriangle className="shrink-0" />
                <span>{updateError}</span>
              </div>
            )}

            <div>
              <label htmlFor="pos_title" className={labelClass}>
                عنوان سمت سازمانی <span className="text-tactical-danger">*</span>
              </label>
              <input
                id="pos_title"
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="مثال: سرپرست کارگاه"
                required
                className={inputBaseClass}
              />
            </div>

            <div>
              <label htmlFor="pos_code" className={labelClass}>
                کد یکتای سمت <span className="text-tactical-danger">*</span>
              </label>
              <input
                id="pos_code"
                type="text"
                dir="ltr"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="WORKSHOP_SUPERVISOR"
                required
                disabled={Boolean(editingId)}
                className={`${inputBaseClass} text-left disabled:opacity-55`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pos_level" className={labelClass}>
                  سطح سلسله‌مراتب
                </label>
                <div className="relative">
                  <select
                    id="pos_level"
                    value={formData.hierarchy_level}
                    onChange={(e) =>
                      setFormData({ ...formData, hierarchy_level: parseInt(e.target.value, 10) })
                    }
                    className={selectBaseClass}
                  >
                    {dynamicLevelOptions.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        سطح {formatPersianDigits(lvl)} {lvl === 0 ? '(مدیریت عالی)' : ''}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                </div>
              </div>

              <div>
                <label htmlFor="pos_report_type" className={labelClass}>
                  نوع گزارش‌دهی
                </label>
                <div className="relative">
                  <select
                    id="pos_report_type"
                    value={formData.report_type}
                    onChange={(e) => setFormData({ ...formData, report_type: e.target.value })}
                    className={selectBaseClass}
                  >
                    {REPORT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <FaChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none opacity-60" />
                </div>
              </div>
            </div>

            {availableParents.length > 0 && (
              <div>
                <span className={labelClass}>سمت‌های مافوق (مدیران مستقیم)</span>
                <div
                  className={`p-3 border rounded-sm max-h-36 overflow-y-auto flex flex-wrap gap-2 ${
                    isDark
                      ? 'bg-tactical-canvas border-slate-400/20'
                      : 'bg-tactical-lightCanvas border-slate-900/15'
                  }`}
                >
                  {availableParents.map((parent) => {
                    const isSelected = formData.parent_positions.includes(parent.id);
                    return (
                      <button
                        key={parent.id}
                        type="button"
                        onClick={() => toggleParentPosition(parent.id)}
                        className={`px-2.5 py-1 border rounded-sm text-xs font-bold transition-colors ${
                          isSelected
                            ? isDark
                              ? 'bg-tactical-cyan text-slate-950 border-tactical-cyan'
                              : 'bg-brand-700 text-white border-brand-900'
                            : isDark
                            ? 'bg-tactical-surface2 text-slate-300 border-slate-400/20 hover:bg-tactical-hover'
                            : 'bg-white text-slate-700 border-slate-900/15 hover:bg-slate-100'
                        }`}
                      >
                        {parent.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="pos_color_hex" className={labelClass}>
                کد رنگ نمایش در نقشه
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  aria-label="انتخاب رنگ سمت"
                  value={formData.color_hex}
                  onChange={(e) => setFormData({ ...formData, color_hex: e.target.value })}
                  className={`w-12 min-h-[42px] rounded-sm cursor-pointer p-1 border ${
                    isDark
                      ? 'border-slate-400/20 bg-tactical-canvas'
                      : 'border-slate-900/20 bg-white'
                  }`}
                />
                <input
                  id="pos_color_hex"
                  type="text"
                  dir="ltr"
                  value={formData.color_hex}
                  onChange={(e) => setFormData({ ...formData, color_hex: e.target.value })}
                  placeholder="#38BDF8"
                  className={`${inputBaseClass} text-left uppercase`}
                />
              </div>
              <div className="flex gap-2 mt-2.5 flex-wrap">
                {[
                  '#38BDF8',
                  '#10B981',
                  '#F59E0B',
                  '#EF4444',
                  '#8B5CF6',
                  '#EC4899',
                  '#0284C7',
                  '#EA580C',
                ].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`انتخاب رنگ ${c}`}
                    onClick={() => setFormData({ ...formData, color_hex: c })}
                    className={`w-7 h-7 rounded-sm border transition-transform hover:scale-105 ${
                      formData.color_hex.toUpperCase() === c
                        ? 'ring-2 ring-offset-1 ring-tactical-cyan border-white'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pos_description" className={labelClass}>
                شرح وظایف و توضیحات
              </label>
              <textarea
                id="pos_description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className={`${inputBaseClass} resize-none`}
                rows="2"
              />
            </div>

            <div className="space-y-2.5">
              <label
                className={`flex items-center gap-3 cursor-pointer p-3.5 border rounded-sm transition-colors ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/20'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.can_enter_boq_items}
                  onChange={(e) =>
                    setFormData({ ...formData, can_enter_boq_items: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                />
                <span className="font-bold text-xs">دسترسی ثبت اقلام فهرست‌بها</span>
              </label>

              <label
                className={`flex items-center gap-3 cursor-pointer p-3.5 border rounded-sm transition-colors ${
                  isDark
                    ? 'bg-tactical-canvas hover:bg-tactical-hover border-slate-400/20'
                    : 'bg-tactical-lightCanvas hover:bg-slate-100 border-slate-900/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.can_archive_letters}
                  onChange={(e) =>
                    setFormData({ ...formData, can_archive_letters: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                />
                <span className="font-bold text-xs">دسترسی بایگانی دبیرخانه</span>
              </label>
            </div>

            {editingId && (
              <div className="pt-2">
                {deleteConfirmOpen ? (
                  <div
                    className={`p-3 border space-y-2.5 ${
                      isDark
                        ? 'bg-tactical-danger/10 border-tactical-danger/40'
                        : 'bg-red-50 border-red-300'
                    }`}
                  >
                    <p
                      className={`text-xs font-black ${
                        isDark ? 'text-tactical-danger' : 'text-red-800'
                      }`}
                    >
                      آیا از غیرفعال کردن این سمت سازمانی اطمینان دارید؟
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleConfirmDeletePosition}
                        className="px-3 py-1.5 bg-tactical-danger text-white text-xs font-black rounded-sm"
                      >
                        تأیید غیرفعال‌سازی
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmOpen(false)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-sm border ${
                          isDark
                            ? 'bg-tactical-surface1 text-slate-300 border-slate-400/20'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className={`w-full min-h-[38px] px-3.5 py-2 border rounded-sm text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                      isDark
                        ? 'bg-tactical-danger/10 hover:bg-tactical-danger/20 text-tactical-danger border-tactical-danger/35'
                        : 'bg-red-50 hover:bg-red-100 text-red-700 border-red-300'
                    }`}
                  >
                    <FaTrash />
                    <span>غیرفعال‌سازی این سمت</span>
                  </button>
                )}
              </div>
            )}
          </form>

          <div
            className={`px-5 py-3.5 border-t flex items-center gap-2.5 shrink-0 ${
              isDark
                ? 'bg-tactical-surface2 border-slate-400/20'
                : 'bg-tactical-lightElevated border-slate-900/15'
            }`}
          >
            <button
              type="button"
              onClick={resetForm}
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
              form="position-sidebar-form"
              disabled={isSubmitting}
              className={`flex-1 min-h-[40px] px-4 py-2 text-xs font-black rounded-sm border inline-flex items-center justify-center gap-2 disabled:opacity-50 ${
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
                  ? 'ذخیره تغییرات سمت'
                  : 'ایجاد سمت سازمانی'}
              </span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default PositionsSettings;