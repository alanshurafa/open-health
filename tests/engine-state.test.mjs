// Engine-unavailable contract: when the database can't be reached the engine
// must fail CLOSED with a graceful JSON payload (ok:false + an actionable
// message) — never a crash, a hang, or non-JSON. This is the data behind the
// front-end's "data engine unavailable / misconfigured" banner.
import test from "node:test";
import assert from "node:assert/strict";
import {engineSkip, runBridge, MISSING_DB} from "./_run.mjs";

const skip = engineSkip();

test("healthcheck against a missing DB -> {ok:false, db_present:false, error}", {skip}, () => {
    const {payload} = runBridge(["healthcheck"], {db: MISSING_DB});
    assert.equal(payload.ok, false, "missing DB must report ok:false");
    assert.equal(payload.db_present, false, "missing DB must report db_present:false");
    assert.ok(typeof payload.error === "string" && payload.error.length > 0, "must surface an actionable error string");
});

test("a data subcommand against a missing DB fails gracefully (valid JSON, ok:false)", {skip}, () => {
    // runBridge JSON.parses stdout — this throwing would itself fail the test,
    // proving the CLI never emits non-JSON even on the error path.
    const {payload} = runBridge(["dashboard", "--days", "1"], {db: MISSING_DB});
    assert.equal(typeof payload.ok, "boolean", "must always return a boolean ok");
    assert.equal(payload.ok, false, "missing DB must not report ok:true");
});
