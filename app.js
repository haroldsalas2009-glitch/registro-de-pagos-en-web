window.SUPABASE_URL = "https://ybpvqtogqofxwafdqnax.supabase.co";
window.SUPABASE_KEY = "sb_publishable_yJVDN0RX2ZocBVH4mwaFIg_FQx5Z3-D";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let tarifas = [];
let registros = [];
let metas = [];
let depositos = [];
let gastos = [];
let saldos = [];

// Muestra hasta 2 decimales solo cuando existen (ej. $40.000 o $4.444,44)
const fmtCOP = (n) => {
  const num = Number(n) || 0;
  const tieneDecimales = Math.abs(num % 1) > 0.001;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: tieneDecimales ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
};

// Inicialización
document.addEventListener("DOMContentLoaded", async () => {
  const hoy = new Date().toISOString().split("T")[0];
  document.getElementById("reg-fecha").value = hoy;
  document.getElementById("gasto-fecha").value = hoy;
  bindEvents();
  await verificarSesion();
});

function bindEvents() {
  document.getElementById("btn-toggle-tarifas").addEventListener("click", () => {
    document.getElementById("panel-tarifas").classList.toggle("hidden");
  });

  document.getElementById("btn-toggle-meta").addEventListener("click", () => {
    document.getElementById("form-meta").classList.toggle("hidden");
  });

  document.getElementById("reg-modalidad").addEventListener("change", aplicarTarifaModalidad);
  document.getElementById("reg-cantidad").addEventListener("input", actualizarPreview);
  document.getElementById("reg-tarifa").addEventListener("input", actualizarPreview);
  document.getElementById("filtro-estado").addEventListener("change", renderRegistros);

  document.getElementById("form-registro").addEventListener("submit", guardarRegistro);
  document.getElementById("form-meta").addEventListener("submit", guardarMeta);
  document.getElementById("form-gasto").addEventListener("submit", guardarGasto);
  document.getElementById("form-saldo").addEventListener("submit", guardarSaldo);

  // Eventos de Flip 3D Login / Registro / Logout
  const flipCard = document.getElementById("flip-card");
  const btnToRegister = document.getElementById("btn-to-register");
  const btnToLogin = document.getElementById("btn-to-login");

  if (btnToRegister && flipCard) {
    btnToRegister.addEventListener("click", () => {
      document.getElementById("login-error").classList.add("hidden");
      flipCard.classList.add("is-flipped");
    });
  }

  if (btnToLogin && flipCard) {
    btnToLogin.addEventListener("click", () => {
      document.getElementById("register-error").classList.add("hidden");
      document.getElementById("register-success").classList.add("hidden");
      flipCard.classList.remove("is-flipped");
    });
  }

  const formLogin = document.getElementById("form-login");
  if (formLogin) {
    formLogin.addEventListener("submit", iniciarSesion);
  }

  const formRegister = document.getElementById("form-register");
  if (formRegister) {
    formRegister.addEventListener("submit", crearCuenta);
  }

  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", cerrarSesion);
  }
}

async function verificarSesion() {
  const loginScreen = document.getElementById("login-screen");
  const appContent = document.getElementById("app-content");

  const { data: { session } } = await db.auth.getSession();
  if (session) {
    if (loginScreen) loginScreen.style.display = "none";
    if (appContent) appContent.style.display = "block";
    await cargarTodo();
  } else {
    if (loginScreen) loginScreen.style.display = "flex";
    if (appContent) appContent.style.display = "none";
  }
}

async function iniciarSesion(e) {
  e.preventDefault();
  const loginError = document.getElementById("login-error");
  loginError.classList.add("hidden");

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    loginError.textContent = "Correo o contraseña incorrectos.";
    loginError.classList.remove("hidden");
    return;
  }

  await verificarSesion();
}

async function crearCuenta(e) {
  e.preventDefault();
  const registerError = document.getElementById("register-error");
  const registerSuccess = document.getElementById("register-success");
  registerError.classList.add("hidden");
  registerSuccess.classList.add("hidden");

  const email = document.getElementById("reg-auth-email").value.trim();
  const password = document.getElementById("reg-auth-password").value;

  const { data, error } = await db.auth.signUp({ email, password });
  if (error) {
    registerError.textContent = "Error al crear cuenta: " + error.message;
    registerError.classList.remove("hidden");
    return;
  }

  if (data.session) {
    await crearTarifasIniciales();
    await verificarSesion();
  } else {
    registerSuccess.textContent = "Cuenta creada. Revisa tu correo para confirmarla e inicia sesión.";
    registerSuccess.classList.remove("hidden");
  }
}

