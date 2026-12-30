// Toda la información de la app (gastos, ingresos, categorías...) vive en una
// sola "caja" dentro de localStorage, para que sea fácil guardarla y recuperarla
// en una copia de seguridad. El PIN se guarda aparte (no viaja en las copias).

const CLAVE_DATOS = "finanzas_datos";

function generarId() {
  return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random()}`;
}

function datosPorDefecto() {
  return {
    movimientos: [], // {id, tipo: 'gasto'|'ingreso', importe, categoria, nota, fecha, esFijo}
    categoriasGasto: ["Comida", "Transporte", "Casa", "Ocio", "Salud", "Otros"],
    categoriasIngreso: ["Nómina", "Extra", "Otros"],
    gastosFijos: [], // {id, nombre, importe, categoria}
    ajustes: {
      diaDeCobro: 1,
      ultimoMesAplicado: null,
      ultimaCopiaTimestamp: null,
    },
  };
}

function cargarDatos() {
  const guardado = localStorage.getItem(CLAVE_DATOS);
  if (!guardado) return datosPorDefecto();
  try {
    const datos = JSON.parse(guardado);
    // Por si una copia antigua no tiene algún campo nuevo, completamos con los valores por defecto.
    const base = datosPorDefecto();
    return {
      ...base,
      ...datos,
      ajustes: { ...base.ajustes, ...(datos.ajustes || {}) },
    };
  } catch {
    return datosPorDefecto();
  }
}

function guardarDatos(datos) {
  localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
}

function obtenerClaveMes(fecha) {
  const d = new Date(fecha);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function sumaImportes(movimientos) {
  return movimientos.reduce((total, m) => total + m.importe, 0);
}

// Los gastos fijos se descuentan solos una vez al empezar cada mes.
// Si añades un gasto fijo nuevo a mitad de mes, empezará a descontarse el mes siguiente.
function aplicarGastosFijosDelMes(datos) {
  const ahora = new Date();
  const claveMes = obtenerClaveMes(ahora);
  if (datos.ajustes.ultimoMesAplicado === claveMes) return false;

  for (const fijo of datos.gastosFijos) {
    datos.movimientos.push({
      id: generarId(),
      tipo: "gasto",
      importe: fijo.importe,
      categoria: fijo.categoria,
      nota: `Gasto fijo: ${fijo.nombre}`,
      fecha: ahora.toISOString(),
      esFijo: true,
    });
  }
  datos.ajustes.ultimoMesAplicado = claveMes;
  return true;
}

function calcularResumenMes(datos) {
  const claveMes = obtenerClaveMes(new Date());
  const delMes = datos.movimientos.filter((m) => obtenerClaveMes(m.fecha) === claveMes);
  const ingresos = sumaImportes(delMes.filter((m) => m.tipo === "ingreso"));
  const gastos = sumaImportes(delMes.filter((m) => m.tipo === "gasto"));
  return { ingresos, gastos, disponible: ingresos - gastos, movimientosDelMes: delMes };
}

function diasHastaCobro(diaDeCobro) {
  const hoy = new Date();
  let objetivo = new Date(hoy.getFullYear(), hoy.getMonth(), diaDeCobro);
  objetivo.setHours(23, 59, 59, 999);
  if (objetivo < hoy) {
    objetivo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, diaDeCobro, 23, 59, 59, 999);
  }
  const msPorDia = 24 * 60 * 60 * 1000;
  return Math.max(1, Math.ceil((objetivo - hoy) / msPorDia));
}

function movimientosDeHoy(datos) {
  const hoy = new Date().toDateString();
  return datos.movimientos
    .filter((m) => new Date(m.fecha).toDateString() === hoy)
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}

function diasDesde(timestampISO) {
  if (!timestampISO) return Infinity;
  return Math.floor((Date.now() - new Date(timestampISO).getTime()) / 86400000);
}
