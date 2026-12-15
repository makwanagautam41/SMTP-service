import crypto from "node:crypto";
import mongoose from "mongoose";
import ArchiveConnection from "../models/ArchiveConnection.js";
import ArchiveJob from "../models/ArchiveJob.js";
import { decrypt, encrypt } from "../utils/encryption.util.js";

const MAX_CONNECTIONS = 10;
const BATCH_SIZE = 25;
const WORKER_LEASE_MS = 5 * 60 * 1000;
const MIN_CUTOFF_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const CONNECTION_OPTIONS = {
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 5000,
  socketTimeoutMS: 30000,
  maxPoolSize: 5,
  minPoolSize: 0,
  maxIdleTimeMS: 60000,
};

export const ARCHIVE_DATASETS = {
  user_emails: {
    source: "smtp-user-server",
    collection: "emails",
    dateField: "createdAt",
    description: "Delivered or suppressed user-server email records",
    filter: { status: { $in: ["sent", "suppressed"] } },
  },
  service_emails: {
    source: "smtp-service-server",
    collection: "emails",
    dateField: "createdAt",
    description: "Delivered or suppressed SMTP-service email records",
    filter: { status: { $in: ["sent", "suppressed"] } },
  },
  user_system_logs: {
    source: "smtp-user-server",
    collection: "systemlogs",
    dateField: "timestamp",
    description: "Older routine and resolved user-server system logs",
    filter: {
      $or: [
        { level: { $in: ["debug", "info", "warn"] } },
        { level: { $in: ["error", "critical"] }, resolvedAt: { $ne: null } },
      ],
    },
  },
  service_system_logs: {
    source: "smtp-service-server",
    collection: "systemlogs",
    dateField: "timestamp",
    description: "Older routine SMTP-service system logs",
    filter: { level: { $in: ["debug", "info", "warn"] } },
  },
  service_logs: {
    source: "smtp-service-server",
    collection: "logs",
    dateField: "time",
    description: "Older informational SMTP-service logs",
    filter: { level: "info" },
  },
};

const archiveConnections = new Map();
let userSourceConnection = null;
let userSourceConnectionPromise = null;

class ArchiveWorkerLeaseLost extends Error {}

function assertVpsProcess() {
  if (
    process.env.VERCEL ||
    String(process.env.VPS || "").trim().toLowerCase() !== "true"
  ) {
    throw new Error("Data archive operations are available only on the configured VPS");
  }
}

export function normalizeMongoUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 2048) throw new Error("A MongoDB URL is required");

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Enter a valid MongoDB URL");
  }
  if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("MongoDB URL must use mongodb:// or mongodb+srv:// and include a host");
  }
  return parsed.toString();
}

function mongoEndpointIdentity(value) {
  const parsed = new URL(value);
  return [parsed.protocol, parsed.hostname.toLowerCase(), parsed.port, parsed.pathname].join("|");
}

function previewMongoUrl(value) {
  try {
    const parsed = new URL(value);
    parsed.username = parsed.username ? "***" : "";
    parsed.password = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (/password|secret|token|key/i.test(key)) parsed.searchParams.set(key, "***");
    }
    return parsed.toString();
  } catch {
    return "encrypted";
  }
}