async function crearTarifasIniciales() {
  const modalidades = ["Día", "Medio día", "Horas", "Semanal", "Mensual"];
  const { data: existentes } = await db.from("tarifas").select("id");
  if (existentes && existentes.length > 0) return;

  await db.from("tarifas").insert(
    modalidades.map((modalidad) => ({ modalidad, valor: 0 }))
  );
}

async function cerrarSesion() {
  await db.auth.signOut();
  const flipCard = document.getElementById("flip-card");
  if (flipCard) flipCard.classList.remove("is-flipped");
  await verificarSesion();
}

async function cargarTodo() {
  const [tRes, rRes, mRes, dRes, gRes, sRes] = await Promise.all([
    db.from("tarifas").select("*").order("id"),
    db.from("registros").select("*").order("fecha", { ascending: false }).order("id", { ascending: false }),
    db.from("metas").select("*").order("id", { ascending: false }),
    db.from("depositos").select("*").order("fecha", { ascending: false }).order("id", { ascending: false }),
    db.from("gastos").select("*").order("fecha", { ascending: false }).order("id", { ascending: false }),
    db.from("saldos_iniciales").select("*").order("fecha", { ascending: false }).order("id", { ascending: false }),
  ]);

  if (tRes.error) console.error("Error tarifas:", tRes.error);
  if (rRes.error) console.error("Error registros:", rRes.error);
  if (mRes.error) console.error("Error metas:", mRes.error);
  if (dRes.error) console.error("Error depositos:", dRes.error);
  if (gRes.error) console.error("Error gastos:", gRes.error);
  if (sRes.error) console.error("Error saldos_iniciales:", sRes.error);

  tarifas = tRes.data || [];
  registros = rRes.data || [];
  metas = mRes.data || [];
  depositos = dRes.data || [];
  gastos = gRes.data || [];
  saldos = sRes.data || [];

  // Si es un usuario nuevo sin tarifas, se las creamos automáticamente
  if (!tarifas.length) {
    await crearTarifasIniciales();
    const { data } = await db.from("tarifas").select("*").order("id");
    tarifas = data || [];
  }

  renderTarifas();
  aplicarTarifaModalidad();
  renderKPIs();
  renderSaldos();
  renderMetas();
  renderGastos();
  renderRegistros();
}

function aplicarTarifaModalidad() {
  const mod = document.getElementById("reg-modalidad").value;
  const encontrada = tarifas.find((t) => t.modalidad === mod);
  document.getElementById("reg-tarifa").value = encontrada ? encontrada.valor : 0;
  actualizarPreview();
}

function actualizarPreview() {
  const cant = parseFloat(document.getElementById("reg-cantidad").value) || 0;
  const tarifa = parseFloat(document.getElementById("reg-tarifa").value) || 0;
  document.getElementById("preview-total").textContent = fmtCOP(cant * tarifa);
}

function renderTarifas() {
  const cont = document.getElementById("lista-tarifas");
  cont.innerHTML = tarifas
    .map(
      (t) => `
      <div class="tarifa-item">
        <span>${t.modalidad}</span>
        <input type="number" step="any" id="tar-${t.id}" value="${t.valor}" min="0" />
        <button class="btn-small" onclick="actualizarTarifa(${t.id})">Guardar</button>
      </div>`
    )
    .join("");
}

window.actualizarTarifa = async (id) => {
  const valor = parseFloat(document.getElementById(`tar-${id}`).value) || 0;
  const { error } = await db.from("tarifas").update({ valor }).eq("id", id);
  if (error) return alert("No se pudo actualizar la tarifa: " + error.message);
  await cargarTodo();
};

function calcularTotales() {
  const total = registros.reduce((acc, r) => acc + Number(r.pago_debido || 0), 0);
  const pagado = registros
    .filter((r) => r.estado === "Pagado")
    .reduce((acc, r) => acc + Number(r.pago_debido || 0), 0);
  const totalDepositado = depositos
    .filter((d) => d.estado === "Depositado")
    .reduce((acc, d) => acc + Number(d.monto || 0), 0);
  const totalGastos = gastos.reduce((acc, g) => acc + Number(g.monto || 0), 0);
  const gastosMensuales = gastos
    .filter((g) => g.frecuencia === "Mensual")
    .reduce((acc, g) => acc + Number(g.monto || 0), 0);

  const totalGuardado = saldos.reduce((acc, s) => acc + Number(s.monto || 0), 0);
  const guardadoFisico = saldos
    .filter((s) => s.ubicacion === "Físico")
    .reduce((acc, s) => acc + Number(s.monto || 0), 0);
  const guardadoDigital = saldos
    .filter((s) => s.ubicacion === "Digital")
    .reduce((acc, s) => acc + Number(s.monto || 0), 0);

  return {
    total: total + totalGuardado,
    pagado: pagado + totalGuardado,
    espera: total - pagado,
    totalDepositado,
    totalGastos,
    gastosMensuales,
    totalGuardado,
    guardadoFisico,
    guardadoDigital,
    libre: pagado + totalGuardado - totalGastos - totalDepositado,
  };
}

