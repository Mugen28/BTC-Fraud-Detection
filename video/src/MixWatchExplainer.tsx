import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { SubtitleBar } from "./components/SubtitleBar";
import { ensureFontsLoaded } from "./fonts";
import { Scene1Intro } from "./scenes/Scene1Intro";
import { Scene2BackendPipeline } from "./scenes/Scene2BackendPipeline";
import { Scene3Detectors } from "./scenes/Scene3Detectors";
import { Scene4AttributionDiscovery } from "./scenes/Scene4AttributionDiscovery";
import { Scene5DashboardOverview } from "./scenes/Scene5DashboardOverview";
import { Scene6PinDeltaAmount } from "./scenes/Scene6PinDeltaAmount";
import { Scene7TracerTimestamps } from "./scenes/Scene7TracerTimestamps";
import { Scene8Outro } from "./scenes/Scene8Outro";

interface SceneSlice {
  from: number;
  duration: number;
  Component: React.FC;
}

export const SCENE_SLICES: SceneSlice[] = [
  { from: 0, duration: 150, Component: Scene1Intro },
  { from: 150, duration: 270, Component: Scene2BackendPipeline },
  { from: 420, duration: 270, Component: Scene3Detectors },
  { from: 690, duration: 270, Component: Scene4AttributionDiscovery },
  { from: 960, duration: 270, Component: Scene5DashboardOverview },
  { from: 1230, duration: 240, Component: Scene6PinDeltaAmount },
  { from: 1470, duration: 240, Component: Scene7TracerTimestamps },
  { from: 1710, duration: 210, Component: Scene8Outro },
];

const SceneFadeWrapper: React.FC<{ duration: number; children: React.ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(frame, [duration - 10, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>
      {children}
    </AbsoluteFill>
  );
};

export const MixWatchExplainer: React.FC = () => {
  ensureFontsLoaded();

  return (
    <AbsoluteFill style={{ backgroundColor: "#F7F8FA" }}>
      {SCENE_SLICES.map(({ from, duration, Component }) => (
        <Sequence key={from} from={from} durationInFrames={duration}>
          <SceneFadeWrapper duration={duration}>
            <Component />
          </SceneFadeWrapper>
        </Sequence>
      ))}
      <SubtitleBar />
    </AbsoluteFill>
  );
};
