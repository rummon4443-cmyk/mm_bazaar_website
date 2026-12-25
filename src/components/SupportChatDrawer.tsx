import { useEffect, useRef, useState } from 'react';
import { FileText, MessageCircle, Mic, Paperclip, RefreshCw, Send, Square, X } from 'lucide-react';
import type { ChatMessage, StoreSettings, UserProfile } from '../types/store';
import { createChatAttachmentSignedUrl, editOwnChatMessage, fetchChatMessages, fetchChatPresence, fetchChatReactions, markChatRead, sendChatAttachment, sendChatMessage, setChatPresence, softDeleteOwnChatMessage, toggleChatMessageStar, toggleChatReaction, uploadChatAttachment, fetchStarredChatMessageIds } from '../services/supabase';
import { formatOrderDate } from '../utils/format';

interface SupportChatDrawerProps {
  open: boolean;
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  settings: StoreSettings;
  refreshSignal: number;
  onClose: () => void;
  onRequireAuth: () => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const QUICK_PROMPTS = [
  'আমার অর্ডারের বর্তমান অবস্থা কী?',
  'ডেলিভারি চার্জ ও সময় কত?',
  'রিটার্ন পলিসি জানতে চাই',
];

export function SupportChatDrawer({
  open,
  userId,
  email,
  profile,
  refreshSignal,
  onClose,
  onRequireAuth,
  onNotify,
}: SupportChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [reactions, setReactions] = useState<Array<{ id: string; message_id: string; user_id: string; reaction: string }>>([]);
  const [starredMessageIds, setStarredMessageIds] = useState<string[]>([]);
  const [recording, setRecording] = useState(false);
  const [presence, setPresence] = useState<Array<{ user_id: string; role: string; is_online: boolean; typing_until: string | null; last_seen_at: string | null }>>([]);
  const lastTypingSentRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);

