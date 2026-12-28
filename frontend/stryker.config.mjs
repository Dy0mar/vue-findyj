/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: {
    configFile: "vitest.config.ts",
  },
  mutate: ["src/**/*.{ts,vue}", "!src/*.ts", "!src/types/**/*", "!src/**/*.d.ts"],
  coverageAnalysis: "perTest",
  reporters: ["html", "clear-text", "progress"],
  htmlReporter: {
    fileName: "reports/mutation/index.html",
  },
  thresholds: { high: 80, low: 60, break: null },
  tempDirName: ".stryker-tmp",
};
