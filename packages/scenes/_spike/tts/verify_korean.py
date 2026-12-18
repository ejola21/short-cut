import sys, torch
from transformers import AutoProcessor, AutoModelForSpeechSeq2Seq
mid="CohereLabs/cohere-transcribe-2.0"
proc=AutoProcessor.from_pretrained(mid, trust_remote_code=True)
model=AutoModelForSpeechSeq2Seq.from_pretrained(mid, trust_remote_code=True, dtype=torch.float16).to("mps")
for f in sys.argv[1:]:
    msgs=[{"role":"user","content":[{"type":"audio","path":f},{"type":"text","transcript_mode":"verbatim"}]}]
    inp=proc.apply_chat_template(msgs, tokenize=True, return_dict=True, return_tensors="pt").to("mps")
    inp={k:(v.half() if hasattr(v,'dtype') and v.dtype==torch.float32 else v) for k,v in inp.items()}
    out=model.generate(**inp, max_new_tokens=128)
    seq = out.sequences if hasattr(out,'sequences') else out
    print(f.split('/')[-1], '=>', proc.batch_decode(seq, skip_special_tokens=False)[0][-220:])
