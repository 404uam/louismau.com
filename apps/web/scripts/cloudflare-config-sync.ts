import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
	applyEdits,
	modify,
	parse,
	type FormattingOptions,
} from "jsonc-parser";

const execFileAsync = promisify(execFile);
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

type CliOptions = {
	accountId: string | null;
	check: boolean;
	configPath: string;
	dryRun: boolean;
	help: boolean;
	worker: string | null;
	write: boolean;
};

type ApiEnvelope<T> = {
	result: T;
	success: boolean;
	errors: Array<{ code: number; message: string }>;
};

type WorkerSettings = {
	compatibility_date?: string;
	compatibility_flags?: string[];
	bindings?: Array<Record<string, unknown>>;
};

type WorkerDomain = {
	hostname: string;
	enabled: boolean;
	previews_enabled: boolean;
};

type WorkerRoute = {
	pattern: string;
	script: string;
};

type WranglerRoute =
	| {
			pattern: string;
			custom_domain: true;
			enabled?: boolean;
			previews_enabled?: boolean;
	  }
	| {
			pattern: string;
			zone_name: string;
	  };

type WranglerConfig = Record<string, unknown> & {
	name?: string;
	routes?: unknown[];
	compatibility_date?: string;
	compatibility_flags?: string[];
	kv_namespaces?: unknown[];
};

const formatting: FormattingOptions = {
	insertSpaces: true,
	tabSize: 2,
	eol: "\n",
};

function printHelp() {
	console.log(`Pull declarative Cloudflare Worker settings into wrangler.jsonc.

Usage:
  pnpm cf:config:sync [--write | --check | --dry-run]

Authentication:
  Run "pnpm wrangler login" first. The script assumes Wrangler is already authenticated.

Options:
  --write              Update wrangler.jsonc with live routes and settings
  --check              Fail if live and local settings differ
  --dry-run            Print the proposed JSONC changes without writing
  --account-id <id>    Override the Cloudflare account ID
  --worker <name>      Override the Worker name
  --config <path>      Override the Wrangler config path
  --help               Show this help

Environment overrides:
  CLOUDFLARE_ACCOUNT_ID
  CLOUDFLARE_API_TOKEN
  CLOUDFLARE_WORKER`);
}

function readOptionValue(argv: string[], index: number, option: string) {
	const value = argv[index];
	if (!value || value.startsWith("-")) {
		throw new Error(`${option} requires a value.`);
	}
	return value;
}

function parseArguments(argv: string[]): CliOptions {
	const options: CliOptions = {
		accountId: process.env.CLOUDFLARE_ACCOUNT_ID ?? null,
		check: false,
		configPath: join(appRoot, "wrangler.jsonc"),
		dryRun: false,
		help: false,
		worker: process.env.CLOUDFLARE_WORKER ?? null,
		write: false,
	};

	for (let index = 0; index < argv.length; index += 1) {
		const argument = argv[index];
		switch (argument) {
			case "-h":
			case "--help":
				options.help = true;
				break;
			case "--check":
				options.check = true;
				break;
			case "--dry-run":
				options.dryRun = true;
				break;
			case "--write":
				options.write = true;
				break;
			case "--account-id":
				options.accountId = readOptionValue(argv, ++index, argument);
				break;
			case "--worker":
				options.worker = readOptionValue(argv, ++index, argument);
				break;
			case "--config":
				options.configPath = resolve(
					readOptionValue(argv, ++index, argument),
				);
				break;
			default:
				if (argument.startsWith("-")) {
					throw new Error(`Unknown option: ${argument}`);
				}
		}
	}

	const modeCount =
		Number(options.check) + Number(options.dryRun) + Number(options.write);
	if (modeCount > 1) {
		throw new Error("Use only one of --check, --dry-run, or --write.");
	}
	return options;
}