function serializeConnection(config) {
  return {
    id: String(config._id),
    name: config.name,
    urlPreview: config.urlEncrypted
      ? previewMongoUrl(decrypt(config.urlEncrypted))
      : "encrypted",
    enabled: Boolean(config.enabled),
    lastTestedAt: config.lastTestedAt || null,
    lastTestStatus: config.lastTestStatus || "",
    lastTestMessage: config.lastTestMessage || "",
    lastTestLatencyMs: config.lastTestLatencyMs ?? null,
    archivedRecordsCount: Number(config.archivedRecordsCount) || 0,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

async function archiveCollectionsContainRecords(db) {
  const records = await Promise.all(
    Object.keys(ARCHIVE_DATASETS).map((dataset) =>
      db
        .collection(`archive_records_${dataset}`)
        .findOne({}, { projection: { _id: 1 } }),
    ),
  );
  return records.some(Boolean);
}

function validateDatasets(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Select at least one data type to archive");
  }
  const datasets = [...new Set(value.map((item) => String(item)))];
  if (datasets.some((item) => !Object.hasOwn(ARCHIVE_DATASETS, item))) {
    throw new Error("One or more selected data types are not supported");
  }
  return datasets;
}

function getSourceDatabase(source) {
  if (source === "smtp-service-server") {
    if (!mongoose.connection.db) throw new Error("SMTP service database is not connected");
    return mongoose.connection.db;
  }

  const uri = String(process.env.USER_SERVER_MONGO_URI || "").trim();
  if (!uri) {
    throw new Error(
      "USER_SERVER_MONGO_URI must be configured on the VPS to archive user-server records",
    );
  }
  if (userSourceConnection?.readyState === 1) return Promise.resolve(userSourceConnection.db);
  if (userSourceConnectionPromise) return userSourceConnectionPromise;

  userSourceConnection = mongoose.createConnection(uri, CONNECTION_OPTIONS);
  userSourceConnectionPromise = userSourceConnection
    .asPromise()
    .then((connection) => connection.db)
    .catch(async (error) => {
      await userSourceConnection?.close().catch(() => {});
      userSourceConnection = null;
      throw error;
    })
    .finally(() => {
      userSourceConnectionPromise = null;
    });
  return userSourceConnectionPromise;
}

async function openArchiveConnection(config) {
  const id = String(config._id);
  const cached = archiveConnections.get(id);
  if (cached?.connection.readyState === 1) return cached.connection.db;

  const url = decrypt(config.urlEncrypted);
  const connection = mongoose.createConnection(url, CONNECTION_OPTIONS);
  try {
    await connection.asPromise();
    archiveConnections.set(id, { connection, updatedAt: config.updatedAt });
    return connection.db;
  } catch (error) {
    await connection.close().catch(() => {});
    throw error;
  }
}

async function closeArchiveConnection(id) {
  const cached = archiveConnections.get(String(id));
  archiveConnections.delete(String(id));
  if (cached) await cached.connection.close().catch(() => {});
}

async function testMongoUrl(url) {
  const connection = mongoose.createConnection(normalizeMongoUrl(url), CONNECTION_OPTIONS);
  const startedAt = Date.now();
  try {
    await connection.asPromise();
    await connection.db.admin().ping();
    const archivedRecordsCount = await Promise.all(
      Object.keys(ARCHIVE_DATASETS).map((dataset) =>
        connection.db.collection(`archive_records_${dataset}`).estimatedDocumentCount(),
      ),
    ).then((counts) => counts.reduce((total, count) => total + count, 0));
    return {
      ok: true,
      message: "MongoDB connection successful",
      latencyMs: Date.now() - startedAt,
      database: connection.name,
      archivedRecordsCount,
    };
  } catch (error) {
    return {
      ok: false,
      message: String(error.message || "MongoDB connection failed").slice(0, 300),
      latencyMs: Date.now() - startedAt,
    };
  } finally {
    await connection.close().catch(() => {});
  }
}

async function getEstimate(dataset, cutoffAt) {
  const definition = ARCHIVE_DATASETS[dataset];
  const db = await getSourceDatabase(definition.source);
  const filter = {
    ...definition.filter,
    [definition.dateField]: { $lt: cutoffAt },
  };
  const collection = db.collection(definition.collection);
  const count = await collection.countDocuments(filter);
  if (!count) return { dataset, description: definition.description, count: 0, approxBytes: 0 };

  const sample = await collection.find(filter).limit(50).toArray();
  const sampleBytes = sample.reduce(
    (total, item) => total + Buffer.byteLength(JSON.stringify(item)),
    0,
  );
  return {
    dataset,
    description: definition.description,
    count,
    approxBytes: Math.round((sampleBytes / sample.length) * count),
  };
}

export async function getArchiveStatus() {
  assertVpsProcess();
  const [connections, activeJob] = await Promise.all([
    ArchiveConnection.countDocuments({}),
    ArchiveJob.findOne({ state: { $in: ["queued", "running"] } })
      .sort({ createdAt: -1 })
      .select(
        "_id state message currentDataset processedCount candidateCount +workerLeaseUntil",
      )
      .lean(),
  ]);
  const { workerLeaseUntil, ...publicActiveJob } = activeJob || {};
  return {
    vpsReady: true,
    userSourceConfigured: Boolean(process.env.USER_SERVER_MONGO_URI),
    workerActive: Boolean(workerLeaseUntil && workerLeaseUntil.getTime() > Date.now()),
    connectionCount: connections,
    activeJob: activeJob
      ? {
          ...publicActiveJob,
          id: String(publicActiveJob._id),
        }
      : null,
  };
}

export async function listArchiveConnections() {
  assertVpsProcess();
  const items = await ArchiveConnection.find()
    .select("+urlEncrypted")
    .sort({ createdAt: -1 })
    .limit(MAX_CONNECTIONS)
    .lean();
  return items.map(serializeConnection);
}

export async function createArchiveConnection(input, actorId) {
  assertVpsProcess();
  if ((await ArchiveConnection.countDocuments({})) >= MAX_CONNECTIONS) {
    throw new Error(`A maximum of ${MAX_CONNECTIONS} archive databases is supported`);
  }
  const name = String(input?.name || "").trim();
  if (!name || name.length > 80) throw new Error("Name must contain 1 to 80 characters");
  const url = normalizeMongoUrl(input?.url);
  const test = await testMongoUrl(url);
  if (!test.ok) throw new Error(`MongoDB connection test failed: ${test.message}`);

  const config = await ArchiveConnection.create({
    name,
    urlEncrypted: encrypt(url),
    enabled: input?.enabled !== false,
    createdBy: actorId || null,
    updatedBy: actorId || null,
    lastTestedAt: new Date(),
    lastTestStatus: "ok",
    lastTestMessage: test.message,
    lastTestLatencyMs: test.latencyMs,
    archivedRecordsCount: test.archivedRecordsCount,
  });
  return serializeConnection(config.toObject());
}

export async function updateArchiveConnection(id, input, actorId) {
  assertVpsProcess();
  const config = await ArchiveConnection.findById(id).select("+urlEncrypted");
  if (!config) throw new Error("Archive database not found");
  if (
    await ArchiveJob.exists({
      connection: config._id,
      state: { $in: ["queued", "running"] },
    })
  ) {
    throw new Error("This database cannot be changed while an archive job is active");
  }

  if (input?.name !== undefined) {
    const name = String(input.name || "").trim();
    if (!name || name.length > 80) throw new Error("Name must contain 1 to 80 characters");
    config.name = name;
  }
  if (input?.url !== undefined && String(input.url).trim()) {
    const url = normalizeMongoUrl(input.url);
    if (mongoEndpointIdentity(url) !== mongoEndpointIdentity(decrypt(config.urlEncrypted))) {
      const currentDb = await openArchiveConnection(config);
      if (
        Number(config.archivedRecordsCount) > 0 ||
        (await archiveCollectionsContainRecords(currentDb))
      ) {
        throw new Error(
          "This database already contains archived records. Update credentials only for the same database endpoint; add a new connection for another destination.",
        );
      }
    }
    const test = await testMongoUrl(url);
    if (!test.ok) throw new Error(`MongoDB connection test failed: ${test.message}`);
    config.urlEncrypted = encrypt(url);
    config.lastTestedAt = new Date();
    config.lastTestStatus = "ok";
    config.lastTestMessage = test.message;
    config.lastTestLatencyMs = test.latencyMs;
    config.archivedRecordsCount = Math.max(
      Number(config.archivedRecordsCount) || 0,
      Number(test.archivedRecordsCount) || 0,
    );
    await closeArchiveConnection(config._id);
  }
  if (input?.enabled !== undefined) config.enabled = Boolean(input.enabled);
  config.updatedBy = actorId || null;
  await config.save();
  return serializeConnection(config.toObject());
}

export async function deleteArchiveConnection(id) {
  assertVpsProcess();
  const config = await ArchiveConnection.findById(id).select("+urlEncrypted");
  if (!config) throw new Error("Archive database not found");
  if (
    await ArchiveJob.exists({
      connection: config._id,
      state: { $in: ["queued", "running"] },
    })
  ) {
    throw new Error("This database is in use by an active archive job");
  }
  if (Number(config.archivedRecordsCount) > 0) {
    throw new Error("This database contains archived records. Disable it instead of deleting it.");
  }

  const db = await openArchiveConnection(config);
  if (await archiveCollectionsContainRecords(db)) {
    throw new Error("This database contains archived records. Disable it instead of deleting it.");
  }
  await closeArchiveConnection(config._id);
  await ArchiveConnection.deleteOne({ _id: config._id });
  return { success: true };
}

export async function testArchiveConnection(id) {
  assertVpsProcess();
  const config = await ArchiveConnection.findById(id).select("+urlEncrypted");
  if (!config) throw new Error("Archive database not found");
  const result = await testMongoUrl(decrypt(config.urlEncrypted));
  config.lastTestedAt = new Date();
  config.lastTestStatus = result.ok ? "ok" : "failed";
  config.lastTestMessage = result.message;
  config.lastTestLatencyMs = result.latencyMs;
  if (result.ok) {
    config.archivedRecordsCount = Number(result.archivedRecordsCount) || 0;
  }
  await config.save();
  return result;
}

export async function estimateArchive(input = {}) {
  assertVpsProcess();
  const datasets = validateDatasets(input.datasets || Object.keys(ARCHIVE_DATASETS));
  const cutoffAt = new Date(input.cutoffAt);
  if (Number.isNaN(cutoffAt.getTime())) throw new Error("Provide a valid archive cutoff date");
  if (cutoffAt.getTime() > Date.now() - MIN_CUTOFF_AGE_MS) {
    throw new Error("The cutoff must be at least 30 days in the past");
  }

  const estimates = await Promise.all(
    datasets.map(async (dataset) => {
      try {
        return await getEstimate(dataset, cutoffAt);
      } catch (error) {
        return {
          dataset,
          description: ARCHIVE_DATASETS[dataset].description,
          count: null,
          approxBytes: null,
          unavailable: String(error.message || "Source unavailable"),
        };
      }
    }),
  );
  return { cutoffAt, estimates };
}

function stableValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value.toHexString === "function") return value.toHexString();
  if (Buffer.isBuffer(value)) return value.toString("base64");
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stableValue(value[key])]),
    );
  }
  return value;
}

