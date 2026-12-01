#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const startAll = Date.now();
const featureMapPath = path.resolve("verification/feature-map.json");
const results = [];
let overallStatus = "passed";
let featureCount = 0;

function validateFeatureMap(filePath) {
	const checkStart = Date.now();
	if (!fs.existsSync(filePath)) {
		return {
			name: "feature-map-check",
			status: "failed",
			durationMs: Date.now() - checkStart,
			error: "Missing verification/feature-map.json"
		};
	}

	try {
		const raw = fs.readFileSync(filePath, "utf-8");
		const parsed = JSON.parse(raw);
		const features = Array.isArray(parsed?.features) ? parsed.features : [];
		if (features.length === 0) {
			return {
				name: "feature-map-check",
				status: "failed",
				durationMs: Date.now() - checkStart,
				error: "verification/feature-map.json must declare at least one feature"
			};
		}

		for (const feat of features) {
			if (
				!feat ||
				typeof feat.id !== "string" ||
				typeof feat.entryPoint !== "string" ||
				!Array.isArray(feat.flows) ||
				!Array.isArray(feat.invariants)
			) {
				return {
					name: "feature-map-check",
					status: "failed",
					durationMs: Date.now() - checkStart,
					error: `Invalid feature entry in verification/feature-map.json: ${JSON.stringify(feat?.id ?? feat)}`
				};
			}
		}

		featureCount = features.length;
		return {
			name: "feature-map-check",
			status: "passed",
			durationMs: Date.now() - checkStart,
			featureCount
		};
	} catch (error) {
		return {
			name: "feature-map-check",
			status: "failed",
			durationMs: Date.now() - checkStart,
			error: error instanceof Error ? error.message : String(error)
		};
	}
}

const featureMapResult = validateFeatureMap(featureMapPath);
results.push(featureMapResult);
if (featureMapResult.status !== "passed") {
	overallStatus = "failed";
}

const skipVscodeTest = process.env.VERIFY_SKIP_VSCODE_TEST === "1";

const steps = [
	{ name: "typecheck", cmd: process.env.VERIFY_TYPECHECK_CMD ?? "pnpm run check-types" },
	{ name: "lint-and-boundaries", cmd: process.env.VERIFY_LINT_CMD ?? "pnpm run lint" },
	{ name: "bundle", cmd: process.env.VERIFY_BUNDLE_CMD ?? "node esbuild.js" },
	{ name: "compile-tests", cmd: process.env.VERIFY_COMPILE_TESTS_CMD ?? "pnpm run compile-tests" },
	{
		name: "unit-and-integration",
		cmd: skipVscodeTest ? "" : (process.env.VERIFY_TEST_CMD ?? "pnpm run test")
	}
].filter((step) => step.cmd.trim().length > 0);

for (const step of steps) {
	const stepStart = Date.now();
	const proc = spawnSync(step.cmd, {
		shell: true,
		encoding: "utf-8",
		env: process.env
	});
	const durationMs = Date.now() - stepStart;
	const passed = proc.status === 0;

	if (!passed) {
		overallStatus = "failed";
	}

	results.push({
		name: step.name,
		command: step.cmd,
		status: passed ? "passed" : "failed",
		exitCode: proc.status ?? 1,
		durationMs,
		stdoutTail: (proc.stdout || "").slice(-2000),
		stderrTail: (proc.stderr || "").slice(-2000)
	});

	if (!passed && process.env.VERIFY_FAIL_FAST === "1") {
		break;
	}
}

const totalDurationMs = Date.now() - startAll;
const report = {
	status: overallStatus,
	totalDurationMs,
	timestamp: new Date().toISOString(),
	metrics: {
		registeredFeatures: featureCount,
		checksExecuted: results.length,
		checksPassed: results.filter((r) => r.status === "passed").length,
		checksFailed: results.filter((r) => r.status === "failed").length,
		vscodeTestsSkipped: skipVscodeTest
	},
	checks: results
};

console.log(JSON.stringify(report, null, 2));
process.exit(overallStatus === "passed" ? 0 : 1);
