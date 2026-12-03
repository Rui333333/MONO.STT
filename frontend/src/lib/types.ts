export interface TimedWord {
  text: string;
  startSec: number;
  endSec: number;
  estimated?: boolean;
}

export interface Segment extends TimedWord {
  id: string;
  words?: TimedWord[];
}

export interface TranscriptRecord {
  id: string;
  title: string;
  sourceFileName: string;
  durationSec: number;
  createdAt: string;
  modelId: string;
  modelName: string;
  language: string;
  segments: Segment[];
  deletedSegments?: { index: number; segment: Segment }[];
}

export interface Settings {
  theme: 'light' | 'dark';
  modelsDir: string;
  computeDevice: 'auto' | 'cpu' | 'cuda' | 'metal';
  cpuThreads: number;
  closeAction?: 'ask' | 'tray' | 'quit';
}

export interface QueueJob {
  id: string;
  fileName: string;
  path: string;
  modelId: string;
  modelName: string;
  stage: 'queued' | 'decoding' | 'inferring' | 'cancelling' | 'cancelled' | 'interrupted' | 'error';
  progress: number;
}
