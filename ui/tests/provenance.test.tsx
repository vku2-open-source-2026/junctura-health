// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { ProvenanceLink, provenanceHref } from "../src";

const config = {
  consoleUrl: "https://console.example.org/workspace///",
  ownerAppId: "123e4567-e89b-42d3-a456-426614174000",
};
const record = { collection: "records_v1", id: "REC-1" };
const href = `https://console.example.org/workspace/#/lineage?ownerAppId=${config.ownerAppId}&collection=records_v1&id=REC-1`;

describe("provenanceHref", () => {
  it("removes trailing slashes and keeps the parameter order", () => {
    expect(provenanceHref({ ...config, ...record })).toBe(href);
  });

  it("encodes special characters in the record ID", () => {
    expect(provenanceHref({ ...config, ...record, id: "Hồ sơ #1/+?&=" })).toBe(
      href.replace("REC-1", "H%E1%BB%93+s%C6%A1+%231%2F%2B%3F%26%3D"),
    );
  });

  it.each([
    { consoleUrl: undefined },
    { consoleUrl: null },
    { consoleUrl: "" },
    { consoleUrl: "ftp://console.example.org" },
    { consoleUrl: "https://" },
    { ownerAppId: undefined },
    { ownerAppId: null },
    { ownerAppId: "" },
    { ownerAppId: "not-a-uuid" },
    { collection: "" },
    { collection: "Records" },
    { collection: "records/v1" },
    { collection: "a".repeat(64) },
    { id: "" },
  ])("returns null for %j", (invalid) => {
    expect(provenanceHref({ ...config, ...record, ...invalid })).toBeNull();
  });
});

describe("ProvenanceLink", () => {
  it.each([{ consoleUrl: undefined }, { ownerAppId: undefined }])("renders nothing when %j", (missing) => {
    const { container } = render(<ProvenanceLink {...config} {...missing} collection={record.collection} recordId={record.id} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders a named link that opens in a new tab and can receive keyboard focus", async () => {
    const { container } = render(<ProvenanceLink {...config} collection={record.collection} recordId={record.id} className="custom" />);
    const link = screen.getByRole("link", { name: "Xem nguồn gốc của REC-1" });
    expect(link.textContent).toBe("Xem nguồn gốc");
    expect(link.getAttribute("aria-label")).toBe("Xem nguồn gốc của REC-1");
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.classList.contains("custom")).toBe(true);
    expect(link.querySelector('svg[aria-hidden="true"]')).toBeTruthy();

    await userEvent.tab();
    expect(document.activeElement).toBe(link);
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(result.violations).toEqual([]);
  });
});
