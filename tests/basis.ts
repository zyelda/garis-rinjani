import { DatabaseSync, type SQLInputValue } from "node:sqlite";

// SQLite bawaan Node, dibungkus supaya bentuknya sama dengan penyimpanan Durable Object.
export function basisData(): SqlStorage {
  const basis = new DatabaseSync(":memory:");
  const exec = (kueri: string, ...isi: SQLInputValue[]) => {
    if (kueri.trim().split(";").filter((k) => k.trim()).length > 1) {
      basis.exec(kueri);
      return { toArray: () => [] };
    }
    const baris = basis.prepare(kueri).all(...isi);
    return { toArray: () => baris };
  };
  return { exec } as unknown as SqlStorage;
}
