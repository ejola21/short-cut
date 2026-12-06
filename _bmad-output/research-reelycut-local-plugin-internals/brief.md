# Brief

Repository: /private/tmp/claude-501/-Users-root1-Documents-workspace-ejola21-short-cut/30e70ea7-4b1c-466f-9299-0365fc3245af/scratchpad/reelycut-0.2.7
Commit: 2840ecf4e566816ecc3403633e0c1cece400a126 (short: 2840ecf). Single snapshot commit; there is no history.
File budget: 15 files per question. Validation: normal.
Paths left out of every search: none (the repository holds no plans, specs or tickets). Binary assets (fonts, models, sfx, images) are data: list them, do not read them.

## Questions

1. (how) How is the tool server launched, how does it expose its tools and route each call to the code that does the work, and what external programs and Python packages does it require?
2. (how) How does cut editing work: which transcription model and library are used, what criteria detect silence and stammering, and what files does it output?
3. (how) How does a reel plan (JSON) become a finished video: what is the plan's format, what are the rendering stages, and how is ffmpeg used?
4. (how) How are subtitles, screen effects, effect sets, looks (brand) and sound effects defined, and how are they applied to the video?
5. (how) How does automatic composition work: what does compose_brief produce, how is a plan generated automatically, and how does fit_video detect face size and reframe to vertical?
6. (how) How are motion assets catalogued, and how is a motion asset rendered into a video scene, including what role Chrome/a browser plays?
7. (how) How is a card-news set produced from a template JSON to PNG images, including the overview image?
8. (how) Where does the code depend on its host environment: plugin manifest, `${CLAUDE_PLUGIN_ROOT}`, the skill file, how the server process is started, environment variables, and fixed home-folder paths such as `~/.reelycut` and `~/릴리컷`?
9. (how) What does each tool return to its caller (text, images, file paths), how are preview images (reel_check, card-news overview) delivered, and how does show_catalog open a browser page?
10. (how) How does first-time setup run: venv creation, package and model downloads, the `ready` marker, check_setup, and any branches by operating system (macOS / Windows)?
11. (how) How do long-running operations behave: does a tool call block until rendering ends, is progress reported, are there timeouts, and how is concurrent use handled (for example a `.in_use` folder)?