function renderKPIs() {
  const { total, pagado, espera, totalGastos, libre } = calcularTotales();
  document.getElementById("kpi-total").textContent = fmtCOP(total);
  document.getElementById("kpi-pagado").textContent = fmtCOP(pagado);
  document.getElementById("kpi-espera").textContent = fmtCOP(espera);
  document.getElementById("kpi-gastos").textContent = fmtCOP(totalGastos);
  document.getElementById("kpi-libre").textContent = fmtCOP(libre);
}

function renderSaldos() {
  const { guardadoFisico, guardadoDigital } = calcularTotales();
  document.getElementById("resumen-guardado").textContent =
    `Físico: ${fmtCOP(guardadoFisico)} · Digital: ${fmtCOP(guardadoDigital)}`;

  const tbody = document.getElementById("tabla-saldos");
  if (!saldos.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--muted);text-align:center;">Sin dinero guardado registrado todavía</td></tr>`;
    return;
  }

  tbody.innerHTML = saldos
    .map(
      (s) => `
      <tr>
        <td>${s.fecha}</td>
        <td>${s.descripcion}${s.nota ? `<div class="muted" style="margin:0;font-size:0.75rem;">${s.nota}</div>` : ""}</td>
        <td><span class="badge ${s.ubicacion === "Digital" ? "mensual" : "pagado"}" style="cursor:default;">${s.ubicacion}</span></td>
        <td><strong>${fmtCOP(s.monto)}</strong></td>
        <td><button class="btn-danger" onclick="eliminarSaldo(${s.id})">Eliminar</button></td>
      </tr>`
    )
    .join("");
}

async function guardarSaldo(e) {
  e.preventDefault();
  const payload = {
    descripcion: document.getElementById("saldo-descripcion").value.trim(),
    ubicacion: document.getElementById("saldo-ubicacion").value,
    monto: parseFloat(document.getElementById("saldo-monto").value),
    nota: document.getElementById("saldo-nota").value.trim() || null,
  };

  const { error } = await db.from("saldos_iniciales").insert([payload]);
  if (error) return alert("Error al guardar: " + error.message);

  document.getElementById("form-saldo").reset();
  await cargarTodo();
}

window.eliminarSaldo = async (id) => {
  if (!confirm("¿Eliminar este saldo guardado?")) return;
  const { error } = await db.from("saldos_iniciales").delete().eq("id", id);
  if (error) return alert("No se pudo eliminar.");
  await cargarTodo();
};

function renderGastos() {
  const { gastosMensuales } = calcularTotales();
  document.getElementById("resumen-gastos-mes").textContent = `Mensuales fijos: ${fmtCOP(gastosMensuales)}`;

  const tbody = document.getElementById("tabla-gastos");
  if (!gastos.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--muted);text-align:center;">Sin gastos registrados todavía</td></tr>`;
    return;
  }

  tbody.innerHTML = gastos
    .map(
      (g) => `
      <tr>
        <td>${g.fecha}</td>
        <td>${g.descripcion}${g.nota ? `<div class="muted" style="margin:0;font-size:0.75rem;">${g.nota}</div>` : ""}</td>
        <td>${g.categoria}</td>
        <td><span class="badge ${g.frecuencia === "Mensual" ? "mensual" : "unico"}" style="cursor:default;">${g.frecuencia}</span></td>
        <td><strong>${fmtCOP(g.monto)}</strong></td>
        <td><button class="btn-danger" onclick="eliminarGasto(${g.id})">Eliminar</button></td>
      </tr>`
    )
    .join("");
}

async function guardarGasto(e) {
  e.preventDefault();
  const payload = {
    fecha: document.getElementById("gasto-fecha").value,
    descripcion: document.getElementById("gasto-descripcion").value.trim(),
    categoria: document.getElementById("gasto-categoria").value,
    monto: parseFloat(document.getElementById("gasto-monto").value),
    frecuencia: document.getElementById("gasto-frecuencia").value,
    nota: document.getElementById("gasto-nota").value.trim() || null,
  };

  const { error } = await db.from("gastos").insert([payload]);
  if (error) return alert("Error al guardar gasto: " + error.message);

  document.getElementById("gasto-descripcion").value = "";
  document.getElementById("gasto-monto").value = "";
  document.getElementById("gasto-nota").value = "";
  await cargarTodo();
}

