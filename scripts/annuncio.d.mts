export interface Release { tagName: string; name?: string; body?: string; url: string; publishedAt?: string; isPrerelease?: boolean; assets?: { name: string; size?: number; url?: string }[] | undefined }
export interface Messaggio { username: string; avatar_url: string; allowed_mentions: { parse: string[] }; embeds: { title: string; url: string; color: number; description: string; fields: { name: string; value: string; inline: boolean }[]; image: { url: string }; timestamp?: string }[] }
export const IMMAGINI: { icona: string; scena: string };
export function testoPerDiscord(testo?: string, dove?: string): string;
export function messaggio(r: Release, repo: string): Messaggio;
export function eWebhook(url: string): boolean;
export function manda(corpo: object, url: string, con?: { prendi?: (url: string, o: RequestInit) => Promise<Response>; aspetta?: (secondi: number) => Promise<void> }): Promise<{ bene: boolean; perche: string }>;
