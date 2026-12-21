import { describe, expect, test } from "bun:test";

import { fieldErrorProps, getFormValue } from "@/utils/form-utils";

describe("form utils", () => {
	test("getFormValue returns only string fields and treats missing or file values as empty", () => {
		const data = new FormData();
		data.set("name", "Ada");
		data.set("file", new File(["x"], "avatar.png"));

		expect(getFormValue(data, "name")).toBe("Ada");
		expect(getFormValue(data, "file")).toBe("");
		expect(getFormValue(data, "missing")).toBe("");
	});

	test("fieldErrorProps marks an input invalid only when an error is present", () => {
		expect(fieldErrorProps(undefined, "field-error")).toEqual({});
		expect(fieldErrorProps("Required", "field-error")).toEqual({
			"aria-invalid": true,
			"aria-describedby": "field-error",
		});
	});
});
