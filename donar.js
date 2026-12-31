// Botón de donaciones de todas las páginas. Cambia aquí los datos y se actualiza en todas.
{
const LLAVE='@wjh940',NOMBRE='Wilson Jerez',BANCO='Nu';
const boton=document.getElementById('donar');
if(boton&&LLAVE){
 const estilo=document.createElement('style');
 estilo.textContent=`#dlg-donar{border:0;border-radius:18px;padding:24px;width:min(380px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#222;font:16px/1.5 system-ui,sans-serif;text-align:center;color-scheme:light}
#dlg-donar::backdrop{background:#000a}
#dlg-donar h2{font-size:22px;line-height:1.2;margin:0 0 8px;color:#222;letter-spacing:0;text-transform:none}
#dlg-donar p{margin:0 0 14px;color:#444;font-size:16px}
#dlg-donar .llave{font-size:28px;font-weight:700;color:#222;background:#f4f4f5;border-radius:12px;padding:12px;margin:0 0 8px;user-select:all;overflow-wrap:anywhere}
#dlg-donar button{display:block;width:100%;min-height:46px;border:0;border-radius:12px;font:600 16px system-ui,sans-serif;cursor:pointer;margin-top:8px;padding:0 16px}
#dlg-donar .copiar{background:#0062cc;color:#fff}#dlg-donar .cerrar{background:none;color:#444}
#dlg-donar button:focus-visible{outline:3px solid #0062cc;outline-offset:2px}`;
 const d=document.createElement('dialog');d.id='dlg-donar';d.setAttribute('aria-labelledby','tit-donar');
 d.innerHTML=`<h2 id="tit-donar">Apoya este proyecto</h2><p>Dona desde tu banco en Colombia con esta llave Bre-B:</p>
<div class="llave"></div><p class="quien"></p><button type="button" class="copiar">Copiar llave</button><button type="button" class="cerrar">Cerrar</button>`;
 d.querySelector('.llave').textContent=LLAVE;
 d.querySelector('.quien').textContent=`${NOMBRE} · ${BANCO}`;
 const copiar=d.querySelector('.copiar');
 copiar.onclick=async()=>{
  let ok=false;
  try{await navigator.clipboard.writeText(LLAVE);ok=true}
  catch{getSelection().selectAllChildren(d.querySelector('.llave'));ok=document.execCommand('copy')}
  copiar.textContent=ok?'Llave copiada':'Mantén pulsada la llave para copiarla';
 };
 d.querySelector('.cerrar').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d)d.close()};
 d.onclose=()=>copiar.textContent='Copiar llave';
 document.head.append(estilo);document.body.append(d);
 boton.onclick=()=>d.showModal();boton.hidden=false;
}
}