  const loadMessages = async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const rows = await fetchChatMessages(userId);
      setMessages(rows || []);
      const urlPairs = await Promise.all((rows || []).filter((row) => row.attachment_path && !row.deleted_at).map(async (row) => {
        try { return [row.id, await createChatAttachmentSignedUrl(row.attachment_path!)] as const; } catch { return [row.id, ''] as const; }
      }));
      setAttachmentUrls(Object.fromEntries(urlPairs.filter((pair) => pair[1])));
      const [reactionRows, starredRows] = await Promise.all([
        fetchChatReactions(userId).catch(() => []),
        fetchStarredChatMessageIds(userId, userId).catch(() => []),
      ]);
      setReactions(reactionRows || []);
      setStarredMessageIds(starredRows || []);
      await markChatRead(userId).catch(() => {});
    } catch {
      // Keep previous messages on transient error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && userId) {
      loadMessages();
    }
  }, [open, userId, refreshSignal]);

  useEffect(() => {
    if (!open || !userId) return;
    const update = () => {
      fetchChatPresence(userId).then(setPresence).catch(() => {});
    };
    setChatPresence({ chatId: userId, userId, role: 'customer', online: true }).catch(() => {});
    update();
    const interval = window.setInterval(() => {
      setChatPresence({ chatId: userId, userId, role: 'customer', online: true }).catch(() => {});
      update();
    }, 20000);
    return () => {
      window.clearInterval(interval);
      setChatPresence({ chatId: userId, userId, role: 'customer', online: false }).catch(() => {});
    };
  }, [open, userId]);

  useEffect(() => () => {
    recorderRef.current?.state === 'recording' && recorderRef.current.stop();
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (!open) return null;

  const submitMessage = async (rawText: string) => {
    if (!userId) return;
    const clean = rawText.trim();
    if (!clean) return;

    setSending(true);
    try {
      await sendChatMessage({
        userId,
        userName: profile?.name || email || 'গ্রাহক',
        phone: profile?.phone || '',
        email: email || '',
        text: clean,
        replyToId: replyTo?.id || null,
      });
      setText('');
      setReplyTo(null);
      await loadMessages();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'মেসেজ পাঠানো যায়নি', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !userId) return;
    setUploading(true);
    try {
      const path = await uploadChatAttachment(userId, file);
      await sendChatAttachment({
        userId,
        userName: profile?.name || email || 'গ্রাহক',
        phone: profile?.phone || '',
        email: email || '',
        file,
        path,
      });
      await loadMessages();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ফাইল পাঠানো যায়নি', 'error');
    } finally {
      setUploading(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (!userId || uploading || sending) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      return;
    }
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('এই ব্রাউজারে ভয়েস রেকর্ডিং সমর্থিত নয়');
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      recordingStreamRef.current = stream;

      // Prefer AAC/MP4 where supported for better compatibility with Android players.
      // Chromium browsers that do not support MP4 fall back to Opus/WebM.
      const mimeType = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        stream?.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        onNotify('ভয়েস রেকর্ডিংয়ে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
      };
      recorder.onstop = async () => {
        stream?.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setRecording(false);

        const blobType = recorder.mimeType || chunks.find((part): part is Blob => part instanceof Blob && Boolean(part.type))?.type || 'audio/webm';
        const blob = new Blob(chunks, { type: blobType });
        if (!blob.size) {
          onNotify('রেকর্ডিংয়ে কোনো অডিও পাওয়া যায়নি। আবার রেকর্ড করুন।', 'error');
          return;
        }

        const isMp4 = blob.type.toLowerCase().includes('mp4');
        const extension = isMp4 ? 'm4a' : blob.type.toLowerCase().includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], 'voice-note.' + extension, { type: blob.type || (isMp4 ? 'audio/mp4' : 'audio/webm') });
        setUploading(true);
        try {
          const path = await uploadChatAttachment(userId, file);
          await sendChatAttachment({
            userId,
            userName: profile?.name || email || 'গ্রাহক',
            phone: profile?.phone || '',
            email: email || '',
            file,
            path,
          });
          await loadMessages();
          onNotify('ভয়েস মেসেজ পাঠানো হয়েছে', 'success');
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'ভয়েস মেসেজ পাঠানো যায়নি', 'error');
        } finally {
          setUploading(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      recorderRef.current = null;
      setRecording(false);
      onNotify(error instanceof Error ? error.message : 'মাইক্রোফোন ব্যবহারের অনুমতি দিন', 'error');
    }
  };

  const handleEditMessage = async (message: ChatMessage) => {
    if (!userId || !message.id) return;
    const next = window.prompt('মেসেজ সম্পাদনা করুন', message.text || '');
    if (next === null || !next.trim()) return;
    try {
      await editOwnChatMessage(userId!, message.id, next.trim());
      await loadMessages();
      onNotify('মেসেজ সম্পাদনা হয়েছে', 'success');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'সম্পাদনা করা যায়নি', 'error');
    }
  };

  const handleDeleteMessage = async (message: ChatMessage) => {
    if (!userId || !message.id) return;
    if (!window.confirm('এই মেসেজটি মুছে ফেলবেন?')) return;
    try {
      await softDeleteOwnChatMessage(userId!, message.id);
      await loadMessages();
      onNotify('মেসেজ মুছে ফেলা হয়েছে', 'success');
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'মুছতে পারেনি', 'error');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMessage(text);
  };


  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <aside role="dialog" aria-modal="true" aria-label="কাস্টমার সাপোর্ট চ্যাট" className="relative w-full max-w-md bg-white dark:bg-[#44372F] border-l border-[#E6DCCB] dark:border-[#725746] shadow-2xl flex flex-col h-full">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6DCCB] dark:border-[#725746]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#725746] dark:text-[#F8F5EF]">
              কাস্টমার সাপোর্ট
            </h2>
            <p className="text-xs text-[#725746] dark:text-[#A99B88]">
              {presence.some((p) => p.role === 'staff' && p.is_online && p.typing_until && Date.parse(p.typing_until) > Date.now()) ? 'সাপোর্ট টিম লিখছে...' : presence.some((p) => p.role === 'staff' && p.is_online) ? 'সাপোর্ট টিম অনলাইনে আছে' : 'শুধু MM BAZAAR এডমিনের সঙ্গে ব্যক্তিগত চ্যাট'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {userId && (
              <button
                type="button"
                onClick={loadMessages}
                className="w-9 h-9 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center text-[#725746] dark:text-[#A99B88]"
                aria-label="মেসেজ রিফ্রেশ করুন"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-[#E6DCCB] dark:border-[#725746] flex items-center justify-center text-[#725746] hover:text-[#44372F] dark:text-[#A99B88] dark:hover:text-white"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!userId ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-medium text-[#44372F] dark:text-[#F8F5EF]">
                লাইভ ইন-অ্যাপ চ্যাট শুরু করতে লগইন করুন
              </p>
              <p className="text-xs text-[#725746] dark:text-[#A99B88]">
                আপনার অ্যাকাউন্টে লগইন করলে সরাসরি এডমিন ইনবক্সে মেসেজ পাঠাতে পারবেন।
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireAuth();
                }}
                className="px-5 py-2.5 rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white text-xs font-semibold"
              >
                লগইন করুন
              </button>
            </div>
          ) : loading && messages.length === 0 ? (
            <p className="text-xs text-center py-8 text-[#725746] dark:text-[#A99B88]">
              চ্যাট লোড হচ্ছে...
            </p>
          ) : messages.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <p className="text-xs text-[#725746] dark:text-[#A99B88]">
                আসসালামু আলাইকুম! আপনার কোনো প্রশ্ন থাকলে নিচে মেসেজ লিখুন বা দ্রুত প্রশ্ন বেছে নিন:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => submitMessage(q)}
                    className="px-3 py-1.5 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#44372F] text-xs font-medium text-[#725746] dark:text-[#F3EBDD] hover:border-[#A9874F]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const attachmentUrl = msg.id ? attachmentUrls[msg.id] : undefined;
              const isMine = msg.sender_id === userId;
              return (
                <div
                  key={msg.id || `${msg.timestamp}-${idx}`}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  {msg.reply_to_id && (
                    <div className="max-w-[82%] mb-1 px-3 py-1.5 rounded-lg border-l-2 border-[#A9874F] bg-[#F8F5EF] dark:bg-[#725746] text-[11px] text-[#725746] dark:text-[#D8C6A7]">
                      উত্তর দেওয়া হয়েছে: {messages.find((item) => item.id === msg.reply_to_id)?.text || 'সংযুক্ত মেসেজ'}
                    </div>
                  )}
                  {msg.attachment_path && !msg.deleted_at ? (
                    <div className={`max-w-[82%] overflow-hidden rounded-2xl ${isMine ? 'bg-[#725746] dark:bg-[#A9874F]' : 'bg-[#F8F5EF] dark:bg-[#173229] border border-[#E6DCCB] dark:border-[#725746]'}`}>
                      {msg.message_type === 'image' && attachmentUrl ? (
                        <a href={attachmentUrl} target="_blank" rel="noreferrer"><img src={attachmentUrl} alt={msg.attachment_name || 'চ্যাট ছবি'} className="max-h-64 max-w-full object-contain" loading="lazy" /></a>
                      ) : msg.message_type === 'video' && attachmentUrl ? (
                        <video src={attachmentUrl} controls playsInline preload="metadata" className="max-h-64 max-w-full" />
                      ) : msg.message_type === 'audio' || msg.message_type === 'voice' ? (
                        attachmentUrl ? (
                          <div className="min-w-[250px] max-w-[min(82vw,320px)] px-3 py-2.5">
                            <div className="mb-1.5 flex items-center gap-2 text-xs text-white/90">
                              <Mic className="h-3.5 w-3.5 shrink-0" />
                              <span>{msg.message_type === 'voice' ? 'ভয়েস মেসেজ' : 'অডিও'}</span>
                            </div>
                            <audio
                              src={attachmentUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="block w-full max-w-full"
                              onError={() => onNotify('অডিওটি এই ব্রাউজারে চালানো যাচ্ছে না। ফাইলটি আবার পাঠিয়ে দেখুন।', 'error')}
                            />
                          </div>
                        ) : <span className="block px-4 py-3 text-sm">অডিও লোড হচ্ছে…</span>
                      ) : (
                        <a href={attachmentUrl || '#'} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-3 text-sm">
                          <FileText className="w-5 h-5 shrink-0" />
                          <span>{msg.attachment_name || 'ফাইল'} <span className="block text-[10px] opacity-70">খুলতে ট্যাপ করুন</span></span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? 'bg-[#725746] dark:bg-[#A9874F] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#173229] text-[#44372F] dark:text-[#F8F5EF] border border-[#E6DCCB] dark:border-[#725746]'
                      }`}
                    >
                      <p>{msg.deleted_at ? 'এই মেসেজটি মুছে ফেলা হয়েছে' : msg.text}</p>
                    </div>
                  )}
                  <div className="max-w-[82%] flex items-center gap-2 mt-1 px-1">
                    {msg.timestamp && <span className="text-[10px] text-[#7B8E84] tabular-nums">{formatOrderDate(msg.timestamp)}{isMine && (msg.read_at ? '  ✓✓' : '  ✓')}</span>}
                    {msg.id && <button type="button" onClick={() => setReplyTo(msg)} className="text-[10px] text-[#A9874F] hover:underline">উত্তর</button>}
                    {msg.id && <button type="button" onClick={async () => { try { const starred = await toggleChatMessageStar({ chatId: userId || '', userId: userId || '', messageId: msg.id! }); setStarredMessageIds((current) => starred ? [...current, msg.id!] : current.filter((id) => id !== msg.id)); onNotify(starred ? 'মেসেজটি Starred-এ রাখা হয়েছে' : 'Starred থেকে সরানো হয়েছে', 'success'); } catch { onNotify('মেসেজ Starred করা যায়নি', 'error'); } }} className={`text-[10px] hover:underline ${starredMessageIds.includes(msg.id) ? 'text-amber-600' : 'text-[#A9874F]'}`}>{starredMessageIds.includes(msg.id) ? '★ Starred' : '☆ Star'}</button>}
                    {msg.id && <button type="button" onClick={() => { setText((current) => current ? current + '\n↪ ' + (msg.text || msg.attachment_name || 'সংযুক্ত মেসেজ') : '↪ ' + (msg.text || msg.attachment_name || 'সংযুক্ত মেসেজ')); }} className="text-[10px] text-[#A9874F] hover:underline">ফরওয়ার্ড</button>}
                    {isMine && msg.id && !msg.deleted_at && <button type="button" onClick={() => handleEditMessage(msg)} className="text-[10px] text-[#A9874F] hover:underline">সম্পাদনা</button>}
                    {isMine && msg.id && !msg.deleted_at && <button type="button" onClick={() => handleDeleteMessage(msg)} className="text-[10px] text-[#927342] hover:underline">মুছুন</button>}
                    {msg.id && <button type="button" onClick={async () => { try { await toggleChatReaction({ userId: userId || '', messageId: msg.id!, reaction: '❤️' }); await loadMessages(); } catch { onNotify('রিঅ্যাকশন দেওয়া যায়নি', 'error'); } }} className="text-[10px] text-[#A9874F] hover:underline">❤️ {reactions.filter((r) => r.message_id === msg.id && r.reaction === '❤️').length || ''}</button>}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {userId && (
          <div className="border-t border-[#E6DCCB] dark:border-[#725746] bg-[#FFFEFC] dark:bg-[#0C1B15]">
            {messages.length > 0 && (
              <div className="px-4 pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => submitMessage(q)}
                    className="px-2.5 py-1 rounded-lg border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-[11px] whitespace-nowrap shrink-0 text-[#725746] dark:text-[#D8C6A7] hover:border-[#A9874F]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            {replyTo && (
              <div className="px-4 pt-3 flex items-center gap-2">
                <div className="flex-1 min-w-0 border-l-2 border-[#A9874F] pl-2 text-xs text-[#725746] dark:text-[#D8C6A7] truncate">
                  <strong className="block text-[#A9874F]">রিপ্লাই দিচ্ছেন</strong>{replyTo.text || replyTo.attachment_name || 'সংযুক্ত মেসেজ'}
                </div>
                <button type="button" onClick={() => setReplyTo(null)} aria-label="রিপ্লাই বাতিল" className="text-[#725746]">×</button>
              </div>
            )}
            <form onSubmit={handleSend} className="p-3.5 flex gap-2 items-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                className="hidden"
                onChange={handleFileSelected}
              />
              <button
                type="button"
                disabled={uploading || sending || recording}
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-[#A9874F] flex items-center justify-center disabled:opacity-50"
                aria-label="ফাইল যুক্ত করুন"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <input
                type="text"
                aria-label="আপনার মেসেজ লিখুন"
                autoComplete="off"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (userId && Date.now() - lastTypingSentRef.current > 1500) {
                    lastTypingSentRef.current = Date.now();
                    setChatPresence({ chatId: userId, userId, role: 'customer', online: true, typing: true }).catch(() => {});
                  }
                }}
                placeholder="আপনার মেসেজ লিখুন..."
                className="flex-1 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A9874F]"
              />
              <button
                type="button"
                disabled={uploading || sending}
                onClick={toggleVoiceRecording}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center ${recording ? 'border-red-400 bg-red-50 text-red-600 animate-pulse' : 'border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] text-[#A9874F]'}`}
                aria-label={recording ? 'রেকর্ডিং বন্ধ করে পাঠান' : 'ভয়েস মেসেজ রেকর্ড করুন'}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="submit"
                disabled={sending || uploading || !text.trim()}
                className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#725746] dark:bg-[#A9874F] text-white flex items-center justify-center disabled:opacity-45"
                aria-label="পাঠান"
              >
                {uploading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
}
