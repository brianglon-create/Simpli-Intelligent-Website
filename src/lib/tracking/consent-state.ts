export type ConsentSnapshot = {
  ready: boolean;
  analytics: boolean;
  advertising: boolean;
  gpc: boolean;
  saleSharingOptOut: boolean;
};

const blocked: ConsentSnapshot = {
  ready: false,
  analytics: false,
  advertising: false,
  gpc: false,
  saleSharingOptOut: true,
};

let snapshot: ConsentSnapshot = blocked;

export function getConsentSnapshot(): ConsentSnapshot {
  return snapshot;
}

export function setConsentSnapshot(next: ConsentSnapshot): void {
  snapshot = next;
}

export function resetConsentSnapshot(): void {
  snapshot = blocked;
}
