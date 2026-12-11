import json,subprocess,re
S=json.load(open('short_script.json'))
TEMPO=1.07;GAP=0.35;LEAD=0.3
EXTRA={'fever':1.3,'trial':0.6}  # breathing room after key-term cards
spoken={'94%':'ninety-four percent','15 minutes':'fifteen minutes','SToPPING ARF':'Stopping A R F','PCR':'P C R'}
def L(s):
    for k,v in spoken.items(): s=s.replace(k,v)
    return len(s)+1
def chunks_words(text):
    words=text.split();out=[];cur=[]
    for w in words:
        cur.append(w)
        if len(cur)>=3 or re.search(r'[.,?]$',w) or (len(cur)>=2 and len(' '.join(cur))>14):
            out.append(' '.join(cur));cur=[]
    if cur: out.append(' '.join(cur))
    return out
out=[];t=LEAD
for i,(key,text) in enumerate(S):
    dst=f'audio/s_{key}_f.wav'
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'audio/s_{key}.mp3','-af',f'atempo={TEMPO},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.05','-ar','48000','-ac','2',dst],check=True)
    dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',dst]))
    log=subprocess.run(['ffmpeg','-i',dst,'-af','silencedetect=n=-40dB:d=0.18','-f','null','-'],capture_output=True,text=True).stderr
    ss=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)];se=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
    segs=[];cur=0
    for a,b in zip(ss,se):
        if a-cur>0.05: segs.append([cur,a])
        cur=b
    if dur-cur>0.05: segs.append([cur,dur])
    speech=sum(b-a for a,b in segs)
    def align(ch):
        total=sum(L(c) for c in ch);acc=0;res=[]
        def tmap(f):
            rem=f*speech
            for a,b in segs:
                if rem<=b-a+1e-9: return a+rem
                rem-=b-a
            return segs[-1][1]
        starts=[a for a,b in segs]
        for c in ch:
            s=tmap(acc/total);acc+=L(c)
            ns=min(starts,key=lambda x:abs(x-s))
            if abs(ns-s)<0.3: s=ns
            res.append({'text':c,'s':round(s,3)})
        return res
    sents=[x.strip() for x in re.split(r'(?<=[.?])\s+',text) if x.strip()]
    out.append({'key':key,'start':round(t,3),'dur':round(dur,3),'sent':align(sents),'words':align(chunks_words(text))})
    t+=dur+GAP+EXTRA.get(key,0)
total=t+2.4
json.dump({'scenes':out,'total':round(total,3)},open('short_timing.json','w'),indent=1)
print('total',round(total,2))
for s in out: print(s['key'],s['start'],[round(s['start']+c['s'],1) for c in s['sent']])
