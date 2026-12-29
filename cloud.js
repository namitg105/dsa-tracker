import { download, validate } from "./storage.js";

export async function connect(host, key, email, password, request = fetch) {
  if (key.startsWith("sb_secret_"))
    throw Error("Use a publishable key or legacy anon key.");
  const url = new URL(host);
  if (url.origin !== host.replace(/\/$/, "") || url.protocol !== "https:")
    throw Error("Enter the HTTPS origin of your own Supabase project.");
  async function api(path, method = "GET", body, token) {
    const headers = { apikey: key, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await request(url.origin + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) {
      const error = new Error(
        response.status === 409
          ? "Conflict. Read the latest cloud version before continuing."
          : "Cloud request failed (HTTP " + response.status + ").",
      );
      error.status = response.status;
      throw error;
    }
    const raw = await response.text();
    return raw ? JSON.parse(raw) : null;
  }
  const auth = await api("/auth/v1/token?grant_type=password", "POST", {
    email,
    password,
  });
  if (!auth.user?.id || !auth.access_token)
    throw Error("Invalid sign-in response.");
  const rest = (path, method, body) =>
    api("/rest/v1/" + path, method, body, auth.access_token);
  return {
    email: auth.user.email,
    id: auth.user.id,
    rest,
    latest: async () =>
      (
        await rest(
          "workspace_versions?select=revision,payload,created_at&order=revision.desc&limit=1",
        )
      )[0] || null,
    push: (state, revision) =>
      rest("workspace_versions", "POST", {
        revision: revision + 1,
        payload: validate(state),
      }),
  };
}

let active = null,
  base = null;
export function renderCloud(ctx) {
  const { root, state } = ctx;
  root.innerHTML =
    '<h1>Integrations</h1><section class="panel"><h2>Private cloud backup</h2><p>Save a version to your own Supabase project. Local practice stays available offline.</p><form id="cloud-auth"><label>Project URL<input name="host" required type="url" placeholder="https://your-project.supabase.co"></label><label>Publishable or anon key<input name="key" required></label><label>Email<input name="email" type="email" required autocomplete="username"></label><label>Password<input name="password" type="password" required autocomplete="current-password"></label><button>Connect</button></form><div id="cloud-actions" hidden><button id="cloud-read">Check latest version</button> <button id="cloud-upload">Back up this device</button> <button id="cloud-download">Download cloud backup</button> <button id="cloud-disconnect">Disconnect</button></div><p role="status" id="cloud-status"></p></section><section class="panel"><h2>Sheets and Telegram</h2><p>Enable the optional scheduler in your repository using automation/SETUP.md. It runs on the latest uploaded cloud version. Delivery history is in your automation_events table.</p></section>';
  const el = (id) => root.querySelector("#cloud-" + id),
    form = el("auth"),
    status = el("status");
  function show(message) {
    form.hidden = !!active;
    el("actions").hidden = !active;
    el("upload").disabled = base === null;
    status.textContent = message;
  }
  const action = (fn) => async (event) => {
    event.preventDefault();
    const button =
      event.currentTarget.tagName === "FORM"
        ? form.querySelector("button")
        : event.currentTarget;
    button.disabled = true;
    try {
      await fn();
    } catch (e) {
      status.textContent = e.message;
    } finally {
      button.disabled = button === el("upload") && base === null;
    }
  };
  async function inspect() {
    const connection = active;
    base = null;
    el("upload").disabled = true;
    const row = await connection.latest();
    if (active !== connection) return;
    base = row?.revision || 0;
    show(
      active.email +
        " · " +
        (row
          ? "Version " +
            base +
            " saved " +
            new Date(row.created_at).toLocaleString()
          : "No cloud backup yet."),
    );
  }
  form.onsubmit = action(async () => {
    const data = Object.fromEntries(new FormData(form));
    active = await connect(data.host, data.key, data.email, data.password);
    form.reset();
    base = null;
    show("Connected. Checking versions…");
    await inspect();
  });
  el("read").onclick = action(inspect);
  el("upload").onclick = action(async () => {
    if (
      !confirm(
        "Upload the entire local workspace, including notes, to " +
          active.email +
          " as version " +
          (base + 1) +
          "? Previous cloud versions will be retained.",
      )
    )
      return;
    const connection = active;
    const revision = base;
    base = null;
    try {
      await connection.push(state, revision);
    } catch (err) {
      el("upload").disabled = true;
      throw err;
    }
    if (active !== connection) return;
    await inspect();
  });
  el("download").onclick = action(async () => {
    const row = await active.latest();
    if (!row) throw Error("No cloud version available.");
    download(
      "dsa-os-cloud-v" + row.revision + ".json",
      JSON.stringify(validate(row.payload), null, 2),
    );
    show("Downloaded. Use Backups to preview and apply this version.");
  });
  el("disconnect").onclick = () => {
    active = null;
    base = null;
    show("Disconnected. Local workspace is still on this device.");
  };
  show(
    active
      ? "Connected as " +
          active.email +
          (base === null
            ? " · Check latest version before uploading."
            : " · last observed version " + base)
      : "Disconnected",
  );
}
