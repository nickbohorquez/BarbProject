// ============================================================
// Cine Barbie: lista, detalle, estrellas, progreso y video
// ============================================================

// --- 1. Elementos del HTML que vamos a modificar -------------
const $ = id => document.getElementById(id); // atajo para buscar por id
const lista = $("lista"), filtro = $("filtro"), titulo = $("titulo"), anio = $("anio");
const descripcion = $("descripcion"), estrellas = $("estrellas");
const botonVista = $("botonVista"), reproductor = $("reproductor");
const progreso = $("progreso"), textoProgreso = $("textoProgreso");

let peliculas = [];    // se llena con peliculas.json
let actual = null;     // película que se está mostrando
let jugador = null;    // control del video de YouTube
let apiLista = false;  // ¿ya cargó la API de YouTube?

// --- 2. Memoria del navegador (localStorage) -----------------
const CLAVE = "cineBarbie";
const estado = leerEstado(); // { vistas: {}, estrellas: {}, ultima: "" }

// Lee lo guardado. Si no hay nada o el navegador lo bloquea, empieza vacío.
function leerEstado() {
  const vacio = { vistas: {}, estrellas: {}, ultima: "" };
  try {
    return { ...vacio, ...JSON.parse(localStorage.getItem(CLAVE)) };
  } catch {
    return vacio;
  }
}

// localStorage solo guarda texto, por eso se convierte a JSON
function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch (error) {
    console.warn("No se pudo guardar", error);
  }
}

// --- 3. Utilidades -------------------------------------------
// Acepta el ID solo o el enlace normal de YouTube (watch, youtu.be, embed)
function idDeYoutube(texto) {
  if (!texto) return "";
  const limpio = String(texto).trim();
  const coincidencia = limpio.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  if (coincidencia) return coincidencia[1];
  return /^[\w-]{11}$/.test(limpio) ? limpio : "";
}

// --- 4. Dibujar la interfaz ----------------------------------
// Columna izquierda, respetando el filtro de estrellas
function dibujarLista() {
  const minimo = Number(filtro.value);
  const visibles = peliculas.filter(p => (estado.estrellas[p.id] || 0) >= minimo);
  lista.replaceChildren();

  for (const p of visibles) {
    const item = document.createElement("li");
    const enlace = document.createElement("a");
    enlace.href = "#" + p.id;
    // El chulo indica que ya la vio
    enlace.textContent = (estado.vistas[p.id] ? "✓ " : "") + p.titulo;
    enlace.setAttribute("aria-current", p === actual);
    item.append(enlace);
    lista.append(item);
  }
  if (visibles.length === 0) {
    const aviso = document.createElement("li");
    aviso.textContent = "Ninguna todavía con esa calificación.";
    lista.append(aviso);
  }
}

// Barra superior: cuántas vistas de cuántas
function dibujarProgreso() {
  const vistas = peliculas.filter(p => estado.vistas[p.id]).length;
  progreso.max = peliculas.length || 1;
  progreso.value = vistas;
  textoProgreso.textContent = `${vistas} de ${peliculas.length} películas vistas`;
}

// Estrellas y botón "vista" de la película actual (no toca el video)
function dibujarEstado() {
  const nota = estado.estrellas[actual.id] || 0;
  [...estrellas.children].forEach((boton, i) => {
    boton.textContent = i < nota ? "★" : "☆";
    boton.setAttribute("aria-pressed", i + 1 === nota);
  });
  botonVista.textContent = estado.vistas[actual.id] ? "✓ Vista (quitar)" : "Marcar como vista";
  dibujarProgreso();
  dibujarLista();
}

// Panel derecho completo. Se llama al cambiar de película.
function mostrar() {
  // Prioridad: la de la URL, luego la última que vio, luego la primera
  const pedida = location.hash.slice(1) || estado.ultima;
  actual = peliculas.find(p => p.id === pedida) || peliculas[0];
  if (!actual) return;
  estado.ultima = actual.id;
  guardar();

  // textContent muestra texto plano, nunca interpreta HTML
  titulo.textContent = actual.titulo;
  anio.textContent = actual.anio;
  descripcion.textContent = actual.descripcion || "Descripción pendiente.";

  crearReproductor();
  dibujarEstado();
}

// --- 5. Video y enlace ---------------------------------------
function crearReproductor() {
  // Libera el video anterior antes de crear el nuevo
  if (jugador) { jugador.destroy(); jugador = null; }
  reproductor.replaceChildren();

  const idVideo = idDeYoutube(actual.youtube);
  const boton = document.createElement("a");
  boton.className = "boton";
  boton.target = "_blank";
  boton.rel = "noopener";

  if (idVideo) {
    const video = document.createElement("iframe");
    // enablejsapi=1 permite saber cuándo termina el video
    video.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(idVideo) +
      "?enablejsapi=1&origin=" + encodeURIComponent(location.origin);
    video.title = actual.titulo;
    video.allow = "encrypted-media; picture-in-picture; fullscreen";
    video.allowFullscreen = true;
    // YouTube necesita saber desde qué sitio se inserta el video
    video.referrerPolicy = "strict-origin-when-cross-origin";
    reproductor.append(video);
    boton.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(idVideo);
    boton.textContent = "Abrir en YouTube";
  } else {
    boton.href = actual.enlace ||
      "https://www.justwatch.com/co/buscar?q=" + encodeURIComponent(actual.titulo);
    boton.textContent = "Ver dónde está disponible";
  }
  reproductor.append(boton);
  vigilarVideo();
}

// Se suscribe a los avisos del reproductor para marcarla al terminar
function vigilarVideo() {
  const video = reproductor.querySelector("iframe");
  if (!apiLista || !video) return;
  const id = actual.id; // recuerda a qué película pertenece este video

  jugador = new YT.Player(video, {
    events: {
      onStateChange: evento => {
        if (evento.data === YT.PlayerState.ENDED) {
          estado.vistas[id] = true;
          guardar();
          dibujarEstado();
        }
      }
    }
  });
}

// --- 6. Eventos (lo que hace la persona) ---------------------
// Crea las 5 estrellas una sola vez
for (let n = 1; n <= 5; n++) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.setAttribute("aria-label", n + (n === 1 ? " estrella" : " estrellas"));
  boton.addEventListener("click", () => {
    if (!actual) return;
    // Tocar la misma nota otra vez la borra
    estado.estrellas[actual.id] = estado.estrellas[actual.id] === n ? 0 : n;
    guardar();
    dibujarEstado();
  });
  estrellas.append(boton);
}

botonVista.addEventListener("click", () => {
  if (!actual) return;
  estado.vistas[actual.id] = !estado.vistas[actual.id];
  guardar();
  dibujarEstado();
});

filtro.addEventListener("change", dibujarLista);
window.addEventListener("hashchange", mostrar);

// --- 7. Arranque ---------------------------------------------
async function iniciar() {
  try {
    const respuesta = await fetch("peliculas.json");
    if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
    peliculas = (await respuesta.json()).sort((a, b) => a.anio - b.anio);
  } catch (error) {
    titulo.textContent = "No se pudo cargar la lista";
    console.error(error);
    return;
  }
  mostrar();

  // YouTube llama a esta función cuando su API termina de cargar
  window.onYouTubeIframeAPIReady = () => { apiLista = true; vigilarVideo(); };
  const script = document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  document.head.append(script);
}

iniciar();