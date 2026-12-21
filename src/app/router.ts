import { useEffect, useState } from "react";

export function useHashRoute(): string[] {
  const read = () => (window.location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean);
  const [parts, setParts] = useState(read);
  useEffect(() => {
    const on = () => {
      setParts(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return parts;
}

export function go(path: string, replace = false) {
  const hash = `#/${path.replace(/^\//, "")}`;
  if (replace) window.location.replace(hash);
  else window.location.hash = hash;
}
