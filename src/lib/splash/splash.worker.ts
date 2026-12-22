import { runSplash, type SplashSetup } from "./render";

let stop = () => {};
self.onmessage = (e: MessageEvent<{ canvas: OffscreenCanvas; setup: SplashSetup }>) => {
  stop();
  stop = runSplash(e.data.canvas, e.data.setup);
};
