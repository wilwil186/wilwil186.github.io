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
['Charla casual','you are a new friend having an everyday casual conversation','Hi! Nice to meet you. How are you today?'],
['Restaurante','you are the waiter and the student is the customer at a restaurant','Hello! Welcome to our restaurant. What would you like to drink?'],
['Viajes','you are a local person helping the student, who is a tourist, with directions, transport and hotels','Hi! You look like a visitor. Where do you want to go?'],
['Entrevista de trabajo','you are the interviewer and the student is the candidate in a job interview','Good morning! Thank you for coming. Can you tell me about yourself?'],
['De compras','you are the shop assistant and the student is the customer in a clothes store','Hello! Welcome to our store. What are you looking for today?'],
['En el médico','you are the doctor and the student is the patient','Hello, please sit down. What seems to be the problem today?'],
['En el aeropuerto','you work at the airport check-in desk and the student is a passenger','Good morning! Where are you flying today?'],
['Reunión de trabajo','you are a coworker in a team meeting with the student',"Hi! Let's start the meeting. What did you work on this week?"],
['Cine y música','you are a friend who loves talking about movies, series and music','Hey! I want to watch something tonight. What movie do you recommend?']];
const $=id=>document.getElementById(id);
const chat=$('chat'),est=$('est'),mic=$('mic'),mict=$('mict'),txt=$('txt'),sit=$('sit'),niv=$('niv'),voz=$('voz'),env=$('env');
SITUACIONES.forEach((x,i)=>sit.add(new Option(x[0],i)));
for(const k in NIVELES)niv.add(new Option(`${k} · ${NIVELES[k][0]}`,k));
niv.value='A2';
let historial=[],control=null,ocupado=false;

const estado=t=>est.textContent=t;
const nodo=(tag,clase,texto,lang)=>{const e=document.createElement(tag);if(clase)e.className=clase;if(texto)e.textContent=texto;if(lang)e.lang=lang;return e};
const poner=e=>{chat.append(e);chat.scrollTop=chat.scrollHeight;return e};
const ocupar=v=>{ocupado=v;env.disabled=v;mic.disabled=v};

// --- voz del tutor
const sint=window.speechSynthesis;
const decir=t=>{if(!sint)return;sint.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=NIVELES[niv.value][2];
 const v=sint.getVoices().filter(x=>/^en[-_]/i.test(x.lang));u.voice=v.find(x=>/en[-_]US/i.test(x.lang))||v[0]||null;sint.speak(u)};
// Safari solo habla después de un toque: se activa la voz con una frase vacía.
let activada=false;const activar=()=>{if(!activada&&sint){activada=true;sint.speak(new SpeechSynthesisUtterance(''))}};
const tutorDice=(t,hablar)=>{const e=nodo('div','t',t,'en');if(sint){const b=nodo('button','','Escuchar','es');b.type='button';b.onclick=()=>decir(t);e.append(b)}poner(e);if(hablar&&voz.checked)decir(t)};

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
  if(total+pausa>65)throw Error('El tutor gratuito llegó a su límite. Espera un minuto e inténtalo otra vez.');
  for(let i=pausa;i>0;i--){estado(`Límite gratuito alcanzado. Sigo en ${i} s.`);await dormir(1000,senal)}
  total+=pausa;estado('El tutor está pensando…');
 }}

async function enviar(texto){
 texto=texto.trim();if(!texto||ocupado)return;
 const [,papel,apertura]=SITUACIONES[sit.value];
 const inst=`English partner for a Spanish-speaking student. Role-play: ${papel}. ${NIVELES[niv.value][1]} No emojis.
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
 ocupar(true);sint?.cancel();txt.value='';estado('El tutor está pensando…');
 const mio=poner(nodo('div','y',texto,'en'));
 try{
  const s=await pedir([{role:'system',content:inst},...recientes,{role:'user',content:texto}],c.signal);
  const resp=(campo(s,'REPLY')||s.split(/^\s*\**(?:FIX|TYPE|WHY):/m)[0]).replace(/[*_#`]/g,'').trim();
  if(!resp)throw Error('El tutor respondió algo que no entendí. Inténtalo otra vez.');
  historial.push({role:'user',content:texto},{role:'assistant',content:resp});
  const fix=campo(s,'FIX');
  if(creible(texto,fix)){const f=nodo('div','fix');f.append(nodo('del','',texto,'en'),' → ',nodo('ins','',fix,'en'));const w=campo(s,'WHY');if(w)f.append(nodo('span','',w));poner(f)}
  tutorDice(resp,true);estado('');
 }catch(e){if(e.name==='AbortError')return;mio.remove();txt.value=texto;estado(e.message)}
 finally{if(control===c)ocupar(false)}
}

