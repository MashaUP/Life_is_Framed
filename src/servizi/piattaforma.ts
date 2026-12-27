// Dove gira l'app: browser, PWA installata o app Android. I moduli nativi si caricano solo dentro l'app.
import { Capacitor } from '@capacitor/core';

export const nativo = Capacitor.isNativePlatform();
export const installata = (): boolean => nativo || (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches) || (navigator as { standalone?: boolean }).standalone === true;
export const eApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const tattile = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const apriLink = (url: string): void => { window.open(url, '_blank', 'noopener,noreferrer'); };