function checksum(document) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(stableValue(document)))
    .digest("hex");
}

function sourceGuard(document, definition) {
  const filter = { _id: document._id };
  if (document.updatedAt instanceof Date) {
    filter.updatedAt = document.updatedAt;
  } else if (document[definition.dateField] instanceof Date) {
    filter[definition.dateField] = document[definition.dateField];
  }
  if (document.status !== undefined) filter.status = document.status;
  if (document.level !== undefined) filter.level = document.level;
  return filter;
}

function activeWorkerFilter(jobId, workerToken) {
  return {
    _id: jobId,
    state: "running",
    workerToken,
    workerLeaseUntil: { $gt: new Date() },
  };
}

async function renewJobLease(jobId, workerToken) {
  const result = await ArchiveJob.updateOne(activeWorkerFilter(jobId, workerToken), {
    $set: { workerLeaseUntil: new Date(Date.now() + WORKER_LEASE_MS) },
  });
  if (!result.matchedCount) {
    throw new ArchiveWorkerLeaseLost("Archive worker lease expired; source records were retained");
  }
}

async function updateJob(jobId, workerToken, values, increments = {}, unset = {}) {
  const update = { $set: values };
  if (Object.keys(increments).length) update.$inc = increments;
  if (Object.keys(unset).length) update.$unset = unset;
  const result = await ArchiveJob.updateOne(activeWorkerFilter(jobId, workerToken), update);
  if (!result.matchedCount) {
    throw new ArchiveWorkerLeaseLost("Archive worker lease expired; source records were retained");
  }
}

