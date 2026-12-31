// Botón de donaciones de todas las páginas. Pon aquí tu enlace; si está vacío, el botón no aparece.
const ENLACE_DONACION = '';
{
const b=document.getElementById('donar');
if(b&&ENLACE_DONACION){b.href=ENLACE_DONACION;b.target='_blank';b.rel='noopener';b.hidden=false}
}
