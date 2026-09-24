"""Render a bounded ideal-beam comparison with locally generated Kokoro narration."""
import argparse
import io
import json
import math
from pathlib import Path
import subprocess
import urllib.request
import wave
from PIL import Image, ImageDraw, ImageFont

W,H,FPS=1280,720,24
BG='#101719'; FG='#e9eee7'; MUTED='#98aaa1'; GREEN='#a6d4bc'; AMBER='#ecb780'; LINE='#32413a'
FONT='/System/Library/Fonts/Supplemental/Arial.ttf'
BOLD='/System/Library/Fonts/Supplemental/Arial Bold.ttf'
FONTS={}
def font(n,bold=False):
    key=(n,bold)
    if key not in FONTS:FONTS[key]=ImageFont.truetype(BOLD if bold else FONT,n)
    return FONTS[key]
def label(d,xy,text,size=24,color=FG,bold=False):d.text(xy,text,font=font(size,bold),fill=color)
def wrap(d,text,max_width,size):
    lines=[];line=''
    for word in text.split():
        candidate=(line+' '+word).strip()
        if d.textlength(candidate,font=font(size))>max_width and line:lines.append(line);line=word
        else:line=candidate
    if line:lines.append(line)
    return lines
def speech(text):
    request=urllib.request.Request('http://127.0.0.1:8880/v1/audio/speech',data=json.dumps({'model':'kokoro','voice':'af_heart','input':text,'speed':.96,'response_format':'wav','stream':False}).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request,timeout=90) as response:data=response.read()
    return subprocess.check_output(['ffmpeg','-v','error','-i','pipe:0','-f','s16le','-ar','24000','-ac','1','pipe:1'],input=data)
