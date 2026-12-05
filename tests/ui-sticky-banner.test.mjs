// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const uiBuild = new URL("../ui/dist/index.js", import.meta.url);
const requireUi = createRequire(new URL("../ui/package.json", import.meta.url));

test("AppShell updates the patient banner inset when the emergency banner changes height", {
  skip: existsSync(uiBuild) ? false : "build the optional UI package with npm run ui:build",
}, async (t) => {
  const { JSDOM } = requireUi("jsdom");
  const { act, createElement: h } = requireUi("react");
  const { createRoot } = requireUi("react-dom/client");
  const { AppShell, EmergencyBar, PatientBanner } = await import(uiBuild.href);
  const { window } = new JSDOM("<div id='root'></div>", { url: "https://example.test" });

  let stickyHeader;
  let notifyResize;
  let height = 56;
  const disconnect = t.mock.fn();
  class ResizeObserver {
    constructor(callback) { notifyResize = callback; }
    observe(element) { stickyHeader = element; }
    disconnect() { disconnect(); }
  }
  Object.assign(globalThis, { window, document: window.document, ResizeObserver, IS_REACT_ACT_ENVIRONMENT: true });
  t.after(() => {
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.ResizeObserver;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  t.mock.method(window.HTMLElement.prototype, "getBoundingClientRect", function () {
    return { height: this.matches("div:has(> header)") ? height : 0 };
  });

  const container = window.document.getElementById("root");
  const root = createRoot(container);
  const render = (reason) => act(() => root.render(h(AppShell, {
    product: "Clinic", nav: [], current: "", onNavigate() {},
    banner: reason ? h(EmergencyBar, { reason }) : undefined,
  }, h(PatientBanner, {
    name: "Nguyễn Văn An", recordId: "HS-0001", allergy: { state: "recorded", items: ["Penicillin"] },
  }))));

  try {
    await render();
    const shell = container.firstElementChild;
    const patient = shell.querySelector("main section");
    const inset = () => shell.style.getPropertyValue("--jh-topbar");
    assert.equal(inset(), "56px");
    assert.match(patient.textContent, /Nguyễn Văn An.*Penicillin/);
    assert.ok(patient.classList.contains("top-[var(--jh-topbar,0px)]"));
    assert.ok(stickyHeader.contains(shell.querySelector("header")));

    await render("Lý do truy cập khẩn cấp");
    assert.ok(stickyHeader.querySelector("[role='alert']"));
    height = 104;
    notifyResize();
    assert.equal(inset(), "104px");
    height = 152;
    notifyResize();
    assert.equal(inset(), "152px");

    await render();
    height = 56;
    notifyResize();
    assert.equal(stickyHeader.querySelector("[role='alert']"), null);
    assert.equal(inset(), "56px");
  } finally {
    await act(() => root.unmount());
  }
  assert.equal(disconnect.mock.callCount(), 1);
});
