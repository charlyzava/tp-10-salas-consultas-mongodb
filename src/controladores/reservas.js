const { salasPermitidas, turnosPermitidos } = require("../modelos/reserva");

function crearControladorReservas(servicio) {
  async function listar(req, res) {
    const reservas = await servicio.listar();
    res.render("reservas/lista", {
      titulo: "Reservas de Salas",
      reservas,
    });
  }

  function mostrarFormulario(req, res) {
    res.render("reservas/nueva", {
      titulo: "Nueva reserva",
      errores: [],
      valores: {},
      salasPermitidas,
      turnosPermitidos,
    });
  }

  async function mostrarDetalle(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return res.status(404).render("no-encontrado", {
        titulo: "Reserva no encontrada",
        mensaje: "No existe una reserva con ese identificador.",
      });
    }
    res.render("reservas/detalle", {
      titulo: `Reserva ${reserva.id}`,
      reserva,
    });
  }

  async function crear(req, res) {
    await servicio.crear(req.reservaValidada);
    res.redirect("/reservas");
  }

  // Listado de la API: filtros, ordenamiento y paginación.
  async function consultarApi(req, res) {
    const permitidos = ["sala", "orden", "pagina", "limite"];
    for (const campo of Object.keys(req.query)) {
      if (!permitidos.includes(campo)) {
        return res
          .status(400)
          .json({ error: `Parámetro no permitido: ${campo}.` });
      }
      if (Array.isArray(req.query[campo])) {
        return res
          .status(400)
          .json({ error: `El parámetro ${campo} no puede repetirse.` });
      }
    }

    const { sala, orden, pagina, limite } = req.query;
    if (sala !== undefined && (typeof sala !== "string" || !sala.trim())) {
      return res.status(400).json({
        error: "El parámetro sala debe contener un único texto no vacío.",
      });
    }

    const ordenPermitido = ["estudiante", "personas-asc", "personas-desc"];
    if (orden !== undefined && !ordenPermitido.includes(orden)) {
      return res.status(400).json({ error: "Orden no permitido." });
    }

    function validarEntero(valor, predeterminado, maximo) {
      if (valor === undefined) return predeterminado;
      if (!/^\d+$/.test(valor)) return null;
      const numero = Number(valor);
      return Number.isSafeInteger(numero) && numero >= 1 && numero <= maximo
        ? numero
        : null;
    }

    const numeroPagina = validarEntero(pagina, 1, 1000);
    if (numeroPagina === null)
      return res
        .status(400)
        .json({ error: "pagina debe ser un entero entre 1 y 1000." });
    const cantidad = validarEntero(limite, 2, 20);
    if (cantidad === null)
      return res
        .status(400)
        .json({ error: "limite debe ser un entero entre 1 y 20." });

    const resultado = await servicio.consultar({
      sala,
      orden: orden ?? "estudiante",
      pagina: numeroPagina,
      limite: cantidad,
    });
    return res.json(resultado);
  }

  async function estadoApi(req, res) {
    const total = await servicio.contar();
    return res.json({
      estado: "ok",
      baseDatos: "conectada",
      totalReservas: total,
    });
  }

  async function obtenerApi(req, res) {
    const reserva = await servicio.obtenerPorId(req.params.id);
    if (!reserva) {
      return res.status(404).json({ error: "Reserva no encontrada." });
    }
    return res.json(reserva);
  }

  async function crearApi(req, res) {
    const reserva = await servicio.crear(req.reservaValidada);
    return res
      .location(`/api/reservas/${reserva.id}`)
      .status(201)
      .json(reserva);
  }

  async function eliminarApi(req, res) {
    const eliminado = await servicio.eliminar(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    res.status(204).end();
  }

  async function reemplazarApi(req, res) {
    const reserva = await servicio.reemplazar(
      req.params.id,
      req.cambiosValidos,
    );
    if (!reserva) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    res.json(reserva);
  }

  async function actualizarApi(req, res) {
    const reserva = await servicio.actualizar(
      req.params.id,
      req.cambiosValidos,
    );
    if (!reserva) {
      return res.status(404).json({ error: "Recurso no encontrado." });
    }
    res.json(reserva);
  }

  return {
    listar,
    mostrarFormulario,
    mostrarDetalle,
    crear,
    consultarApi,
    estadoApi,
    obtenerApi,
    crearApi,
    eliminarApi,
    reemplazarApi,
    actualizarApi,
  };
}

module.exports = { crearControladorReservas };
