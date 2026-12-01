import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import VoiceInputButton from '../common/VoiceInputButton';
import TaskDraftCard from './TaskDraftCard';

const FOLDER_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#EF4444',
  '#64748B',
];

const TIME_GROUP_ORDER = [
  { key: 'PINNED', label: 'سنجاق‌شده‌ها' },
  { key: 'TODAY', label: 'امروز' },
  { key: 'YESTERDAY', label: 'دیروز' },
  { key: 'LAST_7_DAYS', label: '۷ روز گذشته' },
  { key: 'LAST_30_DAYS', label: '۳۰ روز گذشته' },
  { key: 'OLDER', label: 'قدیمی‌تر' },
];

const QUICK_PROMPTS = [
  { title: 'کارتابل من', prompt: 'چه کارهایی در انتظار تایید من هستند؟' },
  { title: 'ساخت مأموریت جدید', prompt: 'می‌خوام یک مأموریت جدید ثبت کنم؛ قالب‌های آماده و افراد مجاز رو بررسی کن' },
  { title: 'تحلیل کلان ماه گذشته', prompt: 'لیست حضور افراد و تخلفات ژئوفنس ماه گذشته را تحلیل کن' },
  { title: 'آمار اضافه‌کاری', prompt: 'پرکارترین افراد ماه گذشته با بیشترین اضافه‌کاری چه کسانی بودند؟' },
];