// --- micrófono
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let local=!SR||!!navigator.brave,parar=null,modelo=null,sesion=0;
const boton=(on,t)=>{mic.classList.toggle('on',on);mict.textContent=t};
const reposo=()=>{parar=null;boton(false,'Hablar')};
function escuchar(){
 const r=new SR(),mia=sesion;let final='',fallo='';
 r.lang='en-US';r.interimResults=true;
 r.onresult=e=>{final=[...e.results].map(x=>x[0].transcript).join(' ');if(mia===sesion)txt.value=final.slice(0,220)};
 r.onerror=e=>fallo=e.error;
 r.onend=()=>{if(mia!==sesion)return;reposo();
  if(fallo==='network'||fallo==='service-not-allowed'||fallo==='language-not-supported'){local=true;estado('Tu navegador no ofrece dictado. Toca «Hablar» otra vez para usar el reconocimiento de esta página.')}
  else if(fallo==='not-allowed')estado('Permite el uso del micrófono en tu navegador, o escribe.');
  else if(final.trim()){estado('');enviar(final.slice(0,220))}
  else estado('No te escuché. Inténtalo otra vez.')};
 parar=()=>r.stop();r.start();boton(true,'Terminar');estado('Te escucho. Habla en inglés.');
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
   if(mia===sesion)estado('Listo. Toca «Hablar» y di tu frase en inglés.');return}
  await modelo;if(mia!==sesion)return;
  const g=new MediaRecorder(flujo),trozos=[];
  const fin=new Promise(ok=>{g.ondataavailable=e=>trozos.push(e.data);g.onstop=ok});
  g.start();const tope=setTimeout(()=>parar?.(),20000);
  parar=()=>{if(g.state!=='inactive')g.stop()};
  mic.disabled=false;boton(true,'Terminar');estado('Te escucho. Toca «Terminar» cuando acabes.');
  await fin;clearTimeout(tope);if(mia!==sesion)return;
  parar=null;mic.disabled=true;boton(false,'Hablar');estado('Transcribiendo…');
  const ctx=new AudioContext({sampleRate:16000});
  const onda=(await ctx.decodeAudioData(await new Blob(trozos,{type:g.mimeType}).arrayBuffer())).getChannelData(0);ctx.close();
  const silencio=!onda.some(x=>Math.abs(x)>.01);
  const t=silencio?'':(await (await modelo)(onda)).text.replace(/\[[^\]]*\]|\([^)]*\)/g,'').trim();
  if(mia!==sesion)return;
  if(t){estado('');enviar(t.slice(0,220))}else estado('No te escuché. Inténtalo otra vez.');
 }catch(e){if(mia===sesion){console.error(e);estado(e.name==='NotAllowedError'?'Permite el uso del micrófono en tu navegador, o escribe.':e.name==='NotFoundError'?'No encontré un micrófono. Puedes escribir.':'No pude usar el reconocimiento de voz. Puedes escribir.')}}
 finally{flujo?.getTracks().forEach(t=>t.stop());if(mia===sesion){reposo();if(!ocupado)mic.disabled=false}}
}
mic.onclick=()=>{if(parar){parar();return}activar();sint?.cancel();local?grabar():escuchar()};
$('form').onsubmit=e=>{e.preventDefault();activar();enviar(txt.value)};
voz.onchange=()=>{if(!voz.checked)sint?.cancel()};

function empezar(){
 sesion++;control?.abort();control=null;parar?.();reposo();sint?.cancel();
 historial=[];chat.replaceChildren();txt.value='';ocupar(false);
 tutorDice(SITUACIONES[sit.value][2],activada);
 estado('Toca «Hablar» y responde en inglés.');
}
sit.onchange=empezar;niv.onchange=empezar;$('otra').onclick=()=>{activar();empezar()};
if(!sint)voz.closest('label').hidden=true;
empezar();
}
