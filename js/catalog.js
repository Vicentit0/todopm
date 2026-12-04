
import { supabase } from "./supabase.js";

const grid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const categoriesEl = document.getElementById("categories");
const resultCount = document.getElementById("resultCount");

let products = [];
let selectedCategory = "Todos";

const VISITOR_KEY = "todopm_visitor_id";
const VIEW_PREFIX = "todopm_view_";
const viewsInProgress = new Set();

// Identificador anónimo del visitante
function getVisitorId() {
    let id = localStorage.getItem(VISITOR_KEY);

    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(VISITOR_KEY, id);
    }

    return id;
}

// Registrar eventos en Supabase
async function registerEvent(productId, eventType) {
    try {
        const { error } = await supabase
            .from("product_analytics")
            .insert({
                product_id: productId,
                event_type: eventType,
                visitor_id: getVisitorId()
            });

        if (error) {
            console.error("Error registrando evento:", error);
            return false;
        }

        console.log("TodoPM analytics:", eventType, productId);
        return true;

    } catch (error) {
        console.error("Error de estadísticas:", error);
        return false;
    }
}

// Registrar una visita por producto y sesión
async function registerView(productId) {
    const key = VIEW_PREFIX + productId;

    if (sessionStorage.getItem(key) || viewsInProgress.has(productId)) {
        return;
    }

    viewsInProgress.add(productId);

    const success = await registerEvent(productId, "view");

    if (success) {
        sessionStorage.setItem(key, "1");
    }

    viewsInProgress.delete(productId);
}

// Registrar clic en Me interesa
async function registerInterest(productId) {
    const success = await registerEvent(productId, "interest_click");

    if (success) {
        alert("¡Gracias! Tu interés ha sido registrado correctamente.");
    } else {
        alert("No pudimos registrar tu interés. Inténtalo nuevamente.");
    }
}

function clp(v) {
    if (v === null || v === undefined || v === "") {
        return "Consultar precio";
    }

    return new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0
    }).format(Number(v));
}

function button(text, cls, fn) {
    const b = document.createElement("button");
    b.className = `btn ${cls}`;
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", fn);
    return b;
}

function renderCategories() {
    const names = [
        "Todos",
        ...new Set(
            products.map(p => p.category)
                .filter(Boolean)
                .sort((a, b) => a.localeCompare(b, "es"))
        )
    ];

    categoriesEl.replaceChildren();

    for (const name of names) {
        const b = document.createElement("button");

        b.className = "chip" +
            (selectedCategory === name ? " active" : "");

        b.textContent = name;
        b.type = "button";

        b.addEventListener("click", () => {
            selectedCategory = name;
            renderCategories();
            renderProducts();
        });

        categoriesEl.append(b);
    }
}

function filtered() {
    const term = searchInput.value.trim().toLocaleLowerCase("es");

    let out = products.filter(p =>
        (selectedCategory === "Todos" || p.category === selectedCategory) &&
        `${p.name || ""} ${p.description || ""} ${p.category || ""}`
            .toLocaleLowerCase("es")
            .includes(term)
    );

    switch (sortSelect.value) {
        case "price-asc":
            out.sort((a, b) =>
                (a.price_clp ?? Infinity) - (b.price_clp ?? Infinity)
            );
            break;

        case "price-desc":
            out.sort((a, b) =>
                (b.price_clp ?? -Infinity) - (a.price_clp ?? -Infinity)
            );
            break;

        case "name":
            out.sort((a, b) =>
                (a.name || "").localeCompare(b.name || "", "es")
            );
            break;

        default:
            out.sort((a, b) =>
                new Date(b.created_at || 0) -
                new Date(a.created_at || 0)
            );
    }

    return out;
}

function renderProducts() {
    const rows = filtered();

    resultCount.textContent =
        `${rows.length} producto${rows.length === 1 ? "" : "s"}`;

    grid.replaceChildren();

    if (!rows.length) {
        const e = document.createElement("div");
        e.className = "empty";
        e.style.gridColumn = "1 / -1";

        e.textContent = products.length
            ? "No encontramos productos con esos filtros. Prueba otra búsqueda."
            : "Todavía no hay productos publicados. Vuelve pronto para descubrir novedades.";

        grid.append(e);
        return;
    }

    // Detectar cuando un producto aparece en pantalla
    const observer = "IntersectionObserver" in window
        ? new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    const productId = entry.target.dataset.productId;

                    if (productId) {
                        registerView(productId);
                    }

                    observer.unobserve(entry.target);
                }
            }
        }, { threshold: 0.35 })
        : null;

    for (const p of rows) {
        const card = document.createElement("article");
        card.className = "card";
        card.dataset.productId = p.id;

        const photo = document.createElement("div");
        photo.className = "photo";

        const urls = Array.isArray(p.image_urls)
            ? p.image_urls
            : [];

        if (urls.length) {
            const img = document.createElement("img");

            img.src = urls[0];
            img.alt = p.name || "Fotografía del producto";
            img.loading = "lazy";

            img.onerror = () => {
                photo.replaceChildren();

                const f = document.createElement("span");
                f.className = "no-photo";
                f.textContent = "Imagen no disponible";

                photo.append(f);
            };

            photo.append(img);

        } else {
            const f = document.createElement("span");
            f.className = "no-photo";
            f.textContent = "Imagen próximamente";
            photo.append(f);
        }

        const body = document.createElement("div");
        body.className = "card-body";

        const cat = document.createElement("div");
        cat.className = "category";
        cat.textContent = p.category || "General";

        const title = document.createElement("h3");
        title.textContent = p.name || "Producto";

        const desc = document.createElement("p");
        desc.className = "description";
        desc.textContent =
            p.description || "Conoce más sobre este producto.";

        const price = document.createElement("div");
        price.className = "price";
        price.textContent = clp(p.price_clp);

        const actions = document.createElement("div");
        actions.className = "actions";

        actions.append(
            button("Me interesa", "btn-primary", () => {
                registerInterest(p.id);
            })
        );

        if (p.supplier_url) {
            const a = document.createElement("a");

            a.className = "btn btn-secondary";
            a.href = p.supplier_url;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = "Ver referencia";

            actions.append(a);
        }

        body.append(cat, title, desc, price, actions);
        card.append(photo, body);
        grid.append(card);

        if (observer) {
            observer.observe(card);
        } else {
            registerView(p.id);
        }
    }
}

async function init() {
    const { data, error } = await supabase
        .from("products")
        .select(
            "id,name,description,category,price_clp,supplier_url,image_urls,status,created_at"
        )
        .eq("status", "published")
        .order("created_at", { ascending: false });

    if (error) {
        grid.replaceChildren();

        const e = document.createElement("div");
        e.className = "error";
        e.style.gridColumn = "1 / -1";

        e.textContent =
            "No pudimos cargar el catálogo. Comprueba la política pública de lectura de products en Supabase.";

        grid.append(e);

        console.error("TodoPM catalog error:", error);
        return;
    }

    products = data || [];

    renderCategories();
    renderProducts();
}

searchInput.addEventListener("input", renderProducts);
sortSelect.addEventListener("change", renderProducts);

init();
