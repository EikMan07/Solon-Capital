'use strict';
const fs = require('fs');
const path = require('path');

const criticalTargets = [
  'src/services/motorFinancieroService.js',
  'src/utils/piiMasker.js',
  'src/services/ia/comparadorComerciosAgent.js',
];

const coverageThreshold = {};
for (const relPath of criticalTargets) {
  if (fs.existsSync(path.resolve(__dirname, relPath))) {
    coverageThreshold[`./${relPath}`] = { branches: 85 };
  }
}

module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup.js'],
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/migrations/**',
    '!src/seeders/**',
  ],
  coverageThreshold,
};
