// Tutor de inglés en el navegador. Adaptado de la app Android de TutorIA Conversacional (AGPL-3.0).
{
const URL_IA='https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',MODELO='Qwen3.8-27B';
const MAX=1000; // caracteres por petición
const NIVELES={
A1:['Principiante','Use only very common words and the present tense. Maximum 12 words in total.',.85],
A2:['Básico','Use simple words and short sentences. Maximum 20 words in total.',.9],
B1:['Intermedio','Use everyday language. Maximum 30 words in total.',1],
B2:['Intermedio alto','Use natural language with some idioms. Maximum 40 words in total.',1],
C1:['Avanzado','Use rich, natural language. Maximum 50 words in total.',1.05],
C2:['Maestría','Speak as you would to a native speaker. Maximum 60 words in total.',1.05]};
const SITUACIONES=[
['Charla casual','you are a new friend having an everyday casual conversation','Hi! Nice to meet you. How are you today?','👋'],
['Restaurante','you are the waiter and the student is the customer at a restaurant','Hello! Welcome to our restaurant. What would you like to drink?','🍔'],
['Viajes','you are a local person helping the student, who is a tourist, with directions, transport and hotels','Hi! You look like a visitor. Where do you want to go?','🧭'],
['Entrevista de trabajo','you are the interviewer and the student is the candidate in a job interview','Good morning! Thank you for coming. Can you tell me about yourself?','💼'],
['De compras','you are the shop assistant and the student is the customer in a clothes store','Hello! Welcome to our store. What are you looking for today?','👕'],
['En el médico','you are the doctor and the student is the patient','Hello, please sit down. What seems to be the problem today?','🩺'],
['En el aeropuerto','you work at the airport check-in desk and the student is a passenger','Good morning! Where are you flying today?','🛫'],
['Reunión de trabajo','you are a coworker in a team meeting with the student',"Hi! Let's start the meeting. What did you work on this week?",'📊'],
['Cine y música','you are a friend who loves talking about movies, series and music','Hey! I want to watch something tonight. What movie do you recommend?','🍿']];
const $=id=>document.getElementById(id);
const chat=$('chat'),est=$('est'),mic=$('mic'),txt=$('txt'),voz=$('voz'),inicio=$('inicio');
const TOCA='Toca el micrófono para hablar';
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const MIC=svg('M12,14a3,3 0,0 0,3 -3V5a3,3 0,0 0,-6 0v6a3,3 0,0 0,3 3zM17,11a5,5 0,0 1,-10 0H5a7,7 0,0 0,6 6.9V21h2v-3.1A7,7 0,0 0,19 11z'),
 ENVIAR=svg('M4,12l1.41,1.41L11,7.83V20h2V7.83l5.58,5.59L20,12l-8,-8z'),ALTO=svg('M7,7h10v10H7z'),OIR=svg('M8,5v14l11,-7z');
let nivel='A2',situacion=0;
try{const n=localStorage.getItem('nivel');if(NIVELES[n])nivel=n}catch{}
let historial=[],control=null,ocupado=false,parar=null;

const estado=t=>est.textContent=t;
const nodo=(tag,clase,texto,lang)=>{const e=document.createElement(tag);if(clase)e.className=clase;if(texto)e.textContent=texto;if(lang)e.lang=lang;return e};
const poner=e=>{chat.append(e);chat.scrollTop=chat.scrollHeight;return e};
const ocupar=v=>{ocupado=v;mic.disabled=v};
const pintarBoton=()=>{const [i,n]=parar?[ALTO,'Terminar de hablar']:txt.value.trim()?[ENVIAR,'Enviar']:[MIC,'Hablar'];mic.innerHTML=i;mic.setAttribute('aria-label',n);mic.classList.toggle('on',!!parar)};

// --- voz del tutor
const sint=window.speechSynthesis;
const decir=t=>{if(!sint)return;sint.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=NIVELES[nivel][2];
 const v=sint.getVoices().filter(x=>/^en[-_]/i.test(x.lang));u.voice=v.find(x=>/en[-_]US/i.test(x.lang))||v[0]||null;sint.speak(u)};
// Safari solo habla después de un toque: se activa la voz con una frase vacía.
let activada=false;const activar=()=>{if(!activada&&sint){activada=true;sint.speak(new SpeechSynthesisUtterance(''))}};
const tutorDice=(t,hablar)=>{const e=nodo('button','t');e.type='button';e.innerHTML=OIR;e.setAttribute('aria-label','Escuchar: '+t);e.append(nodo('span','',t,'en'));e.onclick=()=>decir(t);poner(e);if(hablar&&voz.checked)decir(t)};

// --- lectura de la respuesta del modelo
const campo=(s,n)=>{const l=s.split('\n').map(x=>x.replace(/\*/g,'').trim()).find(x=>x.toUpperCase().startsWith(n+':'));
 return l?l.slice(n.length+1).trim().replace(/^"([^"]*)"$/,'$1'):''};
const palabras=s=>s.toLowerCase().replace(/’/g,"'").split(/[^\p{L}\p{N}']+/u).filter(Boolean);
const creible=(a,b)=>{a=palabras(a);b=palabras(b);
 if(a.length<2||!b.length||b.join()==='ok'||a.join('')===b.join(''))return false;
 if(b.length>a.length*2+3||b.length*2+3<a.length)return false;
 return a.length<3||a.some(x=>b.includes(x))};

const dormir=(ms,senal)=>new Promise((ok,no)=>{const t=setTimeout(ok,ms);senal.addEventListener('abort',()=>{clearTimeout(t);no(new DOMException('','AbortError'))},{once:true})});
async function pedir(mensajes,senal){
 let total=0;
 for(;;){
  let r;
  try{r=await fetch(URL_IA,{method:'POST',signal:senal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model:MODELO,reasoning_effort:'none',temperature:.5,max_tokens:400,messages:mensajes})})}
  catch(e){if(e.name==='AbortError')throw e;throw Error('No hay conexión con el tutor. Revisa tu internet e inténtalo otra vez.')}
  if(r.ok){const j=await r.json();return j.choices?.[0]?.message?.content||''}
  if(r.status!==429)throw Error(`El tutor no está disponible ahora (código ${r.status}).`);
  const pausa=(parseInt(r.headers.get('Retry-After'))||20)+1;
  if(total+pausa>65)throw Error('El tutor está ocupado. Espera un minuto e inténtalo otra vez.');
  for(let i=pausa;i>0;i--){estado(`Un momento, sigo en ${i} s…`);await dormir(1000,senal)}
  total+=pausa;estado('Pensando…');
 }}

async function enviar(texto){
 texto=texto.trim();if(!texto||ocupado)return;
 const [,papel,apertura]=SITUACIONES[situacion];
 const inst=`English partner for a Spanish-speaking student. Role-play: ${papel}. ${NIVELES[nivel][1]} No emojis.
Always answer with these lines:
REPLY: <in English, react and end with ONE short question>
FIX: <student's last message with its grammar and vocabulary corrected, or OK if it was right. It is speech: ignore punctuation and capitals>
TYPE: <tense, agreement, article, preposition, pronoun, order, vocabulary or other>
WHY: <short reason in Spanish>`;
 let libre=MAX-inst.length-texto.length;
 if(libre<0){txt.value=texto;estado('Eso fue muy largo. Dilo en partes más cortas.');return}
 const previos=[{role:'assistant',content:apertura},...historial],recientes=[];
 for(let i=previos.length-1;i>=0&&(libre-=previos[i].content.length)>=0;i--)recientes.unshift(previos[i]);
 const c=control=new AbortController();
 ocupar(true);sint?.cancel();txt.value='';pintarBoton();estado('Pensando…');
 const mio=poner(nodo('div','y',texto,'en')),espera=poner(nodo('div','t puntos'));
 try{
  const s=await pedir([{role:'system',content:inst},...recientes,{role:'user',content:texto}],c.signal);
  const resp=(campo(s,'REPLY')||s.split(/^\s*\**(?:FIX|TYPE|WHY):/m)[0]).replace(/[*_#`]/g,'').trim();
  if(!resp)throw Error('El tutor respondió algo que no entendí. Inténtalo otra vez.');
  espera.remove();historial.push({role:'user',content:texto},{role:'assistant',content:resp});
  const fix=campo(s,'FIX');
  if(creible(texto,fix)){const f=nodo('div','fix');f.append(nodo('del','',texto,'en'),nodo('ins','',fix,'en'));const w=campo(s,'WHY');if(w)f.append(nodo('span','',w));poner(f)}else if(palabras(texto).length>1&&fix)poner(nodo('div','bien','✓ Bien dicho'));
  tutorDice(resp,true);estado(TOCA);
 }catch(e){if(e.name==='AbortError')return;mio.remove();espera.remove();txt.value=texto;pintarBoton();estado(e.message)}
 finally{if(control===c)ocupar(false)}
}

// --- micrófono
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let local=!SR||!!navigator.brave,modelo=null,sesion=0;
const reposo=()=>{parar=null;pintarBoton()};
function escuchar(){
 const r=new SR(),mia=sesion;let final='',fallo='';
 r.lang='en-US';r.interimResults=true;
 r.onresult=e=>{final=[...e.results].map(x=>x[0].transcript).join(' ');if(mia===sesion)txt.value=final.slice(0,220)};
 r.onerror=e=>fallo=e.error;
 r.onend=()=>{if(mia!==sesion)return;reposo();
  if(fallo==='network'||fallo==='service-not-allowed'||fallo==='language-not-supported'){local=true;estado('Tu navegador no ofrece dictado. Toca el micrófono otra vez para usar el reconocimiento de esta página.')}
  else if(fallo==='not-allowed')estado('Permite el uso del micrófono en tu navegador, o escribe.');
  else if(final.trim()){estado('');enviar(final.slice(0,220))}
  else estado('No te escuché. Inténtalo otra vez.')};
 parar=()=>r.stop();r.start();pintarBoton();estado('Te escucho… toca si ya terminaste');
}
// Alternativa para Brave, Firefox y otros: Whisper dentro del navegador. El audio no sale del equipo.
const cargar=()=>modelo??=(async()=>{
 const {pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6');
 const bytes={};
 return pipeline('automatic-speech-recognition','Xenova/whisper-base.en',{dtype:'q8',device:'wasm',progress_callback:p=>{
  if(p.status!=='progress')return;bytes[p.file]=p.loaded;
  estado(`Preparando el reconocimiento de voz: ${Math.round(Object.values(bytes).reduce((a,b)=>a+b,0)/1e6)} de unos 80 MB. Solo la primera vez.`)}});
})().catch(e=>{modelo=null;throw e});
async function grabar(){
 const mia=sesion;let flujo;
 mic.disabled=true;
 try{
  flujo=await navigator.mediaDevices.getUserMedia({audio:true});
  if(!modelo){flujo.getTracks().forEach(t=>t.stop());flujo=null;estado('Preparando el reconocimiento de voz…');await cargar();
   if(mia===sesion)estado('Listo. Toca el micrófono y habla en inglés.');return}
  await modelo;if(mia!==sesion)return;
  const g=new MediaRecorder(flujo),trozos=[];
  const fin=new Promise(ok=>{g.ondataavailable=e=>trozos.push(e.data);g.onstop=ok});
  g.start();const tope=setTimeout(()=>parar?.(),20000);
  parar=()=>{if(g.state!=='inactive')g.stop()};
  mic.disabled=false;pintarBoton();estado('Te escucho… toca cuando termines');
  await fin;clearTimeout(tope);if(mia!==sesion)return;
  parar=null;mic.disabled=true;pintarBoton();estado('Entendiendo lo que dijiste…');
  const ctx=new AudioContext({sampleRate:16000});
  const onda=(await ctx.decodeAudioData(await new Blob(trozos,{type:g.mimeType}).arrayBuffer())).getChannelData(0);ctx.close();
  const silencio=!onda.some(x=>Math.abs(x)>.01);
  const t=silencio?'':(await (await modelo)(onda)).text.replace(/\[[^\]]*\]|\([^)]*\)/g,'').trim();
  if(mia!==sesion)return;
  if(t){estado('');enviar(t.slice(0,220))}else estado('No te escuché. Inténtalo otra vez.');
 }catch(e){if(mia===sesion){console.error(e);estado(e.name==='NotAllowedError'?'Permite el uso del micrófono en tu navegador, o escribe.':e.name==='NotFoundError'?'No encontré un micrófono. Puedes escribir.':'No pude usar el reconocimiento de voz. Puedes escribir.')}}
 finally{flujo?.getTracks().forEach(t=>t.stop());if(mia===sesion){reposo();if(!ocupado)mic.disabled=false}}
}
const enviarTexto=()=>{if(parar||ocupado)return;activar();enviar(txt.value)};
mic.onclick=()=>{if(parar){parar();return}if(txt.value.trim()){enviarTexto();return}activar();sint?.cancel();local?grabar():escuchar()};
$('form').onsubmit=e=>{e.preventDefault();enviarTexto()};
txt.oninput=pintarBoton;
voz.onchange=()=>{if(!voz.checked)sint?.cancel()};

// --- situación y nivel
const ver=v=>{inicio.hidden=!v;chat.hidden=v;$('form').hidden=v;$('cambiar').textContent=v?'Volver':'Cambiar';$('cambiar').setAttribute('aria-expanded',v);
 $('tit').textContent=v?'Nueva conversación':`${SITUACIONES[situacion][0]} ${SITUACIONES[situacion][3]}`;if(!v)chat.scrollTop=chat.scrollHeight};
const pintarNivel=()=>{$('nivt').textContent='Mi nivel: '+NIVELES[nivel][0];for(const b of $('niv').children)b.setAttribute('aria-pressed',b.textContent===nivel)};
for(const k in NIVELES){const b=nodo('button','',k);b.type='button';b.onclick=()=>{nivel=k;try{localStorage.setItem('nivel',k)}catch{}pintarNivel()};$('niv').append(b)}
SITUACIONES.forEach((x,i)=>{const b=nodo('button');b.type='button';b.append(nodo('span','',x[3]),x[0]);b.onclick=()=>{activar();situacion=i;empezar()};$('sits').append(b)});
$('cambiar').onclick=()=>{if(parar)parar();ver(inicio.hidden)};

function empezar(){
 sesion++;control?.abort();control=null;parar?.();reposo();sint?.cancel();
 historial=[];chat.replaceChildren();txt.value='';ocupar(false);pintarBoton();ver(false);
 tutorDice(SITUACIONES[situacion][2],activada);
 estado(TOCA);
}
if(!sint)$('vozl').hidden=true;
pintarNivel();empezar();
}
