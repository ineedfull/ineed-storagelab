// Normalize OSS SDK responses without taking ownership of response streams.
// GetObject stream setup and idle cleanup remain in oss.js.
import { toArray } from "./encoding.js";
import { metadataHeaders } from "./schema.js";

export function normalizeResponse(name, response) {
  const data = response.data ?? {};
  if (data.Code) throw { code: data.Code, status: response.status };
  const headers = response.headers ?? response.res?.headers ?? {};
  const output = {
    $metadata: { httpStatusCode: response.status },
    ETag: headers.etag,
    VersionId: headers["x-oss-version-id"],
    DeleteMarker: headers["x-oss-delete-marker"] === "true",
  };
  if (name === "GetObject" || name === "HeadObject") {
    Object.assign(output, {
      ContentLength:
        headers["content-length"] === undefined
          ? undefined
          : Number(headers["content-length"]),
      ContentType: headers["content-type"],
      LastModified: headers["last-modified"]
        ? new Date(headers["last-modified"])
        : undefined,
      StorageClass: headers["x-oss-storage-class"],
      ContentRange: headers["content-range"],
      Metadata: Object.fromEntries(
        Object.entries(headers)
          .filter(([key]) => key.startsWith("x-oss-meta-"))
          .map(([key, value]) => [key.slice(11), value]),
      ),
    });
    for (const [key, header] of Object.entries(metadataHeaders))
      if (!["ContentType", "ContentLength"].includes(key))
        output[key] = headers[header];
  }
  const entries = (value) =>
    toArray(value).map((entry) => ({
      ...entry,
      ...(entry.Size !== undefined ? { Size: Number(entry.Size) } : {}),
      ...(entry.PartNumber !== undefined
        ? { PartNumber: Number(entry.PartNumber) }
        : {}),
      ...(entry.IsLatest !== undefined
        ? { IsLatest: entry.IsLatest === true || entry.IsLatest === "true" }
        : {}),
      ...(entry.LastModified
        ? { LastModified: new Date(entry.LastModified) }
        : {}),
    }));
  if (name === "ListBuckets")
    Object.assign(output, {
      Buckets: toArray(data.Buckets?.Bucket),
      ContinuationToken: data.NextMarker,
      IsTruncated: data.IsTruncated === true || data.IsTruncated === "true",
    });
  if (name === "ListObjectsV2")
    Object.assign(output, {
      Contents: entries(data.Contents),
      CommonPrefixes: toArray(data.CommonPrefixes),
      IsTruncated: data.IsTruncated === true || data.IsTruncated === "true",
      NextContinuationToken: data.NextContinuationToken,
    });
  if (name === "ListObjectVersions")
    Object.assign(output, {
      Versions: entries(data.Version),
      DeleteMarkers: entries(data.DeleteMarker),
      CommonPrefixes: toArray(data.CommonPrefixes),
      IsTruncated: data.IsTruncated === true || data.IsTruncated === "true",
      NextKeyMarker: data.NextKeyMarker,
      NextVersionIdMarker: data.NextVersionIdMarker,
    });
  if (name === "GetBucketVersioning") output.Status = data.Status;
  if (name === "GetObjectTagging") output.TagSet = toArray(data.TagSet?.Tag);
  if (name === "DeleteObjects")
    Object.assign(output, {
      Deleted: toArray(data.Deleted),
      Errors: toArray(data.Error),
    });
  if (name === "CopyObject")
    output.CopyObjectResult = {
      ETag: data.ETag,
      LastModified: data.LastModified
        ? new Date(data.LastModified)
        : undefined,
    };
  if (name === "CreateMultipartUpload") output.UploadId = data.UploadId;
  if (name === "ListParts")
    Object.assign(output, {
      Parts: entries(data.Part),
      IsTruncated: data.IsTruncated === true || data.IsTruncated === "true",
      NextPartNumberMarker: data.NextPartNumberMarker,
    });
  if (name === "CompleteMultipartUpload")
    Object.assign(output, {
      ETag: data.ETag,
      Location: data.Location,
      Bucket: data.Bucket,
      Key: data.Key,
    });
  return output;
}
