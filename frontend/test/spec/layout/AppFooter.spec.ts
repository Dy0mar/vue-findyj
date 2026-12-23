import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { sMounter } from "test/utils/options";
import { bus, EventNames } from "src/bus";
import AppFooter from "src/layout/AppFooter.vue";

enableAutoUnmount(afterEach);

describe("AppFooter", () => {
  const render = sMounter(AppFooter);

  afterEach(() => {
    vi.useRealTimers();
    bus.all.clear();
  });

  it("should show zero vacancies before any count arrives", () => {
    const wrapper = render();

    expect(wrapper.text()).toContain("Vacancies: 0");
  });

  it("should show the count from the bus", async () => {
    const wrapper = render();

    bus.emit(EventNames.COUNT_VACANCIES, 42);
    await nextTick();

    expect(wrapper.text()).toContain("Vacancies: 42");
  });

  it("should replace the count when another one arrives", async () => {
    const wrapper = render();
    bus.emit(EventNames.COUNT_VACANCIES, 42);

    bus.emit(EventNames.COUNT_VACANCIES, 7);
    await nextTick();

    expect(wrapper.text()).toContain("Vacancies: 7");
  });

  it("should show the current year in the copyright", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2031, 0, 15));

    const wrapper = render();

    expect(wrapper.text()).toContain("© 2031 Find Your Job");
  });
});
