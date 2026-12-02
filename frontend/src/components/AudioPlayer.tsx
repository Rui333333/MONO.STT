import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { formatDuration } from '../lib/formatting.js';

interface AudioPlayerProps {
  waveform: number[];
  durationSec: number;
  audioUrl?: string;
  currentTime: number;
  playbackRate: number;
  adjacentSentenceTime?(time: number, direction: -1 | 1): number | undefined;
  onSeek(time: number): void;
  onTimeUpdate?(time: number): void;
  onPlayingChange(playing: boolean): void;
  onAudioError(error?: unknown): void;
  onAudioProbe(): void;
  audioMissing: boolean;
}

export function AudioPlayer({
  waveform, durationSec, audioUrl, currentTime, playbackRate, adjacentSentenceTime, onSeek, onTimeUpdate,
  onPlayingChange, onAudioError, onAudioProbe, audioMissing,
}: AudioPlayerProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loadedDuration, setLoadedDuration] = useState(durationSec);
  const duration = Math.max(loadedDuration || durationSec || 1, 1);
  const progress = Math.max(0, Math.min(1, currentTime / duration));

  useEffect(() => {
    setLoadedDuration(durationSec);
    setPlaying(false);
  }, [audioUrl, durationSec]);

  useEffect(() => {
    const player = audio.current;
    if (player) {
      player.defaultPlaybackRate = playbackRate;
      player.playbackRate = playbackRate;
    }
  }, [audioUrl, playbackRate]);

  useEffect(() => {
    const player = audio.current;
    if (player && audioUrl && Math.abs(player.currentTime - currentTime) > 0.6) {
      player.currentTime = Math.min(currentTime, duration);
    }
  }, [currentTime, audioUrl, duration]);

  function togglePlayback() {
    if (audioMissing) {
      onAudioError();
      return;
    }
    const player = audio.current;
    if (!player || !audioUrl) return;
    if (!player.paused) {
      player.pause();
      setPlaying(false);
      return;
    }
    player.play().then(() => setPlaying(true)).catch((error: unknown) => {
      setPlaying(false);
      onAudioError(error);
    });
  }

  function seek(time: number) {
    const position = Math.max(0, Math.min(time, duration));
    if (audio.current && audioUrl) audio.current.currentTime = position;
    onSeek(position);
  }

  const handlePlaybackKey = useEffectEvent((event: KeyboardEvent) => {
    const player = audio.current;
    const target = event.target instanceof Element ? event.target : null;
    if (!player || audioMissing || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="menu"]') ||
        document.querySelector('dialog[open], [aria-modal="true"], .reading-export-panel')) return;

    switch (event.key) {
      case ' ':
        if (
          target?.closest('button, [role="button"], a[href]') &&
          !target.closest('.reading-word, .reading-timestamp')
        ) return;
        event.preventDefault();
        if (!event.repeat) togglePlayback();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        event.preventDefault();
        seek(player.currentTime + (event.key === 'ArrowLeft' ? -5 : 5));
        break;
      case 'ArrowUp':
      case 'ArrowDown': {
        if (!adjacentSentenceTime) return;
        event.preventDefault();
        const position = adjacentSentenceTime(player.currentTime, event.key === 'ArrowUp' ? -1 : 1);
        if (position !== undefined) seek(position);
        break;
      }
    }
  });

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => handlePlaybackKey(event);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  function seekWaveform(index: number) {
    const ratio = (index + 0.5) / Math.max(waveform.length, 1);
    seek(Number((ratio * duration).toFixed(1)));
  }

  function updatePlaying(next: boolean) {
    setPlaying(next);
    onPlayingChange(next);
  }

  const playbackColor = audioUrl && !audioMissing
    ? 'bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-[var(--dark-control)] dark:text-[#111317] dark:hover:bg-[var(--dark-control-hover)]'
    : 'border border-neutral-300 dark:border-neutral-700 text-neutral-500 dark:text-[var(--dark-text-muted)]';

  return (
    <div className="h-14 px-5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-950 flex items-center gap-4 shrink-0">
      {audioUrl && (
        <audio
          ref={audio}
          src={audioUrl}
          preload="metadata"
          onError={onAudioProbe}
          onLoadedMetadata={(event) => {
            const length = event.currentTarget.duration;
            if (Number.isFinite(length) && length > 0) setLoadedDuration(length);
          }}
          onTimeUpdate={(event) => onTimeUpdate?.(event.currentTarget.currentTime)}
          onPlay={() => updatePlaying(true)}
          onPause={() => updatePlaying(false)}
          onEnded={() => updatePlaying(false)}
        />
      )}
      <button
        type="button"
        onClick={togglePlayback}
        disabled={!audioUrl}
        aria-keyshortcuts="Space"
        title={audioUrl ? (playing ? '暂停（空格）' : '播放（空格）') : '示例记录未绑定本地音频文件，点击波形可定位段落'}
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-neutral-100 ${playbackColor} ${audioUrl ? '' : 'cursor-not-allowed'}`}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : (
          audioUrl ? <Play className="w-3.5 h-3.5 ml-0.5" /> : <Volume2 className="w-3.5 h-3.5" />
        )}
      </button>
      <span className="font-mono text-[11.5px] tabular-nums text-neutral-500 dark:text-[var(--dark-text-secondary)] w-10 text-right shrink-0">
        {formatDuration(currentTime)}
      </span>
      <div
        role="slider"
        aria-label="音频波形进度"
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        title="← / → 快退或快进 5 秒，↑ / ↓ 跳到上一句或下一句"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        className="flex-1 flex items-center gap-[2px] h-7 cursor-pointer select-none min-w-0"
      >
        {waveform.map((level, index) => {
          const ratio = index / Math.max(waveform.length, 1);
          const height = `${Math.max(18, Math.round(level * 100))}%`;
          const color = ratio <= progress
            ? 'bg-neutral-950 dark:bg-[var(--dark-text)]'
            : 'bg-neutral-300 dark:bg-neutral-700 group-hover:bg-neutral-500 dark:group-hover:bg-neutral-500';
          return (
            <button key={index} type="button" tabIndex={-1} onClick={() => seekWaveform(index)}
              aria-label={`跳转至 ${formatDuration(ratio * duration)}`}
              className="flex-1 h-full flex items-center justify-center group">
              <span style={{ height }} className={`w-full max-w-[2.5px] rounded-full transition-colors duration-100 ${color}`} />
            </button>
          );
        })}
      </div>
      <span className="font-mono text-[11.5px] tabular-nums text-neutral-400 dark:text-[var(--dark-text-muted)] w-10 shrink-0">
        {formatDuration(duration)}
      </span>
    </div>
  );
}
