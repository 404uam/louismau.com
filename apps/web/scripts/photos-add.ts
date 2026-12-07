import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import type { Stats } from "node:fs";
import { readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, extname, join, relative, resolve } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import type { Photo, PhotoCollection } from "../src/app/types/portfolio";

type MutablePhotoCollection = Omit<PhotoCollection, "photos"> & {
	photos: Photo[];
};

type CliOptions = {
	baseUrl: string;
	bucket: string;
	collectionId: string | null;
	dryRun: boolean;
	help?: boolean;
	paths: string[];
};

export type PhotoPlan = {
	file: string;
	id: string;
	objectKey: string;
	srcUrl: string;
	contentType: string;
};

type PhotoAddition = {
	plan: PhotoPlan;
	photo: Photo;
};

const require = createRequire(import.meta.url);
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(appRoot, "src/data/photos.ts");
const supportedTypes = new Map([
	[".avif", "image/avif"],
	[".gif", "image/gif"],
	[".jpeg", "image/jpeg"],
	[".jpg", "image/jpeg"],
	[".png", "image/png"],
	[".webp", "image/webp"],
]);

export function slugify(value: string) {
	return value
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

export function inferAltText(filename: string) {
	return filename
		.replace(/\.[^.]+$/, "")
		.replace(/[-_]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function parseArguments(argv: string[]): CliOptions {
	const options: CliOptions = {
		baseUrl: process.env.PHOTOS_PUBLIC_URL ?? "https://photos.louismau.com",
		bucket: process.env.PHOTOS_R2_BUCKET ?? "photos",
		collectionId: null,
		dryRun: false,
		paths: [],
	};

	for (let index = 0; index < argv.length; index += 1) {
		const argument = argv[index];
		switch (argument) {
			case "--help":
			case "-h":
				return { ...options, help: true };
			case "--dry-run":
				options.dryRun = true;
				break;
			case "--bucket":
				options.bucket = readOptionValue(argv, ++index, "--bucket");
				break;
			case "--base-url":
				options.baseUrl = readOptionValue(argv, ++index, "--base-url");
				break;
			case "--collection":
				options.collectionId = readOptionValue(argv, ++index, "--collection");
				break;
			default:
				if (argument.startsWith("-")) {
					throw new Error(`Unknown option: ${argument}`);
				}
				options.paths.push(argument);
		}
	}

	options.baseUrl = options.baseUrl.replace(/\/+$/, "");
	return options;
}

function readOptionValue(argv: string[], index: number, option: string) {
	const value = argv[index];
	if (!value || value.startsWith("-")) {
		throw new Error(`${option} requires a value.`);
	}
	return value;
}

function printHelp() {
	console.log(`Add photos to the gallery and upload them to Cloudflare R2.

Usage:
  pnpm photos:add <file-or-directory> [more paths...]

Options:
  --collection <id>  Add to an existing collection without choosing it interactively
  --bucket <name>    R2 bucket (default: photos)
  --base-url <url>   Public image URL (default: https://photos.louismau.com)
  --dry-run          Preview metadata and uploads without changing anything
  --help             Show this help

Environment overrides:
  PHOTOS_R2_BUCKET
  PHOTOS_PUBLIC_URL`);
}

function literalValue(node: ts.Expression, sourceFile: ts.SourceFile): unknown {
	if (ts.isArrayLiteralExpression(node)) {
		return node.elements.map((element) =>
			literalValue(element as ts.Expression, sourceFile),
		);
	}
	if (ts.isObjectLiteralExpression(node)) {
		const value: Record<string, unknown> = {};
		for (const property of node.properties) {
			if (!ts.isPropertyAssignment(property)) {
				throw new Error(
					`Unsupported expression in the photo manifest near "${property.getText(sourceFile)}".`,
				);
			}
			const name = property.name;
			if (
				!ts.isIdentifier(name) &&
				!ts.isStringLiteral(name) &&
				!ts.isNumericLiteral(name)
			) {
				throw new Error(
					`Unsupported property name in the photo manifest near "${name.getText(sourceFile)}".`,
				);
			}
			value[name.text] = literalValue(property.initializer, sourceFile);
		}
		return value;
	}
	if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
		return node.text;
	}
	if (ts.isNumericLiteral(node)) return Number(node.text);
	if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
	if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
	if (node.kind === ts.SyntaxKind.NullKeyword) return null;
	throw new Error(
		`The photo manifest must contain literal values. Found "${node.getText(sourceFile)}".`,
	);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCollections(
	value: unknown,
): asserts value is MutablePhotoCollection[] {
	if (!Array.isArray(value)) {
		throw new Error("The photo collection manifest must be an array.");
	}
	const collectionIds = new Set<string>();
	for (const candidate of value) {
		if (
			!isRecord(candidate) ||
			typeof candidate.id !== "string" ||
			typeof candidate.title !== "string" ||
			(candidate.layout !== "featured" && candidate.layout !== "grid") ||
			!Array.isArray(candidate.photos) ||
			(candidate.description !== undefined &&
				typeof candidate.description !== "string")
		) {
			throw new Error("The photo manifest contains an invalid collection.");
		}
		if (collectionIds.has(candidate.id)) {
			throw new Error(`Duplicate collection id: ${candidate.id}`);
		}
		collectionIds.add(candidate.id);
		const photoIds = new Set<string>();
		for (const photo of candidate.photos) {
			if (
				!isRecord(photo) ||
				typeof photo.id !== "string" ||
				typeof photo.srcUrl !== "string" ||
				typeof photo.alt !== "string" ||
				!photo.alt.trim() ||
				(photo.caption !== undefined && typeof photo.caption !== "string") ||
				(photo.objectPosition !== undefined &&
					typeof photo.objectPosition !== "string") ||
				(photo.width !== undefined &&
					(typeof photo.width !== "number" || photo.width <= 0)) ||
				(photo.height !== undefined &&
					(typeof photo.height !== "number" || photo.height <= 0))
			) {
				throw new Error(
					`Collection "${candidate.title}" contains an invalid photo.`,
				);
			}
			if (photoIds.has(photo.id)) {
				throw new Error(
					`Collection "${candidate.title}" contains duplicate photo id "${photo.id}".`,
				);
			}
			photoIds.add(photo.id);
		}
	}
}

export function parseManifest(source: string) {
	const sourceFile = ts.createSourceFile(
		manifestPath,
		source,
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TS,
	);

	for (const statement of sourceFile.statements) {
		if (!ts.isVariableStatement(statement)) continue;
		for (const declaration of statement.declarationList.declarations) {
			if (
				ts.isIdentifier(declaration.name) &&
				declaration.name.text === "collections" &&
				declaration.initializer
			) {
				const collections = literalValue(
					declaration.initializer,
					sourceFile,
				);
				validateCollections(collections);
				return {
					collections,
					start: declaration.initializer.getStart(sourceFile),
					end: declaration.initializer.end,
				};
			}
		}
	}

	throw new Error(
		'The photo manifest must declare an exported "collections" variable.',
	);
}

export function updateManifestSource(
	source: string,
	collections: MutablePhotoCollection[],
) {
	validateCollections(collections);
	const parsed = parseManifest(source);
	return `${source.slice(0, parsed.start)}${JSON.stringify(collections, null, "\t")}${source.slice(parsed.end)}`;
}

async function collectPhotoFiles(inputs: string[]) {
	const files = new Map<string, string>();
	for (const input of inputs) {
		const absolute = resolve(process.cwd(), input);
		let details: Stats;
		try {
			details = await stat(absolute);
		} catch {
			throw new Error(`Photo path does not exist: ${input}`);
		}
		await collectPath(absolute, details, files);
	}
	return [...files.values()].sort((left, right) =>
		left.localeCompare(right, undefined, { numeric: true }),
	);
}

async function collectPath(
	path: string,
	details: Stats,
	files: Map<string, string>,
) {
	if (details.isFile()) {
		if (supportedTypes.has(extname(path).toLowerCase())) files.set(path, path);
		return;
	}
	if (!details.isDirectory()) return;
	const entries = await readdir(path, { withFileTypes: true });
	for (const entry of entries) {
		if (entry.name.startsWith(".")) continue;
		const child = join(path, entry.name);
		if (entry.isDirectory()) {
			await collectPath(child, await stat(child), files);
		} else if (
			entry.isFile() &&
			supportedTypes.has(extname(entry.name).toLowerCase())
		) {
			files.set(child, child);
		}
	}
}

type Prompt = ReturnType<typeof createInterface>;

async function ask(prompt: Prompt, question: string, fallback = "") {
	const response = (
		await prompt.question(
			fallback ? `${question} [${fallback}]: ` : `${question}: `,
		)
	).trim();
	return response || fallback;
}

async function confirm(prompt: Prompt, question: string) {
	const response = (
		await prompt.question(`${question} [Y/n]: `)
	)
		.trim()
		.toLowerCase();
	return response === "" || response === "y" || response === "yes";
}

async function chooseCollection(
	prompt: Prompt,
	collections: MutablePhotoCollection[],
	requestedId: string | null,
) {
	if (requestedId) {
		const existing = collections.find(
			(collection) => collection.id === requestedId,
		);
		if (!existing) {
			throw new Error(`Collection "${requestedId}" was not found.`);
		}
		return existing;
	}

	console.log("\nChoose a collection:");
	collections.forEach((collection, index) => {
		console.log(
			`  ${index + 1}. ${collection.title} (${collection.photos.length} photos)`,
		);
	});
	console.log(`  ${collections.length + 1}. Create a new collection`);
	const answer = await ask(prompt, "Collection", "1");
	const selected = Number.parseInt(answer, 10);
	if (selected >= 1 && selected <= collections.length) {
		return collections[selected - 1];
	}
	if (selected !== collections.length + 1) {
		throw new Error("Choose a collection number from the list.");
	}

	const title = await ask(prompt, "Collection title");
	if (!title) throw new Error("A collection title is required.");
	const suggestedId = slugify(title);
	const id = await ask(prompt, "Collection id", suggestedId);
	if (!id || id !== slugify(id)) {
		throw new Error(
			"Collection ids must contain only lowercase words and hyphens.",
		);
	}
	if (collections.some((collection) => collection.id === id)) {
		throw new Error(`Collection id "${id}" already exists.`);
	}
	const description = await ask(prompt, "Description (optional)");
	const layoutChoice = await ask(
		prompt,
		"Image presentation: 1=featured crops, 2=natural",
		"2",
	);
	const collection: MutablePhotoCollection = {
		id,
		title,
		...(description ? { description } : {}),
		layout: layoutChoice === "1" ? "featured" : "grid",
		photos: [],
	};
	collections.push(collection);
	return collection;
}

export async function createPhotoPlans(
	files: string[],
	collection: Pick<PhotoCollection, "id">,
	baseUrl: string,
): Promise<PhotoPlan[]> {
	const plans: PhotoPlan[] = [];
	const normalizedBaseUrl = baseUrl.replace(/\/+$/, "");
	for (const file of files) {
		const contents = await readFile(file);
		const hash = createHash("sha256").update(contents).digest("hex").slice(0, 10);
		const extension = extname(file).toLowerCase();
		const contentType = supportedTypes.get(extension);
		const basename = file.split(/[\\/]/).pop() ?? "photo";
		const stem = slugify(basename.replace(/\.[^.]+$/, ""));
		if (!contentType) {
			throw new Error(`Unsupported photo format: ${basename}`);
		}
		const filename = `${stem || "photo"}-${hash}${extension === ".jpeg" ? ".jpg" : extension}`;
		const id = `${stem || "photo"}-${hash}`;
		const objectKey = `${collection.id}/${filename}`;
		plans.push({
			file,
			id,
			objectKey,
			srcUrl: `${normalizedBaseUrl}/${objectKey}`,
			contentType,
		});
	}
	return plans;
}

async function addPhotoMetadata(
	prompt: Prompt,
	plans: PhotoPlan[],
	existingPhotoIds: string[],
): Promise<PhotoAddition[]> {
	const records: PhotoAddition[] = [];
	const planIds = new Set(existingPhotoIds);
	for (const plan of plans) {
		const filename = plan.file.split(/[\\/]/).pop() ?? "photo";
		console.log(`\n${relative(process.cwd(), plan.file)}`);
		const alt = await ask(prompt, "Alt text", inferAltText(filename));
		if (!alt) throw new Error(`Alt text is required for ${filename}.`);
		const caption = await ask(prompt, "Caption (optional)");
		if (planIds.has(plan.id)) {
			console.log(`  Skipping duplicate photo id ${plan.id}.`);
			continue;
		}
		planIds.add(plan.id);
		records.push({
			plan,
			photo: {
				id: plan.id,
				srcUrl: plan.srcUrl,
				alt,
				...(caption ? { caption } : {}),
			},
		});
	}
	return records;
}

function runWrangler(arguments_: string[]) {
	const packagePath = require.resolve("wrangler/package.json");
	const packageJson = require(packagePath) as {
		bin: { wrangler: string };
	};
	const wrangler = join(dirname(packagePath), packageJson.bin.wrangler);

	return new Promise<void>((resolvePromise, reject) => {
		const child = spawn(process.execPath, [wrangler, ...arguments_], {
			cwd: appRoot,
			stdio: "inherit",
		});
		child.once("error", reject);
		child.once("exit", (code) => {
			if (code === 0) resolvePromise();
			else reject(new Error(`Wrangler exited with status ${code}.`));
		});
	});
}

async function uploadPlans(plans: PhotoPlan[], bucket: string) {
	for (const [index, plan] of plans.entries()) {
		console.log(
			`\nUploading ${index + 1}/${plans.length}: ${plan.objectKey}`,
		);
		await runWrangler([
			"r2",
			"object",
			"put",
			`${bucket}/${plan.objectKey}`,
			"--file",
			plan.file,
			"--content-type",
			plan.contentType,
			"--cache-control",
			"public,max-age=31536000,immutable",
			"--remote",
			"--force",
		]);
	}
}

async function writeManifest(
	source: string,
	collections: MutablePhotoCollection[],
) {
	const updated = updateManifestSource(source, collections);
	const temporaryPath = `${manifestPath}.tmp`;
	await writeFile(temporaryPath, updated);
	await rename(temporaryPath, manifestPath);
}

async function main() {
	const options = parseArguments(process.argv.slice(2));
	if (options.help) {
		printHelp();
		return;
	}
	if (options.paths.length === 0) {
		printHelp();
		throw new Error("Provide at least one photo file or directory.");
	}

	const source = await readFile(manifestPath, "utf8");
	const { collections } = parseManifest(source);
	const files = await collectPhotoFiles(options.paths);
	if (files.length === 0) {
		throw new Error(
			`No supported photos found. Supported formats: ${[...supportedTypes.keys()].join(", ")}.`,
		);
	}

	const prompt = createInterface({
		input: process.stdin,
		output: process.stdout,
	});
	try {
		const collection = await chooseCollection(
			prompt,
			collections,
			options.collectionId,
		);
		const plans = await createPhotoPlans(files, collection, options.baseUrl);
		const additions = await addPhotoMetadata(
			prompt,
			plans,
			collection.photos.map((photo) => photo.id),
		);
		if (additions.length === 0) {
			console.log("\nNo new photos to add.");
			return;
		}

		console.log(
			`\nReady to upload ${additions.length} photo${additions.length === 1 ? "" : "s"} to ${options.bucket}/ and add ${additions.length === 1 ? "it" : "them"} to "${collection.title}".`,
		);
		for (const { photo } of additions) {
			console.log(`  - ${photo.alt} (${photo.srcUrl})`);
		}
		if (!(await confirm(prompt, "Continue"))) {
			console.log("Cancelled.");
			return;
		}
		if (options.dryRun) {
			console.log("\nDry run complete. No files were uploaded or changed.");
			return;
		}

		await uploadPlans(
			additions.map(({ plan }) => plan),
			options.bucket,
		);
		collection.photos.push(...additions.map(({ photo }) => photo));
		await writeManifest(source, collections);
		console.log(
			`\nAdded ${additions.length} photo${additions.length === 1 ? "" : "s"} to "${collection.title}".`,
		);
	} finally {
		prompt.close();
	}
}

const isEntryPoint =
	process.argv[1] &&
	pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isEntryPoint) {
	void main().catch((error: unknown) => {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`\nPhoto import failed: ${message}`);
		process.exitCode = 1;
	});
}
