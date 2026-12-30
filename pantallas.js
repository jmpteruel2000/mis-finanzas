// Pantalla principal de la app: resumen del mes, apuntar gastos/ingresos,
// gestionar categorías y gastos fijos, y las copias de seguridad.

let datosApp = null;

function guardar() {
  guardarDatos(datosApp);
}

function formatoEuros(numero) {
  return numero.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function construirPantallaPrincipal() {
  datosApp = cargarDatos();
  aplicarGastosFijosDelMes(datosApp);
  guardar();
  renderizarPrincipal();
}

function renderizarPrincipal() {
  const resumen = calcularResumenMes(datosApp);
  const dias = diasHastaCobro(datosApp.ajustes.diaDeCobro);
  const disponibleHoy = resumen.disponible / dias;
  const movimientosHoy = movimientosDeHoy(datosApp);
  const diasSinCopia = diasDesde(datosApp.ajustes.ultimaCopiaTimestamp);

  elementoApp.innerHTML = "";
  const pantalla = document.createElement("div");
  pantalla.className = "pantalla-principal-app";

  pantalla.innerHTML = `
    ${diasSinCopia > 7 && datosApp.movimientos.length > 0 ? `
      <div class="banner-aviso">
        <span>📦 Hace ${diasSinCopia === Infinity ? "tiempo" : diasSinCopia + " días"} que no guardas una copia.</span>
        <button class="boton-enlace" id="boton-guardar-desde-banner">Guardar ahora</button>
      </div>
    ` : ""}

    <div class="tarjeta-resumen">
      <div class="etiqueta">Disponible este mes</div>
      <div class="cifra-grande ${resumen.disponible >= 0 ? "positivo" : "negativo"}">${formatoEuros(resumen.disponible)}</div>
      <div class="fila-resumen">
        <span>Ingresos: ${formatoEuros(resumen.ingresos)}</span>
        <span>Gastos: ${formatoEuros(resumen.gastos)}</span>
      </div>
    </div>

    <div class="tarjeta-resumen secundaria">
      <div class="etiqueta">Puedes gastar hoy (quedan ${dias} días para cobrar)</div>
      <div class="cifra-media ${disponibleHoy >= 0 ? "positivo" : "negativo"}">${formatoEuros(disponibleHoy)} / día</div>
    </div>

    <div class="fila-botones-grandes">
      <button class="boton-grande boton-gasto" id="boton-nuevo-gasto">− Gasto</button>
      <button class="boton-grande boton-ingreso" id="boton-nuevo-ingreso">+ Ingreso</button>
    </div>

    <div class="seccion-movimientos">
      <h2>Hoy</h2>
      <div id="lista-movimientos-hoy">
        ${movimientosHoy.length === 0
          ? '<p class="texto-vacio">Todavía no has apuntado nada hoy.</p>'
          : movimientosHoy.map(filaMovimientoHTML).join("")}
      </div>
    </div>

    <div class="fila-enlaces-inferiores">
      <button class="boton-enlace" id="enlace-categorias">Categorías</button>
      <button class="boton-enlace" id="enlace-fijos">Gastos fijos</button>
      <button class="boton-enlace" id="enlace-ajustes">Ajustes</button>
    </div>

    <div class="fila-copias">
      <button class="boton-secundario" id="boton-guardar-copia">⬇️ Guardar copia</button>
      <button class="boton-secundario" id="boton-recuperar-copia">⬆️ Recuperar copia</button>
    </div>
    <input type="file" accept="application/json" id="input-recuperar-copia" hidden>
  `;

  elementoApp.appendChild(pantalla);

  pantalla.querySelector("#boton-nuevo-gasto").addEventListener("click", () => abrirFormularioMovimiento("gasto"));
  pantalla.querySelector("#boton-nuevo-ingreso").addEventListener("click", () => abrirFormularioMovimiento("ingreso"));
  pantalla.querySelector("#enlace-categorias").addEventListener("click", abrirGestionCategorias);
  pantalla.querySelector("#enlace-fijos").addEventListener("click", abrirGestionFijos);
  pantalla.querySelector("#enlace-ajustes").addEventListener("click", abrirAjustes);
  pantalla.querySelector("#boton-guardar-copia").addEventListener("click", guardarCopiaSeguridad);
  pantalla.querySelector("#boton-recuperar-copia").addEventListener("click", () =>
    pantalla.querySelector("#input-recuperar-copia").click()
  );
  pantalla.querySelector("#input-recuperar-copia").addEventListener("change", recuperarCopiaSeguridad);
  pantalla.querySelector("#boton-guardar-desde-banner")?.addEventListener("click", guardarCopiaSeguridad);

  pantalla.querySelector("#lista-movimientos-hoy").addEventListener("click", (evento) => {
    const fila = evento.target.closest(".fila-movimiento");
    if (fila) abrirFormularioMovimiento(null, fila.dataset.id);
  });
}

function filaMovimientoHTML(m) {
  const signo = m.tipo === "gasto" ? "−" : "+";
  const clase = m.tipo === "gasto" ? "negativo" : "positivo";
  return `
    <div class="fila-movimiento" data-id="${m.id}">
      <div class="info-movimiento">
        <div class="categoria-movimiento">${escapar(m.categoria)}${m.esFijo ? " 🔁" : ""}</div>
        ${m.nota ? `<div class="nota-movimiento">${escapar(m.nota)}</div>` : ""}
      </div>
      <div class="importe-movimiento ${clase}">${signo} ${formatoEuros(m.importe)}</div>
    </div>
  `;
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

// ---------------- Formulario de gasto / ingreso (crear o editar) ----------------

function abrirFormularioMovimiento(tipoForzado, idExistente) {
  const existente = idExistente ? datosApp.movimientos.find((m) => m.id === idExistente) : null;
  const tipo = tipoForzado || existente.tipo;
  const categorias = tipo === "gasto" ? datosApp.categoriasGasto : datosApp.categoriasIngreso;

  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="hoja-modal">
      <h2>${tipo === "gasto" ? "Nuevo gasto" : "Nuevo ingreso"}</h2>
      <input type="number" inputmode="decimal" step="0.01" min="0" placeholder="0,00 €" class="campo-importe" id="campo-importe" value="${existente ? existente.importe : ""}">
      <div class="chips-categorias" id="chips-categorias">
        ${categorias.map((c) => `<button class="chip ${existente && existente.categoria === c ? "seleccionado" : ""}" data-categoria="${escapar(c)}">${escapar(c)}</button>`).join("")}
      </div>
      <input type="text" placeholder="Nota (opcional)" class="campo-nota" id="campo-nota" value="${existente ? escapar(existente.nota || "") : ""}">
      <div class="fila-botones-modal">
        ${existente ? '<button class="boton-secundario peligro" id="boton-borrar-movimiento">Borrar</button>' : ""}
        <button class="boton-grande" id="boton-guardar-movimiento">Guardar</button>
      </div>
      <button class="boton-cerrar-modal" id="boton-cerrar-modal">Cancelar</button>
    </div>
  `;
  document.body.appendChild(overlay);

  let categoriaSeleccionada = existente ? existente.categoria : null;

  overlay.querySelector("#chips-categorias").addEventListener("click", (evento) => {
    const chip = evento.target.closest(".chip");
    if (!chip) return;
    overlay.querySelectorAll(".chip").forEach((c) => c.classList.remove("seleccionado"));
    chip.classList.add("seleccionado");
    categoriaSeleccionada = chip.dataset.categoria;
  });

  overlay.querySelector("#boton-cerrar-modal").addEventListener("click", () => overlay.remove());

  overlay.querySelector("#boton-guardar-movimiento").addEventListener("click", () => {
    const importe = parseFloat(overlay.querySelector("#campo-importe").value);
    const nota = overlay.querySelector("#campo-nota").value.trim();

    if (!importe || importe <= 0) {
      overlay.querySelector("#campo-importe").focus();
      return;
    }
    if (!categoriaSeleccionada) {
      return;
    }

    if (existente) {
      existente.importe = importe;
      existente.categoria = categoriaSeleccionada;
      existente.nota = nota;
    } else {
      datosApp.movimientos.push({
        id: generarId(),
        tipo,
        importe,
        categoria: categoriaSeleccionada,
        nota,
        fecha: new Date().toISOString(),
      });
    }
    guardar();
    overlay.remove();
    renderizarPrincipal();
  });

  overlay.querySelector("#boton-borrar-movimiento")?.addEventListener("click", () => {
    datosApp.movimientos = datosApp.movimientos.filter((m) => m.id !== existente.id);
    guardar();
    overlay.remove();
    renderizarPrincipal();
  });

  setTimeout(() => overlay.querySelector("#campo-importe").focus(), 50);
}

// ---------------- Gestión de categorías ----------------

function abrirGestionCategorias() {
  const overlay = document.createElement("div");
  overlay.className = "overlay";

  function contenidoHTML() {
    return `
      <div class="hoja-modal">
        <h2>Categorías</h2>
        <h3>De gastos</h3>
        <div class="lista-editable" id="lista-cat-gasto">
          ${datosApp.categoriasGasto.map((c) => filaCategoriaHTML(c, "gasto")).join("")}
        </div>
        <div class="fila-anadir">
          <input type="text" placeholder="Nueva categoría de gasto" id="nueva-cat-gasto">
          <button class="boton-secundario" id="anadir-cat-gasto">Añadir</button>
        </div>

        <h3>De ingresos</h3>
        <div class="lista-editable" id="lista-cat-ingreso">
          ${datosApp.categoriasIngreso.map((c) => filaCategoriaHTML(c, "ingreso")).join("")}
        </div>
        <div class="fila-anadir">
          <input type="text" placeholder="Nueva categoría de ingreso" id="nueva-cat-ingreso">
          <button class="boton-secundario" id="anadir-cat-ingreso">Añadir</button>
        </div>

        <button class="boton-cerrar-modal" id="boton-cerrar-modal">Cerrar</button>
      </div>
    `;
  }

  function filaCategoriaHTML(nombre, tipo) {
    return `
      <div class="fila-editable">
        <span>${escapar(nombre)}</span>
        <button class="boton-quitar" data-tipo="${tipo}" data-nombre="${escapar(nombre)}">✕</button>
      </div>
    `;
  }

  function reconstruir() {
    overlay.innerHTML = contenidoHTML();
    conectar();
  }

  function conectar() {
    overlay.querySelector("#boton-cerrar-modal").addEventListener("click", () => {
      overlay.remove();
      renderizarPrincipal();
    });

    overlay.querySelectorAll(".boton-quitar").forEach((boton) => {
      boton.addEventListener("click", () => {
        const { tipo, nombre } = boton.dataset;
        const lista = tipo === "gasto" ? datosApp.categoriasGasto : datosApp.categoriasIngreso;
        const indice = lista.indexOf(nombre);
        if (indice !== -1) lista.splice(indice, 1);
        guardar();
        reconstruir();
      });
    });

    overlay.querySelector("#anadir-cat-gasto").addEventListener("click", () => {
      const campo = overlay.querySelector("#nueva-cat-gasto");
      const nombre = campo.value.trim();
      if (nombre && !datosApp.categoriasGasto.includes(nombre)) {
        datosApp.categoriasGasto.push(nombre);
        guardar();
        reconstruir();
      }
    });

    overlay.querySelector("#anadir-cat-ingreso").addEventListener("click", () => {
      const campo = overlay.querySelector("#nueva-cat-ingreso");
      const nombre = campo.value.trim();
      if (nombre && !datosApp.categoriasIngreso.includes(nombre)) {
        datosApp.categoriasIngreso.push(nombre);
        guardar();
        reconstruir();
      }
    });
  }

  document.body.appendChild(overlay);
  reconstruir();
}

// ---------------- Gestión de gastos fijos ----------------

function abrirGestionFijos() {
  const overlay = document.createElement("div");
  overlay.className = "overlay";

  function contenidoHTML() {
    return `
      <div class="hoja-modal">
        <h2>Gastos fijos</h2>
        <p class="texto-ayuda">Se descuentan solos al empezar cada mes. Si añades uno nuevo, empezará a contar el mes que viene.</p>
        <div class="lista-editable" id="lista-fijos">
          ${datosApp.gastosFijos.map((f) => `
            <div class="fila-editable">
              <span>${escapar(f.nombre)} — ${formatoEuros(f.importe)} (${escapar(f.categoria)})</span>
              <button class="boton-quitar" data-id="${f.id}">✕</button>
            </div>
          `).join("") || '<p class="texto-vacio">Todavía no tienes gastos fijos.</p>'}
        </div>
        <input type="text" placeholder="Nombre (p.ej. Alquiler)" id="nuevo-fijo-nombre">
        <input type="number" inputmode="decimal" step="0.01" placeholder="Importe" id="nuevo-fijo-importe">
        <div class="chips-categorias" id="chips-fijo">
          ${datosApp.categoriasGasto.map((c) => `<button class="chip" data-categoria="${escapar(c)}">${escapar(c)}</button>`).join("")}
        </div>
        <button class="boton-grande" id="anadir-fijo">Añadir gasto fijo</button>
        <button class="boton-cerrar-modal" id="boton-cerrar-modal">Cerrar</button>
      </div>
    `;
  }

  let categoriaFijo = null;

  function reconstruir() {
    overlay.innerHTML = contenidoHTML();
    categoriaFijo = null;
    conectar();
  }

  function conectar() {
    overlay.querySelector("#boton-cerrar-modal").addEventListener("click", () => {
      overlay.remove();
      renderizarPrincipal();
    });

    overlay.querySelector("#chips-fijo").addEventListener("click", (evento) => {
      const chip = evento.target.closest(".chip");
      if (!chip) return;
      overlay.querySelectorAll(".chip").forEach((c) => c.classList.remove("seleccionado"));
      chip.classList.add("seleccionado");
      categoriaFijo = chip.dataset.categoria;
    });

    overlay.querySelectorAll(".boton-quitar").forEach((boton) => {
      boton.addEventListener("click", () => {
        datosApp.gastosFijos = datosApp.gastosFijos.filter((f) => f.id !== boton.dataset.id);
        guardar();
        reconstruir();
      });
    });

    overlay.querySelector("#anadir-fijo").addEventListener("click", () => {
      const nombre = overlay.querySelector("#nuevo-fijo-nombre").value.trim();
      const importe = parseFloat(overlay.querySelector("#nuevo-fijo-importe").value);
      if (!nombre || !importe || importe <= 0 || !categoriaFijo) return;
      datosApp.gastosFijos.push({ id: generarId(), nombre, importe, categoria: categoriaFijo });
      guardar();
      reconstruir();
    });
  }

  document.body.appendChild(overlay);
  reconstruir();
}

// ---------------- Ajustes (día de cobro) ----------------

function abrirAjustes() {
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="hoja-modal">
      <h2>Ajustes</h2>
      <label class="etiqueta-campo">¿Qué día del mes cobras normalmente?</label>
      <input type="number" min="1" max="31" id="campo-dia-cobro" value="${datosApp.ajustes.diaDeCobro}">
      <button class="boton-grande" id="guardar-ajustes">Guardar</button>
      <button class="boton-cerrar-modal" id="boton-cerrar-modal">Cerrar</button>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector("#boton-cerrar-modal").addEventListener("click", () => {
    overlay.remove();
    renderizarPrincipal();
  });

  overlay.querySelector("#guardar-ajustes").addEventListener("click", () => {
    const dia = parseInt(overlay.querySelector("#campo-dia-cobro").value, 10);
    if (dia >= 1 && dia <= 31) {
      datosApp.ajustes.diaDeCobro = dia;
      guardar();
    }
    overlay.remove();
    renderizarPrincipal();
  });
}

// ---------------- Copia de seguridad ----------------

function guardarCopiaSeguridad() {
  const copia = {
    movimientos: datosApp.movimientos,
    categoriasGasto: datosApp.categoriasGasto,
    categoriasIngreso: datosApp.categoriasIngreso,
    gastosFijos: datosApp.gastosFijos,
    ajustes: { diaDeCobro: datosApp.ajustes.diaDeCobro },
  };
  const fecha = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `copia-finanzas-${fecha}.json`;
  const blob = new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);

  datosApp.ajustes.ultimaCopiaTimestamp = new Date().toISOString();
  guardar();
  renderizarPrincipal();
}

function recuperarCopiaSeguridad(evento) {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const lector = new FileReader();
  lector.onload = () => {
    try {
      const datosLeidos = JSON.parse(lector.result);
      const confirmado = confirm(
        "Esto reemplazará todos tus datos actuales por los de esta copia. ¿Seguro que quieres continuar?"
      );
      if (!confirmado) return;

      datosApp = {
        ...datosPorDefecto(),
        ...datosLeidos,
        ajustes: { ...datosPorDefecto().ajustes, ...(datosLeidos.ajustes || {}) },
      };
      guardar();
      renderizarPrincipal();
      alert("Copia recuperada correctamente.");
    } catch {
      alert("Este archivo no parece una copia de seguridad válida.");
    }
  };
  lector.readAsText(archivo);
  evento.target.value = "";
}
