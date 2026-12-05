// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AI_LABEL, AiSummaryPanel, AllergyStatus, AlertBanner, ConfirmDialog, DataTable, Dialog, EmergencyDialog, PatientBanner, StaleNotice, TabPanel, Tabs, TextField, formatDate, formatDateTime } from "../src";

describe("AllergyStatus", () => {
  it("keeps the four states distinct", () => {
    const labels = (["recorded", "none-known", "not-recorded", "unavailable"] as const).map(state => {
      const { container, unmount } = render(<AllergyStatus state={state} items={["Penicillin"]} />);
      const text = container.querySelector("p")!.textContent!;
      unmount();
      return text;
    });
    expect(new Set(labels).size).toBe(4);
    expect(labels).toContain("Chưa ghi nhận dị ứng");
    expect(labels).toContain("Không có dị ứng đã biết");
  });
  it("lists allergens only when recorded", () => {
    render(<AllergyStatus state="recorded" items={["Penicillin", "Tôm"]} />);
    expect(screen.getByText("Penicillin, Tôm")).toBeTruthy();
  });
});

describe("AlertBanner", () => {
  it("names the level in text, and critical uses role=alert", () => {
    render(<AlertBanner level="critical" title="Tương tác thuốc" />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Nghiêm trọng");
    expect(screen.getByText("Nghiêm trọng").className).not.toContain("sr-only");
  });
});

describe("StaleNotice", () => {
  it("warns in words when data is old", () => {
    render(<StaleNotice updatedAt="2020-01-01" now={new Date("2026-01-01")} />);
    expect(screen.getByText(/có thể đã cũ/)).toBeTruthy();
  });
  it("handles a missing date", () => {
    render(<StaleNotice updatedAt={null} />);
    expect(screen.getByText("Chưa rõ ngày cập nhật")).toBeTruthy();
  });
});

describe("Tabs", () => {
  it("moves with arrow keys, Home and End", async () => {
    const onChange = vi.fn();
    render(<Tabs label="Hồ sơ" value="a" onChange={onChange} items={[{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }]} />);
    const first = screen.getByRole("tab", { name: "A" });
    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("b");
    await userEvent.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith("c");
    expect(first.getAttribute("tabindex")).toBe("0");
  });
  it("links TabPanel to its tab with aria-labelledby", () => {
    render(
      <>
        <Tabs idBase="rec" label="Hồ sơ" value="a" onChange={() => { }} items={[{ id: "a", label: "A" }]} />
        <TabPanel tabsId="rec" id="a">Nội dung A</TabPanel>
      </>,
    );
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe("rec-a");
  });
});

describe("DataTable", () => {
  const rows = ["Zin", "Đạt", "Ân", "An", "Dung"].map(name => ({ id: name, name }));
  it("sorts names in Vietnamese alphabetical order and sets aria-sort", async () => {
    render(<DataTable caption="Ds" rows={rows} rowKey={row => row.id} columns={[{ key: "name", header: "Tên", sortValue: row => row.name }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Tên" }));
    const cells = screen.getAllByRole("cell").map(cell => cell.textContent);
    expect(cells).toEqual(["An", "Ân", "Dung", "Đạt", "Zin"]);
    expect(screen.getByRole("columnheader").getAttribute("aria-sort")).toBe("ascending");
    await userEvent.click(screen.getByRole("button", { name: "Tên" }));
    expect(screen.getAllByRole("cell").map(cell => cell.textContent)).toEqual(["Zin", "Đạt", "Dung", "Ân", "An"]);
  });
  it("shows the empty text", () => {
    render(<DataTable caption="Ds" rows={[]} rowKey={() => "x"} columns={[{ key: "n", header: "N" }]} empty="Trống" />);
    expect(screen.getByText("Trống")).toBeTruthy();
  });
  it("ignores clicks on nested interactive controls and avoids nesting buttons in column 0", async () => {
    const onRowClick = vi.fn();
    const onCellAction = vi.fn();
    render(
      <DataTable
        caption="Ds"
        rows={[{ id: "1", name: "An" }]}
        rowKey={row => row.id}
        onRowClick={onRowClick}
        columns={[
          { key: "name", header: "Tên", render: row => <a href={`#${row.id}`}>{row.name}</a> },
          { key: "act", header: "Thao tác", render: () => <button type="button" onClick={onCellAction}>Chọn</button> },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "An" }).closest("button")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Chọn" }));
    expect(onCellAction).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("TextField", () => {
  it("ties the error to the control", () => {
    render(<TextField label="Lý do" error="Bắt buộc" />);
    const input = screen.getByLabelText("Lý do");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });
});

describe("ConfirmDialog", () => {
  it("opens, and cancel is available", async () => {
    const onCancel = vi.fn();
    render(<ConfirmDialog open title="Xoá?" description="Không hoàn tác" confirmLabel="Xoá" danger onConfirm={() => { }} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: "Huỷ", hidden: true }));
    expect(onCancel).toHaveBeenCalled();
  });
  it("fires Dialog onClose once on cancel and blocks ConfirmDialog cancel while loading", () => {
    const onClose = vi.fn();
    const { container, rerender } = render(<Dialog open title="Chi tiết" onClose={onClose}>Nội dung</Dialog>);
    fireEvent(container.querySelector("dialog")!, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
    rerender(<Dialog open={false} title="Chi tiết" onClose={onClose}>Nội dung</Dialog>);
    expect(onClose).toHaveBeenCalledOnce();

    const onCancel = vi.fn();
    const loadingDialog = render(<ConfirmDialog open loading title="Xoá?" description="Chờ" confirmLabel="Xoá" onConfirm={() => { }} onCancel={onCancel} />);
    expect((screen.getByRole("button", { name: "Huỷ", hidden: true }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent(loadingDialog.container.querySelector("dialog")!, new Event("cancel", { cancelable: true }));
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe("EmergencyDialog", () => {
  it("requires a reason and a second confirmation", async () => {
    const onConfirm = vi.fn();
    render(<EmergencyDialog open patientLabel="Nguyễn Văn A" onConfirm={onConfirm} onCancel={() => { }} />);
    await userEvent.click(screen.getByRole("button", { name: "Tiếp tục", hidden: true }));
    expect(screen.getByText(/ít nhất 10 ký tự/)).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Lý do truy cập khẩn cấp/), { target: { value: "Bệnh nhân co giật, không liên lạc được người nhà" } });
    await userEvent.click(screen.getByRole("button", { name: "Tiếp tục", hidden: true }));
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận truy cập khẩn cấp", hidden: true }));
    expect(onConfirm).toHaveBeenCalledWith("Bệnh nhân co giật, không liên lạc được người nhà");
  });
  it("resets step and reason when closed from outside", async () => {
    const { rerender } = render(<EmergencyDialog open patientLabel="Nguyễn Văn A" onConfirm={() => { }} onCancel={() => { }} />);
    fireEvent.change(screen.getByLabelText(/Lý do truy cập khẩn cấp/), { target: { value: "Cần xử trí ngay tại phòng cấp cứu" } });
    await userEvent.click(screen.getByRole("button", { name: "Tiếp tục", hidden: true }));
    expect(screen.getByRole("heading", { name: "Xác nhận truy cập khẩn cấp", hidden: true })).toBeTruthy();
    rerender(<EmergencyDialog open={false} patientLabel="Nguyễn Văn A" onConfirm={() => { }} onCancel={() => { }} />);
    rerender(<EmergencyDialog open patientLabel="Trần Thị B" onConfirm={() => { }} onCancel={() => { }} />);
    expect((screen.getByLabelText(/Lý do truy cập khẩn cấp/) as HTMLTextAreaElement).value).toBe("");
  });
});

describe("AiSummaryPanel", () => {
  it("is off by default text and never shows a summary when disabled", () => {
    render(<AiSummaryPanel enabled={false} summary="Bí mật" />);
    expect(screen.queryByText("Bí mật")).toBeNull();
    expect(screen.getByText(/đang tắt/)).toBeTruthy();
  });
  it("always carries the warning label next to an AI summary and preserves line breaks", () => {
    const { container } = render(<AiSummaryPanel enabled kind="ai" summary={"Dòng 1\nDòng 2"} sourceHref="#goc" />);
    expect(screen.getByText(AI_LABEL)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Xem hồ sơ gốc" })).toBeTruthy();
    expect(container.querySelector(".whitespace-pre-line")).toBeTruthy();
  });
  it("omits empty action footer when neither onGenerate nor sourceHref is provided", () => {
    const { container } = render(<AiSummaryPanel enabled kind="template" summary="Tóm tắt" />);
    expect(container.querySelector(".flex.flex-wrap.items-center.gap-3")).toBeNull();
  });
});

describe("PatientBanner", () => {
  it("shows identity and allergy state together", () => {
    render(<PatientBanner name="Nguyễn Văn A" recordId="HS-0001" birthYear={1980} sex="male" allergy={{ state: "not-recorded" }} />);
    const heading = screen.getByRole("heading", { name: "Nguyễn Văn A" });
    expect(heading).toBeTruthy();
    expect(heading.className).not.toContain("truncate");
    expect(screen.getByText("Chưa ghi nhận dị ứng")).toBeTruthy();
    expect(screen.getByText("HS-0001")).toBeTruthy();
  });
  it("derives age from birthDate when birthYear is omitted", () => {
    render(<PatientBanner name="Lê Thị C" recordId="HS-0002" birthDate="2000-05-10" allergy={{ state: "none-known" }} />);
    expect(screen.getByText(/tuổi/)).toBeTruthy();
  });
});

describe("formatDate and formatDateTime", () => {
  it("formats date-only strings directly and shifts ISO timestamps to UTC+7 without double-shifting", () => {
    expect(formatDate("2026-10-28")).toBe("28/10/2026");
    expect(formatDate("2026-10-28T18:30:00Z")).toBe("29/10/2026");
    expect(formatDateTime("2026-10-28T18:30:00Z")).toBe("29/10/2026 01:30");
  });
});
