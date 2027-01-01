(async () => {
  const $ = id => document.getElementById(id);
  const email = $("authEmail");
  const password = $("authPassword");
  const passwordToggle = $("passwordToggle");
  const message = $("authError");
  const submit = $("authSubmit");
  const query = new URLSearchParams(location.search);
  let mode = query.get("mode") || "signup";
  if (!["signin", "signup", "email", "recovery", "reset", "invite"].includes(mode)) mode = "signup";

  function render() {
    let content = {
      signin: ["Welcome back", "Enter your email and password.", "Sign in"],
      signup: ["Create your account", "Enter your email and choose a password.", "Create account"],
      email: ["Continue with email", "We’ll send a secure sign-in link. New customers get an account automatically.", "Email me a sign-in link"],
      recovery: ["Recover your password", "Enter the email address for your account.", "Send reset link"],
      reset: ["Set a new password", "Choose a new password for your account.", "Save password"],
      invite: ["Accept your invitation", "Choose a password to finish setting up your account.", "Save password"]
    }[mode];
    if (mode === "email" && query.get("next") === "checkout") {
      content = ["Continue your purchase", "We'll email you a secure sign-in link automatically. Your invoice will be ready after you confirm your order.", "Send sign-in link"];
    }
    $("authTitle").textContent = content[0];
    $("authSubtitle").textContent = content[1];
    submit.textContent = content[2];
    const changingPassword = mode === "reset" || mode === "invite";
    $("authTopline").hidden = changingPassword;
    $("authPrompt").textContent = ["signup", "email"].includes(mode) ? "Already have an account?" : "New to LASLAS 24?";
    $("authModeToggle").textContent = ["signup", "email"].includes(mode) ? "Sign in" : "Create new account";
    $("authEmailField").hidden = changingPassword;
    email.required = !changingPassword;
    $("authPasswordField").hidden = ["recovery", "email"].includes(mode);
    password.required = !["recovery", "email"].includes(mode);
    password.type = "password";
    passwordToggle.hidden = $("authPasswordField").hidden;
    passwordToggle.setAttribute("aria-pressed", "false");
    passwordToggle.setAttribute("aria-label", "Show password");
    password.autocomplete = mode === "signin" ? "current-password" : "new-password";
    password.minLength = mode === "signin" ? 1 : 8;
    $("authRecovery").hidden = changingPassword || mode === "recovery";
    $("authBack").hidden = mode !== "recovery";
    message.textContent = "";
  }

  function switchMode(next) {
    mode = next;
    password.value = "";
    render();
  }

  render();
  $("authModeToggle").onclick = () => switchMode(["signup", "email"].includes(mode) ? "signin" : "signup");
  $("authRecovery").onclick = () => switchMode("recovery");
  $("authBack").onclick = () => switchMode("signin");
  passwordToggle.onclick = () => {
    const visible = password.type === "password";
    password.type = visible ? "text" : "password";
    passwordToggle.setAttribute("aria-pressed", String(visible));
    passwordToggle.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    passwordToggle.innerHTML = visible
      ? '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"></path><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"></path></svg>'
      : '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  };
  submit.disabled = true;
  try {
    const sdk = await storeSession.client();
    const { data: { session } } = await sdk.auth.getSession();
    const changingPassword = mode === "reset" || mode === "invite";
    if (session && !changingPassword) return location.replace(storeSession.destination());
    if (!session && changingPassword) {
      message.textContent = "This link is invalid or expired. Request a new password reset link.";
      $("authBack").hidden = false;
      $("authBack").onclick = () => location.replace("auth.html?mode=recovery");
      hidePreloader();
      return;
    }
    submit.disabled = false;
    hidePreloader();
    $("authForm").onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      message.textContent = "";
      const credentials = { email: email.value.trim(), password: password.value };
      const redirect = new URL("auth.html", location.href);
      try {
        let response;
        if (mode === "signin") response = await sdk.auth.signInWithPassword(credentials);
        if (mode === "signup") {
          redirect.searchParams.set("mode", "signin");
          redirect.searchParams.set("next", query.get("next") === "admin" ? "admin" : "store");
          response = await sdk.auth.signUp({ ...credentials, options: { emailRedirectTo: redirect.href } });
        }
        if (mode === "email") {
          redirect.searchParams.set("mode", "email");
          redirect.searchParams.set("next", query.get("next") === "checkout" ? "checkout" : "store");
          response = await sdk.auth.signInWithOtp({ email: credentials.email, options: { shouldCreateUser: true, emailRedirectTo: redirect.href } });
        }
        if (mode === "recovery") {
          redirect.searchParams.set("mode", "reset");
          response = await sdk.auth.resetPasswordForEmail(credentials.email, { redirectTo: redirect.href });
        }
        if (mode === "reset" || mode === "invite") response = await sdk.auth.updateUser({ password: password.value });
        if (response.error) throw response.error;
        if (mode === "email") message.textContent = query.get("next") === "checkout"
          ? "Check your email for the secure sign-in link. It will return you to checkout; your invoice will be ready after you confirm the order."
          : "Check your email for a secure sign-in link. New customers get an account automatically.";
        else if (mode === "recovery") message.textContent = "If an account exists, a reset link will be sent.";
        else if (mode === "signup" && !response.data.session) message.textContent = "Check your email to confirm your account.";
        else location.replace(storeSession.destination());
      } catch (error) {
        message.textContent = "";
        toast("We couldn’t finish signing you in. " + error.message);
      } finally {
        submit.disabled = false;
      }
    };
  } catch (error) {
    hidePreloader();
    message.textContent = "";
    toast("Account services are unavailable. " + error.message);
  }
})();
