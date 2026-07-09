import { describe, expect, it } from "vitest";
import { parseCsvBuffer, hasContactInfo } from "./csvParser.js";

describe("csvParser", () => {
  it("parses CSV with arbitrary headers", () => {
    const csv = `Full Name,Email Address,Phone,Status
John Doe,john@example.com,9876543210,Good Lead`;

    const { headers, rows } = parseCsvBuffer(Buffer.from(csv));

    expect(headers).toEqual(["Full Name", "Email Address", "Phone", "Status"]);
    expect(rows).toHaveLength(1);
    expect(rows[0].data["Full Name"]).toBe("John Doe");
  });

  it("detects contact info", () => {
    expect(hasContactInfo({ email: "a@b.com" })).toBe(true);
    expect(hasContactInfo({ mobile_without_country_code: "9876543210" })).toBe(true);
    expect(hasContactInfo({ name: "John" })).toBe(false);
  });
});
