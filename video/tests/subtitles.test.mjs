import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const VIDEO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(VIDEO_DIR, "src");

function collectTsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(full);
    }
  }
  return results;
}

test("subtitle cues are non-overlapping, bounded, and contain Persian RTL text", () => {
  const subtitlesSrc = fs.readFileSync(path.join(SRC_DIR, "subtitles.ts"), "utf8");
  const rootSrc = fs.readFileSync(path.join(SRC_DIR, "Root.tsx"), "utf8");

  const durationMatch = rootSrc.match(/TOTAL_DURATION_FRAMES\s*=\s*(\d+)/);
  assert.ok(durationMatch, "TOTAL_DURATION_FRAMES must be defined in Root.tsx");
  const totalFrames = Number(durationMatch[1]);

  const cueRegex =
    /\{\s*startFrame:\s*(\d+),\s*endFrame:\s*(\d+),\s*sectionTag:\s*"([^"]+)",\s*text:\s*"([^"]+)",?\s*\}/g;
  const cues = [];
  for (const m of subtitlesSrc.matchAll(cueRegex)) {
    cues.push({
      startFrame: Number(m[1]),
      endFrame: Number(m[2]),
      sectionTag: m[3],
      text: m[4],
    });
  }

  assert.ok(cues.length >= 10, `Expected at least 10 subtitle cues, got ${cues.length}`);

  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    assert.ok(c.startFrame >= 0, `Cue ${i} startFrame must be >= 0`);
    assert.ok(c.startFrame < c.endFrame, `Cue ${i} startFrame must be < endFrame`);
    assert.ok(c.endFrame <= totalFrames, `Cue ${i} exceeds totalFrames (${totalFrames})`);
    assert.match(c.text, /[\u0600-\u06FF]/, `Cue ${i} text must contain Persian script`);
    assert.ok(c.sectionTag.length > 0, `Cue ${i} sectionTag must be non-empty`);
    if (i > 0) {
      assert.ok(
        cues[i - 1].endFrame < c.startFrame,
        `Cue ${i} overlaps previous cue (${cues[i - 1].endFrame} >= ${c.startFrame})`,
      );
    }
  }
});

test("scene slices span total duration with zero gaps or overlaps", () => {
  const rootSrc = fs.readFileSync(path.join(SRC_DIR, "Root.tsx"), "utf8");
  const explainerSrc = fs.readFileSync(path.join(SRC_DIR, "MixWatchExplainer.tsx"), "utf8");

  const totalFrames = Number(rootSrc.match(/TOTAL_DURATION_FRAMES\s*=\s*(\d+)/)[1]);
  const sliceRegex = /\{\s*from:\s*(\d+),\s*duration:\s*(\d+),\s*Component:/g;
  const slices = [...explainerSrc.matchAll(sliceRegex)].map((m) => ({
    from: Number(m[1]),
    duration: Number(m[2]),
  }));

  assert.equal(slices.length, 8, "Expected 8 scenes in SCENE_SLICES");
  let cursor = 0;
  for (const slice of slices) {
    assert.equal(slice.from, cursor, `Expected scene at frame ${cursor}, found ${slice.from}`);
    cursor += slice.duration;
  }
  assert.equal(cursor, totalFrames, "Scene durations must sum to TOTAL_DURATION_FRAMES");
});

test("no emoji characters exist anywhere in video/src", () => {
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of collectTsFiles(SRC_DIR)) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(
      emojiRegex.test(content),
      false,
      `Found prohibited emoji character in ${path.relative(VIDEO_DIR, file)}`,
    );
  }
});