export function buildArchiveBatchQuery(filter, lastId) {
  return lastId ? { ...filter, _id: { $gt: lastId } } : filter;
}

async function archiveDataset(job, dataset, targetDb, workerToken) {
  const definition = ARCHIVE_DATASETS[dataset];
  const sourceDb = await getSourceDatabase(definition.source);
  const sourceCollection = sourceDb.collection(definition.collection);
  const targetCollection = targetDb.collection(`archive_records_${dataset}`);
  await targetCollection.createIndex(
    { sourceId: 1, sourceServer: 1, dataset: 1 },
    { unique: true },
  );
  await targetCollection.createIndex({ recordDate: -1 });
  await targetCollection.createIndex({ "record.user": 1, recordDate: -1 });

  const filter = {
    ...definition.filter,
    [definition.dateField]: { $lt: job.cutoffAt },
  };

  let lastId = null;
  while (true) {
    await renewJobLease(job._id, workerToken);
    const documents = await sourceCollection
      .find(buildArchiveBatchQuery(filter, lastId))
      .sort({ _id: 1 })
      .limit(BATCH_SIZE)
      .toArray();
    if (!documents.length) break;
    lastId = documents.at(-1)._id;

    await updateJob(job._id, workerToken, {
      currentDataset: dataset,
      message: `Copying ${dataset} batch`,
    });

    const operations = documents.map((record) => ({
      updateOne: {
        filter: { sourceId: record._id, sourceServer: definition.source, dataset },
        update: {
          $set: {
            sourceId: record._id,
            sourceServer: definition.source,
            dataset,
            connectionId: String(job.connection),
            record,
            recordDate: record[definition.dateField],
            checksum: checksum(record),
            jobId: job._id,
          },
          $setOnInsert: { archivedAt: new Date() },
        },
        upsert: true,
      },
    }));
    const writeResult = await targetCollection.bulkWrite(operations, { ordered: true });
    if (writeResult.upsertedCount) {
      await ArchiveConnection.updateOne(
        { _id: job.connection },
        { $inc: { archivedRecordsCount: writeResult.upsertedCount } },
      );
    }

    const archived = await targetCollection
      .find({
        sourceId: { $in: documents.map((item) => item._id) },
        sourceServer: definition.source,
        dataset,
      })
      .project({ sourceId: 1, checksum: 1, record: 1 })
      .toArray();
    const verified = new Map(archived.map((item) => [String(item.sourceId), item]));
    const verifiedDocuments = documents.filter(
      (record) => {
        const archivedRecord = verified.get(String(record._id));
        return (
          archivedRecord?.checksum === checksum(record) &&
          checksum(archivedRecord.record) === archivedRecord.checksum
        );
      },
    );
    if (verifiedDocuments.length !== documents.length) {
      throw new Error(`Archive verification failed for ${dataset}; source records were retained`);
    }

    const deleteOperations = verifiedDocuments.map((record) => ({
      deleteOne: { filter: sourceGuard(record, definition) },
    }));
    await renewJobLease(job._id, workerToken);
    const deletion = await sourceCollection.bulkWrite(deleteOperations, { ordered: false });
    const deletedCount = deletion.deletedCount || 0;
    const changedCount = verifiedDocuments.length - deletedCount;

    await updateJob(
      job._id,
      workerToken,
      {
        message:
          changedCount > 0
            ? `${dataset}: copied records verified; changed source records were retained`
            : `Copied and verified ${dataset}`,
      },
      {
        processedCount: documents.length,
        copiedCount: verifiedDocuments.length,
        deletedCount,
        changedCount,
      },
    );
  }
}

