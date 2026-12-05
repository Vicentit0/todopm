
import { supabase } from "./supabase.js";

// =====================================
// ELEMENTOS Y UTILIDADES
// =====================================

const $ = (id) => document.getElementById(id);

const loginCard = $("loginCard");
const app = $("app");
const loginMessage = $("loginMessage");
const formMessage = $("formMessage");
const logoutBtn = $("logoutBtn");

function message(el, text, isError = false) {
  if (!el) return;

  el.textContent = text;
  el.classList.remove("hidden", "error");

  if (isError) el.classList.add("error");
}

function clearMessage(el) {
  if (!el) return;

  el.textContent = "";
  el.classList.add("hidden");
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function formatCLP(value) {
  return value == null
    ? "Sin precio"
    : new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
      }).format(value);
}

// =====================================
// VERIFICAR ADMINISTRADOR
// =====================================

async function isAdmin(userId) {
  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;

  return Boolean(data);
}

// =====================================
// SESIÓN
// =====================================

async function showSession(session) {
  if (!session) {
    loginCard.classList.remove("hidden");
    app.style.display = "none";
    logoutBtn.classList.add("hidden");
    return;
  }

  try {
    const allowed = await isAdmin(session.user.id);

    if (!allowed) {
      await supabase.auth.signOut();

      loginCard.classList.remove("hidden");
      app.style.display = "none";

      message(
        loginMessage,
        "Tu cuenta no está autorizada en admin_users.",
        true
      );

      return;
    }

    clearMessage(loginMessage);

    loginCard.classList.add("hidden");
    app.style.display = "block";
    logoutBtn.classList.remove("hidden");

    console.log("Administrador autorizado.");

    // Cargar productos y estadísticas
    await loadProducts();
    await loadAnalytics();

  } catch (err) {
    console.error("Error de sesión:", err);

    message(
      loginMessage,
      "No se pudo verificar el administrador: " + err.message,
      true
    );
  }
}

// =====================================
// INICIAR SESIÓN
// =====================================

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  clearMessage(loginMessage);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  if (error) {
    message(loginMessage, error.message, true);
    return;
  }

  await showSession(data.session);
});

// =====================================
// CERRAR SESIÓN
// =====================================

logoutBtn.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error(error);
    return;
  }

  await showSession(null);
});

// =====================================
// CARGAR PRODUCTOS
// =====================================

async function loadProducts() {
  console.log("Cargando productos...");

  const list = $("productsList");

  if (!list) {
    console.error("No existe productsList en admin.html");
    return;
  }

  list.innerHTML =
    '<p class="muted">Cargando productos...</p>';

  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      description,
      category,
      price_clp,
      cost_clp,
      supplier_url,
      image_urls,
      status,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error productos:", error);
    list.textContent =
      "Error al cargar productos: " + error.message;
    return;
  }

  setText("totalProducts", data.length);

  setText(
    "publishedProducts",
    data.filter(p => p.status === "published").length
  );

  if (!data.length) {
    list.innerHTML =
      '<p class="muted">Todavía no hay productos.</p>';
    return;
  }

  list.replaceChildren();

  for (const p of data) {
    const row = document.createElement("div");
    row.className = "product";

    const img = document.createElement("img");
    img.alt = p.name;
    img.src =
      Array.isArray(p.image_urls) && p.image_urls.length
        ? p.image_urls[0]
        : "";

    const info = document.createElement("div");
    info.className = "product-info";

    const title = document.createElement("strong");
    title.textContent = p.name;

    const meta = document.createElement("span");
    meta.className = "muted";
    meta.textContent =
      `${p.category} · ${formatCLP(p.price_clp)} · `;

    const status = document.createElement("span");
    status.className = "pill";
    status.textContent = p.status;

    info.append(title, meta, status);

    const edit = document.createElement("button");
    edit.className = "secondary";
    edit.type = "button";
    edit.textContent = "Editar";
    edit.addEventListener("click", () => editProduct(p));

    const del = document.createElement("button");
    del.className = "danger";
    del.type = "button";
    del.textContent = "Eliminar";
    del.addEventListener("click", () => deleteProduct(p));

    row.append(img, info, edit, del);
    list.append(row);
  }

  console.log("Productos cargados:", data.length);
}