window.eliminarGasto = async (id) => {
  if (!confirm("¿Eliminar este gasto?")) return;
  const { error } = await db.from("gastos").delete().eq("id", id);
  if (error) return alert("No se pudo eliminar el gasto.");
  await cargarTodo();
};

function renderMetas() {
  const cont = document.getElementById("lista-metas");

  if (!metas.length) {
    cont.innerHTML = `<p class="muted">Aún no tienes metas. Crea una con el botón "+ Nueva meta".</p>`;
    return;
  }

  cont.innerHTML = metas
    .map((m) => {
      const depsMeta = depositos.filter((d) => d.meta_id === m.id);
      const depositado = depsMeta
        .filter((d) => d.estado === "Depositado")
        .reduce((acc, d) => acc + Number(d.monto || 0), 0);
      const porDepositar = depsMeta
        .filter((d) => d.estado === "Por depositar")
        .reduce((acc, d) => acc + Number(d.monto || 0), 0);

      const baseCalculo = m.contar_desde === "Total" ? depositado + porDepositar : depositado;
      const objetivo = Number(m.monto_objetivo) || 1;
      const pct = Math.min(100, Math.round((baseCalculo / objetivo) * 100));
      const falta = Math.max(0, objetivo - baseCalculo);

      const esCompletada = Boolean(m.completada);
      const pctVisual = esCompletada ? 100 : pct;

      const listaDepsHtml = depsMeta.length
        ? `<div class="deposit-list">
            ${depsMeta
              .map(
                (d) => `
              <div class="deposit-row">
                <span>${d.fecha} · <strong>${fmtCOP(d.monto)}</strong> ${d.nota ? `(${d.nota})` : ""}</span>
                <div class="meta-actions">
                  <span class="badge ${d.estado === "Depositado" ? "pagado" : "espera"}"
                        title="Clic para cambiar estado"
                        onclick="cambiarEstadoDeposito(${d.id}, '${d.estado}')">${d.estado}</span>
                  <button class="btn-danger" onclick="eliminarDeposito(${d.id})">✕</button>
                </div>
              </div>`
              )
              .join("")}
          </div>`
        : "";

      return `
        <div class="meta-item ${esCompletada ? "completada" : ""}">
          <div class="meta-top">
            <div>
              <strong>${m.nombre}</strong>
              ${esCompletada ? `<span class="badge pagado" style="margin-left:6px;cursor:default;">✓ Completada</span>` : ""}
            </div>
            <div class="meta-actions">
              <button
                class="btn-done ${esCompletada ? "active" : ""}"
                onclick="toggleCompletadaMeta(${m.id}, ${esCompletada})">
                ${esCompletada ? "Reabrir" : "✓ Completada"}
              </button>
              ${!esCompletada ? `<button class="btn-small" onclick="toggleFormDeposito(${m.id})">+ Depositar</button>` : ""}
              <button class="btn-danger" onclick="eliminarMeta(${m.id})">Eliminar</button>
            </div>
          </div>
          <div class="meta-info">
            Depositado: <strong>${fmtCOP(depositado)}</strong>
            ${porDepositar > 0 ? ` · Por depositar: <strong>${fmtCOP(porDepositar)}</strong>` : ""}
            · Meta: ${fmtCOP(objetivo)} · <strong>${pctVisual}%</strong>
            ${esCompletada ? "" : ` · Falta: ${fmtCOP(falta)}`}
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pctVisual}%"></div>
          </div>

          <form id="form-dep-${m.id}" class="deposit-form hidden" onsubmit="guardarDeposito(event, ${m.id})">
            <input type="number" step="any" id="dep-monto-${m.id}" placeholder="Monto ($)" min="0.01" required />
            <select id="dep-estado-${m.id}">
              <option value="Depositado">Depositado</option>
              <option value="Por depositar">Por depositar</option>
            </select>
            <input type="text" id="dep-nota-${m.id}" placeholder="Nota (opcional)" />
            <button type="submit" class="btn-primary">Agregar</button>
          </form>

          ${listaDepsHtml}
        </div>`;
    })
    .join("");
}