async function runArchiveJob(jobId, workerToken) {
  let userDbOwnedByJob = false;
  try {
    assertVpsProcess();
    const job = await ArchiveJob.findOneAndUpdate(
      { _id: jobId, state: "queued" },
      {
        $set: {
          state: "running",
          startedAt: new Date(),
          lastError: "",
          message: "Preparing archive connections",
          workerToken,
          workerLeaseUntil: new Date(Date.now() + WORKER_LEASE_MS),
        },
      },
      { new: true },
    );
    if (!job) return;

    const config = await ArchiveConnection.findById(job.connection).select("+urlEncrypted");
    if (!config?.enabled) throw new Error("The selected archive database is disabled");
    const targetDb = await openArchiveConnection(config);
    await targetDb.admin().ping();

    const estimates = await Promise.all(job.datasets.map((dataset) => getEstimate(dataset, job.cutoffAt)));
    const unavailable = estimates.filter((item) => item.unavailable);
    if (unavailable.length) {
      throw new Error(`Source unavailable for ${unavailable.map((item) => item.dataset).join(", ")}`);
    }
    await updateJob(job._id, workerToken, {
      candidateCount: estimates.reduce((total, item) => total + item.count, 0),
      message: "Copying eligible records in verified batches",
    });

    for (const dataset of job.datasets) {
      await renewJobLease(job._id, workerToken);
      if (ARCHIVE_DATASETS[dataset].source === "smtp-user-server" && !userDbOwnedByJob) {
        await getSourceDatabase("smtp-user-server");
        userDbOwnedByJob = true;
      }
      await archiveDataset(job, dataset, targetDb, workerToken);
    }

    const changedCount = (await ArchiveJob.findById(job._id).select("changedCount").lean())
      ?.changedCount;
    await updateJob(
      job._id,
      workerToken,
      {
        state: "completed",
        currentDataset: "",
        message:
          changedCount > 0
            ? "Archive completed. Verified records were removed; changed source records were retained."
            : "Archive completed. Verified records were removed from the primary database.",
        finishedAt: new Date(),
      },
      {},
      { activeJobKey: 1, workerToken: 1, workerLeaseUntil: 1 },
    );
  } catch (error) {
    if (error instanceof ArchiveWorkerLeaseLost) return;
    await ArchiveJob.updateOne(activeWorkerFilter(jobId, workerToken), {
      $set: {
        state: "failed",
        message: "Archive stopped. Source records not yet verified remain in the primary database.",
        lastError: String(error.message || "Archive failed").slice(0, 1000),
        finishedAt: new Date(),
      },
      $unset: { activeJobKey: 1, workerToken: 1, workerLeaseUntil: 1 },
    }).catch((updateError) => {
      console.error("[archive] Unable to persist job failure:", updateError.message);
    });
  }
}

