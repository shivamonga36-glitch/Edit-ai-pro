const $=id=>document.getElementById(id);
const video=$('sourceVideo'),canvas=$('previewCanvas'),ctx=canvas.getContext('2d');
let objectUrl=null,raf=0,recording=false,toastTimer;
const state={start:0,end:0,filter:'none',brightness:100,speed:1};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600)}
function time(v){if(!Number.isFinite(v))return'00:00';const m=Math.floor(v/60),s=Math.floor(v%60);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')}
function filters(){const map={none:'none',cinematic:'contrast(1.22) saturate(.82) brightness(.92)',anime:'contrast(1.35) saturate(1.65)',mono:'grayscale(1) contrast(1.15)',warm:'sepia(.28) saturate(1.2) contrast(1.08)',dream:'saturate(1.3) brightness(1.12)'};return map[state.filter]+' brightness('+state.brightness+'%)'}
function draw(){if(video.readyState>=2){const w=canvas.width,h=canvas.height,ratio=Math.min(w/video.videoWidth,h/video.videoHeight),dw=video.videoWidth*ratio,dh=video.videoHeight*ratio;ctx.clearRect(0,0,w,h);ctx.fillStyle='#05060a';ctx.fillRect(0,0,w,h);ctx.filter=filters();ctx.drawImage(video,(w-dw)/2,(h-dh)/2,dw,dh);ctx.filter='none';$('currentTime').textContent=time(video.currentTime);$('seekBar').value=video.duration?video.currentTime/video.duration*100:0;}raf=requestAnimationFrame(draw)}
function setupVideo(file){if(!file||!file.type.startsWith('video/'))return toast('Please choose a supported video file.');if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);video.src=objectUrl;video.load();$('fileMeta').textContent=file.name.length>24?file.name.slice(0,21)+'…':file.name;$('dropzone').classList.add('hidden');$('editor').classList.remove('hidden');video.onloadedmetadata=()=>{state.start=0;state.end=video.duration;$('duration').textContent=time(video.duration);$('endRange').max=video.duration;$('endRange').value=video.duration;$('startRange').max=video.duration;$('startRange').value=0;labels();canvas.width=Math.min(1280,video.videoWidth||720);canvas.height=Math.round(canvas.width*(video.videoHeight/video.videoWidth||.5625));video.currentTime=0;cancelAnimationFrame(raf);draw();toast('Video ready — choose your look and trim.');};video.onerror=()=>toast('This video format is not supported by your browser.');}
function labels(){$('startLabel').textContent=state.start.toFixed(1)+'s';$('endLabel').textContent=state.end.toFixed(1)+'s';$('brightnessLabel').textContent=state.brightness+'%'}
$('videoInput').addEventListener('change',e=>setupVideo(e.target.files[0]));
$('dropzone').addEventListener('dragover',e=>{e.preventDefault();$('dropzone').style.borderColor='#6de4db'});
$('dropzone').addEventListener('drop',e=>{e.preventDefault();setupVideo(e.dataTransfer.files[0])});
$('playBtn').onclick=()=>togglePlay();$('playPause').onclick=()=>togglePlay();
function togglePlay(){if(!video.src)return;if(video.paused){if(video.currentTime<state.start||video.currentTime>=state.end)video.currentTime=state.start;video.playbackRate=state.speed;video.play();$('playPause').textContent='Ⅱ Pause';$('playBtn').hidden=true;}else{video.pause();$('playPause').textContent='▶ Play';$('playBtn').hidden=false}}
video.addEventListener('timeupdate',()=>{if(video.currentTime>=state.end&& !video.paused){video.pause();video.currentTime=state.start;$('playPause').textContent='▶ Play';$('playBtn').hidden=false}});
$('seekBar').oninput=e=>{if(video.duration)video.currentTime=video.duration*Number(e.target.value)/100};
$('startRange').oninput=e=>{state.start=Math.min(Number(e.target.value),state.end-.1);if(state.start<0)state.start=0;labels()};
$('endRange').oninput=e=>{state.end=Math.max(Number(e.target.value),state.start+.1);labels()};
$('speedSelect').onchange=e=>{state.speed=Number(e.target.value);video.playbackRate=state.speed};
$('filterSelect').onchange=e=>{state.filter=e.target.value};
$('brightnessRange').oninput=e=>{state.brightness=Number(e.target.value);labels()};
$('resetBtn').onclick=()=>{state.start=0;state.end=video.duration;state.speed=1;state.filter='none';state.brightness=100;$('startRange').value=0;$('endRange').value=video.duration;$('speedSelect').value='1';$('filterSelect').value='none';$('brightnessRange').value=100;video.playbackRate=1;labels();toast('Edits reset.')};
$('newVideoBtn').onclick=()=>$('videoInput').click();
async function exportVideo(){if(!video.src)return toast('Upload a video first.');if(!canvas.captureStream||!window.MediaRecorder)return toast('Video export is not supported in this browser. Try Chrome on Android.');if(state.end<=state.start)return toast('Set a valid trim range.');video.pause();recording=true;$('exportBtn').disabled=true;$('exportBtn').textContent='Rendering…';$('exportProgress').classList.remove('hidden');$('progressFill').style.width='0%';$('progressText').textContent='Preparing video render…';
const oldTime=video.currentTime,oldRate=video.playbackRate;const stream=canvas.captureStream(30);let audioStream=null;try{if(video.captureStream)audioStream=video.captureStream();else if(video.mozCaptureStream)audioStream=video.mozCaptureStream()}catch(e){}
if(audioStream)audioStream.getAudioTracks().forEach(t=>stream.addTrack(t));
const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x))||'';
let recorder;try{recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined)}catch(e){cleanup();return toast('Could not start export on this device.')}
const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>{cleanup();toast('Export failed. Try a shorter clip.')};
recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='edit-ai-pro-export.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);cleanup();toast('Export complete! Check your Downloads folder.')};
function cleanup(){recording=false;stream.getTracks().forEach(t=>t.stop());if(audioStream)audioStream.getTracks().forEach(t=>t.stop());video.pause();video.playbackRate=oldRate;video.currentTime=Math.min(oldTime,video.duration||oldTime);$('exportBtn').disabled=false;$('exportBtn').textContent='Export video ↗';$('progressText').textContent='Export finished';}
video.currentTime=state.start;video.playbackRate=state.speed;
video.onseeked=async()=>{video.onseeked=null;try{await video.play();recorder.start(250);const duration=(state.end-state.start)/state.speed;const start=performance.now();const tick=()=>{if(!recording)return;const p=Math.min(100,((performance.now()-start)/1000)/duration*100);$('progressFill').style.width=p+'%';$('progressText').textContent='Rendering '+Math.round(p)+'%';if(video.currentTime>=state.end||p>=100){video.pause();if(recorder.state!=='inactive')recorder.stop();return}requestAnimationFrame(tick)};tick()}catch(e){cleanup();toast('Could not play this clip for export.')}};video.currentTime=state.start;
}
$('exportBtn').onclick=exportVideo;
const replies=[
[/cinematic|movie|film/i,'For a cinematic feel: choose **Cinematic** under Visual style, lower brightness slightly (around 90–95%), and trim to your strongest moment. Export when the preview looks right.'],
[/anime|jjk|jujutsu|manga/i,'For an anime edit: try **Anime Pop**, keep the clip short, and use **2× Velocity** only on the action moment. For beat-sync and transitions, this version still needs a manual timeline tool.'],
[/velocity|slow|speed|beat/i,'For a velocity edit: split your source into short clips in a future timeline version. Right now, use the speed selector to set 0.5× for a slow section or 1.5×–2× for a fast section, then export.'],
[/reel|instagram|short/i,'For a reel: use a vertical source (9:16), keep the best moment, and choose a visual style. This first version preserves the source frame shape; a crop/ratio tool is on the roadmap.'],
[/export|download|save/i,'Tap **Export video**. The app renders your selected trim, playback speed and visual filter into a WebM file. On Android, check Downloads.'],
[/hello|hi|hey|namaste/i,'Hey creator! Tell me what style you want — cinematic, anime, velocity or reels — and I’ll suggest settings.']
];
function answer(q){const match=replies.find(([re])=>re.test(q));if(match)return match[1];return 'I can help with cinematic looks, anime edits, velocity and reels. Tell me the style you want, or upload a clip and try the controls. I’m running locally in this version, so I don’t have the full cloud-level reasoning of ChatGPT yet.'}
function send(q,who='user'){const el=document.createElement('div');el.className='chat-bubble '+who;el.textContent=q;$('chatMessages').appendChild(el);$('chatMessages').scrollTop=$('chatMessages').scrollHeight}
$('chatForm').onsubmit=e=>{e.preventDefault();const q=$('chatInput').value.trim();if(!q)return;send(q);$('chatInput').value='';setTimeout(()=>send(answer(q),'bot'),250)};
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{const q=b.dataset.prompt;send(q);setTimeout(()=>send(answer(q),'bot'),200)});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
let deferredPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('installBtn').hidden=false});$('installBtn').onclick=async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('installBtn').hidden=true};
