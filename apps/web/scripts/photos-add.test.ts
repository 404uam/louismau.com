import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
	createPhotoPlans,
	inferAltText,
	parseManifest,
	updateManifestSource,
} from "./photos-add";

const source = `import type { PhotoCollection } from "@/app/types/portfolio";

export const collections: readonly PhotoCollection[] = [
	{
		id: "trips",
		title: "Trips",
		layout: "grid",
		photos: [],
	},
];
`;

test("infers readable alt text from image filenames", () => {
	assert.equal(inferAltText("iceland_ring-road.jpg"), "iceland ring road");
});

test("updates the collection initializer without replacing surrounding code", () => {
	const { collections } = parseManifest(source);
	collections[0].photos.push({
		id: "aurora-1234567890",
		srcUrl: "https://photos.example/aurora-1234567890.jpg",
		alt: "Aurora over the mountains",
	});
	const updated = updateManifestSource(source, collections);

	assert.match(updated, /import type \{ PhotoCollection \}/);
	assert.match(updated, /"srcUrl": "https:\/\/photos\.example/);
	assert.deepEqual(parseManifest(updated).collections, collections);
});

test("creates stable collision-resistant photo URLs", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "photos-add-"));
	t.after(() => rm(directory, { recursive: true }));
	const file = join(directory, "Blue Hour.JPG");
	await writeFile(file, "photo contents");

	const first = await createPhotoPlans(
		[file],
		{ id: "iceland" },
		"https://photos.example",
	);
	const second = await createPhotoPlans(
		[file],
		{ id: "iceland" },
		"https://photos.example/",
	);

	assert.equal(first.length, 1);
	assert.match(
		first[0].objectKey,
		/^iceland\/blue-hour-[a-f0-9]{10}\.jpg$/,
	);
	assert.equal(first[0].id, second[0].id);
	assert.equal(first[0].srcUrl, second[0].srcUrl);
	assert.equal(first[0].contentType, "image/jpeg");
});
