const $ = id => document.getElementById(id);
  const money = amount => "R" + Number(amount || 0).toFixed(2);
  function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),1800)}
  function safe(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function showErrorCard(target, { title = "Something went wrong", message = "Please try again.", action = "Try again", onAction = () => location.reload() } = {}) {
    const card = typeof target === "string" ? $(target) : target;
    if (!card) return;
    card.innerHTML = `<section class="error-card" role="alert"><div class="error-card-face" aria-hidden="true"><span></span><span></span><i></i></div><div class="error-card-copy"><span class="error-card-kicker">A little hiccup</span><h2>${safe(title)}</h2><p>${safe(message)}</p><button class="error-card-action" type="button">${safe(action)}</button></div></section>`;
    card.querySelector(".error-card-action").onclick = onAction;
  }
  function hidePreloader() {
    const preloader = $("appPreloader");
    if (!preloader) return;
    preloader.classList.add("is-done");
    window.setTimeout(() => preloader.remove(), 260);
  }
  function openModal(id){$(id).classList.add("open")}function closeModal(id){$(id).classList.remove("open")}
  function receipt(s){const subtotal=s.items.reduce((sum,item)=>sum+Number(item.price)*Number(item.qty),0);const fulfillment=s.fulfillment==="delivery"?`Delivery<br>Address: ${safe(s.delivery_address||"")}`:"Collection";const items=s.items.map(item=>`<div class="receipt-line"><span>${safe(item.name)} <small>x ${Number(item.qty)}</small></span><b>${money(Number(item.price)*Number(item.qty))}</b></div>`).join("");const email=s.customer_email?`<br>Email: ${safe(s.customer_email)}`:"";const w=window.open("","_blank","width=460,height=760");if(!w)return toast("Please allow pop-ups to print receipts.");w.document.write(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>LASLAS 24 receipt ${safe(s.id)}</title><style>body{font:14px Arial,sans-serif;background:#f3f3f1;color:#161616;padding:24px}.paper{max-width:380px;margin:auto;background:#fff;padding:26px 24px;box-shadow:0 10px 30px #0001;border-top:6px solid #ef1822}h1{text-align:center;font-size:24px;letter-spacing:2px;margin:0}.tag{text-align:center;color:#666;font-size:11px;letter-spacing:1.5px;margin:5px 0 22px}.rule{border:0;border-top:1px dashed #999;margin:14px 0}.meta{font-size:12px;line-height:1.8}.receipt-line{display:flex;justify-content:space-between;gap:12px;margin:10px 0}.receipt-line small{color:#666}.totals{border-top:1px solid #bbb;padding-top:8px;margin-top:12px}.grand{font-size:19px;font-weight:bold;margin-top:14px}.fulfillment{font-size:12px;line-height:1.6}.thanks{text-align:center;color:#555;font-size:12px;margin-top:24px}@media print{body{padding:0;background:#fff}.paper{box-shadow:none}}</style></head><body><main class="paper"><h1>LASLAS 24</h1><div class="tag">ORDER RECEIPT</div><hr class="rule"><div class="meta"><b>Order:</b> ${safe(s.id)}<br><b>Date:</b> ${new Date(s.date).toLocaleString()}<br><b>Customer:</b> ${safe(s.customer)}${email}<br><b>Payment:</b> ${safe(s.payment)}<br><b>Status:</b> ${safe(s.status||"received")}</div><hr class="rule"><div class="fulfillment"><b>${s.fulfillment==="delivery"?"Delivery":"Collection"}</b>${s.fulfillment==="delivery"?`<br>${safe(s.delivery_address||"")}`:""}</div><hr class="rule">${items}<div class="totals"><div class="receipt-line"><span>Subtotal</span><b>${money(subtotal)}</b></div>${s.fulfillment==="delivery"?`<div class="receipt-line"><span>Delivery fee</span><b>${money(s.delivery_fee)}</b></div>`:""}<div class="receipt-line grand"><span>TOTAL</span><b>${money(s.total)}</b></div></div><p class="thanks">Thank you for shopping with us!</p></main><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close()}
  function showOrderReceipt(s){const subtotal=s.items.reduce((sum,item)=>sum+Number(item.price)*Number(item.qty),0);const count=s.items.reduce((sum,item)=>sum+Number(item.qty),0);$("orderReceiptContent").innerHTML=`<article class="receipt-paper"><header class="receipt-brand"><h3>LASLAS 24</h3><span>ORDER RECEIPT</span></header><div class="receipt-meta"><div><span>Order number</span><strong>${safe(s.id)}</strong></div><div><span>Placed</span><strong>${safe(new Date(s.date).toLocaleString())}</strong></div><div><span>Customer</span><strong>${safe(s.customer)}</strong></div>${s.customer_email?`<div><span>Email</span><strong>${safe(s.customer_email)}</strong></div>`:""}<div><span>Payment</span><strong>${safe(s.payment)}</strong></div><div><span>Status</span><strong class="receipt-status">Order received</strong></div></div><section class="receipt-fulfillment"><span>${s.fulfillment==="delivery"?"Delivery address":"Collection"}</span><strong>${s.fulfillment==="delivery"?safe(s.delivery_address||""):"Collect from store"}</strong></section><div class="receipt-items-heading"><strong>Order summary</strong><span>${count} item${count===1?"":"s"}</span></div><div class="receipt-items">${s.items.map(item=>`<div class="receipt-line"><div><strong>${safe(item.name)}</strong><small>${Number(item.qty)} x ${money(item.price)}</small></div><b>${money(Number(item.price)*Number(item.qty))}</b></div>`).join("")}</div><div class="receipt-totals"><div class="receipt-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div>${s.fulfillment==="delivery"?`<div class="receipt-line"><span>Delivery fee</span><strong>${money(s.delivery_fee)}</strong></div>`:""}<div class="receipt-line receipt-grand-total"><span>Total paid</span><strong>${money(s.total)}</strong></div></div><p class="receipt-thanks">Thanks for shopping local. Your order status will update in Your orders.</p></article>`;$("receiptPrintBtn").onclick=()=>receipt(s);openModal("orderReceiptModal")}

function initializePageControls() {
  $("year").textContent = new Date().getFullYear();
  const navToggle = $("navToggle");
  const navLinks = $("navLinks");
  const menuIsOpen = () => navToggle.getAttribute("aria-expanded") === "true";
  const setMenuOpen = open => navToggle.setAttribute("aria-expanded", String(open));

  navToggle.onclick = () => setMenuOpen(!menuIsOpen());
  document.addEventListener("click", event => {
    if (menuIsOpen() && !navToggle.contains(event.target) && !navLinks.contains(event.target)) {
      setMenuOpen(false);
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuIsOpen()) {
      setMenuOpen(false);
      if (navLinks.contains(document.activeElement)) navToggle.focus();
    }
  });
  const compactNavigation = window.matchMedia("(max-width: 760px), (max-width: 1024px) and (max-height: 500px)");
  compactNavigation.addEventListener("change", () => setMenuOpen(false));

  document.querySelectorAll("[data-close]").forEach(button => {
    button.onclick = () => closeModal(button.dataset.close);
  });
  document.querySelectorAll(".modal-backdrop").forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal(modal.id);
    });
  });
}
