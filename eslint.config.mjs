import typescriptEslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import guardrailsPlugin from "./verification/eslint-guardrails-plugin.mjs";

export default [
	{
		files: ["**/*.ts"],
		linterOptions: {
			reportUnusedDisableDirectives: "error"
		}
	},
	{
		plugins: {
			"@typescript-eslint": typescriptEslint,
			guardrails: guardrailsPlugin
		},

		languageOptions: {
			parser: tsParser,
			ecmaVersion: 2022,
			sourceType: "module"
		},

		rules: {
			"@typescript-eslint/naming-convention": [
				"warn",
				{
					selector: "import",
					format: ["camelCase", "PascalCase"]
				}
			],

			curly: "warn",
			eqeqeq: "warn",
			"no-throw-literal": "warn",
			semi: "warn"
		}
	},
	{
		// Global Boundary & Anti-Suppression Rules for product and test code
		files: ["src/**/*.ts"],
		rules: {
			"@typescript-eslint/ban-ts-comment": [
				"error",
				{
					"ts-ignore": true,
					"ts-nocheck": true,
					"ts-expect-error": true,
					"ts-check": false
				}
			],
			"guardrails/no-eslint-disable": "error",
			"no-restricted-imports": [
				"error",
				{
					patterns: [
						{
							group: [
								"../*/internal",
								"../*/internal/*",
								"../../*/internal",
								"../../*/internal/*",
								"**/features/*/internal",
								"**/features/*/internal/*"
							],
							message:
								"Cross-feature internal imports are forbidden. Import from the feature's public index.ts entrypoint instead."
						}
					]
				}
			]
		}
	},
	{
		// Approved low-level / nuance-heavy wrapper boundary
		files: ["src/core/**/*.ts"],
		rules: {
			"guardrails/no-eslint-disable": "off",
			"@typescript-eslint/ban-ts-comment": "off"
		}
	},
	{
		// Pure logic modules must stay independent of vscode runtime APIs
		files: [
			"src/features/**/internal/**/*.ts",
			"src/contracts/**/*.ts",
			"src/dateNoteFile.ts",
			"src/markdownListFile.ts",
			"src/markdownTableUtils.ts"
		],
		rules: {
			"no-restricted-imports": [
				"error",
				{
					paths: [
						{
							name: "vscode",
							message:
								"Pure core/domain logic must not import 'vscode'. Wrap VS Code APIs in src/core/ or inbound handlers."
						}
					],
					patterns: [
						{
							group: [
								"../*/internal",
								"../*/internal/*",
								"../../*/internal",
								"../../*/internal/*",
								"**/features/*/internal",
								"**/features/*/internal/*"
							],
							message:
								"Cross-feature internal imports are forbidden. Import from the feature's public index.ts entrypoint instead."
						}
					]
				}
			]
		}
	},
	{
		// Test Anti-Pattern Lint Rules (Layer 2)
		files: ["src/**/*.test.ts"],
		rules: {
			"no-restricted-imports": [
				"error",
				{
					patterns: [
						{
							group: [
								"./internal",
								"./internal/*",
								"../internal",
								"../internal/*",
								"**/internal",
								"**/internal/*"
							],
							message:
								"Tests must verify observable behavior through public index.ts entrypoints, never internal/* modules."
						}
					]
				}
			],
			"guardrails/test-no-hollow-assert": "error",
			"guardrails/test-no-internal-mock": "error",
			"guardrails/test-max-assertions": ["error", { max: 5 }]
		}
	},
	{
		// Stricter size limits for new colocated feature tests
		files: ["src/features/**/*.test.ts"],
		rules: {
			"max-lines-per-function": [
				"error",
				{
					max: 40,
					skipBlankLines: true,
					skipComments: true
				}
			]
		}
	},
	{
		// Brownfield Ratchet Baseline: legacy tests created before guardrails.
		// Do not add new files here; place new tests in src/features/<feature-id>/*.test.ts.
		files: [
			"src/test/extension.test.ts",
			"src/test/noteUi.test.ts",
			"src/test/noteHistory.test.ts"
		],
		rules: {
			"guardrails/test-max-assertions": "off"
		}
	}
];
