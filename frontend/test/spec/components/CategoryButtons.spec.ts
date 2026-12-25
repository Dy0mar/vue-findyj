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
import CategoryButtons from "src/components/CategoryButtons.vue";

enableAutoUnmount(afterEach);

describe("CategoryButtons", () => {
  const categories = ["Python", "Vue", "QA"];
  const render = sMounter(CategoryButtons, { props: { categories: [] as string[] } });

  async function renderLoaded() {
    const wrapper = render();
    await wrapper.setProps({ categories });
    await flushPromises();
    return wrapper;
  }

  it("should show a button for every category", async () => {
    const wrapper = render({ props: { categories } });
    await flushPromises();

    expect(queryAllButtonTexts(wrapper)).toStrictEqual(["Python", "Vue", "QA"]);
  });

  it("should offer every category in the select", async () => {
    const wrapper = await renderLoaded();

    await getByRole(wrapper, "combobox").trigger("click");

    expect(queryAllOptionTexts(wrapper)).toStrictEqual(["Python", "Vue", "QA"]);
  });

  it("should show the buttons of a new category list", async () => {
    const wrapper = await renderLoaded();

    await wrapper.setProps({ categories: ["Go", "Rust"] });

    expect(queryAllButtonTexts(wrapper)).toStrictEqual(["Go", "Rust"]);
  });

  it("should offer only the new categories in the select after the list is replaced", async () => {
    const wrapper = await renderLoaded();
    await wrapper.setProps({ categories: ["Go", "Rust"] });

    await getByRole(wrapper, "combobox").trigger("click");

    expect(queryAllOptionTexts(wrapper)).toStrictEqual(["Go", "Rust"]);
  });

  it.each([
    { name: "a known category", category: "Vue", selected: "Vue" },
    { name: "an unknown category", category: "Go", selected: "Python" },
    { name: "no category", category: undefined, selected: "Python" },
    { name: "repeated categories", category: ["Vue", "QA"], selected: "Python" },
  ])("should select $selected when categories arrive and the URL has $name", async ({ category, selected }) => {
    await getRouter().setQuery({ category, search: "django" });
    const wrapper = render();

    await wrapper.setProps({ categories });
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(selected);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: selected, search: "django" });
  });

  it("should select the category added to the URL before categories arrive", async () => {
    const wrapper = render();
    await getRouter().setQuery({ category: "QA" });

    await wrapper.setProps({ categories });
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe("QA");
    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: "QA" });
  });

  it("should select a category when a filled list follows an empty one", async () => {
    const wrapper = render();
    await wrapper.setProps({ categories: [] });

    await wrapper.setProps({ categories });
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe("Python");
    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: "Python" });
  });

  it.each([
    { from: "Vue", category: "Python" },
    { from: "Python", category: "Vue" },
    { from: "Python", category: "QA" },
  ])("should switch to $category when its button is clicked", async ({ from, category }) => {
    await getRouter().setQuery({ category: from, search: "django" });
    const wrapper = await renderLoaded();

    await getButtonByText(wrapper, category).trigger("click");
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(category);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ category, search: "django" });
  });

  it.each([
    { from: "Vue", category: "Python" },
    { from: "Python", category: "Vue" },
    { from: "Python", category: "QA" },
  ])("should switch to $category when it is chosen in the select", async ({ from, category }) => {
    await getRouter().setQuery({ category: from, search: "django" });
    const wrapper = await renderLoaded();
    await getByRole(wrapper, "combobox").trigger("click");

    await getOptionByText(wrapper, category).trigger("mousedown");
    await flushPromises();

    expect(getByRole(wrapper, "combobox").text()).toBe(category);
    expect(getRouter().currentRoute.value.query).toStrictEqual({ category, search: "django" });
  });

  it("should keep query parameters added after mount when a category is clicked", async () => {
    const wrapper = await renderLoaded();
    await getRouter().setQuery({ category: "Python", search: "django" });

    await getButtonByText(wrapper, "Vue").trigger("click");
    await flushPromises();

    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: "Vue", search: "django" });
  });

  it("should replace the history entry when a category is clicked", async () => {
    const wrapper = await renderLoaded();

    await getButtonByText(wrapper, "Vue").trigger("click");
    await flushPromises();

    expect(getRouter().replace).toHaveBeenLastCalledWith({ query: { category: "Vue" } });
    expect(getRouter().push).not.toHaveBeenCalled();
  });

  it("should keep the selection when categories become empty", async () => {
    await getRouter().setQuery({ category: "Vue" });
    const wrapper = await renderLoaded();

    await wrapper.setProps({ categories: [] });
    await flushPromises();

    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: "Vue" });
  });

  it("should keep the first selection when the category list is replaced", async () => {
    await getRouter().setQuery({ category: "Vue" });
    const wrapper = await renderLoaded();

    await wrapper.setProps({ categories: ["Go", "Rust"] });
    await flushPromises();

    expect(getRouter().currentRoute.value.query).toStrictEqual({ category: "Vue" });
  });
});
