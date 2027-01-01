const storeSession = (() => {
  let connection;

  function client() {
    connection ??= fetch("/api/config", { signal: AbortSignal.timeout(12000) }).then(async response => {
      if (!response.ok) throw new Error("Supabase is not configured. Check the server environment.");
      const { url, key } = await response.json();
      return supabase.createClient(url, key);
    });
    return connection;
  }

  function destination() {
    const next = new URLSearchParams(location.search).get("next");
    return next === "admin" ? "admin.html" : next === "checkout" ? "index.html?checkout=1" : "index.html";
  }

  async function request(path, { method = "GET", body, publicRequest = false } = {}) {
    const sdk = await client();
    const headers = {};
    if (!publicRequest) {
      const { data: { session }, error } = await sdk.auth.getSession();
      if (error || !session) throw new Error("Sign in to continue.");
      headers.Authorization = "Bearer " + session.access_token;
    }
    if (body !== undefined && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const response = await fetch("/api" + path, { method, body, headers, signal: AbortSignal.timeout(12000) });
    if (response.status === 204) return;
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Request failed.");
    return result;
  }

  async function requireAccount(page = "store") {
    const sdk = await client();
    const { data: { session } } = await sdk.auth.getSession();
    if (!session) {
      if (page === "store") {
        document.getElementById("accountEmail").textContent = "Guest checkout";
        const accountAction = document.getElementById("signOutBtn");
        accountAction.textContent = "Sign in";
        accountAction.hidden = false;
        accountAction.onclick = () => location.assign("auth.html?mode=signin");
        return { guest: true, id: "guest" };
      }
      location.replace("auth.html?mode=signin&next=" + page);
      return false;
    }

    const account = await request("/session");
    if (page === "admin" && !account.admin) {
      location.replace("index.html?notice=admin");
      return false;
    }
    document.getElementById("accountEmail").textContent = "Signed in as " + account.email;
    const accountAction = document.getElementById("signOutBtn");
    accountAction.textContent = "Sign out";
    accountAction.hidden = false;
    const adminLink = document.getElementById("adminDashboardLink");
    if (adminLink) adminLink.hidden = !account.admin;
    accountAction.onclick = async () => {
      const { error } = await sdk.auth.signOut({ scope: "local" });
      if (error) return toast(error.message);
      location.replace("index.html");
    };
    window.addEventListener("pageshow", event => {
      if (event.persisted) location.reload();
    });
    return account;
  }

  return { client, destination, request, requireAccount };
})();
