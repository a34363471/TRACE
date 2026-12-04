---
name: video-research-and-skill-library
description: Review complete user-provided videos with time-coded visual and audio evidence, produce shot maps and continuity notes, and discover or install agent Skills when requested. Use for full-video study, animation recreation, reference-video breakdowns, Skill discovery, and Skill installation. Never claim full review from metadata or sparse thumbnails.
---

# Video Research and Skill Library

Use this workflow when the user asks to study a complete video, recreate it, find a Skill, or install one. Follow project instructions and existing case notes first.

## Full-video review

1. Confirm the source file exists and is readable. Use `ffprobe` to record duration, resolution, frame rate, codecs, and audio streams. Preserve the original.
2. Review the entire timeline, not only highlights. Use a video-capable viewer when available. Otherwise extract frames densely enough to follow each action (start at 2 fps; increase around fast motion), plus scene-change frames. Build chronological contact sheets with visible timecodes.
3. Inspect every sheet. Open finer crops or adjacent frames wherever an action, prop handoff, expression, cut, or transition is unclear. Transcribe speech and align words when local tools are available. For music, note entrances, exits, tempo feel, and synchronization; do not identify a source without evidence.
4. Make a time-coded shot map. For every shot record in/out, framing/camera movement, visible characters and props, action and consequence, transition, audio, and confidence. Cover the full duration; verify scene counts from frames rather than summaries.
5. Distinguish observed facts from interpretation. When asked for close study, preserve action order, staging, rhythm, and transitions while recreating implementation in editable code. Do not claim access to original project files unless present.
6. Before changing story beats, show the storyboard and verify each critical prop's entrance, placement, physical interaction, continuity, visibility at payoff, and exit. Follow project instructions about confirmation before rendering.
7. After rendering, inspect beginning, middle, ending, transitions, and action-critical moments against the shot map. Report differences honestly.

### Full-review gate

A video is not "fully reviewed" until inspected frames/segments cover its full duration and each shot has a time range in the map. Metadata, ASR, scene detection, or an AI summary alone do not count. If the file cannot be obtained or viewed, say exactly what was inspected and what is blocked; request the source or use an available alternative.

## Skill discovery and installation

1. Search project Skills first, then reputable public registries and the author's repository. Determine whether the candidate is workflow guidance, software, or both.
2. Verify canonical source, maintainer, license, update date, supported OS/tools, dependencies, network/API use, telemetry, and install scripts. Read the full Skill and inspect executable scripts before running them.
3. Compare with existing Skills/tools; explain overlap, limitations, data flow, and fit.
4. Install only when the user asks or clearly authorizes installation. Never enter credentials, enable paid services, or run unreviewed remote code without explicit authorization.
5. Install into the requested Skill directory. Preserve personal configuration. Update lock/manifests only when used by the project and verifiable. Confirm final path, source/version, and discoverability.
6. If blocked by network or policy, state the exact blocker and safe next step; continue with local capabilities where possible.

## Handoff

For video study, deliver the time-coded shot map, key visual/audio rules, unresolved observations, and next production step. For Skill work, report source, fit, install status/path, and required user action. Keep notes concise and factual.
