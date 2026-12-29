const CLAVE = 'personas-ficticias-v1';
const NOMBRES = {
  female: ['María', 'Ana', 'Lucía', 'Gabriela', 'Daniela', 'Verónica', 'Paola', 'Carmen', 'Andrea', 'Fernanda'],
  male: ['José', 'Luis', 'Carlos', 'Andrés', 'Diego', 'Javier', 'Santiago', 'Mateo', 'Fernando', 'Pablo']
};
const APELLIDOS = ['Andrade', 'Benítez', 'Cevallos', 'Chiriboga', 'Espinoza', 'Guamán', 'Jaramillo', 'Morales', 'Paredes', 'Quishpe', 'Salazar', 'Toapanta', 'Vásconez', 'Zambrano'];
const CAMPOS = ['cedula', 'primerNombre', 'segundoNombre', 'primerApellido', 'segundoApellido'];

const $ = id => document.getElementById(id);
const azar = n => Math.floor(Math.random() * n);
const elegir = lista => lista[azar(lista.length)];
const otro = (lista, usado) => elegir(lista.filter(x => x !== usado));
const partes = (t = '') => t.match(/(?:(?:de|del|la|las|los)\s+)*\S+/gi) ?? [];
const esperar = ms => new Promise(r => setTimeout(r, ms));

let personas = [];
let usadas = new Set();
let ocupado = false;

function crearCedula() {
  let cedula;
  do {
    const base = '17' + azar(6) + String(azar(1_000_000)).padStart(6, '0');
    const suma = [...base].reduce((s, d, i) => {
      const p = d * (i % 2 ? 1 : 2);
      return s + (p > 9 ? p - 9 : p);
    }, 0);
    cedula = base + ((10 - (suma % 10)) % 10);
  } while (usadas.has(cedula));
  usadas.add(cedula);
  return cedula;
}

// 3 intentos con espera creciente (1 s y 2 s)
async function pedirNombres(n) {
  const url = `https://randomuser.me/api/?results=${n}&nat=es,mx&inc=name,gender&noinfo`;
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { results } = await res.json();
      if (!results?.length) throw new Error('respuesta vacía');
      return results;
    } catch (e) {
      if (intento === 3) throw e;
      $('estado').textContent = `Fallo de red. Reintento ${intento} de 2…`;
      await esperar(intento * 1000);
    }
  }
}

function crearPersona(u) {
  const genero = u?.gender in NOMBRES ? u.gender : elegir(['female', 'male']);
  const [n1 = elegir(NOMBRES[genero]), ...n2] = partes(u?.name?.first);
  const [a1 = elegir(APELLIDOS), ...a2] = partes(u?.name?.last);
  return {
    cedula: crearCedula(),
    primerNombre: n1,
    segundoNombre: n2.join(' ') || otro(NOMBRES[genero], n1),
    primerApellido: a1,
    segundoApellido: a2.join(' ') || otro(APELLIDOS, a1)
  };
}

function pintar() {
  $('filas').replaceChildren(...personas.map(p => {
    const tr = document.createElement('tr');
    for (const campo of CAMPOS) tr.insertCell().textContent = p[campo];
    return tr;
  }));
  $('visibles').textContent = personas.length;
  $('unicas').textContent = usadas.size;
  $('generar').disabled = ocupado;
  $('limpiar').disabled = $('json').disabled = $('csv').disabled = ocupado || !personas.length;
}

function guardar() {
  try {
    if ($('persistir').checked) {
      localStorage.setItem(CLAVE, JSON.stringify({ personas, usadas: [...usadas] }));
    } else {
      localStorage.removeItem(CLAVE);
    }
  } catch {
    $('estado').textContent = 'No se pudo usar el almacenamiento del navegador.';
  }
}

function cargar() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE));
    if (!datos) return;
    personas = datos.personas;
    usadas = new Set(datos.usadas);
    $('persistir').checked = true;
  } catch {
    $('estado').textContent = 'No se pudo leer el historial guardado.';
  }
}

async function generar() {
  ocupado = true;
  pintar();
  $('estado').textContent = 'Cargando…';
  const n = Number($('lote').value);
  let usuarios = [];
  let mensaje = 'Lote generado con nombres de RandomUser y respaldo local.';
  try {
    usuarios = await pedirNombres(n);
  } catch (e) {
    mensaje = `API no disponible tras 3 intentos (${e.message}). Lote generado con el catálogo local.`;
  }
  personas.push(...Array.from({ length: n }, (_, i) => crearPersona(usuarios[i])));
  ocupado = false;
  $('estado').textContent = mensaje;
  guardar();
  pintar();
}

function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('generar').onclick = generar;
$('limpiar').onclick = () => {
  personas = []; // las cédulas emitidas se conservan para no repetirlas
  $('estado').textContent = 'Tabla vacía.';
  guardar();
  pintar();
};
$('json').onclick = () => descargar('personas.json', JSON.stringify(personas, null, 2), 'application/json');
$('csv').onclick = () => {
  const celda = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  const lineas = [CAMPOS, ...personas.map(p => CAMPOS.map(c => p[c]))].map(f => f.map(celda).join(','));
  descargar('personas.csv', '\uFEFF' + lineas.join('\r\n'), 'text/csv;charset=utf-8'); // BOM: tildes en Excel
};
$('persistir').onchange = guardar;

cargar();
pintar();