export function categorySlug(name: string) {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function productSlug(name: string) {
  return (
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
    "item"
  );
}

export function productHref(id: string, title: string) {
  return `/product/${encodeURIComponent(id)}/${productSlug(title)}/`;
}

export function categoryHref(name: string) {
  return `/category/${categorySlug(name)}/`;
}

export function safeImageUrl(value: string | null | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
