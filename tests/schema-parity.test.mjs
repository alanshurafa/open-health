// Schema parity: the JSON the Python engine emits must carry the fields the
// React types (src/components/health-os/*) read. If the engine drops/renames a
// field the front-end consumes, this fails — the cross-language contract check
// the plan calls for.
import test from "node:test";
import assert from "node:assert/strict";
import {engineSkip, runBridge} from "./_run.mjs";

const skip = engineSkip();

function assertHasKeys(payload, keys) {
    for (const k of keys) assert.ok(k in payload, `payload missing "${k}": ${JSON.stringify(payload).slice(0, 160)}`);
}

// MetricPayload (metrics-view.tsx)
test("metric-history matches MetricPayload", {skip}, () => {
    const {payload} = runBridge(["metric-history", "--metric", "ApoB"]);
    assertHasKeys(payload, ["ok", "metric", "unit", "series", "ref", "point_count"]);
    assert.ok(Array.isArray(payload.series), "series must be an array");
});

// SnapshotPayload (snapshots-view.tsx)
test("weekly-snapshot matches SnapshotPayload", {skip}, () => {
    const {payload} = runBridge(["weekly-snapshot", "--days", "7"]);
    assertHasKeys(payload, ["ok", "window_days", "cgm_summary", "adherence_summary", "anthropometrics", "latest_key_labs", "vitals_latest"]);
});

// BiomarkerPayload (metrics-view.tsx populates the selector from this)
test("biomarker-status exposes a biomarkers array with canonical_label", {skip}, () => {
    const {payload} = runBridge(["biomarker-status"]);
    assert.ok(Array.isArray(payload.biomarkers), "biomarkers must be an array");
    if (payload.biomarkers.length) {
        assert.ok("canonical_label" in payload.biomarkers[0], "biomarker rows need canonical_label");
    }
});

// healthcheck fields the EngineStateBanner / boot probe rely on
test("healthcheck exposes the engine-state fields the banner needs", {skip}, () => {
    const {payload} = runBridge(["healthcheck"]);
    assertHasKeys(payload, ["ok", "py_version", "db_present", "tables_ok", "root", "db_path"]);
});