async function getOAuthToken(): Promise<string | null> {
	if (process.env.CLOUDFLARE_API_TOKEN) {
		return process.env.CLOUDFLARE_API_TOKEN;
	}

	const wranglerHome =
		process.env.WRANGLER_HOME ?? join(homedir(), ".wrangler");
	const profiles = [
		join(wranglerHome, "config", "default.toml"),
		join(wranglerHome, "config", "default.json"),
		join(homedir(), "Library", "Preferences", ".wrangler", "config", "default.toml"),
	];

	for (const profilePath of profiles) {
		try {
			const profile = await readFile(profilePath, "utf8");
			const tokenMatch = profile.match(/^\s*oauth_token\s*=\s*"([^"]+)"/m);
			if (tokenMatch) return tokenMatch[1];

			const parsed = parse(profile);
			if (typeof parsed.oauth_token === "string") {
				return parsed.oauth_token;
			}
		} catch {
			// Try the next supported Wrangler profile format.
		}
	}
	return null;
}

async function getWranglerIdentity(): Promise<{
	accountId: string;
	accounts: Array<{ id: string; name: string }>;
}> {
	let stdout: string;
	try {
		const result = await execFileAsync(
			join(appRoot, "node_modules", ".bin", "wrangler"),
			["whoami", "--json", "--cwd", appRoot],
			{ encoding: "utf8" },
		);
		stdout = result.stdout;
	} catch {
		throw new Error(
			"Wrangler is not authenticated. Run `pnpm wrangler login` before syncing.",
		);
	}
	const identity = parse(stdout);
	if (!identity.loggedIn || !Array.isArray(identity.accounts)) {
		throw new Error("Not authenticated with Wrangler. Run `pnpm wrangler login`.");
	}
	return {
		accountId: identity.accounts[0]?.id,
		accounts: identity.accounts,
	};
}

async function apiRequest<T>(
	token: string,
	path: string,
): Promise<T> {
	const separator = path.includes("?") ? "&" : "?";
	const response = await fetch(
		`https://api.cloudflare.com/client/v4${path}${separator}per_page=100`,
		{
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
		},
	);
	const body = (await response.json()) as ApiEnvelope<T>;
	if (!response.ok || !body.success) {
		const message =
			body.errors?.map((error) => error.message).join("; ") ??
			`HTTP ${response.status}`;
		throw new Error(`Cloudflare API ${path}: ${message}`);
	}
	return body.result;
}

export function normalizeLiveRoutes(
	domains: WorkerDomain[],
	zoneRoutes: Array<WorkerRoute & { zoneName: string }>,
): WranglerRoute[] {
	const routes: WranglerRoute[] = domains
		.map((domain) => ({
			pattern: domain.hostname,
			custom_domain: true as const,
			enabled: domain.enabled,
			previews_enabled: domain.previews_enabled,
		}))
		.sort((left, right) => left.pattern.localeCompare(right.pattern));

	for (const route of zoneRoutes.sort((left, right) =>
		left.pattern.localeCompare(right.pattern),
	)) {
		routes.push({
			pattern: route.pattern,
			zone_name: route.zoneName,
		});
	}
	return routes;
}

function setJsoncValue(
	source: string,
	path: string[],
	value: unknown,
): string {
	return applyEdits(
		source,
		modify(source, path, value, {
			formattingOptions: formatting,
		}),
	);
}

function stableStringify(value: unknown): string {
	if (Array.isArray(value)) {
		return JSON.stringify(value, null, 2);
	}
	return JSON.stringify(value, null, 2);
}

function stableStringifyRoutes(routes: unknown[]): string {
	return stableStringify(
		[...routes]
			.map((route) =>
				route && typeof route === "object"
					? route
					: {},
			)
			.sort((left, right) =>
				JSON.stringify(left).localeCompare(JSON.stringify(right)),
			),
	);
}

