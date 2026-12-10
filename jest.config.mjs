export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  setupFiles: ['<rootDir>/tests/setup/env.cjs'],
  globalSetup: '<rootDir>/tests/setup/globalSetup.cjs',
  // Las pruebas de integración comparten una única base local.
  maxWorkers: 1,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'json-summary', 'lcov'],
  coverageThreshold: {
    global: {
      lines: 80,
      branches: 70,
    },
  },
  testTimeout: 30000,
  verbose: true,
};