function renderRegistros() {
  const filtro = document.getElementById("filtro-estado").value;
  const tbody = document.getElementById("tabla-registros");

  const filtrados =
    filtro === "Todos" ? registros : registros.filter((r) => r.estado === filtro);

  if (!filtrados.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:var(--muted);text-align:center;">Sin registros todavía</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados
    .map((r) => {
      const clase = r.estado === "Pagado" ? "pagado" : "espera";
      return `
        <tr>
          <td>${r.fecha}</td>
          <td>${r.descripcion}${r.notas ? `<div class="muted" style="margin:0;font-size:0.75rem;">${r.notas}</div>` : ""}</td>
          <td>${r.modalidad}</td>
          <td>${r.cantidad}</td>
          <td><strong>${fmtCOP(r.pago_debido)}</strong></td>
          <td><span class="badge ${clase}" title="Clic para cambiar estado" onclick="cambiarEstado(${r.id}, '${r.estado}')">${r.estado}</span></td>
          <td><button class="btn-danger" onclick="eliminarRegistro(${r.id})">Eliminar</button></td>
        </tr>`;
    })
    .join("");
}

async function guardarRegistro(e) {
  e.preventDefault();
  const payload = {
    fecha: document.getElementById("reg-fecha").value,
    descripcion: document.getElementById("reg-descripcion").value.trim(),
    modalidad: document.getElementById("reg-modalidad").value,
    cantidad: parseFloat(document.getElementById("reg-cantidad").value),
    tarifa_unitaria: parseFloat(document.getElementById("reg-tarifa").value),
    estado: document.getElementById("reg-estado").value,
    notas: document.getElementById("reg-notas").value.trim() || null,
  };

  const { error } = await db.from("registros").insert([payload]);
  if (error) return alert("Error al guardar: " + error.message);

  document.getElementById("reg-descripcion").value = "";
  document.getElementById("reg-notas").value = "";
  document.getElementById("reg-cantidad").value = 1;
  await cargarTodo();
}

window.cambiarEstado = async (id, estadoActual) => {
  const nuevo = estadoActual === "Pagado" ? "En espera" : "Pagado";
  const { error } = await db.from("registros").update({ estado: nuevo }).eq("id", id);
  if (error) return alert("No se pudo cambiar el estado.");
  await cargarTodo();
};

window.eliminarRegistro = async (id) => {
  if (!confirm("¿Eliminar este registro?")) return;
  const { error } = await db.from("registros").delete().eq("id", id);
  if (error) return alert("No se pudo eliminar.");
  await cargarTodo();
};

async function guardarMeta(e) {
  e.preventDefault();
  const payload = {
    nombre: document.getElementById("meta-nombre").value.trim(),
    monto_objetivo: parseFloat(document.getElementById("meta-objetivo").value),
    contar_desde: document.getElementById("meta-contar").value,
  };

  const { error } = await db.from("metas").insert([payload]);
  if (error) return alert("Error al guardar meta: " + error.message);

  document.getElementById("form-meta").reset();
  document.getElementById("form-meta").classList.add("hidden");
  await cargarTodo();
}

window.toggleCompletadaMeta = async (id, estadoActual) => {
  const { error } = await db
    .from("metas")
    .update({ completada: !estadoActual })
    .eq("id", id);
  if (error) return alert("No se pudo actualizar la meta: " + error.message);
  await cargarTodo();
};

window.eliminarMeta = async (id) => {
  if (!confirm("¿Eliminar esta meta y sus depósitos?")) return;
  const { error } = await db.from("metas").delete().eq("id", id);
  if (error) return alert("No se pudo eliminar.");
  await cargarTodo();
};

window.toggleFormDeposito = (metaId) => {
  document.getElementById(`form-dep-${metaId}`).classList.toggle("hidden");
};

window.guardarDeposito = async (e, metaId) => {
  e.preventDefault();
  const monto = parseFloat(document.getElementById(`dep-monto-${metaId}`).value);
  const estado = document.getElementById(`dep-estado-${metaId}`).value;
  const nota = document.getElementById(`dep-nota-${metaId}`).value.trim() || null;

  const { error } = await db.from("depositos").insert([{ meta_id: metaId, monto, estado, nota }]);
  if (error) return alert("Error al guardar depósito: " + error.message);
  await cargarTodo();
};

window.cambiarEstadoDeposito = async (id, estadoActual) => {
  const nuevo = estadoActual === "Depositado" ? "Por depositar" : "Depositado";
  const { error } = await db.from("depositos").update({ estado: nuevo }).eq("id", id);
  if (error) return alert("No se pudo cambiar el estado.");
  await cargarTodo();
};

window.eliminarDeposito = async (id) => {
  if (!confirm("¿Eliminar este depósito?")) return;
  const { error } = await db.from("depositos").delete().eq("id", id);
  if (error) return alert("No se pudo eliminar.");
  await cargarTodo();
};