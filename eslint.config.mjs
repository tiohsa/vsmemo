import typescriptEslint from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";

export default [
	{
		files: ["**/*.ts"],
		linterOptions: {
			reportUnusedDisableDirectives: "error"
		}
	},
	{
		plugins: {
			"@typescript-eslint": typescriptEslint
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
			"no-console": "error",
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
			"@typescript-eslint/ban-ts-comment": [
				"error",
				{
					"ts-ignore": true,
					"ts-nocheck": true,
					"ts-expect-error": "allow-with-description",
					"ts-check": false
				}
			]
		}
	},
	{
		// Logging wrapper and test suites are permitted to use console
		files: ["src/core/logging.ts", "src/**/*.test.ts"],
		rules: {
			"no-console": "off"
		}
	},
	{
		// Pure logic modules must stay independent of vscode runtime APIs
		files: [
			"src/features/**/internal/**/*.ts",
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
			]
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
	}
];
