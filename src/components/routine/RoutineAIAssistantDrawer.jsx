import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    SparklesIcon,
    XMarkIcon,
    PaperAirplaneIcon,
    ArrowTopRightOnSquareIcon,
    ArrowPathIcon,
} from '@heroicons/react/24/outline';
import axiosInstance from '../../api/axiosInstance';
import VoiceInputButton from '../common/VoiceInputButton';

const PLANNER_QUICK_EXAMPLES = [
    'فردا ساعت ۱۰ یادم بنداز با پیمانکار تماس بگیرم',
    'امروز عصر یادآور بررسی صورت‌وضعیت بذار',
    'یک روتین روزانه با آیتم بررسی ایمیل و کارتابل برام بساز',
    'به روتین روزانه‌ام آیتم بررسی گزارش‌ها رو اضافه کن',
];

const TEMPLATE_QUICK_EXAMPLES = [
    'یک روتین هفتگی برای شنبه و دوشنبه ساعت ۹ صبح با عنوان جلسه هماهنگی بساز',
    'روز ۲۵ هر ماه روتین ارسال لیست بیمه و حقوق ثبت کن',
    'الگوهای روتین موجود من رو نشون بده',
    'یک روتین روزانه برای خودم با سه آیتم چک‌لیست بساز',
];

const ROUTINE_MUTATION_TOOLS = new Set([
    'create_routine_or_reminder',
    'add_items_to_existing_routine',
]);

