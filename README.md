# wilwil186.github.io

Página de [TutorIA Conversacional](https://github.com/wilwil186/TutorIA-Conversacional), publicada en <https://wilwil186.github.io>, con un tutor de inglés que funciona en el navegador.

- `index.html`: el tutor. `descargar.html`: descargas y privacidad; al publicar una versión nueva de la app, actualiza sus enlaces.
- `estilo.css`: los estilos de ambas.
- `tutor.js`: la conversación, adaptada de la app Android. Usa Qwen en OVHcloud, sin clave, con unas 2 respuestas por minuto por IP.

El dictado usa el servicio del navegador. En Brave, Firefox y otros que no lo ofrecen, usa Whisper en el propio equipo con [Transformers.js](https://github.com/huggingface/transformers.js), que descarga unos 80 MB la primera vez.

Licencia: AGPL-3.0, igual que la app.

Al cambiar `estilo.css` o `tutor.js`, cambia también el `?v=` en los HTML para que el navegador no use la copia vieja.