const AgentChat = () => {
  const mode = useSelector((state) => state.theme?.mode || 'dark');
  const isDark = mode === 'dark';
  const { userInfo } = useSelector((state) => state.userLogin);

  const [sessions, setSessions] = useState([]);
  const [folders, setFolders] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [globalStats, setGlobalStats] = useState({
    total_sessions: 0,
    unassigned_sessions: 0,
    total_tokens: 0,
    total_cost: 0,
  });
  const [sessionsLoading, setSessionsLoading] = useState(false);

  const [taskDraftOptions, setTaskDraftOptions] = useState({
    users: [],
    projects: [],
    task_types: [],
    templates: [],
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolderFilter, setSelectedFolderFilter] = useState('all');
  const [selectedTagFilter, setSelectedTagFilter] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [editingFolderId, setEditingFolderId] = useState(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  const [sessionId, setSessionId] = useState(() => {
    const saved = sessionStorage.getItem('ai_session_id');
    return saved ? Number(saved) : null;
  });
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [openMenuSessionId, setOpenMenuSessionId] = useState(null);
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('در حال اتصال به سرور...');
  const [isRecording, setIsRecording] = useState(false);
  const [autoPolishVoice, setAutoPolishVoice] = useState(true);
  const [isPolishingVoice, setIsPolishingVoice] = useState(false);
  const [connected, setConnected] = useState(false);

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const pingIntervalRef = useRef(null);
  const reconnectRef = useRef({ attempts: 0, timeoutId: null });
  const activeSessionIdRef = useRef(sessionId);
  const filtersRef = useRef({ searchQuery, selectedFolderFilter, selectedTagFilter });
  const prevRecordingRef = useRef(false);
  const inputRef = useRef(input);
  const skipNextAutoPolishRef = useRef(false);

  useEffect(() => {
    activeSessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    filtersRef.current = { searchQuery, selectedFolderFilter, selectedTagFilter };
  }, [searchQuery, selectedFolderFilter, selectedTagFilter]);

  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const fetchTaskDraftOptions = useCallback(async () => {
    if (!userInfo) return;
    try {
      const { data } = await axiosInstance.get('/ai-agent/task-draft-options/');
      setTaskDraftOptions({
        users: data.users || [],
        projects: data.projects || [],
        task_types: data.task_types || [],
        templates: data.templates || [],
      });
    } catch (err) {
      console.error('Error fetching task draft options:', err);
    }
  }, [userInfo]);

  useEffect(() => {
    fetchTaskDraftOptions();
  }, [fetchTaskDraftOptions]);

  const polishCurrentInput = useCallback(
    async (textOverride = null) => {
      const raw = (textOverride !== null ? textOverride : inputRef.current).trim();
      if (!raw || isPolishingVoice) return;
      setIsPolishingVoice(true);
      try {
        const { data } = await axiosInstance.post('/ai-agent/polish-voice/', {
          text: raw,
          session_id: activeSessionIdRef.current,
        });
        if (data?.corrected_text) {
          setInput(data.corrected_text);
          if (data.changed) {
            toast.success('متن بر اساس بافتار مکالمه اصلاح شد', { duration: 1800 });
          }
        }
      } catch {
        toast.error('خطا در اصلاح هوشمند متن');
      } finally {
        setIsPolishingVoice(false);
      }
    },
    [isPolishingVoice]
  );

  useEffect(() => {
    const wasRecording = prevRecordingRef.current;
    prevRecordingRef.current = isRecording;

    if (wasRecording && !isRecording) {
      if (skipNextAutoPolishRef.current) {
        skipNextAutoPolishRef.current = false;
        return;
      }
      if (autoPolishVoice && inputRef.current.trim().length >= 3) {
        polishCurrentInput(inputRef.current);
      }
    }
  }, [isRecording, autoPolishVoice, polishCurrentInput]);

  const fetchSessions = useCallback(
    async (qVal, folderVal, tagVal) => {
      if (!userInfo) return;
      const q = qVal !== undefined ? qVal : filtersRef.current.searchQuery;
      const folder = folderVal !== undefined ? folderVal : filtersRef.current.selectedFolderFilter;
      const tag = tagVal !== undefined ? tagVal : filtersRef.current.selectedTagFilter;

      setSessionsLoading(true);
      try {
        const params = {};
        if (q && q.trim()) params.q = q.trim();
        if (folder && folder !== 'all') params.folder_id = folder;
        if (tag) params.tag = tag;
        const { data } = await axiosInstance.get('/ai-agent/sessions/', { params });
        setSessions(data.sessions || []);
        setFolders(data.folders || []);
        setAvailableTags(data.tags || []);
        if (data.stats) setGlobalStats(data.stats);
      } catch (err) {
        console.error('Error fetching AI sessions:', err);
      } finally {
        setSessionsLoading(false);
      }
    },
    [userInfo]
  );

  const loadSessionMessages = useCallback(async (targetId) => {
    if (!targetId) {
      setActiveSession(null);
      setMessages([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const { data } = await axiosInstance.get(`/ai-agent/sessions/${targetId}/`);
      setActiveSession(data.session || null);
      setMessages(data.messages || []);
      setSessionId(targetId);
      sessionStorage.setItem('ai_session_id', String(targetId));
    } catch (err) {
      if (err.response?.status === 404) {
        sessionStorage.removeItem('ai_session_id');
        setSessionId(null);
        setActiveSession(null);
        setMessages([]);
      } else {
        toast.error('خطا در دریافت تاریخچه مکالمه');
      }
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    const timer = setTimeout(() => {
      fetchSessions(searchQuery, selectedFolderFilter, selectedTagFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [userInfo, searchQuery, selectedFolderFilter, selectedTagFilter, fetchSessions]);

  useEffect(() => {
    if (userInfo && sessionId) {
      loadSessionMessages(sessionId);
    }
  }, [userInfo]);

  const upsertSessionInList = useCallback((updatedSession) => {
    if (!updatedSession) return;
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === updatedSession.id);
      const next = exists
        ? prev.map((s) => (s.id === updatedSession.id ? { ...s, ...updatedSession } : s))
        : [updatedSession, ...prev];
      return [...next].sort((a, b) => {
        if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) {
          return b.is_pinned ? 1 : -1;
        }
        return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
      });
    });
  }, []);

  const handleMessagePayloadUpdated = useCallback((targetMsgId, nextPayload) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === targetMsgId ? { ...m, ui_payload: nextPayload } : m))
    );
  }, []);

  useEffect(() => {
    let alive = true;

    const connect = () => {
      if (!alive) return;
      if (socketRef.current) socketRef.current.close();
      clearInterval(pingIntervalRef.current);

      const token = userInfo?.access || userInfo?.token;
      if (!token) return;

      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const host = isLocal ? window.location.host : 'www.ariobonyantoos.com';
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      const wsUrl = `${protocol}//${host}/ws/ai-agent/?token=${token}`;
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        if (!alive) return;
        setConnected(true);
        reconnectRef.current.attempts = 0;
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        if (!alive) return;
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'connection' || data.type === 'pong') return;

          if (data.type === 'processing') {
            setLoadingText(data.message || 'هوش مصنوعی در حال تحلیل و پردازش...');
          } else if (data.type === 'final_reply') {
            setIsLoading(false);
            const isViewingTarget =
              activeSessionIdRef.current === null ||
              Number(activeSessionIdRef.current) === Number(data.session_id);

            if (isViewingTarget) {
              setMessages((prev) => [
                ...prev,
                {
                  id: data.message_id || Date.now(),
                  sender: 'ai',
                  text: data.reply,
                  ui_payload: data.ui_payload || null,
                  debugData: data.debug_data,
                },
              ]);
              if (data.session_id) {
                setSessionId(data.session_id);
                sessionStorage.setItem('ai_session_id', String(data.session_id));
              }
              if (data.session) {
                setActiveSession(data.session);
              }
            }

            if (data.session) {
              upsertSessionInList(data.session);
            }
            fetchSessions();
          } else if (data.type === 'error') {
            setIsLoading(false);
            setMessages((prev) => [
              ...prev,
              { id: Date.now(), sender: 'ai', text: data.message || '❌ خطایی رخ داد.' },
            ]);
          }
        } catch (err) {
          console.error('Error parsing WS message:', err);
        }
      };

      socket.onclose = () => {
        clearInterval(pingIntervalRef.current);
        if (alive) {
          setConnected(false);
          const timeout = Math.min(30000, 1000 * 2 ** reconnectRef.current.attempts++);
          reconnectRef.current.timeoutId = setTimeout(connect, timeout);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    if (userInfo) {
      connect();
    }

    return () => {
      alive = false;
      clearInterval(pingIntervalRef.current);
      if (socketRef.current) socketRef.current.close();
      clearTimeout(reconnectRef.current.timeoutId);
    };
  }, [userInfo, fetchSessions, upsertSessionInList]);

  const handleNewChat = () => {
    sessionStorage.removeItem('ai_session_id');
    setSessionId(null);
    setActiveSession(null);
    setMessages([]);
    setIsLoading(false);
    setFolderPickerOpen(false);
    setAddingTag(false);
    setMobileDrawerOpen(false);
  };

  const handleCreateFolder = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    try {
      const { data } = await axiosInstance.post('/ai-agent/folders/', {
        name: trimmed,
        color: newFolderColor,
      });
      if (data.folder) {
        setFolders((prev) => [...prev, data.folder]);
        setSelectedFolderFilter(String(data.folder.id));
      }
      setNewFolderName('');
      setCreatingFolder(false);
      toast.success('پوشه جدید ساخته شد');
    } catch (err) {
      toast.error(err.response?.data?.error || 'خطا در ساخت پوشه');
    }
  };

  const handleSaveRenameFolder = async (folderId) => {
    const trimmed = editingFolderName.trim();
    if (!trimmed) {
      setEditingFolderId(null);
      return;
    }
    try {
      const { data } = await axiosInstance.patch(`/ai-agent/folders/${folderId}/`, {
        name: trimmed,
      });
      if (data.folder) {
        setFolders((prev) => prev.map((f) => (f.id === folderId ? data.folder : f)));
        if (activeSession?.folder_id === folderId) {
          setActiveSession((prev) => (prev ? { ...prev, folder: data.folder } : prev));
        }
      }
      fetchSessions();
      toast.success('نام پوشه تغییر کرد');
    } catch (err) {
      toast.error(err.response?.data?.error || 'خطا در تغییر نام پوشه');
    } finally {
      setEditingFolderId(null);
    }
  };

  const handleDeleteFolder = async (folder, e) => {
    e?.stopPropagation();
    try {
      await axiosInstance.delete(`/ai-agent/folders/${folder.id}/`);
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      if (String(selectedFolderFilter) === String(folder.id)) {
        setSelectedFolderFilter('all');
      }
      if (activeSession?.folder_id === folder.id) {
        setActiveSession((prev) => (prev ? { ...prev, folder_id: null, folder: null } : prev));
      }
      fetchSessions();
      toast.success('پوشه حذف شد (چت‌های داخل آن حفظ شدند)');
    } catch {
      toast.error('خطا در حذف پوشه');
    }
  };

  const handleSelectSession = (sess) => {
    setOpenMenuSessionId(null);
    setFolderPickerOpen(false);
    setAddingTag(false);
    setMobileDrawerOpen(false);
    if (Number(sessionId) === Number(sess.id)) return;
    loadSessionMessages(sess.id);
  };

  const handleTogglePin = async (sess, e) => {
    e?.stopPropagation();
    setOpenMenuSessionId(null);
    try {
      const { data } = await axiosInstance.patch(`/ai-agent/sessions/${sess.id}/`, {
        is_pinned: !sess.is_pinned,
      });
      if (data.session) {
        upsertSessionInList(data.session);
        if (activeSession?.id === sess.id) setActiveSession(data.session);
      }
      toast.success(sess.is_pinned ? 'از سنجاق خارج شد' : 'مکالمه سنجاق شد');
    } catch {
      toast.error('خطا در تغییر وضعیت سنجاق');
    }
  };

  const handleStartRename = (sess, e) => {
    e?.stopPropagation();
    setOpenMenuSessionId(null);
    setEditingSessionId(sess.id);
    setEditingTitle(sess.title || '');
  };

  const handleSaveRename = async (sessId) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingSessionId(null);
      return;
    }
    try {
      const { data } = await axiosInstance.patch(`/ai-agent/sessions/${sessId}/`, {
        title: trimmed,
      });
      if (data.session) {
        upsertSessionInList(data.session);
        if (activeSession?.id === sessId) setActiveSession(data.session);
      }
      toast.success('عنوان مکالمه تغییر کرد');
    } catch {
      toast.error('خطا در تغییر عنوان');
    } finally {
      setEditingSessionId(null);
    }
  };

  const handleMoveToFolder = async (sessId, targetFolderId) => {
    setFolderPickerOpen(false);
    setOpenMenuSessionId(null);
    try {
      const { data } = await axiosInstance.patch(`/ai-agent/sessions/${sessId}/`, {
        folder_id: targetFolderId,
      });
      if (data.session) {
        upsertSessionInList(data.session);
        if (activeSession?.id === sessId) setActiveSession(data.session);
      }
      fetchSessions();
      toast.success(targetFolderId ? 'به پوشه منتقل شد' : 'از پوشه خارج شد');
    } catch {
      toast.error('خطا در انتقال چت به پوشه');
    }
  };

  const handleUpdateSessionTags = async (sessId, updatedTags) => {
    try {
      const { data } = await axiosInstance.patch(`/ai-agent/sessions/${sessId}/`, {
        tags: updatedTags,
      });
      if (data.session) {
        upsertSessionInList(data.session);
        if (activeSession?.id === sessId) setActiveSession(data.session);
      }
      fetchSessions();
    } catch {
      toast.error('خطا در ذخیره برچسب');
    }
  };

  const handleAddTagToActive = async () => {
    if (!activeSession) return;
    const clean = newTagInput.trim().replace(/^#/, '');
    if (!clean) {
      setAddingTag(false);
      return;
    }
    const currentTags = activeSession.tags || [];
    if (!currentTags.includes(clean)) {
      await handleUpdateSessionTags(activeSession.id, [...currentTags, clean]);
    }
    setNewTagInput('');
    setAddingTag(false);
  };

  const handleRemoveTagFromActive = async (tagToRemove) => {
    if (!activeSession) return;
    const nextTags = (activeSession.tags || []).filter((t) => t !== tagToRemove);
    await handleUpdateSessionTags(activeSession.id, nextTags);
  };

  const handleDeleteSession = async (sess, e) => {
    e?.stopPropagation();
    setOpenMenuSessionId(null);
    try {
      await axiosInstance.delete(`/ai-agent/sessions/${sess.id}/`);
      setSessions((prev) => prev.filter((item) => item.id !== sess.id));
      if (Number(sessionId) === Number(sess.id)) {
        handleNewChat();
      }
      fetchSessions();
      toast.success('مکالمه حذف شد');
    } catch {
      toast.error('خطا در حذف مکالمه');
    }
  };

  const sendMessage = (customText = null) => {
    const textToSend = (customText !== null ? customText : input).trim();
    if (!textToSend || !connected || isLoading || isPolishingVoice) return;

    if (isRecording) {
      skipNextAutoPolishRef.current = true;
      window.dispatchEvent(new CustomEvent('custom-voice-mic-start', { detail: 'agent-chat-send' }));
      setIsRecording(false);
    }

    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, sender: 'user', text: textToSend }]);
    if (customText === null) setInput('');
    setIsLoading(true);
    setLoadingText('در حال ارسال به سرور...');

    const activeFolderForNewChat =
      !sessionId && selectedFolderFilter !== 'all' && selectedFolderFilter !== 'none'
        ? Number(selectedFolderFilter)
        : null;

    socketRef.current.send(
      JSON.stringify({
        message: textToSend,
        session_id: sessionId,
        folder_id: activeFolderForNewChat,
      })
    );
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const groupedSessions = useMemo(() => {
    const buckets = {
      PINNED: [],
      TODAY: [],
      YESTERDAY: [],
      LAST_7_DAYS: [],
      LAST_30_DAYS: [],
      OLDER: [],
    };
    sessions.forEach((s) => {
      if (s.is_pinned) {
        buckets.PINNED.push(s);
      } else {
        const key = buckets[s.time_group] ? s.time_group : 'OLDER';
        buckets[key].push(s);
      }
    });
    return TIME_GROUP_ORDER.filter((g) => buckets[g.key].length > 0).map((g) => ({
      ...g,
      items: buckets[g.key],
    }));
  }, [sessions]);

  const selectedFolderObj = useMemo(() => {
    if (selectedFolderFilter === 'all' || selectedFolderFilter === 'none') return null;
    return folders.find((f) => String(f.id) === String(selectedFolderFilter)) || null;
  }, [folders, selectedFolderFilter]);

  const renderSidebarContent = () => (
    <div
      className={`flex flex-col h-full w-full ${
        isDark ? 'bg-gray-900 border-l border-gray-800 text-gray-200' : 'bg-white border-l border-slate-200 text-slate-800'
      }`}
    >
      <div className={`p-3 border-b flex items-center gap-2 ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
        <button
          onClick={handleNewChat}
          className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-l from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold py-2.5 px-3 rounded-xl shadow-sm transition-all cursor-pointer"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          {selectedFolderObj ? `چت جدید در «${selectedFolderObj.name}»` : 'چت جدید'}
        </button>

        <button
          onClick={() => {
            setSidebarOpen(false);
            setMobileDrawerOpen(false);
          }}
          title="بستن سایدبار"
          className={`p-2 rounded-xl transition-colors cursor-pointer ${
            isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-slate-100 text-slate-500'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className={`p-3 space-y-3 border-b ${isDark ? 'border-gray-800' : 'border-slate-100'}`}>
        <div
          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border ${
            isDark ? 'bg-gray-950/70 border-gray-800 focus-within:border-blue-500' : 'bg-slate-50 border-slate-200 focus-within:border-blue-400'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 opacity-50 shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، متن یا برچسب..."
            className="w-full bg-transparent border-none text-xs focus:outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-xs opacity-60 hover:opacity-100 cursor-pointer">
              ✕
            </button>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className={`text-[10px] font-bold tracking-wide ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              پوشه‌ها و موضوعات من
            </span>
            <button
              onClick={() => setCreatingFolder((v) => !v)}
              className="text-[11px] font-semibold text-blue-500 hover:text-blue-400 flex items-center gap-0.5 cursor-pointer"
            >
              <span>+</span>
              <span>پوشه جدید</span>
            </button>
          </div>

          {creatingFolder && (
            <div
              className={`mb-2 p-2.5 rounded-xl border space-y-2 ${
                isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateFolder();
                  if (e.key === 'Escape') setCreatingFolder(false);
                }}
                placeholder="مثلاً: نامه‌ها، آمار پروژه..."
                className={`w-full text-xs px-2.5 py-1.5 rounded-lg border focus:outline-none ${
                  isDark ? 'bg-gray-900 border-gray-700 text-white focus:border-blue-500' : 'bg-white border-slate-200 text-slate-900 focus:border-blue-400'
                }`}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {FOLDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewFolderColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                        newFolderColor === c ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCreatingFolder(false)}
                    className={`text-[10px] px-2 py-1 rounded-md cursor-pointer ${
                      isDark ? 'text-gray-400 hover:bg-gray-800' : 'text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    انصراف
                  </button>
                  <button
                    onClick={handleCreateFolder}
                    className="text-[10px] px-2.5 py-1 rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-500 cursor-pointer"
                  >
                    ساخت
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
            <button
              onClick={() => setSelectedFolderFilter('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                selectedFolderFilter === 'all'
                  ? 'bg-blue-600 text-white font-semibold'
                  : isDark
                    ? 'hover:bg-gray-800 text-gray-300'
                    : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <span>🗂️</span>
                <span>همه گفتگوها</span>
              </span>
              <span className="text-[10px] opacity-80">{globalStats.total_sessions || 0}</span>
            </button>

            <button
              onClick={() => setSelectedFolderFilter('none')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                selectedFolderFilter === 'none'
                  ? 'bg-blue-600 text-white font-semibold'
                  : isDark
                    ? 'hover:bg-gray-800 text-gray-300'
                    : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <span>💬</span>
                <span>بدون پوشه</span>
              </span>
              <span className="text-[10px] opacity-80">{globalStats.unassigned_sessions || 0}</span>
            </button>

            {folders.map((folder) => {
              const isSelected = String(selectedFolderFilter) === String(folder.id);
              const isRenaming = editingFolderId === folder.id;
              return (
                <div
                  key={folder.id}
                  onClick={() => !isRenaming && setSelectedFolderFilter(String(folder.id))}
                  className={`group flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white font-semibold'
                      : isDark
                        ? 'hover:bg-gray-800 text-gray-300'
                        : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {isRenaming ? (
                    <input
                      type="text"
                      autoFocus
                      value={editingFolderName}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setEditingFolderName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRenameFolder(folder.id);
                        if (e.key === 'Escape') setEditingFolderId(null);
                      }}
                      onBlur={() => handleSaveRenameFolder(folder.id)}
                      className={`w-full text-xs px-1.5 py-0.5 rounded border focus:outline-none ${
                        isDark ? 'bg-gray-950 border-blue-500 text-white' : 'bg-white border-blue-400 text-slate-900'
                      }`}
                    />
                  ) : (
                    <>
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: isSelected ? '#FFFFFF' : folder.color }}
                        />
                        <span className="truncate">{folder.name}</span>
                      </span>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingFolderId(folder.id);
                            setEditingFolderName(folder.name);
                          }}
                          title="تغییر نام پوشه"
                          className="opacity-0 group-hover:opacity-90 hover:scale-110 text-[10px] px-1 cursor-pointer"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={(e) => handleDeleteFolder(folder, e)}
                          title="حذف پوشه"
                          className="opacity-0 group-hover:opacity-90 hover:scale-110 text-[10px] px-1 cursor-pointer"
                        >
                          ✕
                        </button>
                        <span className="text-[10px] opacity-80">{folder.sessions_count || 0}</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {availableTags.length > 0 && (
          <div>
            <div className="flex items-center justify-between px-1 mb-1">
              <span className={`text-[10px] font-bold tracking-wide ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                برچسب‌های پویا
              </span>
              {selectedTagFilter && (
                <button
                  onClick={() => setSelectedTagFilter('')}
                  className="text-[10px] text-red-400 hover:underline cursor-pointer"
                >
                  حذف فیلتر
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {availableTags.map((t) => {
                const active = selectedTagFilter === t.name;
                return (
                  <button
                    key={t.name}
                    onClick={() => setSelectedTagFilter(active ? '' : t.name)}
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : isDark
                          ? 'bg-gray-800/80 text-gray-300 border-gray-700 hover:bg-gray-800'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    #{t.name} <span className="opacity-70">({t.count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-4">
        {sessionsLoading && sessions.length === 0 ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={`h-12 rounded-xl animate-pulse ${isDark ? 'bg-gray-800/70' : 'bg-slate-100'}`} />
            ))}
          </div>
        ) : groupedSessions.length === 0 ? (
          <div className="text-center py-10 px-4">
            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
              مکالمه‌ای با این فیلتر یافت نشد.
            </p>
          </div>
        ) : (
          groupedSessions.map((group) => (
            <div key={group.key}>
              <div
                className={`px-2.5 mb-1.5 text-[10px] font-bold tracking-wide flex items-center gap-1.5 ${
                  isDark ? 'text-gray-500' : 'text-slate-400'
                }`}
              >
                {group.key === 'PINNED' && <span>📌</span>}
                <span>{group.label}</span>
              </div>

              <div className="space-y-1">
                {group.items.map((sess) => {
                  const isCurrent = Number(sessionId) === Number(sess.id);
                  const isEditing = editingSessionId === sess.id;

                  return (
                    <div
                      key={sess.id}
                      onClick={() => !isEditing && handleSelectSession(sess)}
                      className={`group relative rounded-xl px-2.5 py-2 transition-all cursor-pointer border ${
                        isCurrent
                          ? isDark
                            ? 'bg-blue-600/20 border-blue-500/40 text-white'
                            : 'bg-blue-50 border-blue-200 text-blue-950'
                          : isDark
                            ? 'border-transparent hover:bg-gray-800/70 text-gray-300'
                            : 'border-transparent hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRename(sess.id);
                              if (e.key === 'Escape') setEditingSessionId(null);
                            }}
                            onBlur={() => handleSaveRename(sess.id)}
                            className={`w-full text-xs px-2 py-1 rounded-lg border focus:outline-none ${
                              isDark ? 'bg-gray-950 border-blue-500 text-white' : 'bg-white border-blue-400 text-slate-900'
                            }`}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: sess.folder?.color || '#64748B' }}
                                title={sess.folder?.name || 'بدون پوشه'}
                              />
                              <span className="text-xs font-semibold truncate">{sess.title}</span>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuSessionId(openMenuSessionId === sess.id ? null : sess.id);
                              }}
                              className={`p-1 rounded-lg opacity-60 group-hover:opacity-100 transition-opacity cursor-pointer ${
                                isDark ? 'hover:bg-gray-700' : 'hover:bg-slate-200'
                              }`}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" />
                              </svg>
                            </button>
                          </div>

                          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] opacity-70">
                            <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                              {sess.folder && (
                                <span className="truncate font-medium">{sess.folder.name}</span>
                              )}
                              {sess.tags && sess.tags.length > 0 && (
                                <span className="truncate opacity-80">
                                  {sess.folder ? '• ' : ''}#{sess.tags[0]}
                                  {sess.tags.length > 1 ? ` +${sess.tags.length - 1}` : ''}
                                </span>
                              )}
                            </div>
                            <span className="font-mono shrink-0" dir="ltr">
                              {(sess.total_tokens || 0).toLocaleString()} tok
                            </span>
                          </div>
                        </>
                      )}

                      {openMenuSessionId === sess.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`absolute left-2 top-9 z-30 w-48 rounded-xl shadow-xl border p-1 text-xs ${
                            isDark ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <button
                            onClick={(e) => handleTogglePin(sess, e)}
                            className={`w-full text-right px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer ${
                              isDark ? 'hover:bg-gray-800' : 'hover:bg-slate-100'
                            }`}
                          >
                            <span>📌</span>
                            <span>{sess.is_pinned ? 'برداشتن سنجاق' : 'سنجاق کردن'}</span>
                          </button>

                          <button
                            onClick={(e) => handleStartRename(sess, e)}
                            className={`w-full text-right px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer ${
                              isDark ? 'hover:bg-gray-800' : 'hover:bg-slate-100'
                            }`}
                          >
                            <span>✏️</span>
                            <span>تغییر عنوان</span>
                          </button>

                          <div className={`my-1 border-t ${isDark ? 'border-gray-800' : 'border-slate-100'}`} />
                          <div className="px-2.5 py-1 text-[10px] opacity-60">انتقال به پوشه:</div>
                          <div className="max-h-32 overflow-y-auto space-y-0.5 px-1 pb-1">
                            <button
                              onClick={() => handleMoveToFolder(sess.id, null)}
                              className={`w-full text-right text-[11px] px-2 py-1 rounded-md cursor-pointer ${
                                !sess.folder_id
                                  ? 'bg-blue-600 text-white'
                                  : isDark
                                    ? 'hover:bg-gray-800 text-gray-300'
                                    : 'hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              بدون پوشه
                            </button>
                            {folders.map((f) => (
                              <button
                                key={f.id}
                                onClick={() => handleMoveToFolder(sess.id, f.id)}
                                className={`w-full text-right text-[11px] px-2 py-1 rounded-md flex items-center gap-1.5 truncate cursor-pointer ${
                                  sess.folder_id === f.id
                                    ? 'bg-blue-600 text-white'
                                    : isDark
                                      ? 'hover:bg-gray-800 text-gray-300'
                                      : 'hover:bg-slate-100 text-slate-700'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: sess.folder_id === f.id ? '#FFFFFF' : f.color }}
                                />
                                <span className="truncate">{f.name}</span>
                              </button>
                            ))}
                          </div>

                          <div className={`my-1 border-t ${isDark ? 'border-gray-800' : 'border-slate-100'}`} />
                          <button
                            onClick={(e) => handleDeleteSession(sess, e)}
                            className="w-full text-right px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <span>🗑️</span>
                            <span>حذف مکالمه</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <div
        className={`p-3 border-t text-[11px] flex items-center justify-between ${
          isDark ? 'border-gray-800 bg-gray-950/50 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-600'
        }`}
      >
        <div className="flex flex-col">
          <span className="text-[10px] opacity-70">کل مصرف توکن</span>
          <span className="font-mono font-bold text-xs" dir="ltr">
            {(globalStats.total_tokens || 0).toLocaleString()} tok
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] opacity-70">هزینه تخمینی کل</span>
          <span className="font-mono font-bold text-xs text-emerald-500" dir="ltr">
            ${Number(globalStats.total_cost || 0).toFixed(5)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      onClick={() => {
        if (openMenuSessionId) setOpenMenuSessionId(null);
        if (folderPickerOpen) setFolderPickerOpen(false);
      }}
      className={`flex h-full w-full overflow-hidden font-sans transition-colors ${
        isDark ? 'bg-gray-950 text-gray-100' : 'bg-slate-50 text-slate-900'
      }`}
      dir="rtl"
    >
      <aside
        className={`hidden md:block shrink-0 h-full transition-all duration-300 overflow-hidden ${
          sidebarOpen ? 'w-72 lg:w-80' : 'w-0'
        }`}
      >
        {sidebarOpen && renderSidebarContent()}
      </aside>

      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-80 max-w-[85vw] h-full shadow-2xl">{renderSidebarContent()}</div>
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="flex-1 bg-black/60 backdrop-blur-sm"
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div
          className={`px-3 sm:px-5 py-3 border-b flex items-center justify-between gap-2 shrink-0 z-10 ${
            isDark ? 'bg-gray-900/95 border-gray-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileDrawerOpen(true)}
              className={`md:hidden p-2 rounded-xl cursor-pointer ${
                isDark ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-slate-100 text-slate-600'
              }`}
              title="تاریخچه چت‌ها"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>

            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className={`hidden md:flex p-2 rounded-xl cursor-pointer ${
                  isDark ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-slate-100 text-slate-600'
                }`}
                title="نمایش تاریخچه چت‌ها"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              </button>
            )}

            <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="white" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
              </svg>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-bold text-sm sm:text-base truncate max-w-[200px] sm:max-w-md">
                  {activeSession ? activeSession.title : 'هوش مصنوعی ۸پا'}
                </h2>

                {activeSession && (
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setFolderPickerOpen((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer ${
                        isDark
                          ? 'bg-gray-800 border-gray-700 text-gray-200 hover:border-blue-500'
                          : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-blue-400'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: activeSession.folder?.color || '#64748B' }}
                      />
                      <span>{activeSession.folder ? activeSession.folder.name : 'انتخاب پوشه'}</span>
                    </button>

                    {folderPickerOpen && (
                      <div
                        className={`absolute right-0 mt-1.5 w-48 rounded-xl shadow-xl border p-1 z-30 ${
                          isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-slate-200'
                        }`}
                      >
                        <button
                          onClick={() => handleMoveToFolder(activeSession.id, null)}
                          className={`w-full text-right px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                            !activeSession.folder_id
                              ? 'bg-blue-600 text-white'
                              : isDark
                                ? 'hover:bg-gray-800 text-gray-200'
                                : 'hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          بدون پوشه
                        </button>
                        {folders.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => handleMoveToFolder(activeSession.id, f.id)}
                            className={`w-full text-right px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 cursor-pointer ${
                              activeSession.folder_id === f.id
                                ? 'bg-blue-600 text-white'
                                : isDark
                                  ? 'hover:bg-gray-800 text-gray-200'
                                  : 'hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: activeSession.folder_id === f.id ? '#FFFFFF' : f.color }}
                            />
                            <span className="truncate">{f.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className={`mt-0.5 text-[11px] flex items-center gap-1.5 flex-wrap ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                {activeSession ? (
                  <>
                    {(activeSession.tags || []).map((tag) => (
                      <span
                        key={tag}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] ${
                          isDark ? 'bg-indigo-950/70 text-indigo-300 border border-indigo-800/50' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        #{tag}
                        <button
                          onClick={() => handleRemoveTagFromActive(tag)}
                          className="hover:text-red-400 cursor-pointer"
                          title="حذف برچسب"
                        >
                          ×
                        </button>
                      </span>
                    ))}

                    {addingTag ? (
                      <input
                        type="text"
                        autoFocus
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddTagToActive();
                          if (e.key === 'Escape') {
                            setAddingTag(false);
                            setNewTagInput('');
                          }
                        }}
                        onBlur={handleAddTagToActive}
                        placeholder="برچسب..."
                        className={`w-24 text-[10px] px-1.5 py-0.5 rounded-md border focus:outline-none ${
                          isDark ? 'bg-gray-800 border-blue-500 text-white' : 'bg-white border-blue-400 text-slate-800'
                        }`}
                      />
                    ) : (
                      <button
                        onClick={() => setAddingTag(true)}
                        className="text-[10px] text-blue-500 hover:text-blue-400 cursor-pointer"
                      >
                        + برچسب
                      </button>
                    )}

                    <span className="hidden sm:inline font-mono text-[10px] opacity-75 mr-1" dir="ltr">
                      • {(activeSession.total_tokens || 0).toLocaleString()} tok • ${Number(activeSession.total_cost || 0).toFixed(5)}
                    </span>
                  </>
                ) : (
                  <span>
                    {selectedFolderObj
                      ? `مکالمه جدید داخل پوشه «${selectedFolderObj.name}» ذخیره می‌شود`
                      : 'دستیار هوشمند سازمانی آریو بنیان توس'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleNewChat}
              className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              <span className="hidden sm:inline">چت جدید</span>
            </button>

            <span
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-xl border ${
                isDark ? 'bg-gray-800/80 border-gray-700 text-gray-300' : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
              <span className="hidden sm:inline">{connected ? 'آنلاین' : 'آفلاین'}</span>
            </span>
          </div>
        </div>

        {!connected && (
          <div className="bg-amber-600/90 text-white text-xs font-bold py-1.5 px-4 text-center shrink-0">
            ارتباط با سرور هوش مصنوعی قطع است. در حال اتصال مجدد...
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto space-y-5">
            {historyLoading ? (
              <div className="space-y-4 py-8">
                {[1, 2, 3].map((i) => (
                  <div key={i} className={`flex ${i % 2 === 1 ? 'justify-start' : 'justify-end'}`}>
                    <div className={`h-16 w-2/3 rounded-2xl animate-pulse ${isDark ? 'bg-gray-800/70' : 'bg-slate-200/70'}`} />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="py-10 sm:py-16 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white" className="w-9 h-9">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
                  </svg>
                </div>
                <h3 className="text-lg sm:text-xl font-bold mb-1.5">دستیار هوشمند سازمانی آریو بنیان توس</h3>
                <p className={`text-xs sm:text-sm max-w-md mb-8 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  پوشه‌های دلخواه بسازید، با ویس یا متن مأموریت ساده و چندمرحله‌ای تعریف کنید و همه گفتگوها را با کامل‌ترین لاگ مصرف توکن ببینید.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                  {QUICK_PROMPTS.map((item, idx) => (
                    <button
                      key={idx}
                      disabled={!connected || isLoading}
                      onClick={() => sendMessage(item.prompt)}
                      className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer disabled:opacity-50 ${
                        isDark
                          ? 'bg-gray-900 border-gray-800 hover:border-blue-500/60 hover:bg-gray-800/80'
                          : 'bg-white border-slate-200 hover:border-blue-400 hover:shadow-sm'
                      }`}
                    >
                      <div className="text-xs font-bold mb-1">{item.title}</div>
                      <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div key={msg.id || index} className={`flex flex-col ${msg.sender === 'user' ? 'items-start' : 'items-end'}`}>
                  {msg.text && (
                    <div
                      className={`relative max-w-[90%] sm:max-w-[80%] p-4 text-sm whitespace-pre-wrap leading-relaxed shadow-sm ${
                        msg.sender === 'user'
                          ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-2xl rounded-tr-sm'
                          : isDark
                            ? 'bg-gray-900 text-gray-200 border border-gray-800 rounded-2xl rounded-tl-sm'
                            : 'bg-white text-slate-800 border border-slate-200/80 rounded-2xl rounded-tl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  )}

                  {msg.sender === 'ai' && msg.ui_payload?.type === 'task_draft' && (
                    <TaskDraftCard
                      messageId={msg.id}
                      uiPayload={msg.ui_payload}
                      options={taskDraftOptions}
                      isDark={isDark}
                      onPayloadUpdated={handleMessagePayloadUpdated}
                    />
                  )}

                  {msg.sender === 'ai' && msg.debugData && (msg.debugData.route_info || msg.debugData.token_usage) && (
                    <details className="mt-1 w-full max-w-[90%] sm:max-w-[80%] cursor-pointer group">
                      <summary
                        className={`text-[10px] font-mono transition-colors list-none flex items-center gap-1 opacity-65 hover:opacity-100 mt-1 mr-2 ${
                          isDark ? 'text-gray-400 hover:text-blue-400' : 'text-slate-500 hover:text-blue-600'
                        }`}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={2}
                          stroke="currentColor"
                          className="w-3 h-3 group-open:rotate-90 transition-transform"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                        [Thesis Debug]: Routing & Tool Logs ({msg.debugData.latency ?? 0}s | {msg.debugData.token_usage?.total_tokens ?? 0} tok)
                      </summary>

                      <div className="mt-2 bg-[#0d1117] rounded-xl p-3 text-left shadow-inner border border-gray-800 mx-1" dir="ltr">
                        {msg.debugData.route_info && (
                          <>
                            <div className="text-[11px] font-mono text-green-400 mb-2 border-b border-gray-800 pb-1">
                              &gt; ROUTER DECISION:
                            </div>
                            <div className="text-[10px] font-mono text-gray-300 ml-2 leading-relaxed">
                              <span className="text-pink-400">Layer:</span> {msg.debugData.route_info.layer} <br />
                              <span className="text-pink-400">Model:</span> {msg.debugData.route_info.model_name} <br />
                              <span className="text-pink-400">Reason:</span> {msg.debugData.route_info.reason} <br />
                              <span className="text-pink-400">Router Latency:</span> {msg.debugData.route_info.routing_latency_ms} ms
                            </div>
                          </>
                        )}

                        {msg.debugData.predicted_tools && msg.debugData.predicted_tools.length > 0 && (
                          <div className="mt-3 border-t border-gray-800 pt-2">
                            <div className="text-[11px] font-mono text-sky-400 mb-1">
                              &gt; RETRIEVED CANDIDATE TOOLS (TF-IDF Top-K):
                            </div>
                            <div className="text-[10px] font-mono text-gray-300 ml-2">
                              {msg.debugData.predicted_tools.join(' , ')}
                            </div>
                          </div>
                        )}

                        {msg.debugData.token_usage && (
                          <div className="mt-3 border-t border-gray-800 pt-2">
                            <div className="text-[11px] font-mono text-purple-400 mb-1">
                              &gt; TOKEN USAGE (COST METRICS):
                            </div>
                            <div className="text-[10px] font-mono text-gray-300 ml-2 leading-relaxed">
                              <span className="text-purple-300">Prompt Tokens (IN):</span> {msg.debugData.token_usage.prompt_tokens} <br />
                              <span className="text-purple-300">Completion Tokens (OUT):</span> {msg.debugData.token_usage.completion_tokens} <br />
                              <span className="text-yellow-400 font-bold">Total Tokens:</span> {msg.debugData.token_usage.total_tokens} <br />
                              <span className="text-green-400 font-bold bg-green-900/30 px-1 rounded inline-block mt-1">
                                Estimated Cost: ${parseFloat(msg.debugData.token_usage.estimated_cost_usd || 0).toFixed(6)}
                              </span>
                            </div>
                          </div>
                        )}

                        {msg.debugData.tools_used && msg.debugData.tools_used.length > 0 && (
                          <>
                            <div className="text-[11px] font-mono text-cyan-400 mt-3 mb-2 border-b border-gray-800 pb-1">
                              &gt; TOOLS EXECUTED ({msg.debugData.tools_used.length}):
                            </div>
                            {msg.debugData.tools_used.map((tool, idx) => (
                              <div key={idx} className="text-[10px] font-mono text-gray-300 ml-2 mb-2 bg-[#161b22] p-2 rounded border border-gray-800 break-all">
                                <span className="text-yellow-400">Tool:</span> {tool.tool_name} <br />
                                <span className="text-yellow-400">Args:</span> {JSON.stringify(tool.args)}

                                {tool.raw_output && (
                                  <details className="mt-2 group/raw border-t border-gray-700 pt-1">
                                    <summary className="text-[9px] text-blue-400 cursor-pointer hover:text-blue-300 flex items-center gap-1 list-none w-max">
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth={2}
                                        stroke="currentColor"
                                        className="w-3 h-3 group-open/raw:rotate-90 transition-transform"
                                      >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                      </svg>
                                      مشاهده دیتای خام (Raw Output)
                                    </summary>
                                    <div
                                      className="mt-1 p-2 bg-[#0d1117] rounded border border-gray-700 text-gray-400 max-h-48 overflow-y-auto whitespace-pre-wrap font-sans text-right leading-relaxed"
                                      dir="rtl"
                                    >
                                      {tool.raw_output}
                                    </div>
                                  </details>
                                )}
                              </div>
                            ))}
                          </>
                        )}

                        {msg.debugData.token_usage?.raw_api_metadata && msg.debugData.token_usage.raw_api_metadata.length > 0 && (
                          <>
                            <div className="text-[11px] font-mono text-orange-400 mt-3 mb-2 border-b border-gray-800 pb-1">
                              &gt; RAW SERVER METADATA (LLM Trace):
                            </div>
                            <div className="text-[9px] font-mono text-gray-400 ml-2 bg-[#0d1117] p-2 rounded border border-gray-800 max-h-40 overflow-y-auto" dir="ltr">
                              <pre className="whitespace-pre-wrap break-words">
                                {JSON.stringify(msg.debugData.token_usage.raw_api_metadata, null, 2)}
                              </pre>
                            </div>
                          </>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              ))
            )}

            {isLoading && (
              <div className="flex justify-end">
                <div
                  className={`p-4 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-3 max-w-[85%] border ${
                    isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                  <span className={`text-xs font-medium animate-pulse ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                    {loadingText}
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        <div
          className={`p-3 sm:p-4 border-t shrink-0 transition-colors ${
            isDark ? 'bg-gray-900/95 border-gray-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="max-w-3xl mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <label className="inline-flex items-center gap-1.5 text-[11px] opacity-80 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPolishVoice}
                  onChange={(e) => setAutoPolishVoice(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span>اصلاح هوشمند خودکار متن ویس بر اساس تاریخچه</span>
              </label>

              {input.trim().length > 0 && !isRecording && (
                <button
                  type="button"
                  disabled={isPolishingVoice || isLoading}
                  onClick={() => polishCurrentInput()}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? 'bg-indigo-950/60 border-indigo-700/60 text-indigo-300 hover:bg-indigo-900/60'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <span>✨</span>
                  <span>{isPolishingVoice ? 'در حال اصلاح...' : 'اصلاح متن با AI'}</span>
                </button>
              )}
            </div>

            <div
              className={`flex items-end gap-2 p-2 rounded-2xl border transition-all duration-300 ${
                isRecording
                  ? isDark
                    ? 'bg-rose-950/20 border-rose-700/70 shadow-inner'
                    : 'bg-rose-50 border-rose-300 shadow-inner'
                  : isDark
                    ? 'bg-gray-800 border-gray-700 focus-within:border-blue-500'
                    : 'bg-slate-50 border-slate-200 focus-within:border-blue-400 focus-within:bg-white focus-within:shadow-md'
              }`}
            >
              <div className="mb-1">
                <VoiceInputButton
                  value={input}
                  onChange={setInput}
                  onListeningChange={setIsRecording}
                  size="md"
                />
              </div>

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={
                  !connected
                    ? 'در حال اتصال به سوکت...'
                    : isPolishingVoice
                      ? 'در حال ویرایش هوشمند متن ویس...'
                      : isRecording
                        ? 'در حال شنیدن...'
                        : 'درخواست خود را بنویسید یا با میکروفون بگویید...'
                }
                disabled={!connected || isPolishingVoice}
                className={`flex-1 max-h-36 min-h-[44px] bg-transparent border-none resize-none px-2 py-2.5 text-sm focus:ring-0 leading-relaxed ${
                  isRecording
                    ? 'text-rose-500'
                    : isDark
                      ? 'text-gray-100 placeholder-gray-500'
                      : 'text-slate-800 placeholder-slate-400'
                }`}
                rows="1"
                style={{ outline: 'none', boxShadow: 'none' }}
              />

              <button
                onClick={() => sendMessage()}
                disabled={isLoading || isPolishingVoice || !input.trim() || !connected}
                className={`p-2.5 sm:p-3 rounded-xl transition-all duration-300 flex items-center justify-center ${
                  !input.trim() || isLoading || isPolishingVoice || !connected
                    ? isDark
                      ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                      : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-500 shadow-md cursor-pointer'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 transform -rotate-90">
                  <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentChat;