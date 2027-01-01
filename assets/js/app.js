(async () => {
  const account = await storeSession.requireAccount();
  if (!account) return;
  const guestCartKey = "laslas_cart_guest";
  const cartKey = account.guest ? guestCartKey : "laslas_cart_" + account.id;
  const pendingKey = cartKey + "_pending_order";
  const guestCheckoutDraftKey = "laslas_checkout_draft_guest";
  const checkoutDraftKey = account.guest ? guestCheckoutDraftKey : "laslas_checkout_draft_" + account.id;
  const browseStateKey = account.guest ? "laslas_store_view_guest" : "laslas_store_view_" + account.id;
  let checkoutDraft = storeStorage.read(checkoutDraftKey, null);
  if (!account.guest && !checkoutDraft) {
    checkoutDraft = storeStorage.read(guestCheckoutDraftKey, null);
    if (checkoutDraft) {
      storeStorage.write(checkoutDraftKey, checkoutDraft);
      storeStorage.remove(guestCheckoutDraftKey);
    }
  }
  let browseState = storeStorage.read(browseStateKey, null);
  if (!account.guest && !browseState) {
    browseState = storeStorage.read("laslas_store_view_guest", {});
    if (Object.keys(browseState).length) {
      storeStorage.write(browseStateKey, browseState);
      storeStorage.remove("laslas_store_view_guest");
    }
  }
  browseState ||= {};
  let cart = storeStorage.read(cartKey, account.guest ? [] : storeStorage.read(guestCartKey, []));
  if (!account.guest) storeStorage.remove(guestCartKey);
  const save = () => storeStorage.write(cartKey, cart);
  let products = await storeData.products();
  let storeSettings = await storeData.settings();
  if (checkoutDraft) {
    $("fulfillmentMethod").value = checkoutDraft.fulfillment === "delivery" ? "delivery" : "collection";
    $("deliveryAddress").value = typeof checkoutDraft.deliveryAddress === "string" ? checkoutDraft.deliveryAddress : "";
    $("customerName").value = typeof checkoutDraft.customerName === "string" ? checkoutDraft.customerName : "";
    $("customerPhone").value = typeof checkoutDraft.customerPhone === "string" ? checkoutDraft.customerPhone : "";
    $("paymentMethod").value = ["Cash", "Card", "Mobile payment", "EFT"].includes(checkoutDraft.payment) ? checkoutDraft.payment : "Cash";
    if (account.guest && typeof checkoutDraft.email === "string") $("guestEmail").value = checkoutDraft.email;
  }
  if (typeof browseState.search === "string") $("searchInput").value = browseState.search;
  if (["featured", "name", "price-low", "price-high"].includes(browseState.sort)) $("sortSelect").value = browseState.sort;
  $("guestEmailField").hidden = !account.guest;
  $("guestEmail").required = account.guest;
  $("checkoutSubmit").textContent = "Complete order";
  if (account.guest) $("customerOrders").closest(".order-tracker").hidden = true;
  const statusLabels = { received: "Order received", preparing: "Preparing", ready: "Ready for collection", completed: "Completed", cancelled: "Cancelled" };
  $("pageStatus").hidden = true;
  $("pageContent").hidden = false;
  if (new URLSearchParams(location.search).get("notice") === "admin") toast("Administrator access required.");

  function productVisual(product) {
    const icon = `<i class="fa-solid ${safe(product.icon || "fa-box")}" aria-hidden="true"></i>`;
    const imageUrl = storeData.imageUrl(product.imageUrl);
    return imageUrl
      ? `${icon}<img src="${safe(imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
      : icon;
  }

  let activeCategory = typeof browseState.category === "string" && (browseState.category === "All" || products.some(product => product.category === browseState.category)) ? browseState.category : "All";
  function saveBrowseState(){storeStorage.write(browseStateKey,{search:$("searchInput").value,sort:$("sortSelect").value,category:activeCategory})}
  function saveCheckoutDraft(){storeStorage.write(checkoutDraftKey,{fulfillment:$("fulfillmentMethod").value,deliveryAddress:$("deliveryAddress").value,customerName:$("customerName").value,customerPhone:$("customerPhone").value,payment:$("paymentMethod").value,email:account.guest?$("guestEmail").value:""})}
  function totalQty(){return cart.reduce((n,i)=>n+i.qty,0)}
  function cartTotal(){return cart.reduce((n,i)=>{const p=products.find(x=>x.id===i.id);return n+(p?storeData.currentPrice(p)*i.qty:0)},0)}
  function updateFulfillmentFields(){const delivery=$("fulfillmentMethod").value==="delivery";$("deliveryAddressField").hidden=!delivery;$("deliveryAddress").required=delivery;$("deliveryAddress").setCustomValidity(delivery&&$("deliveryAddress").value.trim().length<5?"Enter a delivery address with at least 5 characters.":"");if(!delivery)$("deliveryAddress").value="";renderCheckoutSummary()}
  function renderCheckoutSummary(){const subtotal=cartTotal(),delivery=$("fulfillmentMethod").value==="delivery"?storeSettings.deliveryFee:0;$("checkoutSummary").innerHTML=`<div class="checkout-summary-line"><span>Items (${totalQty()})</span><strong>${money(subtotal)}</strong></div><div class="checkout-summary-line"><span>${$("fulfillmentMethod").value==="delivery"?"Delivery fee":"Collection"}</span><strong>${money(delivery)}</strong></div><div class="checkout-summary-line checkout-summary-total"><span>Total</span><strong>${money(subtotal+delivery)}</strong></div><p>${account.guest ? "After opening the email link, return here to confirm the purchase." : "Stock will be deducted after you confirm the purchase."}</p>`}
  let checkoutAlertTimer;
  function showCheckoutAlert(title,message){clearTimeout(checkoutAlertTimer);$("signInSentTitle").textContent=title;$("signInSentMessage").textContent=message;openModal("signInSentModal");checkoutAlertTimer=window.setTimeout(()=>closeModal("signInSentModal"),5000)}
  function renderCategories(){const cats=["All",...new Set(products.map(p=>p.category).filter(Boolean))];$("categories").innerHTML=cats.map(c=>`<button class="chip ${c===activeCategory?"active":""}" data-cat="${safe(c)}">${safe(c)}</button>`).join("")}
  function renderProducts(){let list=products.filter(p=>(activeCategory==="All"||p.category===activeCategory)&&(`${p.name} ${p.category}`).toLowerCase().includes($("searchInput").value.toLowerCase()));const sort=$("sortSelect").value;if(sort==="name")list.sort((a,b)=>a.name.localeCompare(b.name));if(sort==="price-low")list.sort((a,b)=>storeData.currentPrice(a)-storeData.currentPrice(b));if(sort==="price-high")list.sort((a,b)=>storeData.currentPrice(b)-storeData.currentPrice(a));$("productCount").textContent=`${list.length} product${list.length===1?"":"s"}`;$("productGrid").innerHTML=list.length?list.map(p=>`<article class="product-card"><div class="product-visual">${productVisual(p)}</div><div class="product-meta">${safe(p.category)}</div><h3>${safe(p.name)}</h3><div class="price-row">${storeData.currentPrice(p) < p.price ? `<span class="price">${money(storeData.currentPrice(p))}</span><span class="regular-price">${money(p.price)}</span><span class="special-badge">Special</span>` : `<span class="price">${money(p.price)}</span>`}<span class="stock-tag ${p.stock<=5?"low":""}">${p.stock>0?`${p.stock} left`:"Sold out"}</span></div><button class="primary add-btn" data-add="${p.id}" ${p.stock<=0?"disabled":""}><i class="fa-solid fa-plus"></i> Add to basket</button></article>`).join(""):`<div class="empty" style="grid-column:1/-1">${products.length ? "No products match your search." : "No products are available yet."}</div>`}
  function renderCart(){cart=cart.filter(i=>products.some(p=>p.id===i.id));$("cartCount").textContent=totalQty();$("basketTotal").textContent=money(cartTotal());$("basketItems").innerHTML=cart.length?cart.map(i=>{const p=products.find(x=>x.id===i.id);return `<div class="basket-item"><div><strong>${safe(p.name)}</strong><small>${money(storeData.currentPrice(p))} each · ${money(storeData.currentPrice(p)*i.qty)}</small></div><div class="qty-control"><button data-qty="${p.id}" data-delta="-1" aria-label="Decrease quantity">−</button><b>${i.qty}</b><button data-qty="${p.id}" data-delta="1" aria-label="Increase quantity">+</button><button data-remove="${p.id}" aria-label="Remove item" style="border:0;color:var(--red);background:transparent"><i class="fa-solid fa-trash"></i></button></div></div>`}).join(""):`<div class="basket-empty"><i class="fa-solid fa-basket-shopping"></i>Your basket is empty.<br><small>Add a few essentials to get started.</small></div>`;$("checkoutBtn").disabled=!cart.length;$("checkoutBtn").style.opacity=cart.length?1:.5;save()}
  async function loadOrders() {
    const orders = await storeSession.request("/orders");
    $("customerOrders").innerHTML = orders.length ? orders.map(order => `<article class="customer-order"><div class="customer-order-top"><div><strong>Order ${safe(order.id.slice(0, 8).toUpperCase())}</strong><small>${new Date(order.date).toLocaleString()}</small></div><span class="status ${order.status === "ready" ? "ready" : order.status === "cancelled" ? "cancelled" : order.status === "completed" ? "completed" : ""}">${safe(order.status === "ready" && order.fulfillment === "delivery" ? "Out for delivery" : statusLabels[order.status] || order.status)}</span></div><p>${order.items.map(item => `${safe(item.name)} × ${item.qty}`).join(" · ")}</p><p class="order-fulfillment"><strong>${order.fulfillment === "delivery" ? "Delivery" : "Collection"}</strong>${order.fulfillment === "delivery" ? ` · ${safe(order.delivery_address || "")}` : ""}${Number(order.delivery_fee) ? ` · Fee ${money(order.delivery_fee)}` : ""}</p><div class="customer-order-bottom"><strong>${money(order.total)}</strong><button class="secondary" type="button" data-order-receipt="${safe(order.id)}">Print receipt</button></div></article>`).join("") : '<p class="muted">No orders yet. Your purchases will appear here.</p>';
  }
  $("refreshOrdersBtn").onclick = async () => { try { await loadOrders(); } catch (error) { showErrorCard("customerOrders", { title: "Your orders couldn’t load", message: error.message, action: "Try again", onAction: () => $("refreshOrdersBtn").click() }); } };
  $("customerOrders").addEventListener("click", async event => {
    const button = event.target.closest("[data-order-receipt]");
    if (!button) return;
    try { const orders = await storeSession.request("/orders"); const order = orders.find(row => row.id === button.dataset.orderReceipt); if (order) receipt({ ...order, customer_email: account.email }); } catch (error) { showErrorCard("customerOrders", { title: "Receipt couldn’t load", message: error.message, action: "Refresh orders", onAction: () => $("refreshOrdersBtn").click() }); }
  });
  $("productRequestForm").onsubmit = async event => {
    event.preventDefault();
    const submit = $("submitProductRequest");
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await storeSession.request("/public/product-requests", {
        method: "POST", publicRequest: true,
        body: { item: $("requestedProduct").value.trim(), email: $("requestEmail").value.trim() }
      });
      closeModal("productRequestModal");
      event.currentTarget.reset();
      toast("Thanks. Your product request was sent to the store team.");
    } catch (error) {
      showErrorCard("requestNotice", { title: "Your request couldn’t be sent", message: error.message, action: "Try again", onAction: () => $("productRequestForm").requestSubmit() });
    } finally {
      submit.disabled = false;
    }
  };
  function addToCart(id){const p=products.find(x=>x.id===id);if(!p)return;const item=cart.find(x=>x.id===id);if((item?.qty||0)>=p.stock)return toast("You have reached the available stock.");if(item)item.qty++;else cart.push({id,qty:1});renderCart();toast(`${p.name} added to basket`)}
  $("categories").addEventListener("click",e=>{const b=e.target.closest("[data-cat]");if(b){activeCategory=b.dataset.cat;saveBrowseState();renderCategories();renderProducts()}});
  $("productGrid").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(b)addToCart(Number(b.dataset.add))});
  $("basketItems").addEventListener("click",e=>{const q=e.target.closest("[data-qty]"),r=e.target.closest("[data-remove]");if(q){const id=Number(q.dataset.qty),delta=Number(q.dataset.delta),p=products.find(x=>x.id===id),i=cart.find(x=>x.id===id);if(!i)return;if(delta>0&&i.qty>=p.stock)return toast("Not enough stock available.");i.qty+=delta;if(i.qty<=0)cart=cart.filter(x=>x.id!==id);renderCart()}if(r){cart=cart.filter(x=>x.id!==Number(r.dataset.remove));renderCart()}});
  $("searchInput").addEventListener("input",()=>{saveBrowseState();renderProducts()});$("sortSelect").addEventListener("change",()=>{saveBrowseState();renderProducts()});
  $("checkoutForm").addEventListener("input",saveCheckoutDraft);
  $("checkoutForm").addEventListener("change",saveCheckoutDraft);
  $("deliveryAddress").addEventListener("input",()=>$("deliveryAddress").setCustomValidity($("deliveryAddress").value.trim().length < 5 ? "Enter a delivery address with at least 5 characters." : ""));
  $("fulfillmentMethod").addEventListener("change",()=>{updateFulfillmentFields();saveCheckoutDraft();if($("fulfillmentMethod").value==="delivery")$("deliveryAddress").focus()});
  $("checkoutBtn").onclick=()=>{if(!cart.length)return; $("checkoutNotice").textContent = account.guest ? "Enter your email to create or access your account. We’ll send a secure sign-in link; your basket will be saved." : "";updateFulfillmentFields();saveCheckoutDraft();openModal("checkoutModal")};
  $("checkoutForm").onsubmit = async event => {
    event.preventDefault();
    if (!cart.length) return;
    const submit = event.currentTarget.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    if (account.guest) {
      try {
        saveCheckoutDraft();
        const sdk = await storeSession.client();
        const redirect = new URL("auth.html?mode=email&next=checkout", location.href);
        const { error } = await sdk.auth.signInWithOtp({
          email: $("guestEmail").value.trim(),
          options: { shouldCreateUser: true, emailRedirectTo: redirect.href }
        });
        if (error) throw error;
        closeModal("checkoutModal");
        showCheckoutAlert("Sign-in link sent", "Check your email for a secure sign-in link. A customer account will be created automatically if you’re new.");
      } catch (error) {
        showErrorCard("checkoutNotice", { title: "We couldn’t send your sign-in link", message: error.message, action: "Try again", onAction: () => $("checkoutForm").requestSubmit() });
      } finally {
        submit.disabled = false;
      }
      return;
    }
    const order = {
      customer: $("customerName").value.trim() || account.email.split("@")[0] || "Customer",
      phone: $("customerPhone").value.trim(),
      payment: $("paymentMethod").value,
      fulfillment: $("fulfillmentMethod").value,
      deliveryAddress: $("fulfillmentMethod").value === "delivery" ? $("deliveryAddress").value.trim() : "",
      items: cart.map(({ id, qty }) => ({ id, qty }))
    };
    try {
      const encodedOrder = new TextEncoder().encode(JSON.stringify(order));
      const digest = await crypto.subtle.digest("SHA-256", encodedOrder);
      const fingerprint = Array.from(new Uint8Array(digest)).join(",");
      const pending = storeStorage.read(pendingKey, null);
      order.requestId = pending?.fingerprint === fingerprint ? pending.requestId : crypto.randomUUID();
      storeStorage.write(pendingKey, { fingerprint, requestId: order.requestId });
      const sale = await storeSession.request("/orders", { method: "POST", body: order });
      sale.customer_email = account.email;
      const quantities = new Map(order.items.map(({ id, qty }) => [id, qty]));
      for (const product of products) product.stock -= quantities.get(product.id) || 0;
      cart = [];
      storeStorage.remove(pendingKey);
      storeStorage.remove(checkoutDraftKey);
      closeModal("checkoutModal");
      $("checkoutForm").reset();
      updateFulfillmentFields();
      renderCart();
      renderProducts();
      toast("Order placed successfully.");
      const printReceipt = $("printReceiptBtn");
      printReceipt.hidden = false;
      printReceipt.onclick = () => receipt(sale);
      showOrderReceipt(sale);
      try { await loadOrders(); } catch { toast("Order placed. Refresh your orders to see its status."); }
    } catch (error) {
      showErrorCard("checkoutNotice", { title: "We couldn’t place your order", message: error.message, action: "Try again", onAction: () => $("checkoutForm").requestSubmit() });
    } finally {
      submit.disabled = false;
    }
  };

  $("productGrid").addEventListener("error", event => {
    if (event.target.matches(".product-visual img")) event.target.remove();
  }, true);
  $("jumpCart").onclick = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("basketPanel").scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" });
  };
  initializePageControls();
  updateFulfillmentFields();
  renderCategories();
  renderProducts();
  if (!products.length) {
    const requestButton = document.createElement("button");
    requestButton.className = "primary empty-request-button";
    requestButton.type = "button";
    requestButton.textContent = "Tell us what you’d like us to stock";
    requestButton.onclick = () => openModal("productRequestModal");
    $("productGrid").append(requestButton);
  }
  renderCart();
  if (!account.guest) {
    try { await loadOrders(); }
    catch (error) { showErrorCard("customerOrders", { title: "Your orders couldn’t load", message: error.message, action: "Try again", onAction: () => $("refreshOrdersBtn").click() }); }
  }
  hidePreloader();
  if (!products.length) {
    $("requestEmail").value = account.email || "";
    openModal("productRequestModal");
  } else if (cart.length && (checkoutDraft || (new URLSearchParams(location.search).get("checkout") === "1" && !account.guest))) {
    $("checkoutNotice").textContent = account.guest ? "Your basket is saved. Enter your email to continue checkout." : "";
    updateFulfillmentFields();
    openModal("checkoutModal");
  }
})().catch(error => {
  hidePreloader();
  $("pageStatus").hidden = false;
  showErrorCard("pageStatus", { title: "The store couldn’t load", message: error.message, action: "Reload store", onAction: () => location.reload() });
});
