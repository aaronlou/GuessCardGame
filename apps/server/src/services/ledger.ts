import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

interface LedgerFile {
  version: 1;
  updatedAt: string;
  words: string[];
}

/**
 * Persistent global word history. One Node process owns the file, so a simple
 * promise mutex is enough to make claims atomic for concurrent visitors.
 */
export class WordLedger {
  private readonly seen = new Set<string>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  load(): void {
    if (!existsSync(this.filePath)) return;
    const parsed = JSON.parse(readFileSync(this.filePath, "utf8")) as Partial<LedgerFile>;
    if (parsed.version !== 1 || !Array.isArray(parsed.words)) {
      throw new Error(`Invalid global word ledger: ${this.filePath}`);
    }
    for (const word of parsed.words) {
      if (typeof word === "string" && word.trim()) this.seen.add(word.trim());
    }
  }

  get size(): number {
    return this.seen.size;
  }

  claim<T extends { word: string }>(candidates: readonly T[], limit: number): Promise<T[]> {
    return this.enqueue(async () => {
      const fresh: T[] = [];
      const batch = new Set<string>();
      for (const candidate of candidates) {
        if (fresh.length >= limit) break;
        const word = candidate.word.trim();
        if (!word || this.seen.has(word) || batch.has(word)) continue;
        batch.add(word);
        fresh.push(candidate);
      }
      if (fresh.length === 0) return [];
      for (const candidate of fresh) this.seen.add(candidate.word.trim());
      this.persist();
      return fresh;
    });
  }

  snapshot(limit = 200): Promise<string[]> {
    return this.enqueue(async () => {
      const all = Array.from(this.seen);
      return all.slice(Math.max(0, all.length - limit));
    });
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.queue.then(operation, operation);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const payload: LedgerFile = {
      version: 1,
      updatedAt: new Date().toISOString(),
      words: Array.from(this.seen).sort(),
    };
    const temp = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(payload), { mode: 0o600 });
    renameSync(temp, this.filePath);
  }
}