// =====================================
// ESTADÍSTICAS DE PRODUCTOS
// =====================================

async function loadAnalytics() {
  console.log("Iniciando loadAnalytics()...");

  const table = $("analyticsTable");
  const notice = $("analyticsMessage");

  if (!table || !notice) {
    console.error(
      "Faltan analyticsTable o analyticsMessage en admin.html"
    );
    return;
  }

  table.replaceChildren();
  notice.classList.add("hidden");
  notice.classList.remove("error");

  // Valores iniciales
  setText("totalViews", "0");
  setText("totalInterests", "0");
  setText("conversionRate", "0%");
  setText("analyzedProducts", "0");

  try {
    console.log("Consultando product_analytics...");

    const { data: events, error } = await supabase
      .from("product_analytics")
      .select("product_id,event_type");

    if (error) {
      throw new Error(
        "Error consultando product_analytics: " + error.message
      );
    }

    console.log("Eventos recibidos:", events);

    const { data: products, error: productsError } =
      await supabase
        .from("products")
        .select("id,name");

    if (productsError) {
      throw new Error(
        "Error consultando productos: " + productsError.message
      );
    }

    const productMap = new Map(
      (products || []).map(p => [p.id, p.name])
    );

    const stats = new Map();

    let totalViews = 0;
    let totalInterests = 0;

    for (const event of events || []) {
      if (!event.product_id) continue;

      if (!stats.has(event.product_id)) {
        stats.set(event.product_id, {
          views: 0,
          interests: 0
        });
      }

      const item = stats.get(event.product_id);

      if (event.event_type === "view") {
        item.views++;
        totalViews++;
      }

      if (event.event_type === "interest_click") {
        item.interests++;
        totalInterests++;
      }
    }

    // Calcular conversión
    const conversion = totalViews > 0
      ? (totalInterests / totalViews) * 100
      : 0;

    // Mostrar indicadores
    setText(
      "totalViews",
      totalViews.toLocaleString("es-CL")
    );

    setText(
      "totalInterests",
      totalInterests.toLocaleString("es-CL")
    );

    setText(
      "conversionRate",
      conversion.toFixed(1) + "%"
    );

    setText(
      "analyzedProducts",
      stats.size.toLocaleString("es-CL")
    );

    // Ordenar productos por visitas
    const ranking = [...stats.entries()]
      .sort((a, b) => b[1].views - a[1].views);

    // Sin eventos
    if (!ranking.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");

      cell.colSpan = 3;
      cell.className = "muted";
      cell.style.padding = "15px";
      cell.textContent =
        "Todavía no hay estadísticas registradas.";

      row.append(cell);
      table.append(row);

      console.log("No existen eventos registrados.");
      return;
    }

    // Crear tabla de rendimiento
    for (const [productId, values] of ranking) {
      const row = document.createElement("tr");

      row.style.borderBottom =
        "1px solid #e7ece8";

      const name = document.createElement("td");
      name.style.padding = "13px 6px";
      name.textContent =
        productMap.get(productId) || "Producto eliminado";

      const views = document.createElement("td");
      views.style.padding = "13px 6px";
      views.textContent =
        values.views.toLocaleString("es-CL");

      const interests = document.createElement("td");
      interests.style.padding = "13px 6px";
      interests.textContent =
        values.interests.toLocaleString("es-CL");

      row.append(name, views, interests);
      table.append(row);
    }

    console.log("Estadísticas cargadas correctamente.");
    console.log("Visitas:", totalViews);
    console.log("Interesados:", totalInterests);
    console.log("Conversión:", conversion);

  } catch (err) {
    console.error("ERROR EN LOAD ANALYTICS:", err);

    notice.textContent =
      "Error al cargar estadísticas: " + err.message;

    notice.classList.remove("hidden");
    notice.classList.add("error");

    table.textContent =
      "No se pudieron cargar los datos.";
  }
}

// =====================================
// SUBIR IMÁGENES
// =====================================

