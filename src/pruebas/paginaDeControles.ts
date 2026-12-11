export const PAGINA_DE_CONTROLES = `<!doctype html><meta charset="utf-8"><body style="margin:0;font:16px sans-serif">
<style>.fila{height:40px;display:flex;gap:8px;align-items:center}select,input,button,.caja{height:30px}#submenu{display:none}#zona:hover #submenu{display:inline}</style>
<div class="fila"><div><span>Mes:</span><select class="combo"><option>---</option><option>Enero</option><option>Febrero</option></select></div>
<div><span>Tipo de Sala:</span><select class="combo"><option>---</option></select></div></div>
<table><tr><td>Región:</td><td><select id="region"><option>Norte</option><option>Sur Austral </option></select></td></tr></table>
<div class="fila"><span>Fecha</span><input type="date" id="fecha"></div>
<div class="fila"><span>Adjunto</span><input type="file" id="adjunto"></div>
<div class="fila"><button id="buscar" onclick="this.hidden=true;otro.click()">Examinar</button><input type="file" id="otro" hidden></div>
<div class="fila"><input id="sug" list="lista"><datalist id="lista"><option value="Alfa"></option><option value="Beta"></option></datalist></div>
<div class="fila"><button id="borrar" onclick="salida.textContent=confirm('¿Borrar?')?'borrado':'cancelado'">Borrar</button></div>
<div class="fila" id="zona"><span>Menú</span><span id="submenu">Opción oculta</span></div>
<div class="fila"><div class="caja" id="doble" ondblclick="salida.textContent='doble'">Dos veces</div><div class="caja" id="derecho" oncontextmenu="salida.textContent='derecho';return false">Derecho</div></div>
<div class="fila"><input type="range" id="barra" min="0" max="100" value="0" style="width:300px"></div>
<div class="fila"><input id="teclas" onkeydown="salida.textContent=event.key"></div>
<div class="fila"><span>Perfil:</span><div class="caja" tabindex="0" id="propio" onclick="items.hidden=false">Elegir…</div><ul id="items" hidden><li onclick="propio.textContent=this.textContent;items.hidden=true">Administrador</li></ul></div>
<p id="salida"></p>
<iframe id="marco" style="height:60px" srcdoc="<select id=dentro><option>uno</option><option>dos</option></select>"></iframe>
<script>document.querySelector('.combo').addEventListener('change', () => setTimeout(() => document.querySelectorAll('.combo')[1].add(new Option('Grande')), 600));</script></body>`;
