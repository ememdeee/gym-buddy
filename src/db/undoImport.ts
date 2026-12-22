import { applyBackup, buildBackup, parseBackup, type ParsedBackup } from "./backup";

const KEY = "gym-buddy:before-import";

/** Keep the current data on this device before an import replaces it. False if there is no room. */
export async function keepCopyBeforeImport(): Promise<boolean> {
  const text = JSON.stringify(await buildBackup());
  try {
    localStorage.setItem(KEY, text);
    return true;
  } catch {
    return false;
  }
}

export function readCopyBeforeImport(): ParsedBackup | null {
  try {
    const text = localStorage.getItem(KEY);
    return text ? parseBackup(text) : null;
  } catch {
    return null;
  }
}

export function clearCopyBeforeImport(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked, so there is no copy either.
  }
}

/** Put the old data back. The data it replaces becomes the new copy, so nothing is lost. */
export async function undoImport(): Promise<boolean> {
  const copy = readCopyBeforeImport();
  if (!copy || !(await keepCopyBeforeImport())) return false;
  await applyBackup(copy.backup, "replace");
  return true;
}
