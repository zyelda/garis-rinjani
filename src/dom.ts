type Anak = Node | string | null | undefined | false;
type Atribut = Record<string, string | number | boolean | null | undefined | ((kejadian: Event) => void)>;

export function h<K extends keyof HTMLElementTagNameMap>(nama: K, atribut: Atribut = {}, ...anak: Anak[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(nama);
  for (const [kunci, nilai] of Object.entries(atribut)) {
    if (nilai === null || nilai === undefined || nilai === false) continue;
    if (typeof nilai === "function") el.addEventListener(kunci, nilai);
    else el.setAttribute(kunci, nilai === true ? "" : String(nilai));
  }
  el.append(...anak.filter((a): a is Node | string => a !== null && a !== undefined && a !== false));
  return el;
}

export const ambilEl = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
