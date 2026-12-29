export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "vendor-xlsx.js",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  {
    rules: {
      "no-unreachable": "error",
      "no-duplicate-case": "error",
      "no-dupe-keys": "error",
      "no-const-assign": "error",
      "no-unsafe-finally": "error",
      "no-func-assign": "error",
    },
  },
];