export async function startArchiveJob(input = {}, actor = {}) {
  assertVpsProcess();
  await ArchiveJob.collection.createIndex(
    { activeJobKey: 1 },
    { unique: true, sparse: true },
  );
  const connectionId = String(input.connectionId || "");
  const config = await ArchiveConnection.findById(connectionId);
  if (!config) throw new Error("Select a configured archive database");
  if (!config.enabled) throw new Error("Enable the selected archive database first");

  const datasets = validateDatasets(input.datasets);
  const cutoffAt = new Date(input.cutoffAt);
  if (Number.isNaN(cutoffAt.getTime())) throw new Error("Provide a valid archive cutoff date");
  if (cutoffAt.getTime() > Date.now() - MIN_CUTOFF_AGE_MS) {
    throw new Error("The cutoff must be at least 30 days in the past");
  }
  if (input.confirmMove !== true) throw new Error("Confirm the verified move before starting");

  const activeJob = await ArchiveJob.exists({ state: { $in: ["queued", "running"] } });
  if (activeJob) throw new Error("An archive job is already active");

  const job = await ArchiveJob.create({
    connection: config._id,
    activeJobKey: "archive",
    state: "queued",
    datasets,
    cutoffAt,
    startedBy: actor.id || null,
    startedByEmail: String(actor.email || "").slice(0, 254),
    candidateCount: 0,
    message: "Queued for the VPS archive worker",
  }).catch((error) => {
    if (error.code === 11000) throw new Error("An archive job is already active");
    throw error;
  });

  setImmediate(() => {
    runArchiveJob(job._id, crypto.randomUUID()).catch((error) => {
      console.error("[archive] Job runner failed:", error.message);
    });
  });
  const publicJob = job.toObject();
  delete publicJob.activeJobKey;
  return publicJob;
}

export async function resumeArchiveJob(id) {
  assertVpsProcess();
  await ArchiveJob.collection.createIndex(
    { activeJobKey: 1 },
    { unique: true, sparse: true },
  );
  const job = await ArchiveJob.findById(id).select("+workerLeaseUntil");
  if (!job) throw new Error("Archive job not found");
  if (job.state === "running" && job.workerLeaseUntil?.getTime() > Date.now()) {
    throw new Error("This archive job is still running on a VPS worker");
  }
  if (!["failed", "running", "queued"].includes(job.state)) {
    throw new Error("Only queued or interrupted archive jobs can be resumed");
  }
  const resumeFilter = { _id: job._id, state: job.state };
  if (job.state === "running") {
    resumeFilter.$or = [
      { workerLeaseUntil: { $lte: new Date() } },
      { workerLeaseUntil: null },
      { workerLeaseUntil: { $exists: false } },
    ];
  }
  const resumedJob = await ArchiveJob.findOneAndUpdate(
    resumeFilter,
    {
      $set: {
        state: "queued",
        activeJobKey: "archive",
        lastError: "",
        finishedAt: null,
        message: "Queued for manual resume",
      },
      $unset: { workerToken: 1, workerLeaseUntil: 1 },
    },
    { new: true },
  ).catch((error) => {
    if (error.code === 11000) throw new Error("Another archive job is already active");
    throw error;
  });
  if (!resumedJob) throw new Error("Archive job state changed; refresh and try again");
  setImmediate(() => {
    runArchiveJob(resumedJob._id, crypto.randomUUID()).catch((error) => {
      console.error("[archive] Resumed job runner failed:", error.message);
    });
  });
  return resumedJob.toObject();
}

