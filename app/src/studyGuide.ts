export const STUDY_GUIDE_PREFIX = "tnbc.studyGuide.dismissed.v1";

export function studyGuideKey(blindMode: string): string {
  return `${STUDY_GUIDE_PREFIX}.${blindMode}`;
}

function storageOrDefault(storage?: Storage | null): Storage | null {
  if (storage) return storage;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isStudyGuideDismissed(
  blindMode: string,
  storage?: Storage | null,
): boolean {
  try {
    return storageOrDefault(storage)?.getItem(studyGuideKey(blindMode)) === "1";
  } catch {
    return false;
  }
}

export function dismissStudyGuide(blindMode: string, storage?: Storage | null): void {
  try {
    storageOrDefault(storage)?.setItem(studyGuideKey(blindMode), "1");
  } catch {
    // Storage can be unavailable in private mode; the banner still works.
  }
}

export function reopenStudyGuide(blindMode: string, storage?: Storage | null): void {
  try {
    storageOrDefault(storage)?.removeItem(studyGuideKey(blindMode));
  } catch {
    // Storage can be unavailable in private mode; the banner still works.
  }
}
