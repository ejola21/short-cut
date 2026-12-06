# Analyzer digest — Q2 cut editing @ 2840ecf

Entry points
- cut_edit(video, dry=True) runs scripts/cut_edit.py <abs video> [--dry], timeout 3600 s. scripts/mcp_server.py:151-155 (cut_edit) @ 2840ecf
- transcript(video) reads <stem>_cut.json, returns sentences + word times; if missing says run cut_edit(dry=False). scripts/mcp_server.py:158-166 (transcript) @ 2840ecf
- Skill asks whether to cut; yes → cut_edit(video, dry=False); keep → transcript only. skills/reelycut/SKILL.md:82,107 @ 2840ecf

Transcription (LOAD-BEARING)
- faster_whisper WhisperModel(model_name, device="cpu", compute_type="int8"), --model default "medium". scripts/cut_edit.py:27-32 (transcribe), :183 (main) @ 2840ecf
- ffmpeg decodes to mono 16 kHz float32 PCM. scripts/cut_edit.py:33-34 (transcribe) @ 2840ecf
- VAD split get_speech_timestamps: min_silence_duration_ms=250, speech_pad_ms=120, min_speech_duration_ms=150, max_speech_duration_s=12. scripts/cut_edit.py:35 (transcribe) @ 2840ecf
- Per chunk: language="ko", word_timestamps=True, vad_filter=False, beam_size=5, condition_on_previous_text=False. scripts/cut_edit.py:39 (transcribe) @ 2840ecf
- Docstring: single-pass transcription merges repeated sentences and hides retakes. scripts/cut_edit.py:28 (transcribe) @ 2840ecf
- Word {s,e,t,p} with chunk offset. scripts/cut_edit.py:41 (transcribe) @ 2840ecf
- Cached <stem>_transcript.json reused; --transcript overrides. scripts/cut_edit.py:191-196 (main) @ 2840ecf

Criteria (LOAD-BEARING) — plan_cuts scripts/cut_edit.py:47-111 @ 2840ecf; defaults sil_gap=0.7, sil_keep=0.22, sim=0.55, prefix=6; CLI --sil default 0.6 (scripts/cut_edit.py:186,198 (main))
- RETAKE_MARK sentence cut whole (다시, 다시 할게요, 아 잠깐, 잠깐만, 아니, 컷, 오케이, 자, 네 + optional punctuation). scripts/cut_edit.py:20,53-54
- Retake scan: normalized ≥4 chars, next 13 sentences (≤14 ahead) :55-57; skip if >75 s later or <4 chars :59; SequenceMatcher ≥0.55 when gap <8 s, ≥0.6 otherwise :60-61; or first 6 chars equal & gap <8 s, or first 8 chars equal :61; cut from first attempt start to last match start :62-63
- Abandoned starts: ≤2.5 s, next within 6 s, shorter than next, equals head / ratio ≥0.75 / common prefix ≥3 chars covering ≥60% of ≤8-char fragment. :65-71
- In-sentence rewind: ≥2 consecutive words repeated within 2–6 word window, earlier copy cut. :72-78
- Staff chatter endings (줄까, 그치, 해줘봐, 할게요, 갈게요, 이상한데, 어떡하지, 괜찮아요) cut whole. :79-82
- Leading words {다시, 할게요, 갈게요, 아, 자, 음} cut if other words follow. :83-88
- Stammer: FILLERS (어, 음, 아, 그, 저, 에, 으, 어어, 음음, 아아, 그그, 뭐, 뭐지, 약간) and <0.6 s. :19,94-99
- Dragged first syllable: 1-char first word >0.5 s → cut start+0.22 to end-0.04. :89-93
- Word-gap silence > sil_gap → cut gap minus sil_keep each side (words whose midpoint not already cut). :100-107
- Lead silence first word after 0.5 s → cut 0..start-0.3; tail cut from last end+0.6. :108-109
- Audio silence: ffmpeg silencedetect=noise=-32dB:d=<min_len>, min_len=--pause default 0.35. :114-118,200; minus word spans :199,202-208; trim --pause-keep 0.06 each side, cut if >0.08 s remains :209-210
- keep_intervals: ignore cuts ≤0.02 s, merge <0.01 s apart, drop keeps <0.25 s; head=0.15/tail=0.2 params unused. scripts/cut_edit.py:121-134 @ 2840ecf

Outputs (LOAD-BEARING)
- --dry prints cut list + durations, writes no video. scripts/cut_edit.py:214-216 (main)
- <stem>_transcript.json, <stem>_transcript.srt next to input. :195-196
- Non-dry: <stem>_cut.mp4 via render (select/aselect, libx264 crf 18 preset fast, AAC 192k, +faststart) scripts/cut_edit.py:165-169 (render); <stem>_cut.json {source, keeps, cuts[{s,e,why}], duration, segments remapped by remap — cut words dropped or snapped, <0.03 s dropped} scripts/cut_edit.py:137-162 (remap), :217-222; <stem>_cut.srt

Downstream
- fx_captions reads e.o['segments'] (_cut.json path, dict or list). scripts/rx_effects2.py:1175-1186 (fx_captions)
- caption_chunks splits at >11 chars, gap >0.3 s, or prior word ending .?!, scripts/rx_effects2.py:1153-1169 (caption_chunks)
- COMPOSE_RULES: captions segments = absolute _cut.json path. scripts/mcp_server.py:169-170 (COMPOSE_RULES)

Not found / not read: rest of fx_captions; _run/PY; faster-whisper pin; model download handling (print at cut_edit.py:195 says model downloads on first use). 6 of 15 files used.
