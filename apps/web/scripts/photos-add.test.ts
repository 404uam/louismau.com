import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { getResponsivePhotoSource } from "../src/lib/photo-images";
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

test("builds responsive Cloudflare photo sources", () => {
	const source = getResponsivePhotoSource(
		"https://photos.louismau.com/japan/example.jpg?version=1",
	);

	assert.deepEqual(source, {
		src: "https://photos.louismau.com/japan/example.jpg?version=1",
		srcSet: undefined,
		zoomSrc: "https://photos.louismau.com/japan/example.jpg?version=1",
	});
});

test("routes manifest photos through restricted Cloudflare presets", () => {
	const source = getResponsivePhotoSource(
		"https://photos.louismau.com/japan/223a0457-c97fe1db2c.jpg",
	);

	assert.equal(
		source.src,
		"/photo/1024/japan/223a0457-c97fe1db2c.jpg",
	);
	assert.match(
		source.srcSet ?? "",
		/\/photo\/320\/japan\/223a0457-c97fe1db2c\.jpg 320w/,
	);
	assert.match(
		source.srcSet ?? "",
		/\/photo\/1920\/japan\/223a0457-c97fe1db2c\.jpg 1920w/,
	);
	assert.equal(
		getResponsivePhotoSource(
			"https://photos.louismau.com/japan/223a0457-c97fe1db2c.jpg",
		).zoomSrc,
		"/photo/1920/japan/223a0457-c97fe1db2c.jpg",
	);
});

test("leaves unsupported or unknown image sources unchanged", () => {
	const remoteUrl = "https://images.example.com/example.jpg";
	const localUrl = "/images/example.jpg";

	assert.deepEqual(getResponsivePhotoSource(remoteUrl), {
		src: remoteUrl,
		srcSet: undefined,
		zoomSrc: remoteUrl,
	});
	assert.deepEqual(getResponsivePhotoSource(localUrl), {
		src: localUrl,
		srcSet: undefined,
		zoomSrc: localUrl,
	});
});
