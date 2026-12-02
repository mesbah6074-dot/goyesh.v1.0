import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Upload, Volume2 } from 'lucide-react';
import type { PronunciationEntry } from '../types';

interface VoiceRecorderProps {
  wordId: string;
  wordTerm: string;
  subRegions: string[];
  pronunciations: PronunciationEntry[];
  isSignedIn: boolean;
  isAdmin: boolean;
  defaultSpeakerName: string;
  onRequireLogin: () => void;
  onSubmitAudio: (payload: {
    wordId: string;
    subRegion: string;
    speakerName: string;
    audioData: string;
    mimeType: string;
    durationSec: number;
  }) => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({
  wordId,
  wordTerm,
  subRegions,
  pronunciations,
  isSignedIn,
  isAdmin,
  defaultSpeakerName,
  onRequireLogin,
  onSubmitAudio,
  onNotify,
}) => {
  const [showRecorder, setShowRecorder] = useState(false);
  const [subRegion, setSubRegion] = useState(subRegions[0] || 'شهر گناباد');
  const [speakerName, setSpeakerName] = useState(defaultSpeakerName);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audioData, setAudioData] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('audio/webm');
  const [durationSec, setDurationSec] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setSubRegion(subRegions[0] || 'شهر گناباد');
  }, [subRegions]);

  useEffect(() => {
    if (defaultSpeakerName) setSpeakerName(defaultSpeakerName);
  }, [defaultSpeakerName]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      activeAudioRef.current?.pause();
    };
  }, [previewUrl]);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('مرورگر شما از ضبط صدا پشتیبانی نمی‌کند.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, {
        mimeType: preferredMime,
        audioBitsPerSecond: 24000,
      });

      chunksRef.current = [];
      setMimeType(preferredMime.split(';')[0]);
      startTimeRef.current = Date.now();
      setElapsed(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: preferredMime });
        const dur = Math.max(0.6, (Date.now() - startTimeRef.current) / 1000);
        setDurationSec(dur);

        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          setAudioData(result);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);

      timerRef.current = window.setInterval(() => {
        const sec = (Date.now() - startTimeRef.current) / 1000;
        setElapsed(sec);
        if (sec >= 6) {
          stopRecording();
        }
      }, 100);
    } catch {
      setMicError('دسترسی به میکروفون داده نشد. لطفاً اجازه میکروفون را در مرورگر فعال کنید.');
    }
  };

  const handleSave = async () => {
    if (!audioData) return;
    setSubmitting(true);
    try {
      await onSubmitAudio({
        wordId,
        subRegion,
        speakerName: speakerName.trim() || 'گویشور بومی',
        audioData,
        mimeType,
        durationSec,
      });
      setAudioData('');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setShowRecorder(false);
      onNotify(
        isAdmin
          ? 'تلفظ صوتی با موفقیت ثبت و منتشر شد.'
          : 'تلفظ صوتی شما ارسال شد و پس از تایید مدیر منتشر می‌شود.',
        'ok',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تلفظ صوتی.', 'err');
    } finally {
      setSubmitting(false);
    }
  };

  const playClip = (item: PronunciationEntry) => {
    if (playingId === item.id) {
      activeAudioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    activeAudioRef.current?.pause();
    const audio = new Audio(item.audioData);
    activeAudioRef.current = audio;
    setPlayingId(item.id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => {
      setPlayingId(null);
      onNotify('پخش این فایل صوتی ممکن نشد.', 'err');
    };
    void audio.play();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-[#1C1917]">آوای بومی و تلفظ</h4>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              onRequireLogin();
              return;
            }
            setShowRecorder((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E6B74] hover:text-[#0A535A] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>{showRecorder ? 'بستن ضبط' : 'ضبط تلفظ شما'}</span>
        </button>
      </div>

      {pronunciations.length > 0 ? (
        <ul className="divide-y divide-[#E5DDD0] border-t border-b border-[#E5DDD0]">
          {pronunciations.map((clip) => {
            const isPlaying = playingId === clip.id;
            return (
              <li key={clip.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1C1917] truncate">{clip.subRegion}</p>
                  <p className="text-xs text-[#57534E] tabular-nums">
                    <span>{clip.speakerName}</span>
                    <span className="mx-1.5">·</span>
                    <span>{clip.durationSec.toFixed(1)} ثانیه</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => playClip(clip)}
                  aria-label={`پخش تلفظ ${wordTerm} از ${clip.subRegion}`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    isPlaying
                      ? 'bg-[#A34832] text-white'
                      : 'bg-[#FBF8F3] border border-[#E5DDD0] text-[#1C1917] hover:border-[#0E6B74] hover:text-[#0E6B74]'
                  }`}
                >
                  {isPlaying ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'توقف' : 'شنیدن'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-[#57534E] leading-6">
          هنوز صدای بومی برای «{wordTerm}» ثبت نشده است. نخستین گویشوری باشید که تلفظ اصیل آن را به یادگار می‌گذارد.
        </p>
      )}

      {showRecorder && (
        <div className="pt-4 border-t border-[#E5DDD0] space-y-3">
          <div className="grid grid-cols-1 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs text-[#57534E]">منطقه یا روستای گویشور</span>
              <select
                value={subRegion}
                onChange={(e) => setSubRegion(e.target.value)}
                className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
              >
                {subRegions.map((sr) => (
                  <option key={sr} value={sr}>
                    {sr}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#57534E]">نام گوینده (اختیاری)</span>
              <input
                type="text"
                value={speakerName}
                onChange={(e) => setSpeakerName(e.target.value)}
                maxLength={80}
                placeholder="مثلاً: استاد محمدی"
                className="w-full rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#0E6B74]"
              />
            </label>
          </div>

          {micError && <p className="text-xs text-[#A34832] leading-5">{micError}</p>}

          <div className="flex items-center gap-2">
            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A34832] text-white text-xs font-medium hover:bg-[#8B3B28] transition-colors cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>شروع ضبط (تا ۶ ثانیه)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-medium cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span className="tabular-nums">توقف ضبط ({elapsed.toFixed(1)} ثانیه)</span>
              </button>
            )}

            {previewUrl && !recording && (
              <button
                type="button"
                onClick={() => {
                  const a = new Audio(previewUrl);
                  void a.play();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] text-xs font-medium text-[#1C1917] hover:border-[#0E6B74] cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>پیش‌شنود</span>
              </button>
            )}
          </div>

          {audioData && !recording && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSave}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0E6B74] text-white text-xs font-medium hover:bg-[#0A535A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{submitting ? 'در حال ثبت...' : isAdmin ? 'انتشار فوری تلفظ' : 'ارسال برای تایید مدیر'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
