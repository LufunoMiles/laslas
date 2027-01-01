(async () => {
  if (!await storeSession.requireAccount("admin")) return;
  let products = [];
  const sales = [];
  let lowStockOnly = false;
  const sidebarToggle = $("adminSidebarToggle");
  let sidebarCollapsed = false;
  try { sidebarCollapsed = localStorage.getItem("laslas_admin_sidebar_collapsed") === "true"; } catch {}
  function setSidebarCollapsed(collapsed) {
    sidebarCollapsed = collapsed;
    $("pageContent").classList.toggle("sidebar-collapsed", collapsed);
    sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    sidebarToggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    sidebarToggle.innerHTML = `<i class="fa-solid ${collapsed ? "fa-angles-right" : "fa-angles-left"}" aria-hidden="true"></i>`;
    try { localStorage.setItem("laslas_admin_sidebar_collapsed", String(collapsed)); } catch {}
  }
  setSidebarCollapsed(sidebarCollapsed);
  sidebarToggle.onclick = () => setSidebarCollapsed(!sidebarCollapsed);
  function showAdminError(message) {
    $("adminFeedback").hidden = false;
    showErrorCard("adminFeedback", { title: "That change didn’t save", message, action: "Dismiss", onAction: () => { $("adminFeedback").hidden = true; } });
  }
  async function loadOrders() {
    for (let offset = 0; ; offset += 500) {
      const rows = await storeSession.request("/admin/orders?offset=" + offset);
      sales.push(...rows.map(row => ({ ...row, total: Number(row.total) })));
      if (rows.length < 500) break;
    }
  }
  async function reloadProducts() {
    products = await storeData.products();
    renderAdmin();
  }
  async function loadProductRequests() {
    const requests = await storeSession.request("/admin/product-requests");
    $("requestsBody").innerHTML = requests.map(request => `<tr><td><strong>${safe(request.item)}</strong></td><td>${safe(request.email)}</td><td>${new Date(request.created_at).toLocaleString()}</td></tr>`).join("");
    $("requestsEmpty").style.display = requests.length ? "none" : "block";
  }
  async function loadStoreSettings() {
    const settings = await storeData.settings();
    $("deliveryFeeInput").value = settings.deliveryFee.toFixed(2);
  }

  function renderCategoryOptions() {
    const categories = new Set(products.map(product => product.category).filter(Boolean));
    $("categoryOptions").innerHTML = [...categories].map(category => `<option value="${safe(category)}">`).join("");
  }

  function localDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function productPriceMarkup(product) {
    if (product.specialPrice == null) return money(product.price);
    const current = storeData.currentPrice(product);
    const state = product.specialStartsAt && Date.parse(product.specialStartsAt) > Date.now()
      ? "Scheduled"
      : product.specialEndsAt && Date.parse(product.specialEndsAt) < Date.now() ? "Ended" : "Special";
    return state === "Special"
      ? `<div class="admin-price-stack"><strong class="special-active">${money(current)}</strong><small class="special-active">Special · was ${money(product.price)}</small></div>`
      : `<div class="admin-price-stack"><strong>${money(product.price)}</strong><small class="special-pending">${state}: ${money(product.specialPrice)}</small></div>`;
  }
  $("pageContent").querySelector(".admin-side-nav").addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link) return;
    $("pageContent").querySelectorAll(".admin-side-nav a").forEach(item => item.classList.toggle("active", item === link));
  });

  function renderAdmin(){const q=$("adminSearch").value.toLowerCase();const list=products.filter(p=>(!lowStockOnly||p.stock<=5)&&`${p.name} ${p.category}`.toLowerCase().includes(q));$("inventoryBody").innerHTML=list.map(p=>`<tr><td><strong>${safe(p.name)}</strong></td><td>${safe(p.category)}</td><td>${productPriceMarkup(p)}</td><td>${p.stock}</td><td><span class="status ${p.stock<=5?"low":""}">${p.stock<=5?"Low stock":"In stock"}</span></td><td><div class="table-actions"><button class="secondary" data-restock="${p.id}" title="Restock +5">+5</button><button class="secondary" data-edit="${p.id}" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="danger-btn" data-delete="${p.id}" title="Delete"><i class="fa-solid fa-trash"></i></button></div></td></tr>`).join("");$("inventoryEmpty").hidden=list.length>0;$("inventoryEmpty").textContent=lowStockOnly&&!list.length?"No low-stock products right now.":products.length?"No products match your search.":"No products yet. Use Add product to get started.";$("revenueStat").textContent=money(sales.filter(s=>s.status!=="cancelled").reduce((n,s)=>n+s.total,0));$("ordersStat").textContent=sales.length;$("productsStat").textContent=products.length;$("lowStockStat").textContent=products.filter(p=>p.stock<=5).length;$("salesBody").innerHTML=sales.slice(0,30).map(s=>`<tr><td><strong>${safe(s.id.slice(0,8).toUpperCase())}</strong></td><td>${new Date(s.date).toLocaleString()}</td><td>${safe(s.customer)}</td><td>${s.fulfillment === "delivery" ? `Delivery${s.delivery_address ? `<small class="admin-address">${safe(s.delivery_address)}</small>` : ""}` : "Collection"}</td><td>${safe(s.payment)}</td><td>${s.items.reduce((n,i)=>n+i.qty,0)}</td><td><strong>${money(s.total)}</strong></td><td><span class="status status-${safe(s.status)}">${safe(({received:"Received",preparing:"Preparing",ready:"Ready",completed:"Completed",cancelled:"Cancelled"})[s.status]||s.status)}</span></td><td><select aria-label="Update order status" data-next-status="${safe(s.id)}" ${["completed","cancelled"].includes(s.status)?"disabled":""}><option value="preparing" ${s.status==="preparing"?"selected":""}>Preparing</option><option value="ready" ${s.status==="ready"?"selected":""}>Ready</option><option value="completed">Completed</option><option value="cancelled">Cancel and restock</option></select><button class="secondary" data-save-status="${safe(s.id)}" ${["completed","cancelled"].includes(s.status)?"disabled":""}>Save</button></td><td><button class="secondary" data-receipt="${safe(s.id)}" aria-label="Print receipt"><i class="fa-solid fa-print"></i></button></td></tr>`).join("");$("salesEmpty").style.display=sales.length?"none":"block";renderCategoryOptions()}
  function openProduct(id=null){const p=products.find(x=>x.id===id);$("productForm").reset();$("editProductId").value=p?.id||"";$("productModalTitle").textContent=p?"Edit product":"Add product";if(p){$("pName").value=p.name;$("pCategory").value=p.category;$("pPrice").value=p.price;$("pStock").value=p.stock;$("pIcon").value=p.icon||"fa-box";$("pImageUrl").value=p.imageUrl||"";$("pSpecialPrice").value=p.specialPrice??"";$("pSpecialStart").value=localDateTime(p.specialStartsAt);$("pSpecialEnd").value=localDateTime(p.specialEndsAt)}updateSpecialControls();openModal("productModal")}
  function updateSpecialControls() {
    const hasSpecial = $("pSpecialPrice").value.trim() !== "";
    $("pSpecialStart").disabled = !hasSpecial;
    $("pSpecialEnd").disabled = !hasSpecial;
    if (!hasSpecial) { $("pSpecialStart").value = ""; $("pSpecialEnd").value = ""; }
  }
  $("pSpecialPrice").addEventListener("input", updateSpecialControls);
  $("addProductBtn").onclick=()=>openProduct();$("adminSearch").addEventListener("input",()=>{lowStockOnly=false;renderAdmin()});
  $("lowStockCard").addEventListener("click",()=>{lowStockOnly=true;$("adminSearch").value="";renderAdmin()});
  $("productsCard").addEventListener("click",()=>{lowStockOnly=false;$("adminSearch").value="";renderAdmin()});
  $("inventoryBody").addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit]");
    const restock = event.target.closest("[data-restock]");
    const remove = event.target.closest("[data-delete]");
    if (edit) return openProduct(Number(edit.dataset.edit));
    const button = restock || remove;
    if (!button || button.disabled) return;
    const product = products.find(item => item.id === Number(restock?.dataset.restock ?? remove?.dataset.delete));
    if (!product || (remove && !confirm("Delete " + product.name + " from inventory?"))) return;
    button.disabled = true;
    try {
      const path = "/admin/products/" + product.id;
      if (restock) await storeSession.request(path + "/restock", { method: "POST" });
      else await storeSession.request(path, { method: "DELETE" });
      await reloadProducts();
      toast(restock ? product.name + ": 5 units added" : "Product deleted");
    } catch (error) {
      showAdminError(error.message);
    } finally {
      button.disabled = false;
    }
  });

  function onSubmit(formId, action) {
    $(formId).onsubmit = async event => {
      event.preventDefault();
      const button = event.currentTarget.querySelector('button[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      try {
        await action(event.currentTarget);
      } catch (error) {
        showAdminError(error.message);
      } finally {
        button.disabled = false;
      }
    };
  }

  onSubmit("productForm", async () => {
    const id = $("editProductId").value;
    const body = {
      name: $("pName").value, category: $("pCategory").value,
      price: Number($("pPrice").value), stock: Number($("pStock").value),
      icon: $("pIcon").value, imageUrl: $("pImageUrl").value,
      specialPrice: $("pSpecialPrice").value ? Number($("pSpecialPrice").value) : null,
      specialStartsAt: $("pSpecialStart").value ? new Date($("pSpecialStart").value).toISOString() : null,
      specialEndsAt: $("pSpecialEnd").value ? new Date($("pSpecialEnd").value).toISOString() : null
    };
    const path = "/admin/products" + (id ? "/" + id : "");
    await storeSession.request(path, { method: id ? "PUT" : "POST", body });
    closeModal("productModal");
    await reloadProducts();
    toast(id ? "Product updated" : "Product added to inventory");
  });
  onSubmit("importProductsForm", async form => {
    const { imported } = await storeSession.request("/admin/import", { method: "POST", body: new FormData(form) });
    form.reset();
    await reloadProducts();
    toast(imported + " products imported.");
  });
  $("productFile").addEventListener("change", event => {
    $("productFileName").textContent = event.target.files[0]?.name || "Choose a product file";
  });
  onSubmit("inviteForm", async form => {
    await storeSession.request("/admin/invitations", { method: "POST", body: { email: $("inviteEmail").value } });
    form.reset();
    toast("Invitation sent.");
  });
  onSubmit("deliveryFeeForm", async () => {
    const settings = await storeSession.request("/admin/settings", { method: "PATCH", body: { deliveryFee: Number($("deliveryFeeInput").value) } });
    $("deliveryFeeInput").value = Number(settings.delivery_fee).toFixed(2);
    toast("Delivery fee updated.");
  });

  $("salesBody").addEventListener("click",async e=>{const b=e.target.closest("[data-receipt]");if(b){const s=sales.find(x=>x.id===b.dataset.receipt);if(s)receipt(s);return}const save=e.target.closest("[data-save-status]");if(!save||save.disabled)return;const id=save.dataset.saveStatus,select=$("salesBody").querySelector(`[data-next-status="${CSS.escape(id)}"]`);save.disabled=true;try{const updated=await storeSession.request("/admin/orders/"+id,{method:"PATCH",body:{status:select.value}});const index=sales.findIndex(row=>row.id===id);if(index>=0)sales[index]={...sales[index],...updated,total:Number(updated.total)};renderAdmin();toast(updated.status==="cancelled"?"Order cancelled and stock restored.":"Order status updated.")}catch(error){showAdminError(error.message);save.disabled=false}});
  $("exportSalesBtn").onclick = () => {
    if (!sales.length) return toast("There are no sales to export.");
    const rows = [["Order ID", "Date", "Customer", "Phone", "Fulfillment", "Delivery address", "Delivery fee", "Payment", "Status", "Items", "Total"]];
    for (const sale of sales) {
      const items = sale.items.map(item => item.name + " x" + item.qty).join("; ");
      rows.push([sale.id, sale.date, sale.customer, sale.phone, sale.fulfillment || "collection", sale.delivery_address || "", Number(sale.delivery_fee || 0).toFixed(2), sale.payment, sale.status, items, sale.total.toFixed(2)]);
    }
    function cell(value) {
      const text = String(value ?? "");
      const safeValue = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
      return '"' + safeValue.replaceAll('"', '""') + '"';
    }
    const csv = rows.map(row => row.map(cell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "laslas24-sales.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  initializePageControls();
  await loadOrders();
  await loadProductRequests();
  await loadStoreSettings();
  await reloadProducts();
  $("pageStatus").hidden = true;
  $("pageContent").hidden = false;
  hidePreloader();
})().catch(error => {
  hidePreloader();
  $("pageStatus").hidden = false;
  showErrorCard("pageStatus", { title: "The admin dashboard couldn’t load", message: error.message, action: "Reload dashboard", onAction: () => location.reload() });
});