const RoutineAIAssistantDrawer = ({
    isOpen,
    onClose,
    isDark = true,
    mode = 'planner',
    onRoutineMutated,
}) => {
    const [sessionId, setSessionId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [autoPolishVoice, setAutoPolishVoice] = useState(true);
    const [isPolishingVoice, setIsPolishingVoice] = useState(false);

    const messagesEndRef = useRef(null);
    const prevRecordingRef = useRef(false);
    const inputRef = useRef(input);
    const sessionIdRef = useRef(sessionId);
    const skipNextAutoPolishRef = useRef(false);

    useEffect(() => {
        inputRef.current = input;
    }, [input]);

    useEffect(() => {
        sessionIdRef.current = sessionId;
    }, [sessionId]);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isLoading, isOpen]);

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape' && isOpen) onClose?.();
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    const polishCurrentInput = useCallback(
        async (textOverride = null) => {
            const raw = (textOverride !== null ? textOverride : inputRef.current).trim();
            if (!raw || isPolishingVoice) return;
            setIsPolishingVoice(true);
            try {
                const { data } = await axiosInstance.post('/ai-agent/polish-voice/', {
                    text: raw,
                    session_id: sessionIdRef.current,
                });
                if (data?.corrected_text) {
                    setInput(data.corrected_text);
                    if (data.changed) {
                        toast.success('متن ویس اصلاح شد', { duration: 1500 });
                    }
                }
            } catch {
                toast.error('خطا در اصلاح متن ویس');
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

    const handleSend = async (customText = null) => {
        const textToSend = (customText !== null ? customText : input).trim();
        if (!textToSend || isLoading || isPolishingVoice) return;

        if (isRecording) {
            skipNextAutoPolishRef.current = true;
            window.dispatchEvent(new CustomEvent('custom-voice-mic-start', { detail: 'routine-ai-send' }));
            setIsRecording(false);
        }

        setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: textToSend }]);
        if (customText === null) setInput('');
        setIsLoading(true);

        try {
            const { data } = await axiosInstance.post('/ai-agent/chat/', {
                message: textToSend,
                session_id: sessionIdRef.current,
            });

            if (data?.session_id) {
                setSessionId(data.session_id);
            }

            const toolsUsed = data?.debug_data?.tools_used || [];
            const didMutateRoutine = toolsUsed.some((t) => ROUTINE_MUTATION_TOOLS.has(t.tool_name));

            setMessages((prev) => [
                ...prev,
                {
                    id: data?.message_id || `a-${Date.now()}`,
                    sender: 'ai',
                    text: data?.reply || 'پاسخی دریافت نشد.',
                    mutated: didMutateRoutine,
                    model: data?.debug_data?.route_info?.model_name || '',
                },
            ]);

            if (didMutateRoutine) {
                toast.success('کارتابل روتین به‌روزرسانی شد');
                onRoutineMutated?.();
            }
        } catch (err) {
            const errMsg = err.response?.data?.error || 'خطا در ارتباط با دستیار هوشمند';
            toast.error(errMsg);
            setMessages((prev) => [
                ...prev,
                { id: `e-${Date.now()}`, sender: 'ai', text: `❌ ${errMsg}` },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleResetChat = () => {
        setSessionId(null);
        setMessages([]);
        setInput('');
    };

    if (!isOpen) return null;

    const quickExamples = mode === 'templates' ? TEMPLATE_QUICK_EXAMPLES : PLANNER_QUICK_EXAMPLES;

    return (
        <div className="fixed inset-0 z-[1100] flex justify-end" dir="rtl">
            <div
                onClick={onClose}
                className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
            />

            <aside
                className={`relative z-10 w-full max-w-md h-full flex flex-col border-s shadow-2xl ${
                    isDark
                        ? 'bg-tactical-surface1 border-sky-400/35 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                }`}
            >
                <div
                    className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${
                        isDark
                            ? 'bg-tactical-surface2 border-slate-400/20'
                            : 'bg-sky-50/70 border-slate-200'
                    }`}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div
                            className={`w-8 h-8 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                isDark
                                    ? 'bg-sky-400/15 border-sky-400/45 text-sky-300'
                                    : 'bg-sky-600 border-sky-700 text-white'
                            }`}
                        >
                            <SparklesIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-xs sm:text-sm font-bold truncate">
                                دستیار سریع یادآور و روتین
                            </h2>
                            <p className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                ثبت مستقیم با ویس فارسی یا متن روی کارتابل
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {messages.length > 0 && (
                            <button
                                type="button"
                                onClick={handleResetChat}
                                title="گفتگوی جدید"
                                className={`p-1.5 rounded-[2px] border text-xs transition-colors ${
                                    isDark
                                        ? 'border-slate-400/20 text-slate-300 hover:bg-tactical-hover'
                                        : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                <ArrowPathIcon className="w-3.5 h-3.5" />
                            </button>
                        )}
                        <Link
                            to="/ai-assistant"
                            title="باز کردن در صفحه کامل هوش مصنوعی"
                            className={`p-1.5 rounded-[2px] border text-xs transition-colors ${
                                isDark
                                    ? 'border-slate-400/20 text-sky-300 hover:bg-tactical-hover'
                                    : 'border-slate-300 text-sky-700 hover:bg-slate-100'
                            }`}
                        >
                            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="بستن دستیار"
                            className={`p-1.5 rounded-[2px] border transition-colors ${
                                isDark
                                    ? 'border-slate-400/20 text-slate-300 hover:text-red-400 hover:bg-tactical-hover'
                                    : 'border-slate-300 text-slate-600 hover:text-red-600 hover:bg-slate-100'
                            }`}
                        >
                            <XMarkIcon className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    {messages.length === 0 ? (
                        <div className="py-4 space-y-4">
                            <div
                                className={`p-3 rounded-[2px] border text-xs leading-relaxed ${
                                    isDark
                                        ? 'bg-tactical-canvas border-slate-400/20 text-slate-300'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                            >
                                روی میکروفون بزنید یا بنویسید چه یادآور، روتین یا آیتم چک‌لیستی می‌خواهید؛ بلافاصله در تقویم ثبت می‌شود.
                            </div>

                            <div className="space-y-2">
                                <div className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    نمونه دستورهای سریع:
                                </div>
                                {quickExamples.map((ex, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        disabled={isLoading}
                                        onClick={() => handleSend(ex)}
                                        className={`w-full text-right p-2.5 rounded-[2px] border text-xs leading-relaxed transition-colors ${
                                            isDark
                                                ? 'bg-tactical-surface2 border-slate-400/15 hover:border-sky-400/50 text-slate-200'
                                                : 'bg-white border-slate-200 hover:border-sky-500 text-slate-800'
                                        }`}
                                    >
                                        {ex}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${msg.sender === 'user' ? 'items-start' : 'items-end'}`}
                            >
                                <div
                                    className={`max-w-[92%] p-3 text-xs leading-relaxed whitespace-pre-wrap rounded-[2px] border ${
                                        msg.sender === 'user'
                                            ? isDark
                                                ? 'bg-sky-400/15 border-sky-400/40 text-sky-100'
                                                : 'bg-sky-600 border-sky-700 text-white'
                                            : msg.mutated
                                            ? isDark
                                                ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                                                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                            : isDark
                                            ? 'bg-tactical-canvas border-slate-400/20 text-slate-200'
                                            : 'bg-slate-50 border-slate-200 text-slate-800'
                                    }`}
                                >
                                    {msg.text}
                                </div>
                            </div>
                        ))
                    )}

                    {isLoading && (
                        <div className="flex justify-end">
                            <div
                                className={`px-3 py-2.5 rounded-[2px] border text-xs flex items-center gap-2 ${
                                    isDark
                                        ? 'bg-tactical-canvas border-slate-400/20 text-sky-300'
                                        : 'bg-slate-50 border-slate-200 text-sky-700'
                                }`}
                            >
                                <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                                <span>در حال پردازش و ثبت در کارتابل...</span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <div
                    className={`p-3 border-t space-y-2 shrink-0 ${
                        isDark
                            ? 'bg-tactical-surface2 border-slate-400/20'
                            : 'bg-slate-50 border-slate-200'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none opacity-85">
                            <input
                                type="checkbox"
                                checked={autoPolishVoice}
                                onChange={(e) => setAutoPolishVoice(e.target.checked)}
                                className="accent-sky-500"
                            />
                            <span>اصلاح هوشمند متن ویس</span>
                        </label>

                        {input.trim().length > 0 && !isRecording && (
                            <button
                                type="button"
                                disabled={isPolishingVoice || isLoading}
                                onClick={() => polishCurrentInput()}
                                className={`px-2 py-0.5 rounded-[2px] border font-semibold transition-colors disabled:opacity-50 ${
                                    isDark
                                        ? 'bg-indigo-950/60 border-indigo-500/40 text-indigo-300'
                                        : 'bg-indigo-50 border-indigo-300 text-indigo-700'
                                }`}
                            >
                                {isPolishingVoice ? 'در حال اصلاح...' : '✨ اصلاح متن'}
                            </button>
                        )}
                    </div>

                    <div
                        className={`flex items-end gap-2 p-1.5 rounded-[2px] border ${
                            isRecording
                                ? isDark
                                    ? 'bg-rose-950/30 border-rose-500/70'
                                    : 'bg-rose-50 border-rose-400'
                                : isDark
                                ? 'bg-tactical-canvas border-slate-400/25 focus-within:border-sky-400'
                                : 'bg-white border-slate-300 focus-within:border-sky-600'
                        }`}
                    >
                        <VoiceInputButton
                            value={input}
                            onChange={setInput}
                            onListeningChange={setIsRecording}
                            size="sm"
                        />

                        <textarea
                            rows={2}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend();
                                }
                            }}
                            disabled={isPolishingVoice}
                            placeholder={
                                isPolishingVoice
                                    ? 'در حال اصلاح متن ویس...'
                                    : isRecording
                                    ? 'در حال شنیدن...'
                                    : 'مثلاً: فردا ساعت ۱۰ یادم بنداز با پیمانکار تماس بگیرم...'
                            }
                            className={`flex-1 bg-transparent border-none resize-none text-xs px-1.5 py-1 focus:outline-none leading-relaxed ${
                                isDark ? 'text-slate-100 placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                            }`}
                        />

                        <button
                            type="button"
                            disabled={isLoading || isPolishingVoice || !input.trim()}
                            onClick={() => handleSend()}
                            className={`h-8 w-8 rounded-[2px] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${
                                isDark
                                    ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                                    : 'bg-sky-600 hover:bg-sky-700 text-white'
                            }`}
                            title="ارسال"
                        >
                            <PaperAirplaneIcon className="w-4 h-4 -rotate-180" />
                        </button>
                    </div>
                </div>
            </aside>
        </div>
    );
};

export default RoutineAIAssistantDrawer;