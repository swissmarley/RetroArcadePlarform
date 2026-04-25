// jsdom does not implement Canvas 2D rendering. For tests that only need a
// CanvasRenderingContext2D-shaped object (not actual pixel output), provide
// a Proxy-based stub so HTMLCanvasElement.getContext('2d') is non-null.
const canvasProto = (globalThis as unknown as { HTMLCanvasElement?: typeof HTMLCanvasElement })
  .HTMLCanvasElement?.prototype;

if (canvasProto) {
  const stubCtx = new Proxy({}, {
    get: (target, prop) => {
      if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
      // numeric/state-ish properties default to 0; everything else is a no-op fn
      return () => undefined;
    },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;

  // jsdom emits a "not implemented" warning + returns null for getContext,
  // so we replace it outright with a stub for '2d' contexts.
  canvasProto.getContext = function patchedGetContext(
    this: HTMLCanvasElement,
    contextId: string,
  ): ReturnType<HTMLCanvasElement['getContext']> {
    if (contextId === '2d') return stubCtx;
    return null;
  } as HTMLCanvasElement['getContext'];
}