export async function getArchiveJob(id) {
  assertVpsProcess();
  const job = await ArchiveJob.findById(id).lean();
  if (!job) throw new Error("Archive job not found");
  return job;
}

export async function listArchiveJobs(limit = 20) {
  assertVpsProcess();
  return ArchiveJob.find()
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 20, 1), 50))
    .lean();
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 120);
}

export function buildArchiveQuery(dataset, options = {}) {
  const definition = ARCHIVE_DATASETS[dataset];
  if (!definition) throw new Error("Unsupported archive data type");
  const query = { dataset, sourceServer: definition.source };
  if (options.id) {
    query.sourceId = mongoose.Types.ObjectId.isValid(options.id)
      ? new mongoose.Types.ObjectId(options.id)
      : options.id;
  }
  if (options.userId) {
    query["record.user"] = mongoose.Types.ObjectId.isValid(options.userId)
      ? new mongoose.Types.ObjectId(options.userId)
      : options.userId;
  }
  if (options.status) query["record.status"] = options.status;
  if (options.level) query["record.level"] = options.level;
  if (options.category) query["record.category"] = options.category;
  if (options.scope === "user") query["record.isSystem"] = false;
  if (options.scope === "system") query["record.isSystem"] = true;
  if (options.requestId) query["record.requestId"] = String(options.requestId).slice(0, 200);
  if (options.from || options.to) {
    const range = {};
    if (options.from) range.$gte = new Date(options.from);
    if (options.to) range.$lte = new Date(options.to);
    if (Object.values(range).some((value) => Number.isNaN(value.getTime()))) {
      throw new Error("Invalid archive date filter");
    }
    query.recordDate = range;
  }
  if (options.service) query["record.service"] = String(options.service).slice(0, 80);
  if (options.sender) query["record.from"] = String(options.sender).slice(0, 254);
  if (options.search) {
    const regex = new RegExp(escapeRegex(options.search), "i");
    query.$or =
      dataset.includes("email")
        ? [
            { "record.to": regex },
            { "record.from": regex },
            { "record.subject": regex },
          ]
        : [
            { "record.message": regex },
            { "record.path": regex },
            { "record.userEmail": regex },
            { "record.ip": regex },
          ];
  }
  return query;
}

export async function searchArchiveRecords(options = {}) {
  assertVpsProcess();
  const dataset = String(options.dataset || "");
  const filter = buildArchiveQuery(dataset, options);
  const parsedSkip = Number(options.skip);
  const skip = Math.min(Math.max(Number.isFinite(parsedSkip) ? parsedSkip : 0, 0), 5000);
  const limit = Math.min(Math.max(Number(options.limit) || 25, 1), 1000);
  let configs;
  if (options.connectionId) {
    const selected = await ArchiveConnection.findById(options.connectionId)
      .select("+urlEncrypted")
      .lean();
    if (!selected) throw new Error("Archive database not found");
    configs = [selected];
  } else {
    configs = await ArchiveConnection.find().select("+urlEncrypted").lean();
  }

  const targetLimit = Math.min(skip + limit, 1000);
  const rows = await Promise.all(
    configs.map(async (config) => {
      const db = await openArchiveConnection(config);
      const collection = db.collection(`archive_records_${dataset}`);
      const [total, items] = await Promise.all([
        collection.countDocuments(filter),
        collection
          .find(filter)
          .sort({ recordDate: -1, archivedAt: -1 })
          .limit(targetLimit)
          .toArray(),
      ]);
      return { total, items };
    }),
  );
  const deduplicated = new Map();
  for (const row of rows) {
    for (const item of row.items) {
      deduplicated.set(
        `${item.sourceServer}:${item.dataset}:${String(item.sourceId)}`,
        item,
      );
    }
  }
  const sorted = [...deduplicated.values()].sort(
    (a, b) => new Date(b.recordDate || b.archivedAt) - new Date(a.recordDate || a.archivedAt),
  );
  const items = sorted.slice(skip, skip + limit).map((item) => ({
    ...item.record,
    _id: item.sourceId,
    _archive: { connectionId: item.connectionId, archivedAt: item.archivedAt },
  }));
  return {
    items,
    total: rows.reduce((total, row) => total + row.total, 0),
    skip,
    limit,
  };
}
