import test from "node:test";
import assert from "node:assert/strict";
import { normalizeResponse } from "../electron/providers/oss/responseMapping.js";

test("OSS response mapping preserves object metadata and converts dates", () => {
  const output = normalizeResponse("HeadObject", {
    status: 200,
    headers: {
      etag: '"abc"',
      "x-oss-version-id": "v1",
      "content-length": "12",
      "content-type": "application/json",
      "last-modified": "2026-12-27T00:00:00.000Z",
      "x-oss-meta-site": "campus",
      "cache-control": "max-age=60",
    },
    data: {},
  });

  assert.equal(output.ContentLength, 12);
  assert.equal(output.ContentType, "application/json");
  assert.equal(output.Metadata.site, "campus");
  assert.equal(output.CacheControl, "max-age=60");
  assert.equal(output.LastModified.toISOString(), "2026-12-27T00:00:00.000Z");
  assert.equal(output.VersionId, "v1");
});

test("OSS response mapping normalizes list entries and mutation results", () => {
  const output = normalizeResponse("ListObjectVersions", {
    status: 200,
    headers: {},
    data: {
      Version: {
        Key: "a.txt",
        Size: "7",
        PartNumber: "2",
        IsLatest: "true",
        LastModified: "2026-12-27T00:00:00.000Z",
      },
      DeleteMarker: { Key: "gone.txt" },
      IsTruncated: "false",
    },
  });

  assert.deepEqual(output.Versions[0], {
    Key: "a.txt",
    Size: 7,
    PartNumber: 2,
    IsLatest: true,
    LastModified: new Date("2026-12-27T00:00:00.000Z"),
  });
  assert.deepEqual(output.DeleteMarkers, [{ Key: "gone.txt" }]);
  assert.equal(output.IsTruncated, false);
});

test("OSS response mapping keeps service errors for provider normalization", () => {
  assert.throws(
    () => normalizeResponse("ListBuckets", { status: 403, data: { Code: "AccessDenied" } }),
    (error) => error.code === "AccessDenied" && error.status === 403,
  );
});
