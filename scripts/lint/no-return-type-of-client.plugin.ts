/**
 * `bun lint` plugin: the rules that used to live in Biome Grit plugins.
 *
 * `no-return-type-of-client` replaces `no-return-type-of-client.grit`: the SDK
 * names every response shape, so deriving one with `ReturnType<typeof client.method>`
 * couples a type to a method signature and hides the contract; import the named
 * type instead.
 */

interface Node {
	type: string;
	[key: string]: unknown;
}

interface RuleContext {
	sourceCode: { getText(node: Node): string };
	report(descriptor: { node: Node; messageId: string }): void;
}

function isNode(value: unknown): value is Node {
	if (typeof value !== "object" || value === null) return false;
	return "type" in value && typeof value.type === "string";
}

function isReturnTypeReference(node: Node): boolean {
	const typeName = node.typeName;
	if (!isNode(typeName) || typeName.type !== "Identifier" || typeName.name !== "ReturnType") return false;
	return isNode(node.typeArguments) || isNode(node.typeParameters);
}

function create(context: RuleContext) {
	const returnTypeStack: Node[] = [];

	return {
		TSTypeReference(node: unknown) {
			if (!isNode(node) || !isReturnTypeReference(node)) return;
			returnTypeStack.push(node);
		},
		"TSTypeReference:exit"(node: unknown) {
			if (isNode(node) && returnTypeStack.at(-1) === node) returnTypeStack.pop();
		},
		TSTypeQuery(node: unknown) {
			const enclosing = returnTypeStack.at(-1);
			if (enclosing === undefined || !isNode(node) || !isNode(node.exprName)) return;
			if (context.sourceCode.getText(node.exprName).startsWith("reelvault."))
				context.report({ node: enclosing, messageId: "useNamedType" });
		},
	};
}

export default {
	meta: { name: "reelvault" },
	rules: {
		"no-return-type-of-client": {
			meta: {
				type: "problem",
				docs: { description: "Import the named SDK type instead of ReturnType<typeof client.method>." },
				schema: [],
				messages: { useNamedType: "Import the named SDK type instead of ReturnType<typeof client.method>." },
			},
			create,
		},
	},
};