export async function reconcileCloudflareConfig(options: CliOptions) {
	const identity = await getWranglerIdentity();
	const accountId = options.accountId ?? identity.accountId;
	if (!accountId) {
		throw new Error("No Cloudflare account was available.");
	}
	const token = await getOAuthToken();
	if (!token) {
		throw new Error(
			"Wrangler is authenticated, but no reusable API credential was found. Run `pnpm wrangler login` again.",
		);
	}

	const configSource = await readFile(options.configPath, "utf8");
	const localConfig = parse(configSource) as WranglerConfig;
	const worker = options.worker ?? localConfig.name;
	if (!worker) {
		throw new Error("Could not determine the Worker name from wrangler.jsonc.");
	}

	const settings = await apiRequest<WorkerSettings>(
		token,
		`/accounts/${accountId}/workers/scripts/${encodeURIComponent(worker)}/settings`,
	);
	const domains = await apiRequest<WorkerDomain[]>(
		token,
		`/accounts/${accountId}/workers/domains`,
	);
	const workerDomains = domains.filter(
		(domain) => "service" in domain && (domain as { service?: string }).service === worker,
	);

	const zones = await apiRequest<
		Array<{ id: string; name: string }>
	>(token, `/zones?account.id=${accountId}`);
	const zoneRoutes: Array<WorkerRoute & { zoneName: string }> = [];
	for (const zone of zones) {
		const routes = await apiRequest<WorkerRoute[]>(
			token,
			`/zones/${zone.id}/workers/routes`,
		);
		for (const route of routes) {
			if (route.script === worker) {
				zoneRoutes.push({ ...route, zoneName: zone.name });
			}
		}
	}

	const liveRoutes = normalizeLiveRoutes(workerDomains, zoneRoutes);
	let proposed = configSource;
	let differences: string[] = [];

	const routeBefore = (localConfig.routes ?? []) as unknown[];
	if (stableStringifyRoutes(routeBefore) !== stableStringifyRoutes(liveRoutes)) {
		differences.push("routes");
		proposed = setJsoncValue(proposed, ["routes"], liveRoutes);
	}

	if (
		settings.compatibility_date &&
		settings.compatibility_date !== localConfig.compatibility_date
	) {
		differences.push("compatibility_date");
		proposed = setJsoncValue(
			proposed,
			["compatibility_date"],
			settings.compatibility_date,
		);
	}

	if (
		settings.compatibility_flags &&
		stableStringify(settings.compatibility_flags) !==
			stableStringify(localConfig.compatibility_flags ?? [])
	) {
		differences.push("compatibility_flags");
		proposed = setJsoncValue(
			proposed,
			["compatibility_flags"],
			settings.compatibility_flags,
		);
	}

	if (settings.bindings) {
		const liveKvBindings = settings.bindings
			.filter(
				(binding) =>
					binding.type === "kv_namespace" &&
					typeof binding.name === "string" &&
					typeof binding.namespace_id === "string",
			)
			.map((binding) => {
				const existing = (
					(localConfig.kv_namespaces ?? []) as Array<
						Record<string, unknown>
					>
				).find((candidate) => candidate.binding === binding.name);
				return {
					binding: binding.name,
					id: binding.namespace_id,
					...(typeof existing?.preview_id === "string"
						? { preview_id: existing.preview_id }
						: {}),
				};
			});

		if (
			liveKvBindings.length &&
			stableStringify(liveKvBindings) !==
				stableStringify(localConfig.kv_namespaces ?? [])
		) {
			differences.push("kv_namespaces");
			proposed = setJsoncValue(
				proposed,
				["kv_namespaces"],
				liveKvBindings,
			);
		}
	}

	console.log(`Account: ${accountId}`);
	console.log(`Worker: ${worker}`);
	console.log(
		differences.length
			? `Differences: ${differences.join(", ")}`
			: "Differences: none",
	);

	if (!differences.length) {
		return false;
	}

	if (options.write) {
		await writeFile(options.configPath, proposed, "utf8");
		console.log(`Updated ${options.configPath}`);
	} else if (options.dryRun) {
		console.log("\nProposed wrangler.jsonc:\n");
		console.log(proposed);
	} else {
		console.log("Run with --write to update wrangler.jsonc.");
	}
	return true;
}

async function main() {
	const options = parseArguments(process.argv.slice(2));
	if (options.help) {
		printHelp();
		return;
	}
	const differs = await reconcileCloudflareConfig(options);
	if (options.check && differs) {
		process.exitCode = 1;
	}
}

const entryPath = process.argv[1]
	? resolve(process.argv[1])
	: null;
if (entryPath === fileURLToPath(import.meta.url)) {
	main().catch((error: unknown) => {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	});
}
