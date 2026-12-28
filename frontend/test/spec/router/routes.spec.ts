import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { routes } from "src/router/routes";
import AppLayout from "src/layout/AppLayout.vue";
import VacancyView from "src/views/vacancy/VacancyView.vue";
import AuthView from "src/views/auth/AuthView.vue";
import LoginView from "src/views/auth/LoginView.vue";

describe("routes", () => {
  const createAppRoutes = () => createRouter({ history: createMemoryHistory(), routes });

  it.each([
    { from: "the path /", target: "/", path: "/", name: "vacancy:index" },
    { from: "the name home:index", target: { name: "home:index" }, path: "/", name: "vacancy:index" },
    { from: "the path /auth", target: "/auth", path: "/auth/login", name: "auth:login" },
    { from: "the name auth:index", target: { name: "auth:index" }, path: "/auth/login", name: "auth:login" },
    { from: "the path /auth/login", target: "/auth/login", path: "/auth/login", name: "auth:login" },
  ])("should lead from $from to $name at $path", async ({ target, path, name }) => {
    const router = createAppRoutes();

    await router.push(target);

    expect(router.currentRoute.value.path).toBe(path);
    expect(router.currentRoute.value.name).toBe(name);
  });

  it.each([
    { url: "/", page: "the vacancy page inside the app layout", views: [AppLayout, VacancyView] },
    { url: "/auth/login", page: "the login page inside the auth page", views: [AuthView, LoginView] },
  ])("should show $page at $url", async ({ url, views }) => {
    const router = createAppRoutes();

    await router.push(url);

    expect(router.currentRoute.value.matched.map((record) => record.components?.default)).toEqual(views);
  });
});
