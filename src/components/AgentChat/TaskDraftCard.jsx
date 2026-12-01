import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import moment from 'moment-jalaali';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import JalaliDatePicker from '../common/JalaliDatePicker';

const URGENCY_OPTIONS = [
  { value: 'LOW', label: 'کم', color: 'text-slate-400 border-slate-500/40 bg-slate-500/10' },
  { value: 'MEDIUM', label: 'متوسط', color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' },
  { value: 'HIGH', label: 'زیاد', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
  { value: 'CRITICAL', label: 'بحرانی', color: 'text-rose-400 border-rose-500/40 bg-rose-500/10' },
];

const extractDatePart = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const extractTimePart = (isoStr) => {
  if (!isoStr) return '18:00';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '18:00';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const combineDateAndTime = (dateStr, timeStr = '18:00') => {
  if (!dateStr) return '';
  const safeTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '18:00';
  const d = new Date(`${dateStr}T${safeTime}:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
};

const formatJalaliDate = (dateStr) => {
  if (!dateStr) return '';
  const m = moment(dateStr, 'YYYY-MM-DD', true);
  return m.isValid() ? m.format('jYYYY/jMM/jDD') : dateStr;
};

const TaskDraftCard = ({ messageId, uiPayload, options, isDark, onPayloadUpdated }) => {
  const navigate = useNavigate();
  const status = uiPayload?.status || 'draft';
  const createdTaskId = uiPayload?.created_task_id || null;

  const [draft, setDraft] = useState(() => ({
    title: uiPayload?.draft?.title || '',
    note: uiPayload?.draft?.note || '',
    urgency: uiPayload?.draft?.urgency || 'MEDIUM',
    project_id: uiPayload?.draft?.project_id || '',
    task_type: uiPayload?.draft?.task_type || '',
    deadline: uiPayload?.draft?.deadline || '',
    send_sms: Boolean(uiPayload?.draft?.send_sms),
    template_name: uiPayload?.draft?.template_name || '',
    workflow_stages: (uiPayload?.draft?.workflow_stages || []).map((st, idx) => ({
      step_index: idx + 1,
      stage_name: st.stage_name || `مرحله ${idx + 1}`,
      description: st.description || '',
      deadline: st.deadline || '',
      require_file: Boolean(st.require_file),
      approval_rule: st.approval_rule || 'ANY_ASSIGNEE',
      approver_rule: st.approver_rule || 'ALL_APPROVERS',
      assignee_ids: (st.assignee_ids || []).map(Number),
      intermediate_approvers: (st.intermediate_approvers || []).map(Number),
    })),
    users_meta: uiPayload?.draft?.users_meta || {},
  }));

  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [expandedStage, setExpandedStage] = useState(0);

  const usersList = options?.users || [];
  const projectsList = options?.projects || [];
  const taskTypesList = options?.task_types || [];

  const usersMap = useMemo(() => {
    const map = {};
    Object.values(draft.users_meta || {}).forEach((u) => {
      if (u && u.id) map[Number(u.id)] = u;
    });
    usersList.forEach((u) => {
      map[Number(u.id)] = u;
    });
    return map;
  }, [draft.users_meta, usersList]);

  const activeLeaveWarnings = useMemo(() => {
    const involvedIds = new Set();
    (draft.workflow_stages || []).forEach((st) => {
      (st.assignee_ids || []).forEach((id) => involvedIds.add(Number(id)));
      (st.intermediate_approvers || []).forEach((id) => involvedIds.add(Number(id)));
    });
    const list = [];
    involvedIds.forEach((uid) => {
      const u = usersMap[uid];
      if (u?.active_leave) {
        list.push({
          user_id: uid,
          employee_name: u.name,
          ...u.active_leave,
        });
      }
    });
    if (list.length > 0) return list;
    return uiPayload?.draft?.leave_warnings || [];
  }, [draft.workflow_stages, usersMap, uiPayload]);

  const isLocked = status === 'submitted' || status === 'cancelled';

  const updateStage = (idx, patch) => {
    setDraft((prev) => ({
      ...prev,
      workflow_stages: prev.workflow_stages.map((st, i) => (i === idx ? { ...st, ...patch } : st)),
    }));
  };

  const toggleStageUser = (stageIdx, field, userId) => {
    const uid = Number(userId);
    if (!uid) return;
    setDraft((prev) => ({
      ...prev,
      workflow_stages: prev.workflow_stages.map((st, i) => {
        if (i !== stageIdx) return st;
        const curr = st[field] || [];
        const exists = curr.includes(uid);
        return {
          ...st,
          [field]: exists ? curr.filter((x) => x !== uid) : [...curr, uid],
        };
      }),
    }));
  };

  const addStage = () => {
    setDraft((prev) => {
      const nextIdx = prev.workflow_stages.length;
      setExpandedStage(nextIdx);
      return {
        ...prev,
        workflow_stages: [
          ...prev.workflow_stages,
          {
            step_index: nextIdx + 1,
            stage_name: `مرحله ${nextIdx + 1}`,
            description: '',
            deadline: '',
            require_file: false,
            approval_rule: 'ANY_ASSIGNEE',
            approver_rule: 'ALL_APPROVERS',
            assignee_ids: [],
            intermediate_approvers: [],
          },
        ],
      };
    });
  };

  const removeStage = (idx) => {
    if (draft.workflow_stages.length <= 1) {
      toast.error('حداقل یک مرحله الزامی است.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      workflow_stages: prev.workflow_stages
        .filter((_, i) => i !== idx)
        .map((st, i) => ({ ...st, step_index: i + 1 })),
    }));
  };

  const persistPayloadState = async (nextPayload) => {
    onPayloadUpdated?.(messageId, nextPayload);
    if (messageId && typeof messageId === 'number') {
      try {
        await axiosInstance.patch(`/ai-agent/messages/${messageId}/ui-payload/`, {
          ui_payload: nextPayload,
        });
      } catch (err) {
        console.error('Failed to persist ui_payload:', err);
      }
    }
  };

  const handleSubmit = async () => {
    if (!draft.title.trim()) {
      toast.error('عنوان مأموریت الزامی است.');
      return;
    }
    const invalidStage = draft.workflow_stages.find((s) => !s.assignee_ids || s.assignee_ids.length === 0);
    if (invalidStage) {
      toast.error(`برای «${invalidStage.stage_name}» حداقل یک مجری انتخاب کنید.`);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', draft.title.trim());
      formData.append('note', (draft.note || '').trim());
      formData.append('urgency', draft.urgency || 'MEDIUM');
      formData.append('send_sms', draft.send_sms ? 'true' : 'false');

      if (draft.project_id) {
        formData.append('project_id', String(draft.project_id));
      }
      if (draft.task_type) {
        formData.append('task_type', String(draft.task_type));
      }
      if (draft.deadline) {
        formData.append('deadline', draft.deadline);
      }

      const normalizedStages = draft.workflow_stages.map((st, idx) => ({
        step_index: idx + 1,
        stage_name: (st.stage_name || `مرحله ${idx + 1}`).trim(),
        description: (st.description || '').trim(),
        deadline: st.deadline || null,
        require_file: Boolean(st.require_file),
        approval_rule: st.approval_rule || 'ANY_ASSIGNEE',
        approver_rule: st.approver_rule || 'ALL_APPROVERS',
        assignee_ids: st.assignee_ids,
        intermediate_approvers: st.intermediate_approvers || [],
      }));
      formData.append('workflow_stages', JSON.stringify(normalizedStages));

      files.forEach((fileObj) => {
        formData.append('files', fileObj);
      });

      const { data } = await axiosInstance.post('/tasks/create/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const nextPayload = {
        ...uiPayload,
        status: 'submitted',
        created_task_id: data.id,
        draft: {
          ...uiPayload?.draft,
          ...draft,
          workflow_stages: normalizedStages,
        },
      };
      await persistPayloadState(nextPayload);
      toast.success(`مأموریت «${data.title}» با موفقیت ثبت شد.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'خطا در ثبت مأموریت');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    const nextPayload = {
      ...uiPayload,
      status: 'cancelled',
    };
    await persistPayloadState(nextPayload);
    toast('پیش‌نویس لغو شد.');
  };

  const mainDatePart = extractDatePart(draft.deadline);
  const mainTimePart = extractTimePart(draft.deadline);

  return (
    <div
      className={`mt-2 w-full max-w-[95%] sm:max-w-[85%] rounded-2xl border overflow-hidden shadow-md text-right ${
        isDark ? 'bg-gray-900 border-gray-700/80 text-gray-100' : 'bg-white border-slate-200 text-slate-800'
      }`}
      dir="rtl"
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
          status === 'submitted'
            ? isDark
              ? 'bg-emerald-950/50 border-emerald-800/50'
              : 'bg-emerald-50 border-emerald-200'
            : status === 'cancelled'
              ? isDark
                ? 'bg-gray-800/60 border-gray-700'
                : 'bg-slate-100 border-slate-200'
              : isDark
                ? 'bg-indigo-950/40 border-indigo-800/40'
                : 'bg-indigo-50/70 border-indigo-200/70'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base">{status === 'submitted' ? '✅' : status === 'cancelled' ? '🚫' : '📋'}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">
              {status === 'submitted'
                ? 'مأموریت با موفقیت ثبت شد'
                : status === 'cancelled'
                  ? 'پیش‌نویس مأموریت لغو شد'
                  : 'پیش‌نویس تعاملی مأموریت'}
            </div>
            {draft.template_name && (
              <div className="text-[10px] opacity-75">برگرفته از قالب فریز: {draft.template_name}</div>
            )}
          </div>
        </div>

        {status === 'submitted' && createdTaskId && (
          <button
            type="button"
            onClick={() => navigate(`/tasks/${createdTaskId}`)}
            className="shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            مشاهده پرونده مأموریت
          </button>
        )}
      </div>

      <div className="p-4 space-y-3 text-xs">
        {activeLeaveWarnings.length > 0 && (
          <div
            className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
              isDark ? 'bg-amber-950/40 border-amber-700/60 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            <div className="font-bold">⚠️ هشدار مرخصی افراد انتخاب‌شده:</div>
            {activeLeaveWarnings.map((w, i) => (
              <div key={i}>
                • {w.employee_name}: {w.leave_type || 'مرخصی'} ({w.status_display} تا {formatJalaliDate(w.end_date)})
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="sm:col-span-2">
            <label className="block text-[10px] opacity-70 mb-1">عنوان مأموریت *</label>
            <input
              type="text"
              disabled={isLocked}
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none disabled:opacity-70 ${
                isDark ? 'bg-gray-950 border-gray-700 text-white focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-400'
              }`}
            />
          </div>

          <div>
            <label className="block text-[10px] opacity-70 mb-1">پروژه</label>
            <select
              disabled={isLocked}
              value={draft.project_id || ''}
              onChange={(e) => setDraft((p) => ({ ...p, project_id: e.target.value ? Number(e.target.value) : '' }))}
              className={`w-full px-2.5 py-2 rounded-xl border text-xs focus:outline-none disabled:opacity-70 ${
                isDark ? 'bg-gray-950 border-gray-700 text-white' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <option value="">غیرپروژه‌ای (اداری)</option>
              {projectsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] opacity-70 mb-1">نوع مأموریت</label>
            <select
              disabled={isLocked}
              value={draft.task_type || ''}
              onChange={(e) => setDraft((p) => ({ ...p, task_type: e.target.value ? Number(e.target.value) : '' }))}
              className={`w-full px-2.5 py-2 rounded-xl border text-xs focus:outline-none disabled:opacity-70 ${
                isDark ? 'bg-gray-950 border-gray-700 text-white' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <option value="">بدون دسته‌بندی</option>
              {taskTypesList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] opacity-70 mb-1">فوریت</label>
            <div className="grid grid-cols-4 gap-1">
              {URGENCY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isLocked}
                  onClick={() => setDraft((p) => ({ ...p, urgency: opt.value }))}
                  className={`py-1.5 rounded-lg border text-[10px] font-bold transition-all cursor-pointer disabled:cursor-default ${
                    draft.urgency === opt.value
                      ? opt.color
                      : isDark
                        ? 'bg-gray-950 border-gray-800 text-gray-400'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] opacity-70 mb-1">مهلت نهایی (شمسی)</label>
            <div className="flex items-center gap-1.5">
              <div
                className={`flex-1 px-2.5 py-1.5 rounded-xl border ${
                  isDark ? 'bg-gray-950 border-gray-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <JalaliDatePicker
                  name="deadline"
                  disabled={isLocked}
                  value={mainDatePart}
                  placeholder="انتخاب تاریخ"
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      deadline: combineDateAndTime(e.target.value, mainTimePart),
                    }))
                  }
                  inputClassName="w-full bg-transparent border-none p-0 pl-4 text-xs focus:ring-0 focus:outline-none cursor-pointer"
                />
              </div>

              <input
                type="time"
                disabled={isLocked || !mainDatePart}
                value={mainDatePart ? mainTimePart : ''}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    deadline: combineDateAndTime(mainDatePart, e.target.value),
                  }))
                }
                className={`w-24 px-2 py-1.5 rounded-xl border text-xs focus:outline-none disabled:opacity-50 ${
                  isDark ? 'bg-gray-950 border-gray-700 text-white' : 'bg-slate-50 border-slate-200'
                }`}
                dir="ltr"
              />

              {!isLocked && mainDatePart && (
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, deadline: '' }))}
                  title="حذف مهلت"
                  className="px-1.5 py-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] opacity-70 mb-1">توضیحات</label>
            <textarea
              rows={2}
              disabled={isLocked}
              value={draft.note}
              onChange={(e) => setDraft((p) => ({ ...p, note: e.target.value }))}
              className={`w-full px-3 py-2 rounded-xl border text-xs resize-none focus:outline-none disabled:opacity-70 ${
                isDark ? 'bg-gray-950 border-gray-700 text-white focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-400'
              }`}
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold">مراحل گردش کار ({draft.workflow_stages.length})</span>
            {!isLocked && (
              <button
                type="button"
                onClick={addStage}
                className="text-[11px] font-semibold text-blue-500 hover:text-blue-400 cursor-pointer"
              >
                + افزودن مرحله
              </button>
            )}
          </div>

          {draft.workflow_stages.map((st, idx) => {
            const isOpen = expandedStage === idx;
            const stageDatePart = extractDatePart(st.deadline);
            const stageTimePart = extractTimePart(st.deadline);

            return (
              <div
                key={idx}
                className={`rounded-xl border overflow-hidden ${
                  isDark ? 'bg-gray-950/70 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div
                  onClick={() => setExpandedStage(isOpen ? -1 : idx)}
                  className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-blue-600/20 text-blue-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold truncate">{st.stage_name}</span>
                    <span className="text-[10px] opacity-65 shrink-0">
                      ({st.assignee_ids.length} مجری{st.intermediate_approvers.length > 0 ? ` • ${st.intermediate_approvers.length} ناظر` : ''})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {st.require_file && <span className="text-[10px] text-amber-400">📎 فایل الزامی</span>}
                    {!isLocked && draft.workflow_stages.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeStage(idx);
                        }}
                        className="text-red-400 hover:text-red-300 text-[11px] px-1 cursor-pointer"
                      >
                        حذف
                      </button>
                    )}
                    <span className="text-[10px] opacity-60">{isOpen ? '▲' : '▼'}</span>
                  </div>
                </div>

                {isOpen && (
                  <div className={`p-3 border-t space-y-2.5 ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={st.stage_name}
                        onChange={(e) => updateStage(idx, { stage_name: e.target.value })}
                        placeholder="نام مرحله"
                        className={`px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none ${
                          isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-200'
                        }`}
                      />

                      <div className="flex items-center gap-1.5">
                        <div
                          className={`flex-1 px-2.5 py-1.5 rounded-lg border ${
                            isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-200 text-slate-800'
                          }`}
                        >
                          <JalaliDatePicker
                            name={`stage_deadline_${idx}`}
                            disabled={isLocked}
                            value={stageDatePart}
                            placeholder="مهلت مرحله"
                            onChange={(e) =>
                              updateStage(idx, {
                                deadline: combineDateAndTime(e.target.value, stageTimePart),
                              })
                            }
                            inputClassName="w-full bg-transparent border-none p-0 pl-4 text-xs focus:ring-0 focus:outline-none cursor-pointer"
                          />
                        </div>

                        <input
                          type="time"
                          disabled={isLocked || !stageDatePart}
                          value={stageDatePart ? stageTimePart : ''}
                          onChange={(e) =>
                            updateStage(idx, {
                              deadline: combineDateAndTime(stageDatePart, e.target.value),
                            })
                          }
                          className={`w-22 px-1.5 py-1.5 rounded-lg border text-xs focus:outline-none disabled:opacity-50 ${
                            isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-200'
                          }`}
                          dir="ltr"
                        />

                        {!isLocked && stageDatePart && (
                          <button
                            type="button"
                            onClick={() => updateStage(idx, { deadline: '' })}
                            title="حذف مهلت مرحله"
                            className="px-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={st.description}
                      onChange={(e) => updateStage(idx, { description: e.target.value })}
                      placeholder="شرح مرحله..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs resize-none focus:outline-none ${
                        isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-200'
                      }`}
                    />

                    <div>
                      <div className="text-[10px] opacity-70 mb-1">مجریان مرحله:</div>
                      <div className="flex flex-wrap gap-1.5 mb-1.5">
                        {st.assignee_ids.map((uid) => {
                          const u = usersMap[uid];
                          return (
                            <span
                              key={uid}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${
                                isDark ? 'bg-blue-950/60 border-blue-800 text-blue-200' : 'bg-blue-50 border-blue-200 text-blue-800'
                              }`}
                            >
                              {u?.name || `کاربر #${uid}`}
                              {u?.active_leave && <span title="در مرخصی">⚠️</span>}
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() => toggleStageUser(idx, 'assignee_ids', uid)}
                                  className="hover:text-red-400 cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                      {!isLocked && usersList.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) toggleStageUser(idx, 'assignee_ids', Number(e.target.value));
                          }}
                          className={`w-full px-2 py-1.5 rounded-lg border text-[11px] ${
                            isDark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-slate-200'
                          }`}
                        >
                          <option value="">+ افزودن مجری...</option>
                          {usersList
                            .filter((u) => !st.assignee_ids.includes(Number(u.id)))
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.position_title}){u.active_leave ? ' ⚠️ مرخصی' : ''}
                              </option>
                            ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] opacity-70 mb-1">تأییدکنندگان میانی (اختیاری):</div>
                      <div className="flex flex-wrap gap-1.5 mb-1.5">
                        {st.intermediate_approvers.map((uid) => {
                          const u = usersMap[uid];
                          return (
                            <span
                              key={uid}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border ${
                                isDark ? 'bg-purple-950/60 border-purple-800 text-purple-200' : 'bg-purple-50 border-purple-200 text-purple-800'
                              }`}
                            >
                              {u?.name || `کاربر #${uid}`}
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() => toggleStageUser(idx, 'intermediate_approvers', uid)}
                                  className="hover:text-red-400 cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                      {!isLocked && usersList.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) toggleStageUser(idx, 'intermediate_approvers', Number(e.target.value));
                          }}
                          className={`w-full px-2 py-1.5 rounded-lg border text-[11px] ${
                            isDark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-slate-200'
                          }`}
                        >
                          <option value="">+ افزودن تأییدکننده میانی...</option>
                          {usersList
                            .filter((u) => !st.intermediate_approvers.includes(Number(u.id)))
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.position_title})
                              </option>
                            ))}
                        </select>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <select
                        disabled={isLocked}
                        value={st.approval_rule}
                        onChange={(e) => updateStage(idx, { approval_rule: e.target.value })}
                        className={`px-2 py-1.5 rounded-lg border text-[10px] ${
                          isDark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-slate-200'
                        }`}
                      >
                        <option value="ANY_ASSIGNEE">انجام توسط یکی از مجریان</option>
                        <option value="ALL_ASSIGNEES">انجام توسط همه مجریان</option>
                      </select>

                      <select
                        disabled={isLocked}
                        value={st.approver_rule}
                        onChange={(e) => updateStage(idx, { approver_rule: e.target.value })}
                        className={`px-2 py-1.5 rounded-lg border text-[10px] ${
                          isDark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-slate-200'
                        }`}
                      >
                        <option value="ALL_APPROVERS">تأیید همه ناظران الزامی</option>
                        <option value="ANY_APPROVER">تأیید یکی از ناظران کافیست</option>
                      </select>

                      <label className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none px-1">
                        <input
                          type="checkbox"
                          disabled={isLocked}
                          checked={st.require_file}
                          onChange={(e) => updateStage(idx, { require_file: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        <span>الزام آپلود فایل</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!isLocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-800/40">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.send_sms}
                  onChange={(e) => setDraft((p) => ({ ...p, send_sms: e.target.checked }))}
                  className="rounded accent-blue-600"
                />
                <span>ارسال پیامک به مجریان</span>
              </label>

              <label
                className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border cursor-pointer ${
                  isDark ? 'bg-gray-950 border-gray-700 hover:border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                }`}
              >
                <span>📎 پیوست فایل ({files.length})</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files || []);
                    if (selected.length) setFiles((prev) => [...prev, ...selected]);
                  }}
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancel}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                لغو
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'در حال ثبت...' : 'تأیید و ثبت مأموریت'}
              </button>
            </div>
          </div>
        )}

        {!isLocked && files.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {files.map((f, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border ${
                  isDark ? 'bg-gray-950 border-gray-700 text-gray-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {f.name}
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-red-400 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskDraftCard;