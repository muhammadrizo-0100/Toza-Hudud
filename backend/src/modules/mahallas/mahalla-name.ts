/**
 * The same mahalla written differently gives the same key: letter case, extra
 * spaces, apostrophe variants and a trailing "MFY" or "mahalla(si)" are ignored.
 */
export function mahallaNameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ (mfy|mahalla|mahallasi|мфй|маҳалла|маҳалласи)$/u, '');
}
