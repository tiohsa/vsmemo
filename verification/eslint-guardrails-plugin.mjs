/**
 * Local zero-dependency ESLint 9 plugin enforcing Agent-First Architecture guardrails
 * and deterministic test anti-pattern checks.
 */

const DISABLE_DIRECTIVE_RE = /^\s*eslint-disable(?:-next-line|-line)?\b/;
const TEST_FN_NAMES = new Set(["test", "it"]);
const MOCK_FN_NAMES = new Set(["vi", "jest", "mock"]);

function isMemberCall(callee, objectName, propertyNames) {
	if (!callee || callee.type !== "MemberExpression") {
		return false;
	}
	if (callee.object?.type !== "Identifier" || callee.object.name !== objectName) {
		return false;
	}
	if (callee.property?.type !== "Identifier") {
		return false;
	}
	return propertyNames.includes(callee.property.name);
}

function getTestCallScopeNode(callNode) {
	const { callee, arguments: args } = callNode;
	if (args.length < 2) {
		return null;
	}
	const isDirectTest = callee?.type === "Identifier" && TEST_FN_NAMES.has(callee.name);
	const isModifiedTest =
		callee?.type === "MemberExpression" &&
		callee.object?.type === "Identifier" &&
		TEST_FN_NAMES.has(callee.object.name) &&
		callee.property?.type === "Identifier" &&
		(callee.property.name === "only" || callee.property.name === "skip");

	if (!isDirectTest && !isModifiedTest) {
		return null;
	}

	const callback = args[1];
	if (
		callback &&
		(callback.type === "ArrowFunctionExpression" || callback.type === "FunctionExpression")
	) {
		return callback;
	}
	return null;
}

const noEslintDisable = {
	meta: {
		type: "problem",
		docs: {
			description: "Disallow eslint-disable suppression directives outside approved core wrappers."
		},
		schema: []
	},
	create(context) {
		return {
			Program() {
				const comments = context.sourceCode.getAllComments();
				for (const comment of comments) {
					if (DISABLE_DIRECTIVE_RE.test(comment.value)) {
						context.report({
							loc: comment.loc,
							message:
								"Lint suppression directives (eslint-disable) are forbidden outside src/core/. Fix the violation or wrap low-level APIs in src/core/."
						});
					}
				}
			}
		};
	}
};

const testNoHollowAssert = {
	meta: {
		type: "problem",
		docs: {
			description: "Disallow hollow assert.throws/rejects without matcher or bare assert.ok(value)."
		},
		schema: []
	},
	create(context) {
		return {
			CallExpression(node) {
				if (isMemberCall(node.callee, "assert", ["throws", "rejects"]) && node.arguments.length < 2) {
					context.report({
						node,
						message:
							"Hollow assertion: assert.throws/assert.rejects must specify an expected Error class, RegExp, or validator as the second argument."
					});
					return;
				}

				if (isMemberCall(node.callee, "assert", ["ok"]) && node.arguments.length >= 1) {
					const firstArg = node.arguments[0];
					if (firstArg.type === "Identifier" || firstArg.type === "MemberExpression") {
						context.report({
							node,
							message:
								"Hollow assertion: avoid bare assert.ok(value). Use assert.strictEqual or assert.deepStrictEqual with a concrete expected value."
						});
					}
				}
			}
		};
	}
};

const testMaxAssertions = {
	meta: {
		type: "suggestion",
		docs: {
			description: "Cap assertion count per test case to prevent copy-paste test bloat."
		},
		schema: [
			{
				type: "object",
				properties: {
					max: { type: "integer", minimum: 1 }
				},
				additionalProperties: false
			}
		]
	},
	create(context) {
		const max = context.options[0]?.max ?? 5;
		const stack = [];

		return {
			CallExpression(node) {
				if (
					node.callee?.type === "MemberExpression" &&
					node.callee.object?.type === "Identifier" &&
					node.callee.object.name === "assert" &&
					stack.length > 0
				) {
					stack[stack.length - 1].count += 1;
				}

				const callbackNode = getTestCallScopeNode(node);
				if (callbackNode) {
					stack.push({ callNode: node, callbackNode, count: 0 });
				}
			},
			"ArrowFunctionExpression:exit"(node) {
				const top = stack[stack.length - 1];
				if (top && top.callbackNode === node) {
					stack.pop();
					if (top.count > max) {
						context.report({
							node: top.callNode,
							message: `Test case has ${top.count} assertions (max ${max}). Split into smaller single-purpose tests following src/features/_reference-example/.`
						});
					}
				}
			},
			"FunctionExpression:exit"(node) {
				const top = stack[stack.length - 1];
				if (top && top.callbackNode === node) {
					stack.pop();
					if (top.count > max) {
						context.report({
							node: top.callNode,
							message: `Test case has ${top.count} assertions (max ${max}). Split into smaller single-purpose tests following src/features/_reference-example/.`
						});
					}
				}
			}
		};
	}
};

const testNoInternalMock = {
	meta: {
		type: "problem",
		docs: {
			description: "Disallow module-level mocking of relative internal modules."
		},
		schema: []
	},
	create(context) {
		return {
			CallExpression(node) {
				const { callee, arguments: args } = node;
				if (callee?.type !== "MemberExpression" || callee.object?.type !== "Identifier") {
					return;
				}
				const objName = callee.object.name;
				const propName = callee.property?.type === "Identifier" ? callee.property.name : "";

				const isModuleMockCall =
					(MOCK_FN_NAMES.has(objName) && (propName === "mock" || propName === "module")) ||
					((objName === "sinon" || objName === "sandbox") &&
						(propName === "stub" || propName === "mock") &&
						args[0]?.type === "Literal" &&
						typeof args[0].value === "string");

				if (
					isModuleMockCall &&
					args[0]?.type === "Literal" &&
					typeof args[0].value === "string" &&
					args[0].value.startsWith(".")
				) {
					context.report({
						node,
						message:
							"Do not mock internal modules. Mock only external I/O boundaries (vscode, fs, clock) or inject fakes."
					});
				}
			}
		};
	}
};

export default {
	meta: {
		name: "guardrails"
	},
	rules: {
		"no-eslint-disable": noEslintDisable,
		"test-no-hollow-assert": testNoHollowAssert,
		"test-max-assertions": testMaxAssertions,
		"test-no-internal-mock": testNoInternalMock
	}
};
