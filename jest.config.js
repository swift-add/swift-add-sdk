/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'jest-environment-jsdom',
    setupFilesAfterEach: ['<rootDir>/jest.setup.js'],
    // Only run tests from src/ — never from the compiled dist/ output.
    // Without this, `npm test` after `npm run build` picks up the compiled
    // .test.js files and fails with `Cannot use import statement outside a module`.
    roots: ['<rootDir>/src'],
    testPathIgnorePatterns: ['/node_modules/', '/dist/'],
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        '^@components/(.*)$': '<rootDir>/src/components/$1',
    },
    transform: {
        '^.+\\.tsx?$': ['ts-jest', {
            tsconfig: {
                jsx: 'react'
            },
        }],
    },
};
