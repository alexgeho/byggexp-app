// A person in a list card: first name + the initial of the last name
// («Roger Eriksson» → «Roger E.», owner 05.12), so the name fits next to the
// status badge. One word stays as it is.
export function shortPersonName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || "";
  const last = parts[parts.length - 1];
  return `${parts[0]} ${last.charAt(0).toUpperCase()}.`;
}
