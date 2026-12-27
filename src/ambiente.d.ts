declare const __VERSIONE__: string;
declare module '*.wasm?url' { const u: string; export default u; }
declare module 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url' { const u: string; export default u; }
declare module 'libheif-js/libheif-wasm/libheif.wasm?url' { const u: string; export default u; }
declare module 'libheif-js/libheif-wasm/libheif.js' {
  interface Foto { get_width(): number; get_height(): number; is_primary(): boolean; display(d: ImageData, f: (d: ImageData | null) => void): void; free(): void }
  export default function libheif(o: { wasmBinary: ArrayBuffer }): { HeifDecoder: new () => { decode(b: Uint8Array): Foto[] } };
}
