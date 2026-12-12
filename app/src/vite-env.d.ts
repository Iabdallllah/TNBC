/// <reference types="vite/client" />

declare const __GIT_COMMIT__: string;
declare const __GIT_TAG__: string;
declare const __BUILD_TIMESTAMP_UTC__: string;

interface Window {
  __TNBC_INFERENCE_URL__?: string;
}
