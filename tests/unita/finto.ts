// Un documento minimo: basta a misurare i testi senza browser. Le larghezze sono approssimate, quanto serve per provare le disposizioni.
const g = { font: '', measureText: (t: string) => { const corpo = Number(/([\d.]+)px/.exec(g.font)?.[1] ?? 40); return { width: [...t].length * corpo * 0.5, actualBoundingBoxAscent: corpo * 0.7 }; } };
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => g }), fonts: { check: () => true }, baseURI: 'http://localhost/' };
// Un canale tra schede aperto terrebbe vivo il processo delle prove.
(globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = undefined;
export {};