async function uploadImages(files) {
  const urls = [];

  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      throw new Error(
        "Selecciona solamente archivos de imagen."
      );
    }

    if (file.size > 8 * 1024 * 1024) {
      throw new Error(
        `${file.name} supera el límite de 8 MB.`
      );
    }

    const safeName = file.name.toLowerCase()
      .replace(/[^a-z0-9._-]/g, "-");

    const path =
      `${crypto.randomUUID()}-${safeName}`;

    const { error } = await supabase.storage
      .from("product-images")
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(path);

    urls.push(data.publicUrl);
  }

  return urls;
}

// =====================================
// FORMULARIO
// =====================================

function resetForm() {
  $("productForm").reset();

  $("productId").value = "";
  $("formTitle").textContent = "Agregar producto";
  $("saveBtn").textContent = "Guardar producto";

  $("cancelEditBtn").classList.add("hidden");

  clearMessage(formMessage);
}

function editProduct(p) {
  $("productId").value = p.id;
  $("name").value = p.name || "";
  $("description").value = p.description || "";
  $("category").value = p.category || "";
  $("price").value = p.price_clp ?? "";
  $("cost").value = p.cost_clp ?? "";
  $("supplier").value = p.supplier_url || "";
  $("status").value = p.status || "draft";

  $("formTitle").textContent = "Editar producto";
  $("saveBtn").textContent = "Guardar cambios";

  $("cancelEditBtn").classList.remove("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

$("cancelEditBtn").addEventListener("click", resetForm);

// =====================================
// ACTUALIZAR INFORMACIÓN
// =====================================

$("refreshBtn").addEventListener("click", async () => {
  await loadProducts();
  await loadAnalytics();
});

const refreshAnalyticsBtn = $("refreshAnalyticsBtn");

if (refreshAnalyticsBtn) {
  refreshAnalyticsBtn.addEventListener(
    "click",
    loadAnalytics
  );
}

// =====================================
// GUARDAR PRODUCTOS
// =====================================

$("productForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  clearMessage(formMessage);

  const saveBtn = $("saveBtn");

  saveBtn.disabled = true;
  saveBtn.textContent = "Guardando...";

  try {
    const id = $("productId").value;

    let existing = null;

    if (id) {
      const { data, error } = await supabase
        .from("products")
        .select("image_urls")
        .eq("id", id)
        .single();

      if (error) throw error;

      existing = data;
    }

    const selectedFiles = [...$("images").files];

    const uploaded = selectedFiles.length
      ? await uploadImages(selectedFiles)
      : [];

    const payload = {
      name: $("name").value.trim(),
      description: $("description").value.trim() || null,
      category: $("category").value,

      price_clp: $("price").value
        ? Number($("price").value)
        : null,

      cost_clp: $("cost").value
        ? Number($("cost").value)
        : null,

      supplier_url: $("supplier").value.trim() || null,

      image_urls: [
        ...(existing?.image_urls || []),
        ...uploaded
      ],

      status: $("status").value,
      updated_at: new Date().toISOString()
    };

    const result = id
      ? await supabase
          .from("products")
          .update(payload)
          .eq("id", id)
      : await supabase
          .from("products")
          .insert(payload);

    if (result.error) throw result.error;

    message(
      formMessage,
      id
        ? "Producto actualizado correctamente."
        : "Producto guardado correctamente."
    );

    resetForm();

    await loadProducts();
    await loadAnalytics();

  } catch (err) {
    console.error("Error guardando producto:", err);

    message(
      formMessage,
      "No se pudo guardar: " + err.message,
      true
    );

  } finally {
    saveBtn.disabled = false;

    saveBtn.textContent = $("productId").value
      ? "Guardar cambios"
      : "Guardar producto";
  }
});

// =====================================
// ELIMINAR PRODUCTOS
// =====================================

async function deleteProduct(p) {
  if (!confirm(
    `¿Eliminar "${p.name}" del catálogo? Esta acción no se puede deshacer.`
  )) return;

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", p.id);

  if (error) {
    alert("No se pudo eliminar: " + error.message);
    return;
  }

  await loadProducts();
  await loadAnalytics();
}

// =====================================
// INICIAR APLICACIÓN
// =====================================

console.log("TodoPM Admin JS iniciado correctamente.");

const {
  data: { session },
  error: sessionError
} = await supabase.auth.getSession();

if (sessionError) {
  console.error("Error obteniendo sesión:", sessionError);
} else {
  await showSession(session);
}

supabase.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => {
    showSession(session);
  }, 0);
});

