export async function api(path: string, data?: unknown, method = "POST") {
  let r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  if (r.status === 401) window.dispatchEvent(new Event("locked"));
  if (!r.ok) throw Error("Request failed");
  return r.json();
}
