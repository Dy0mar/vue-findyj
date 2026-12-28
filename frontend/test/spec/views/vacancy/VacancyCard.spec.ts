import type { VueWrapper } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { sMounter } from "test/utils/options";
import { VacancyStatus } from "src/constants";
import { getButtonByText, queryByAriaLabel } from "test/utils/selector";
import { VacancyDetailOutFactory } from "test/utils/factories/vacancy";
import VacancyCard from "src/views/vacancy/VacancyCard.vue";

const statusButtons = [
  { label: "interesting", status: VacancyStatus.INTERESTING },
  { label: "see later", status: VacancyStatus.NOT_INTERESTING },
  { label: "ban!", status: VacancyStatus.BANNED },
  { label: "applied", status: VacancyStatus.APPLIED },
];

function disabledButtonLabels(wrapper: VueWrapper) {
  return wrapper
    .findAll("button")
    .filter((button) => button.element.disabled)
    .map((button) => button.text().trim());
}

describe("VacancyCard", () => {
  const render = sMounter(VacancyCard);

  it("should show title with company", () => {
    const vacancy = new VacancyDetailOutFactory({ title: "Python Developer", company: "Acme" }).create();

    const wrapper = render({ props: { vacancy } });

    expect(wrapper.text()).toContain("Python Developer");
    expect(wrapper.text()).toContain("Acme");
  });

  it("should show date", () => {
    const vacancy = new VacancyDetailOutFactory({ date: "1 Dec 2026" }).create();

    const wrapper = render({ props: { vacancy } });

    expect(wrapper.text()).toContain("1 Dec 2026");
  });

  it("should show the full description marker when full description is present", () => {
    const vacancy = new VacancyDetailOutFactory({ full_description: "Full text" }).create();

    const wrapper = render({ props: { vacancy } });

    expect(queryByAriaLabel(wrapper, "has full description").exists()).toBe(true);
    expect(queryByAriaLabel(wrapper, "no full description").exists()).toBe(false);
  });

  it.each(["", null])("should show the no full description marker when full description is %j", (fullDescription) => {
    const vacancy = new VacancyDetailOutFactory({ full_description: fullDescription }).create();

    const wrapper = render({ props: { vacancy } });

    expect(queryByAriaLabel(wrapper, "no full description").exists()).toBe(true);
    expect(queryByAriaLabel(wrapper, "has full description").exists()).toBe(false);
  });

  it("should switch the marker when full description arrives", async () => {
    const vacancy = new VacancyDetailOutFactory({ full_description: null }).create();
    const wrapper = render({ props: { vacancy } });

    expect(queryByAriaLabel(wrapper, "no full description").exists()).toBe(true);

    await wrapper.setProps({ vacancy: { ...vacancy, full_description: "Full text" } });

    expect(queryByAriaLabel(wrapper, "has full description").exists()).toBe(true);
    expect(queryByAriaLabel(wrapper, "no full description").exists()).toBe(false);
  });

  it("should show cities", () => {
    const vacancy = new VacancyDetailOutFactory({ cities: "Kyiv, Lviv" }).create();

    const wrapper = render({ props: { vacancy } });

    expect(wrapper.text()).toContain("Kyiv, Lviv");
  });

  it("should show description", () => {
    const vacancy = new VacancyDetailOutFactory({ description: "Build REST APIs" }).create();

    const wrapper = render({ props: { vacancy } });

    expect(wrapper.text()).toContain("Build REST APIs");
  });

  it("should not disable any button when the vacancy status has no button", () => {
    const vacancy = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).create();

    const wrapper = render({ props: { vacancy } });

    expect(disabledButtonLabels(wrapper)).toStrictEqual([]);
  });

  it.each(statusButtons)(
    "should disable only the $label button when the vacancy status is $status",
    ({ label, status }) => {
      const vacancy = new VacancyDetailOutFactory({ status }).create();

      const wrapper = render({ props: { vacancy } });

      expect(disabledButtonLabels(wrapper)).toStrictEqual([label]);
    },
  );

  it("should emit selected once when the card is clicked", async () => {
    const vacancy = new VacancyDetailOutFactory().create();
    const wrapper = render({ props: { vacancy } });

    await wrapper.trigger("click");

    expect(wrapper.emitted("selected")).toStrictEqual([[]]);
  });

  it("should not emit selected when a status button is clicked", async () => {
    const vacancy = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).create();
    const wrapper = render({ props: { vacancy } });

    await getButtonByText(wrapper, "see later").trigger("click");

    expect(wrapper.emitted("selected")).toBeUndefined();
  });

  it.each(statusButtons)(
    "should emit change-status with $status when $label button clicked",
    async ({ label, status }) => {
      const vacancy = new VacancyDetailOutFactory({ status: VacancyStatus.NEW }).create();
      const wrapper = render({ props: { vacancy } });

      await getButtonByText(wrapper, label).trigger("click");

      expect(wrapper.emitted("change-status")).toStrictEqual([[{ ...vacancy, status }]]);
    },
  );
});
