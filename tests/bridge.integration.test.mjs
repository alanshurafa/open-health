// Integration: every subcommand the Next.js routes call returns ok:true valid
// JSON against the live database. This is the named (not just "smoke") form of
// the bridge contract the front-end depends on.
import test from "node:test";
import assert from "node:assert/strict";
import {engineSkip, runBridge} from "./_run.mjs";

const skip = engineSkip();

const SUBCOMMANDS = [
    ["healthcheck"],
    ["dashboard", "--days", "1"],
    ["ascvd-risk"],
    ["optimization-score"],
    ["records-timeline"],
    ["what-changed"],
    ["biomarker-status"],
    ["connections"],
    ["genome"],
    ["metric-history", "--metric", "ApoB"],
    ["weekly-snapshot", "--days", "7"],
    ["calendar-export", "--format", "ics"],
    ["backup-status"],
];

for (const args of SUBCOMMANDS) {
    test(`bridge: ${args.join(" ")} -> ok JSON`, {skip}, () => {
        const {payload} = runBridge(args);
        assert.equal(payload.ok, true, `expected ok:true, got ${JSON.stringify(payload).slice(0, 200)}`);
    });
}
