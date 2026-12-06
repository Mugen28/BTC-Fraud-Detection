import React from "react";
import { Composition } from "remotion";
import { MixWatchExplainer } from "./MixWatchExplainer";

export const TOTAL_DURATION_FRAMES = 1920;
export const VIDEO_FPS = 30;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MixWatchExplainer"
      component={MixWatchExplainer}
      durationInFrames={TOTAL_DURATION_FRAMES}
      fps={VIDEO_FPS}
      width={1920}
      height={1080}
    />
  );
};
