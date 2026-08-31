declare module "*.wasm?url" {
  const url: string;
  export default url;
}

declare module "ammojs3/dist/ammo.wasm.js" {
  const factory: (opts?: { locateFile?: (path: string) => string }) => Promise<unknown>;
  export default factory;
}
