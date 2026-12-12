/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
	forbidden: [
		{
			name: "no-circular",
			severity: "error",
			comment: "Circular dependencies between modules are forbidden.",
			from: {},
			to: {
				circular: true
			}
		},
		{
			name: "core-no-upward-imports",
			severity: "error",
			comment: "src/core/ must never import src/features/, src/test/, or top-level src/*.ts entry points.",
			from: {
				path: "^src/core/"
			},
			to: {
				path: "^src/(features|test)/|^src/[^/]+\\.ts$"
			}
		},
		{
			name: "no-cross-feature-internal-imports",
			severity: "error",
			comment: "Features must expose contracts through index.ts; external imports into another feature's internal/ directory are forbidden.",
			from: {
				path: "^src/",
				pathNot: "^src/features/$1/"
			},
			to: {
				path: "^src/features/([^/]+)/internal/"
			}
		},
		{
			name: "tests-no-internal-imports",
			severity: "error",
			comment: "Tests must verify observable behavior through public index.ts entrypoints, never internal/* modules.",
			from: {
				path: "\\.test\\.ts$"
			},
			to: {
				path: "/internal/"
			}
		},
		{
			name: "pure-modules-no-vscode",
			severity: "error",
			comment: "Pure domain/feature internal logic must not import 'vscode'. Wrap VS Code APIs in src/core/ or inbound handlers.",
			from: {
				path: "^src/features/[^/]+/internal/|^src/(dateNoteFile|markdownListFile|markdownTableUtils)\\.ts$"
			},
			to: {
				path: "^vscode$"
			}
		}
	],
	options: {
		doNotFollow: {
			path: "node_modules"
		},
		exclude: {
			path: "^(dist|out|node_modules)"
		},
		tsPreCompilationDeps: true,
		tsConfig: {
			fileName: "tsconfig.json"
		}
	}
};
