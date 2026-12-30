// Toda la app vive aquí dentro del teléfono: no hay ninguna llamada de red
// a ningún servidor propio ni ajeno. Todo se guarda con localStorage.

const CLAVE_PIN = "finanzas_pin_hash";
const LONGITUD_PIN = 4;

const elementoApp = document.getElementById("app");

async function calcularHash(texto) {
  const datos = new TextEncoder().encode(texto);
  const buffer = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hayPinGuardado() {
  return localStorage.getItem(CLAVE_PIN) !== null;
}

async function guardarPin(pin) {
  const hash = await calcularHash(pin);
  localStorage.setItem(CLAVE_PIN, hash);
}

async function pinEsCorrecto(pin) {
  const hash = await calcularHash(pin);
  return hash === localStorage.getItem(CLAVE_PIN);
}

function crearPantallaPin({ titulo, subtitulo }) {
  const contenedor = document.createElement("div");
  contenedor.className = "pantalla-pin";
  contenedor.innerHTML = `
    <img src="icons/icon-192.png" class="icono" alt="">
    <h1>${titulo}</h1>
    <p>${subtitulo}</p>
    <div class="puntos-pin">
      ${Array.from({ length: LONGITUD_PIN }, () => '<div class="punto-pin"></div>').join("")}
    </div>
    <div class="mensaje-pin"></div>
    <div class="teclado-pin">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="tecla-pin" data-digito="${n}">${n}</button>`).join("")}
      <div class="tecla-pin vacia"></div>
      <button class="tecla-pin" data-digito="0">0</button>
      <button class="tecla-pin" data-accion="borrar">⌫</button>
    </div>
  `;
  return contenedor;
}

function mostrarPantallaPrincipal() {
  elementoApp.innerHTML = "";
  const contenedor = document.createElement("div");
  contenedor.className = "pantalla-principal";
  contenedor.innerHTML = `
    <h1>Base de la app instalada ✅</h1>
    <p>Esta es la base: el código PIN y la instalación en el iPhone ya funcionan.
    Las funciones de gastos e ingresos llegan en la próxima fase.</p>
  `;
  elementoApp.appendChild(contenedor);
}

function pedirPinParaCrear() {
  let primerPin = null;

  function pedirPrimerIntento() {
    mostrarPantallaDeEntrada(
      { titulo: "Crea tu PIN", subtitulo: "Elige 4 números para proteger tu app." },
      async (pin) => {
        primerPin = pin;
        pedirConfirmacion();
      }
    );
  }

  function pedirConfirmacion() {
    mostrarPantallaDeEntrada(
      { titulo: "Repite tu PIN", subtitulo: "Para confirmar que lo recuerdas bien." },
      async (pin, mostrarError) => {
        if (pin === primerPin) {
          await guardarPin(pin);
          mostrarPantallaPrincipal();
        } else {
          mostrarError("No coincide. Vamos a empezar de nuevo.");
          setTimeout(pedirPrimerIntento, 900);
        }
      }
    );
  }

  pedirPrimerIntento();
}

function pedirPinParaEntrar() {
  mostrarPantallaDeEntrada(
    { titulo: "Introduce tu PIN", subtitulo: "" },
    async (pin, mostrarError) => {
      if (await pinEsCorrecto(pin)) {
        mostrarPantallaPrincipal();
      } else {
        mostrarError("PIN incorrecto.");
        setTimeout(() => pedirPinParaEntrar(), 700);
      }
    }
  );
}

function mostrarPantallaDeEntrada({ titulo, subtitulo }, alCompletar) {
  elementoApp.innerHTML = "";
  const pantalla = crearPantallaPin({ titulo, subtitulo });
  elementoApp.appendChild(pantalla);

  const puntos = pantalla.querySelectorAll(".punto-pin");
  const mensaje = pantalla.querySelector(".mensaje-pin");
  let pinActual = "";

  function actualizarPuntos(clase) {
    puntos.forEach((punto, indice) => {
      punto.classList.toggle("lleno", indice < pinActual.length);
      if (clase) punto.classList.toggle(clase, indice < LONGITUD_PIN);
    });
  }

  function mostrarError(texto) {
    mensaje.textContent = texto;
    actualizarPuntos("error");
    pinActual = "";
    setTimeout(() => actualizarPuntos(), 400);
  }

  pantalla.addEventListener("click", async (evento) => {
    const boton = evento.target.closest(".tecla-pin");
    if (!boton) return;

    if (boton.dataset.accion === "borrar") {
      pinActual = pinActual.slice(0, -1);
      actualizarPuntos();
      return;
    }

    if (boton.dataset.digito !== undefined && pinActual.length < LONGITUD_PIN) {
      pinActual += boton.dataset.digito;
      actualizarPuntos();

      if (pinActual.length === LONGITUD_PIN) {
        await alCompletar(pinActual, mostrarError);
        pinActual = "";
      }
    }
  });
}

function registrarServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // Si falla (p.ej. abierta desde Safari sin instalar), la app sigue funcionando igual.
    });
  }
}

function iniciar() {
  registrarServiceWorker();
  if (hayPinGuardado()) {
    pedirPinParaEntrar();
  } else {
    pedirPinParaCrear();
  }
}

iniciar();
