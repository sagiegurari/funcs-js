'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
    chromium
} = require('playwright');

const root = path.resolve(__dirname, '..');

async function runBrowserTests() {
    const browser = await chromium.launch({
        headless: true
    });

    try {
        const page = await browser.newPage();
        await page.goto('about:blank');
        await page.addScriptTag({
            path: require.resolve('mocha/mocha.js')
        });
        await page.evaluate(async function (source) {
            const url = URL.createObjectURL(new Blob([source], {
                type: 'text/javascript'
            }));
            try {
                window.assert = (await import(url)).assert;
            } finally {
                URL.revokeObjectURL(url);
            }
        }, fs.readFileSync(require.resolve('chai'), 'utf8'));
        await page.evaluate(function () {
            window.mocha.setup({
                ui: 'bdd',
                reporter: 'spec'
            });
        });
        await page.addScriptTag({
            path: path.join(root, 'funcs.js')
        });
        await page.addScriptTag({
            path: path.join(root, 'test/spec/funcs-web-spec.js')
        });

        const result = await page.evaluate(function () {
            return new Promise(function (resolve) {
                const failures = [];
                const runner = window.mocha.run();

                runner.on('fail', function (test, error) {
                    failures.push(`${test.fullTitle()}: ${error.message}`);
                });
                runner.on('end', function () {
                    resolve({
                        failures,
                        stats: runner.stats
                    });
                });
            });
        });

        if (result.failures.length) {
            throw new Error(result.failures.join('\n'));
        }

        console.log(`Browser tests passed: ${result.stats.passes}`);
    } finally {
        await browser.close();
    }
}

runBrowserTests().catch(function (error) {
    console.error(error);
    process.exitCode = 1;
});
