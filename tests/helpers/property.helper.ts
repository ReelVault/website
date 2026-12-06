export interface Arbitrary<T> {
	generate(random: () => number): T;
}

export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

export function custom<T>(generate: (random: () => number) => T): Arbitrary<T> {
	return { generate };
}

export function checkProperty<T>(
	generator: Arbitrary<T>,
	predicate: (value: T) => void,
	options: { runs?: number; seed?: number } = {},
): void {
	const runs = options.runs ?? 100;
	const seed = options.seed ?? 0x50524f50;
	const random = seededRandom(seed);

	for (let run = 0; run < runs; run++) {
		const value = generator.generate(random);
		try {
			predicate(value);
		} catch (error) {
			const detail = error instanceof Error ? error.message : String(error);
			throw new Error(`Property failed on run ${run} (seed 0x${seed.toString(16)}): ${detail}\nCounterexample: ${JSON.stringify(value)}`, {
				cause: error,
			});
		}
	}
}
