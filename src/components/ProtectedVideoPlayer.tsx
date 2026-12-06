import { useEffect, useState } from 'react';
import { getBlob, ref } from 'firebase/storage';
import { AlertCircle, Film, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { storage } from '../lib/firebase';

interface ProtectedVideoPlayerProps {
  storagePath: string;
  fileName: string;
  lessonTitle: string;
  viewerLabel: string;
  isPreview: boolean;
}

const MEDIA_UNAVAILABLE_MESSAGE = 'الملف غير متاح حالياً، تواصل مع المدرس';

export function ProtectedVideoPlayer({
  storagePath,
  fileName,
  lessonTitle,
  viewerLabel,
  isPreview,
}: ProtectedVideoPlayerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    setBlobUrl(null);
    setError(null);

    if (!storagePath) {
      setLoading(false);
      return;
    }

    // In local preview mode, render an interactive protected preview frame without network calls
    if (isPreview || storagePath.startsWith('preview://')) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const loadProtectedVideo = async () => {
      try {
        // Fetches video exclusively via authenticated Firebase Auth ID token against Storage Security Rules.
        // No public URL or shareable download token is ever exposed to the student.
        const blob = await getBlob(ref(storage, storagePath));
        if (!active) return;
        if (!blob || blob.size === 0) {
          setError(MEDIA_UNAVAILABLE_MESSAGE);
          return;
        }
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } catch {
        if (!active) return;
        setError(MEDIA_UNAVAILABLE_MESSAGE);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProtectedVideo();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [storagePath, isPreview, retryCount]);

  if (!storagePath) {
    return (
      <div className="aspect-video w-full rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-slate-500 p-6 text-center">
        <Film className="w-10 h-10 mb-2 text-slate-400" />
        <p className="text-sm font-semibold text-slate-700">لا يوجد فيديو مرفوع لهذا الدرس بعد</p>
        <p className="text-xs text-slate-500 mt-1">يمكنك قراءة الشرح النصي والملفات المرفقة بالأسفل.</p>
      </div>
    );
  }

  if (isPreview || storagePath.startsWith('preview://')) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="relative aspect-video w-full rounded-xl bg-[#0F172A] text-white overflow-hidden select-none flex flex-col justify-between p-6 sm:p-8"
      >
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#F59000]">
            <ShieldCheck className="w-4 h-4" />
            مشغل فيديو محمي — Firebase Storage
          </span>
          <span dir="ltr" className="font-mono text-slate-400">
            {fileName || 'lesson.mp4'}
          </span>
        </div>

        <div className="text-center max-w-md mx-auto">
          <div className="w-14 h-14 rounded-full bg-[#F59000] text-[#0F172A] flex items-center justify-center mx-auto mb-4 font-extrabold text-xl">
            ▶
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-white mb-2">{lessonTitle}</h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            يتم بث الفيديو داخل مشغل HTML5 مغلق باستخدام جلسة الطالب المصرح بها فقط، مع منع التحميل المباشر وإخفاء الروابط العامة.
          </p>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-3">
          <span>العلامة المائية للطالب: {viewerLabel}</span>
          <span>HTML5 Protected Stream</span>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="aspect-video w-full rounded-xl bg-[#0F172A] text-white flex flex-col items-center justify-center p-6 text-center"
      >
        <Loader2 className="w-8 h-8 animate-spin text-[#F59000] mb-3" />
        <p className="text-sm font-semibold">جاري التحقق من الصلاحية وتحميل الفيديو المحمي...</p>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div
        role="alert"
        className="aspect-video w-full rounded-xl bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center"
      >
        <AlertCircle className="w-9 h-9 text-[#F59000] mb-3" />
        <p className="text-sm font-bold mb-1">{error || MEDIA_UNAVAILABLE_MESSAGE}</p>
        <button
          type="button"
          onClick={() => setRetryCount((c) => c + 1)}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F59000] hover:bg-[#D97E00] text-[#0F172A] text-xs font-extrabold transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          إعادة المحاولة
        </button>
      </div>
    );
  }

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative aspect-video w-full rounded-xl bg-black overflow-hidden select-none"
    >
      <video
        src={blobUrl}
        controls
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        playsInline
        onContextMenu={(e) => e.preventDefault()}
        onError={() => {
          setBlobUrl(null);
          setError(MEDIA_UNAVAILABLE_MESSAGE);
        }}
        className="w-full h-full object-contain"
      >
        متصفحك لا يدعم تشغيل الفيديو.
      </video>

      {/* Subtle student identity watermark to deter screen capture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 text-[11px] font-medium text-white/45 bg-black/35 px-2.5 py-1 rounded"
      >
        {viewerLabel}
      </div>
    </div>
  );
}
