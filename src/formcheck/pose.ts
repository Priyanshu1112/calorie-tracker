// T-62a: browser-only MediaPipe Pose glue. Runs entirely on the device: the WASM runtime and the model are
// self-hosted under /mediapipe/ (never a CDN). No frame, image or landmark is uploaded, exported or stored.
import type { Pt } from '../lib/formCheck';

export interface Pose {
  /** tsMs must strictly increase (live: performance.now(); upload: video.currentTime * 1000). */
  detect(source: HTMLVideoElement, tsMs: number): Pt[] | null;
  close(): void;
}

export async function createPose(): Promise<Pose> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fs = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fs, {
      baseOptions: { modelAssetPath: '/mediapipe/pose_landmarker_lite.task', delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  let lm: Awaited<ReturnType<typeof make>>;
  try {
    lm = await make('GPU');
  } catch {
    lm = await make('CPU');
  }
  return {
    detect(source, tsMs) {
      const first = lm.detectForVideo(source, tsMs).landmarks[0];
      if (first === undefined) return null;
      return first.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility }));
    },
    close() {
      lm.close();
    },
  };
}