def scene_frame(which,t,duration,s,narration):
    im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
    p=s['powerKw'];v=s['exhaustKms'];eta=s['efficiency'];thrust=2*p*1000*eta/v;flow=2*p*1000*eta/(v*1000)**2*1e6
    label(d,(54,28),'SCIENCE TERMINAL   /   YOUR EXPERIMENT',15,MUTED)
    label(d,(1120,28),f'0{which+1} / 03',15,GREEN)
    titles=['Your current engine','Faster exhaust. Fewer particles.','Same accumulated push. Less propellant.']
    label(d,(54,78),titles[which],40,FG,True)
    label(d,(54,139),f'{p:.1f} kW electrical power    ·    {eta*100:.0f}% beam efficiency    ·    idealized comparison',19,MUTED)
    d.line((54,182,1226,182),fill=LINE,width=1)
    if which==0:
        for x,title,value,color in [(64,'INPUT POWER',f'{p*1000:.0f} W',AMBER),(470,'DIRECTED BEAM',f'{p*1000*eta:.0f} W',GREEN),(880,'THRUST',f'{thrust:.1f} mN',GREEN)]:
            label(d,(x,218),title,16,MUTED)
            label(d,(x,251),value,46,color)
        for a,b in [(272,425),(692,830)]:
            d.line((a,303,b,303),fill=LINE,width=2)
            for i in range(4):
                x=a+((t*.35+i/4)%1)*(b-a)
                d.ellipse((x-3,298,x+3,308),fill=GREEN)
        label(d,(64,382),f'Exhaust speed: {v:.0f} km/s',29,FG)
        label(d,(64,431),f'Propellant flow: {flow:.2f} mg/s',29,FG)
        label(d,(690,382),f'{p*1000*(1-eta):.0f} W',35,AMBER)
        label(d,(690,428),'not in the directed beam',22,MUTED)
    elif which==1:
        # At twice the speed, one eighth of the spatial density gives one
        # quarter of the mass crossing per second (count * traversal rate).
        for row,(speed,count,push,color) in enumerate([(v,16,thrust,GREEN),(v*2,2,thrust/2,AMBER)]):
            y=267+row*153
            label(d,(64,y-32),f'{speed:.0f} km/s',30,color)
            label(d,(64,y+10),'exhaust speed',16,MUTED)
            d.rounded_rectangle((317,y-22,389,y+27),radius=8,fill='#253830',outline=color,width=2)
            for i in range(count):
                x=423+((t*(.15 if row==0 else .3)+i/count)%1)*388
                d.ellipse((x-5,y-5,x+5,y+5),fill=color)
            label(d,(900,y-26),f'{push:.1f} mN',36,color)
            label(d,(900,y+22),'calculated thrust',17,MUTED)
        label(d,(330,513),'2× speed  ·  ¼ mass flow  ·  ½ thrust',24,FG)
    else:
        progress=min(1,t/max(1,duration-2));target=100
        for row,(speed,color) in enumerate([(v,GREEN),(v*2,AMBER)]):
            y=238+row*149
            f=thrust/(2 if row else 1)/1000
            # Same simulated wall-time: slower-exhaust engine reaches the target first.
            fraction=min(1,progress*(1 if row else 2))
            label(d,(64,y),f'{speed:.0f} km/s',27,color)
            d.rounded_rectangle((290,y+2,858,y+32),radius=4,fill='#26362c')
            if fraction>0:d.rounded_rectangle((290,y+2,290+568*fraction,y+32),radius=4,fill=color)
            label(d,(900,y),f'{target*fraction:.0f} N·s',28,color)
            mass=target/(speed*1000)*1000
            label(d,(290,y+51),f'At target: {mass:.2f} g propellant  ·  {target/f/60:.1f} minutes firing',20,MUTED)
        label(d,(64,512),'Equal impulse is not necessarily equal spacecraft change in velocity.',19,MUTED)
    d.rounded_rectangle((48,576,1232,682),radius=9,fill='#203028',outline=LINE)
    lines=wrap(d,narration,1120,21)
    for i,line in enumerate(lines[:3]):label(d,(70,595+i*27),line,21,FG)
    d.line((48,701,1232,701),fill=LINE,width=2)
    d.line((48,701,48+1184*((which+t/duration)/3),701),fill=GREEN,width=3)
    return im
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--input',required=True,type=Path);parser.add_argument('--output-dir',required=True,type=Path);a=parser.parse_args()
    raw=json.loads(a.input.read_text());s=raw.get('state',raw)
    for key,lo,hi in [('powerKw',.2,5),('exhaustKms',10,60),('efficiency',.2,.8)]:
        if not isinstance(s.get(key),(int,float)) or isinstance(s[key],bool) or not math.isfinite(s[key]) or not lo<=s[key]<=hi:raise ValueError(f'Invalid {key}')
    p,v,eta=s['powerKw'],s['exhaustKms'],s['efficiency'];thrust=2*p*1000*eta/v;mass=100/(v*1000)*1000
    narrations=[
        f'At {p:.1f} kilowatts and {eta*100:.0f} percent efficiency, {p*1000*eta:.0f} watts become directed beam power. At an exhaust speed of {v:.0f} kilometres per second, this ideal model gives {thrust:.1f} milli newtons of thrust.',
        f'Now double the exhaust speed to {v*2:.0f} kilometres per second. Keep power and efficiency unchanged. Each equal mass needs four times the energy. Only a quarter as much mass can leave each second, so thrust falls to {thrust/2:.1f} milli newtons.',
        f'For the same accumulated push of one hundred newton seconds, the faster exhaust uses {mass/2:.2f} grams of propellant instead of {mass:.2f}. But it must fire twice as long. This compares total impulse, not a complete mission or identical changes in spacecraft velocity.'
    ]
    # On-screen captions use shorter technical forms so every sentence stays legible.
    captions=[f'At {p:.1f} kW and {eta*100:.0f}% efficiency, {p*1000*eta:.0f} W become directed beam power. At {v:.0f} km/s, calculated thrust is {thrust:.1f} mN.',f'Double exhaust speed with the same power and efficiency: each equal mass needs four times the energy. Mass flow falls to ¼; thrust falls to ½.',f'For 100 N·s of total impulse, faster exhaust uses {mass/2:.2f} g instead of {mass:.2f} g, and fires twice as long. This is not a full mission calculation.']
    output=a.output_dir.resolve();output.mkdir(parents=True,exist_ok=True)
    chunks=[];durations=[];rate=24000
    for narration in narrations:
        pcm=b'\0\0'*int(rate*.35)+speech(narration)+b'\0\0'*int(rate*.8)
        chunks.append(pcm);durations.append(len(pcm)/(rate*2))
    with wave.open(str(output/'narration.wav'),'wb') as audio:audio.setnchannels(1);audio.setsampwidth(2);audio.setframerate(rate);audio.writeframes(b''.join(chunks))
    starts=[0,durations[0],sum(durations[:2])];duration=sum(durations)
    scene_frame(1,durations[1]*.4,durations[1],s,captions[1]).save(output/'poster.jpg',quality=92)
    command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','pipe:0','-i',str(output/'narration.wav'),'-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',str(output/'video.mp4')]
    with subprocess.Popen(command,stdin=subprocess.PIPE) as proc:
        for frame in range(math.ceil(duration*FPS)):
            t=frame/FPS;which=2 if t>=starts[2] else 1 if t>=starts[1] else 0
            proc.stdin.write(scene_frame(which,t-starts[which],durations[which],s,captions[which]).tobytes())
        proc.stdin.close();code=proc.wait()
        if code:raise RuntimeError('Video encoding failed')
    subprocess.run(['ffmpeg','-v','error','-i',str(output/'video.mp4'),'-f','null','-'],check=True)
    meta={'title':f'{v:.0f} vs {v*2:.0f} km/s · {p:.1f} kW','duration':duration,'state':s,'narration':narrations,'captions':captions,'sceneStartSeconds':starts,'assumptions':['Fixed electrical input power','Equal assumed beam efficiency','Ideal nonrelativistic directed beam','No mission or lifetime validation'],'sources':['https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf']}
    (output/'meta.json').write_text(json.dumps(meta,indent=2))
    print(json.dumps({'ready':True,'duration':duration,'output':str(output)}))
if __name__=='__main__':main()
