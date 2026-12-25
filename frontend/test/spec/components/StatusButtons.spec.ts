import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { getRouter } from "vue-router-mock";
import { sMounter } from "test/utils/options";
import {
  getButtonByText,
  getByRole,
  getOptionByText,
  queryAllButtonTexts,
  queryAllOptionTexts,
} from "test/utils/selector";
import StatusButtons from "src/components/StatusButtons.vue";

enableAutoUnmount(afterEach);

describe("StatusButtons", () => {
  const render = sMounter(StatusButtons);

  it("should show a button for every status", async () => {
    const wrapper = render();
    await flushPromises();

    expect(queryAllButtonTexts(wrapper)).toStrictEqual(["New", "Interesting", "Later", "Applied"]);
  });

  it("should offer every status in the select", async () => {
    const wrapper = render();
    await flushPromises();

    await getByRole(wrapper, "combobox").trigger("click");

    expect(queryAllOptionTexts(wrapper)).toStrictEqual(["New", "Interesting", "Later", "Applied"]);
  });

  it.each([
    { status: "new", label: "New" },
    { status: "interesting", label: "Interesting" },
    { status: "not_interesting", label: "Later" },
    { status: "applied", label: "Applied" },
  ])("should show $label and keep the URL when it has the status $status", async ({ status, label }) => {
    await getRouter().setQuery({ status, search: "django" });

    const wrapper = render();
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(label);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ status, search: "django" });
  });

  it.each([
    { name: "an unknown status", status: "wrong" },
    { name: "a status that is not offered", status: "banned" },
    { name: "no status", status: undefined },
    { name: "repeated statuses", status: ["applied", "interesting"] },
  ])("should fall back to New when the URL has $name", async ({ status }) => {
    await getRouter().setQuery({ status, search: "django" });

    const wrapper = render();
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe("New");
    expect(getRouter().currentRoute.value.query).toStrictEqual({ status: "new", search: "django" });
  });

  it.each([
    { from: "applied", label: "New", status: "new" },
    { from: "new", label: "Interesting", status: "interesting" },
    { from: "new", label: "Later", status: "not_interesting" },
    { from: "new", label: "Applied", status: "applied" },
  ])("should switch to $status when the $label button is clicked", async ({ from, label, status }) => {
    await getRouter().setQuery({ status: from, search: "django" });
    const wrapper = render();
    await flushPromises();

    await getButtonByText(wrapper, label).trigger("click");
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(label);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ status, search: "django" });
  });

  it.each([
    { from: "applied", label: "New", status: "new" },
    { from: "new", label: "Interesting", status: "interesting" },
    { from: "new", label: "Later", status: "not_interesting" },
    { from: "new", label: "Applied", status: "applied" },
  ])("should switch to $status when $label is chosen in the select", async ({ from, label, status }) => {
    await getRouter().setQuery({ status: from, search: "django" });
    const wrapper = render();
    await flushPromises();
    await getByRole(wrapper, "combobox").trigger("click");

    await getOptionByText(wrapper, label).trigger("mousedown");
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(label);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ status, search: "django" });
  });

  it("should keep query parameters added after mount when a status is clicked", async () => {
    await getRouter().setQuery({ status: "new" });
    const wrapper = render();
    await flushPromises();
    await getRouter().setQuery({ status: "new", search: "vue" });

    await getButtonByText(wrapper, "Applied").trigger("click");
    await flushPromises();

    expect(getRouter().currentRoute.value.query).toStrictEqual({ status: "applied", search: "vue" });
  });

  it("should replace the history entry when a status is clicked", async () => {
    await getRouter().setQuery({ status: "new" });
    const wrapper = render();
    await flushPromises();

    await getButtonByText(wrapper, "Applied").trigger("click");
    await flushPromises();

    expect(getRouter().replace).toHaveBeenLastCalledWith({ query: { status: "applied" } });
    expect(getRouter().push).not.toHaveBeenCalled();
  });
});
