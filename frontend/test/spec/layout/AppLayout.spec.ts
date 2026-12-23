import { http } from "msw";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { HttpResponse, server } from "test/utils/server";
import { sMounter } from "test/utils/options";
import {
  getButtonByText,
  getByAriaLabel,
  getParagraphByText,
  getDialogBackdrop,
  queryAllHeadingTexts,
  queryByRole,
} from "test/utils/selector";
import { categoryClient } from "src/api/client/category";
import { bus, EventNames } from "src/bus";
import AppLayout from "src/layout/AppLayout.vue";

enableAutoUnmount(afterEach);

describe("AppLayout", () => {
  const RouterView = defineComponent({ render: () => h("p", "Routed page") });
  const render = sMounter(AppLayout, { global: { stubs: { RouterView } } });

  async function renderOpened() {
    const wrapper = render();
    await flushPromises();
    bus.emit(EventNames.OPEN_SETTINGS);
    await flushPromises();
    return wrapper;
  }

  beforeEach(() => {
    server.use(http.get(categoryClient.path.list(), () => HttpResponse.json([])));
  });

  afterEach(() => {
    vi.useRealTimers();
    bus.all.clear();
  });

  it("should show the header, the routed page and the footer", async () => {
    const wrapper = render();
    await flushPromises();

    expect(queryAllHeadingTexts(wrapper, 1)).toStrictEqual(["Job tracker"]);
    expect(getParagraphByText(wrapper, "Routed page").text()).toBe("Routed page");
    expect(wrapper.text()).toContain("Find Your Job");
  });

  it("should keep the settings hidden at first", async () => {
    const wrapper = render();
    await flushPromises();

    expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
  });

  it("should open the settings on the open settings event", async () => {
    const wrapper = render();
    await flushPromises();

    bus.emit(EventNames.OPEN_SETTINGS);
    await flushPromises();

    expect(queryByRole(wrapper, "dialog").text()).toContain("Title stop words");
  });

  it("should open the settings from the header button", async () => {
    const wrapper = render();
    await flushPromises();

    await getButtonByText(wrapper, "settings").trigger("click");
    await flushPromises();

    expect(queryByRole(wrapper, "dialog").text()).toContain("Title stop words");
  });

  it("should close the settings with the close button", async () => {
    const wrapper = await renderOpened();
    vi.useFakeTimers();

    await getByAriaLabel(wrapper, "Close").trigger("click");
    await vi.runAllTimersAsync();

    expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
  });

  it("should close the settings when the backdrop is pressed", async () => {
    const wrapper = await renderOpened();
    vi.useFakeTimers();

    await getDialogBackdrop(wrapper).trigger("mousedown");
    await vi.runAllTimersAsync();

    expect(queryByRole(wrapper, "dialog").exists()).toBe(false);
  });

  it("should open the settings again after they are closed", async () => {
    const wrapper = await renderOpened();
    vi.useFakeTimers();
    await getByAriaLabel(wrapper, "Close").trigger("click");
    await vi.runAllTimersAsync();

    bus.emit(EventNames.OPEN_SETTINGS);
    await flushPromises();

    expect(queryByRole(wrapper, "dialog").text()).toContain("Title stop words");
  });
});
