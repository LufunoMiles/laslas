const storeData = (() => {
  function imageUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch {
      return "";
    }
  }

  const products = () => storeSession.request("/public/products", { publicRequest: true }).then(rows => rows.map(row => ({
    ...row, price: Number(row.price), specialPrice: row.special_price == null ? null : Number(row.special_price),
    specialStartsAt: row.special_starts_at, specialEndsAt: row.special_ends_at, imageUrl: row.image_url
  })));
  const settings = () => storeSession.request("/public/settings", { publicRequest: true }).then(row => ({ deliveryFee: Number(row.delivery_fee) }));
  function currentPrice(product, at = Date.now()) {
    const starts = product.specialStartsAt ? Date.parse(product.specialStartsAt) : -Infinity;
    const ends = product.specialEndsAt ? Date.parse(product.specialEndsAt) : Infinity;
    return product.specialPrice != null && starts <= at && ends >= at ? product.specialPrice : product.price;
  }
  return { products, settings, imageUrl, currentPrice };
})();
