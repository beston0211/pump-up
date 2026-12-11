import json,subprocess,re
ORDER=['hook','germ','sore','fever','valves','numbers','needles','missed','stops','clinic','trial','why','people','words','respect','close']
C=json.load(open('chunks.json'))
TEMPO=1.05;GAP=0.55;TITLE=2.6;LEAD=0.5
spoken={'94%':'ninety-four percent','140':'a hundred and forty','364':'three hundred and sixty-four','15 minutes':'fifteen minutes','3 to 4':'three to four','SToPPING ARF':'Stopping A R F','ARF':'A R F','RHD':'R H D','BPG':'B P G','PCR':'P C R','8 coordinators in 15':'eight coordinators in fifteen'}
def L(s):
    for k,v in spoken.items(): s=s.replace(k,v)
    return len(s)
out=[];t=LEAD
for i,key in enumerate(ORDER):
    dst=f'audio/vo_{key}_f.wav'
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'audio/vo_{key}.mp3','-af',f'atempo={TEMPO},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.05','-ar','48000','-ac','2',dst],check=True)
    dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',dst]))
    log=subprocess.run(['ffmpeg','-i',dst,'-af','silencedetect=n=-40dB:d=0.22','-f','null','-'],capture_output=True,text=True).stderr
    ss=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)];se=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
    segs=[];cur=0
    for a,b in zip(ss,se):
        if a-cur>0.05: segs.append([cur,a])
        cur=b
    if dur-cur>0.05: segs.append([cur,dur])
    ch=C[key];speech=sum(b-a for a,b in segs);total=sum(L(c) for c in ch)
    def tmap(f):
        rem=f*speech
        for a,b in segs:
            if rem<=b-a+1e-9: return a+rem
            rem-=b-a
        return segs[-1][1]
    starts=[a for a,b in segs];ends=[b for a,b in segs];caps=[];acc=0
    for c in ch:
        s=tmap(acc/total);acc+=L(c);e=tmap(acc/total)
        ns=min(starts,key=lambda x:abs(x-s))
        if abs(ns-s)<0.45: s=ns
        ne=min(ends,key=lambda x:abs(x-e))
        if abs(ne-e)<0.45: e=ne
        caps.append({'text':c,'s':round(s,3),'e':round(e,3)})
    out.append({'key':key,'start':round(t,3),'dur':round(dur,3),'segs':segs,'caps':caps})
    t+=dur+GAP
    if i==0: t+=TITLE
total=t+2.8
json.dump({'scenes':out,'total':round(total,3),'titleStart':round(out[0]['start']+out[0]['dur']+GAP*0.6,3)},open('timing.json','w'),indent=1)
print('total',round(total,2))
for s in out: print(s['key'],round(s['start'],1),[round(s['start']+c['s'],1) for c in s['caps']])
