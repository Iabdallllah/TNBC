export const STUDY_GUIDE_KEY = "tnbc.studyGuideDismissed";

export function isStudyGuideDismissed(storage: Storage = window.localStorage): boolean {
  return storage.getItem(STUDY_GUIDE_KEY) === "1";
}

export function dismissStudyGuide(storage: Storage = window.localStorage): void {
  storage.setItem(STUDY_GUIDE_KEY, "1");
}

export function reopenStudyGuide(storage: Storage = window.localStorage): void {
  storage.removeItem(STUDY_GUIDE_KEY);
}
