import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import type { MetadataWithRelation } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Details ratings come from the provider scores in the DTO; there is no invented critics/audience split. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { DetailsRatingSources } = await import("@/pages/web/details/components/details-rating-sources");

type Score = MetadataWithRelation["rating"]["scores"][number];
const IMDB_SCORE = /7\.1\/10/;
const RT_SCORE = /52\.0\/100/;
const OVERALL_SCORE = /Overall score/;

afterAll(() => {
	cleanup();
	unregisterDom();
});

const scores: Score[] = [
	{ metadataId: "m1", source: "imdb", label: "IMDb", value: 7.14, votes: 1200, maxValue: 10, url: "https://example.test/imdb" },
	{ metadataId: "m1", source: "rottentomatoes", label: "Rotten Tomatoes", value: 52, votes: 0, maxValue: 100, url: null },
];

describe("details rating sources", () => {
	test("renders each server source with its own label and value", () => {
		const view = render(<DetailsRatingSources rating={{ avgScore: 7.1, scores }} />);

		expect(view.getByRole("region", { name: "Ratings by source" })).not.toBeNull();
		expect(view.getByText("IMDb")).not.toBeNull();
		expect(view.getByText(IMDB_SCORE)).not.toBeNull();
		expect(view.getByText("1200 votes")).not.toBeNull();
		expect(view.getByRole("link", { name: "Open IMDb rating" }).getAttribute("href")).toBe("https://example.test/imdb");
		expect(view.getByText("Rotten Tomatoes")).not.toBeNull();
		expect(view.getByText(RT_SCORE)).not.toBeNull();
	});

	test("renders no link for a score URL with a refused scheme", () => {
		const scriptScores: Score[] = [
			{
				metadataId: "m1",
				source: "imdb",
				label: "IMDb",
				value: 7.14,
				votes: 1200,
				maxValue: 10,
				url: ["javascript", "alert(1)"].join(":"),
			},
		];
		const view = render(<DetailsRatingSources rating={{ avgScore: 7.1, scores: scriptScores }} />);

		// The score still renders; only the unsafe destination loses its anchor.
		expect(view.getByText("IMDb")).not.toBeNull();
		expect(view.getByText(IMDB_SCORE)).not.toBeNull();
		expect(view.queryByRole("link")).toBeNull();
	});

	test("falls back to the aggregate when the server sends no source scores", () => {
		const view = render(<DetailsRatingSources rating={{ avgScore: 8.5, scores: [] }} />);

		expect(view.getByText("Overall score: 8.5/10")).not.toBeNull();
	});

	test("renders nothing when neither scores nor an aggregate are available", () => {
		const view = render(<DetailsRatingSources rating={{ avgScore: 0, scores: [] }} />);

		expect(view.container.querySelectorAll("li")).toHaveLength(0);
		expect(view.queryByText(OVERALL_SCORE)).toBeNull();
	});
});
